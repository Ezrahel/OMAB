import { useEffect, useMemo, useState } from 'react';
import { useCart, toCartLine } from '../context/CartContext';
import { useNavigate, useLocation } from 'react-router-dom';
import { ArrowLeft, ArrowRight, Check, CheckCircle2, Lock, ShoppingBag, Store, Truck } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { usePaystack } from '../hooks/usePaystack';
import { supabase } from '../lib/supabase';
import { apiPost } from '../lib/apiClient';
import { formatNaira, PLACEHOLDER_PRODUCT_IMAGE } from '../lib/format';
import { deliveryFeeFor } from '../../shared/pricing';
import { isPhoneLike } from '../../shared/validation';
import { findPrescriptionShortfalls, lagosToday } from '../../shared/prescriptions';
import Button from '../components/ui/Button';
import { Card, CardHeader } from '../components/ui/Card';
import { Input, Textarea } from '../components/ui/Field';
import { Alert, Badge, EmptyState } from '../components/ui/Feedback';
import { DescriptionList } from '../components/ui/Layout';

const MIN_ADDRESS_LENGTH = 10;
const STEPS = ['Review', 'Delivery or pickup', 'Payment'];

/**
 * Checkout wizard: Review -> Delivery or pickup (optionally for someone else) -> Payment.
 * Supports the standard bag and the "Buy Now" instant flow.
 *
 * The browser never decides the price: the server prices the order (POST /api/checkout-session),
 * Paystack collects that amount, and the server verifies the payment before creating the order
 * (POST /api/finalize-order, with a Paystack webhook as a fallback if this tab is closed).
 */
const Checkout = () => {
    const { cart: contextCart, cartTotal: contextTotal, clearCart } = useCart();
    const { user } = useAuth();
    const navigate = useNavigate();
    const location = useLocation();

    const instantProduct = location.state?.instantBuy ? location.state?.product : null;
    const isInstantBuy = Boolean(instantProduct);

    const activeItems = useMemo(
        () => (instantProduct ? [toCartLine(instantProduct)] : contextCart),
        [contextCart, instantProduct]
    );
    const activeSubtotal = isInstantBuy ? activeItems[0].line_total : contextTotal;
    const [method, setMethod] = useState('delivery');
    const deliveryFee = deliveryFeeFor(method);
    const [quotedTotal, setQuotedTotal] = useState(null);
    const finalTotal = quotedTotal ?? activeSubtotal + deliveryFee;

    // The pharmacy this order comes from (one pharmacy per order) — shown as the pickup location.
    const pharmacyId = activeItems[0]?.pharmacy_id;
    const [pharmacy, setPharmacy] = useState(null);
    useEffect(() => {
        if (!pharmacyId) return undefined;
        let cancelled = false;
        supabase.from('pharmacies').select('id, name, address, phone').eq('id', pharmacyId).maybeSingle()
            .then(({ data }) => { if (!cancelled) setPharmacy(data); });
        return () => { cancelled = true; };
    }, [pharmacyId]);

    const hasPomItems = useMemo(() => activeItems.some(item => item.type === 'pom'), [activeItems]);

    const { initializePayment, isProcessing: paymentLoading } = usePaystack(import.meta.env.VITE_PAYSTACK_PUBLIC_KEY);

    const [loading, setLoading] = useState(false);
    const [success, setSuccess] = useState(false);
    const [orderRef, setOrderRef] = useState('');
    const [currentStep, setCurrentStep] = useState(1);
    const [address, setAddress] = useState('');
    const [forSomeoneElse, setForSomeoneElse] = useState(false);
    const [recipient, setRecipient] = useState({ name: '', phone: '' });
    const [error, setError] = useState(null);
    // null, or the prescription-only medicines the customer's prescriptions don't cover.
    const [shortfalls, setShortfalls] = useState(null);
    const needsPrescription = Boolean(shortfalls?.length);

    const handleNextStep = async () => {
        setError(null);
        if (!user) {
            navigate('/login', { state: { from: location } });
            return;
        }

        if (currentStep === 1) {
            // Early, friendly check. The server enforces this again when pricing the order,
            // and the database once more when the order is created.
            if (hasPomItems) {
                setLoading(true);
                try {
                    const pomLines = activeItems
                        .filter((item) => item.type === 'pom')
                        .map((item) => ({ product_id: item.product_id, product_name: item.name, quantity: item.quantity }));
                    const today = lagosToday();
                    const { data: coverage, error: rxError } = await supabase
                        .from('prescription_items')
                        .select('product_id, quantity_approved, quantity_dispensed, prescription:prescriptions!inner(customer_id, status, valid_until)')
                        .in('product_id', pomLines.map((line) => line.product_id))
                        .eq('prescription.customer_id', user.id)
                        .eq('prescription.status', 'verified')
                        .gte('prescription.valid_until', today);
                    if (rxError) throw rxError;
                    const missing = findPrescriptionShortfalls(pomLines, coverage, today);
                    setShortfalls(missing);
                    if (missing.length > 0) return;
                } catch (err) {
                    console.error('Prescription check failed:', err);
                } finally {
                    setLoading(false);
                }
            }
            setCurrentStep(2);
        } else if (currentStep === 2) {
            if (method === 'delivery' && address.trim().length < MIN_ADDRESS_LENGTH) {
                setError('Please enter a complete delivery address (street, area and city).');
                return;
            }
            if (forSomeoneElse) {
                if (recipient.name.trim().length < 2) {
                    setError('Please enter the name of the person receiving this order.');
                    return;
                }
                if (!isPhoneLike(recipient.phone)) {
                    setError('Please enter a valid Nigerian phone number for the recipient, e.g. 0803 123 4567.');
                    return;
                }
            }
            setQuotedTotal(null);
            setCurrentStep(3);
        }
    };

    const finalizeOrder = async (reference) => {
        setLoading(true);
        try {
            const { order } = await apiPost('/api/finalize-order', { reference });
            setOrderRef(order.id.slice(0, 8).toUpperCase());
            setSuccess(true);
            if (!isInstantBuy) clearCart();
        } catch (err) {
            console.error('Order finalisation failed:', err);
            setError(
                err.status === 409
                    ? err.message
                    : `Your payment went through but we could not confirm the order yet. It will appear in your orders shortly — if not, contact support with reference ${reference}.`
            );
        } finally {
            setLoading(false);
        }
    };

    const handlePayment = async () => {
        setError(null);
        setLoading(true);
        try {
            const session = await apiPost('/api/checkout-session', {
                fulfillmentMethod: method,
                shippingAddress: method === 'delivery' ? address.trim() : undefined,
                recipient: forSomeoneElse ? { name: recipient.name.trim(), phone: recipient.phone.trim() } : undefined,
                items: activeItems.map(item => ({
                    inventory_id: item.inventory_id,
                    product_id: item.product_id,
                    quantity: item.quantity
                }))
            });
            setQuotedTotal(session.amount);

            await initializePayment({
                email: user.email,
                amountKobo: session.amountKobo,
                reference: session.reference,
                metadata: {
                    checkout_reference: session.reference,
                    custom_fields: [
                        { display_name: 'Subtotal', variable_name: 'subtotal', value: session.subtotal },
                        { display_name: method === 'pickup' ? 'Pickup' : 'Delivery', variable_name: 'delivery', value: session.deliveryFee },
                    ]
                },
                onSuccess: (reference) => finalizeOrder(reference),
            });
        } catch (err) {
            if (err.code === 'PRESCRIPTION_REQUIRED') {
                setCurrentStep(1);
                setShortfalls(err.details?.shortfalls?.length ? err.details.shortfalls : [{ product_name: 'Prescription-only medicine', needed: 1, available: 0 }]);
                return;
            }
            setError(err.message || 'Unable to start payment.');
        } finally {
            setLoading(false);
        }
    };

    if (success) {
        return (
            <div className="page-container flex justify-center py-20">
                <div className="w-full max-w-md">
                    <CheckCircle2 className="size-8 text-emerald-600" aria-hidden="true" />
                    <h1 className="mt-5 text-3xl font-semibold">Order confirmed</h1>
                    <p className="mt-2 text-muted">
                        Thanks — order <span className="font-mono text-ink">#{orderRef}</span> has been paid and sent to the pharmacy.
                        We’ll notify you as it moves along.
                    </p>
                    <div className="mt-8 flex gap-3">
                        <Button to="/customer/orders">Track order</Button>
                        <Button variant="secondary" to="/customer/browse">Keep shopping</Button>
                    </div>
                </div>
            </div>
        );
    }

    if (activeItems.length === 0) {
        return (
            <div className="page-container py-16">
                <EmptyState icon={ShoppingBag} title="Your bag is empty" action={<Button to="/customer/browse">Shop medicines</Button>}>
                    Add medicines to your bag, or use “Buy now” on any product.
                </EmptyState>
            </div>
        );
    }

    return (
        <div className="page-container py-10 sm:py-14">
            <h1 className="text-3xl font-semibold">Checkout</h1>

            <ol className="mt-6 flex items-center gap-2 text-sm" aria-label="Checkout progress">
                {STEPS.map((label, index) => {
                    const step = index + 1;
                    const state = currentStep === step ? 'current' : currentStep > step ? 'done' : 'todo';
                    return (
                        <li key={label} className="flex items-center gap-2" aria-current={state === 'current' ? 'step' : undefined}>
                            <span className={`flex size-6 items-center justify-center rounded-full text-xs font-medium ${state === 'todo' ? 'border border-line text-muted' : 'bg-brand-600 text-white'}`}>
                                {state === 'done' ? <Check className="size-3.5" /> : step}
                            </span>
                            <span className={state === 'todo' ? 'text-muted' : 'font-medium text-ink'}>{label}</span>
                            {step < STEPS.length && <span className="mx-1 h-px w-6 bg-line sm:w-10" aria-hidden="true" />}
                        </li>
                    );
                })}
            </ol>

            <div className="mt-8 grid items-start gap-8 lg:grid-cols-[1fr_360px]">
                <div className="space-y-6">
                    {currentStep === 1 && (
                        <Card>
                            <CardHeader title="Review your items" description={isInstantBuy ? 'Buying this item on its own.' : `${activeItems.length} item${activeItems.length === 1 ? '' : 's'} from one pharmacy.`} />
                            <ul className="divide-y divide-line">
                                {activeItems.map((item) => (
                                    <li key={item.cart_key} className="flex items-center gap-4 px-5 py-4">
                                        <div className="size-14 shrink-0 overflow-hidden rounded-md border border-line bg-surface p-1.5">
                                            <img src={item.image || PLACEHOLDER_PRODUCT_IMAGE} alt="" className="size-full object-contain" />
                                        </div>
                                        <div className="min-w-0 flex-1">
                                            <p className="truncate text-sm font-medium">{item.name}</p>
                                            <p className="text-[13px] text-muted">
                                                {item.quantity} × {formatNaira(item.price)}{item.is_bulk_price ? ' (wholesale)' : ''}
                                            </p>
                                        </div>
                                        {item.type === 'pom' && <Badge tone="warning">Prescription</Badge>}
                                        <span className="text-sm font-medium tabular">{formatNaira(item.line_total)}</span>
                                    </li>
                                ))}
                            </ul>
                            {hasPomItems && (
                                <div className="border-t border-line p-5">
                                    <Alert tone="warning" title="Prescription required">
                                        This order includes prescription-only medicine. A pharmacist must have verified a current prescription that covers each medicine and quantity before you can pay.
                                    </Alert>
                                </div>
                            )}
                        </Card>
                    )}

                    {currentStep === 2 && (
                        <Card>
                            <CardHeader title="How would you like to get your order?" />
                            <div className="space-y-6 p-5">
                                <div role="radiogroup" aria-label="Delivery or pickup" className="grid gap-3 sm:grid-cols-2">
                                    {[
                                        { value: 'delivery', icon: Truck, title: 'Deliver to me', detail: formatNaira(deliveryFeeFor('delivery')), note: 'Sent to an address you choose' },
                                        { value: 'pickup', icon: Store, title: 'Pick up from the pharmacy', detail: 'Free', note: pharmacy ? pharmacy.name : 'Collect when it’s ready' },
                                    ].map((option) => {
                                        const selected = method === option.value;
                                        return (
                                            <button
                                                key={option.value}
                                                type="button"
                                                role="radio"
                                                aria-checked={selected}
                                                onClick={() => { setMethod(option.value); setError(null); }}
                                                className={`flex gap-3 rounded-lg border p-4 text-left transition-colors ${selected ? 'border-brand-500 bg-brand-50 ring-1 ring-brand-500' : 'border-line hover:border-line-strong'}`}
                                            >
                                                <option.icon className={`mt-0.5 size-5 shrink-0 ${selected ? 'text-brand-600' : 'text-muted'}`} aria-hidden="true" />
                                                <span className="min-w-0 flex-1">
                                                    <span className="flex items-baseline justify-between gap-2">
                                                        <span className="text-sm font-medium">{option.title}</span>
                                                        <span className="text-sm tabular">{option.detail}</span>
                                                    </span>
                                                    <span className="mt-0.5 block truncate text-[13px] text-muted">{option.note}</span>
                                                </span>
                                            </button>
                                        );
                                    })}
                                </div>

                                {method === 'delivery' ? (
                                    <Textarea
                                        label="Delivery address"
                                        rows={3}
                                        value={address}
                                        onChange={(e) => setAddress(e.target.value)}
                                        autoComplete="street-address"
                                        hint="House number, street, area, city and any landmark that helps the rider."
                                    />
                                ) : (
                                    <div className="rounded-lg border border-line bg-surface p-4 text-sm">
                                        <p className="font-medium">{pharmacy?.name || 'The pharmacy'}</p>
                                        {pharmacy?.address && <p className="mt-0.5 text-muted">{pharmacy.address}</p>}
                                        <p className="mt-2 text-muted">We’ll notify you when your order is ready to collect. Bring your order number{hasPomItems ? ' and ID, as it includes prescription medicine' : ''}.</p>
                                    </div>
                                )}

                                <div className="border-t border-line pt-5">
                                    <label className="flex cursor-pointer gap-3">
                                        <input
                                            type="checkbox"
                                            checked={forSomeoneElse}
                                            onChange={(e) => setForSomeoneElse(e.target.checked)}
                                            className="mt-0.5 size-4 rounded border-line-strong text-brand-600 focus:ring-brand-500"
                                        />
                                        <span>
                                            <span className="block text-sm font-medium">This order is for someone else</span>
                                            <span className="block text-[13px] text-muted">
                                                {method === 'pickup' ? 'They’ll collect it' : 'We’ll deliver to them'} and the pharmacy will contact them if needed. You still pay and receive the updates.
                                            </span>
                                        </span>
                                    </label>
                                    {forSomeoneElse && (
                                        <div className="mt-4 grid gap-4 sm:grid-cols-2">
                                            <Input label="Their full name" value={recipient.name} onChange={(e) => setRecipient((r) => ({ ...r, name: e.target.value }))} autoComplete="off" />
                                            <Input label="Their phone number" type="tel" value={recipient.phone} onChange={(e) => setRecipient((r) => ({ ...r, phone: e.target.value }))} placeholder="0803 123 4567" autoComplete="off" />
                                        </div>
                                    )}
                                </div>
                            </div>
                        </Card>
                    )}

                    {currentStep === 3 && (
                        <Card>
                            <CardHeader title="Payment" />
                            <div className="space-y-4 p-5 text-sm">
                                <DescriptionList items={[
                                    method === 'delivery'
                                        ? { term: 'Deliver to', detail: <span className="whitespace-pre-line">{address.trim()}</span> }
                                        : { term: 'Pick up from', detail: pharmacy ? `${pharmacy.name}, ${pharmacy.address}` : 'The pharmacy' },
                                    forSomeoneElse && { term: 'For', detail: `${recipient.name.trim()} · ${recipient.phone.trim()}` },
                                    { term: 'Amount', detail: formatNaira(finalTotal) },
                                ]} />
                                <p className="flex items-center gap-2 text-muted">
                                    <Lock className="size-4" aria-hidden="true" /> You’ll pay in a secure Paystack window. We never see your card details.
                                </p>
                            </div>
                        </Card>
                    )}

                    {needsPrescription && (
                        <Alert
                            tone="danger"
                            title="Your prescriptions don’t cover this order yet"
                            action={<Button size="sm" variant="secondary" to="/customer/prescriptions">Upload prescription</Button>}
                        >
                            <ul className="mb-2 list-disc pl-5">
                                {shortfalls.map((s) => (
                                    <li key={s.product_id || s.product_name}>
                                        {s.product_name}: {s.available > 0 ? `${s.available} of ${s.needed} covered` : 'not covered'}
                                    </li>
                                ))}
                            </ul>
                            Upload a current prescription for {shortfalls.length === 1 ? 'it' : 'these'}, or reduce the quantity. We’ll let you know once a pharmacist has verified it. Your bag will be waiting.
                        </Alert>
                    )}
                    {error && <Alert tone="danger">{error}</Alert>}

                    <div className="flex items-center justify-between gap-3">
                        {currentStep > 1 ? (
                            <Button variant="ghost" onClick={() => { setError(null); setCurrentStep(currentStep - 1); }}>
                                <ArrowLeft /> Back
                            </Button>
                        ) : <span />}
                        {currentStep < 3 ? (
                            <Button size="lg" onClick={handleNextStep} loading={loading}>Continue <ArrowRight /></Button>
                        ) : (
                            <Button size="lg" onClick={handlePayment} loading={paymentLoading || loading}>Pay {formatNaira(finalTotal)}</Button>
                        )}
                    </div>
                </div>

                <Card as="aside" className="lg:sticky lg:top-24">
                    <CardHeader title="Order summary" />
                    <div className="p-5">
                        <DescriptionList items={[
                            { term: 'Subtotal', detail: formatNaira(activeSubtotal) },
                            { term: method === 'pickup' ? 'Pickup' : 'Delivery', detail: deliveryFee ? formatNaira(deliveryFee) : 'Free' },
                        ]} />
                        <div className="mt-2 flex items-baseline justify-between border-t border-line pt-4">
                            <span className="text-sm font-medium">Total</span>
                            <span className="text-xl font-semibold tabular">{formatNaira(finalTotal)}</span>
                        </div>
                    </div>
                </Card>
            </div>
        </div>
    );
};

export default Checkout;
