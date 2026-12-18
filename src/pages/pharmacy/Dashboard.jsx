import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { AlertTriangle, ArrowRight, Check, Plus, ShoppingBag, TrendingUp } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { supabase } from '../../lib/supabase';
import { formatNaira, formatNairaCompact, percentChange } from '../../lib/format';
import { canPharmacyReapply, formatLagosDateTime, pharmacyReapplyAvailableAt } from '../../../shared/validation';
import Button from '../../components/ui/Button';
import { Card, CardHeader } from '../../components/ui/Card';
import { Alert, EmptyState, PageLoader } from '../../components/ui/Feedback';
import { PageHeader, Stat } from '../../components/ui/Layout';

const LOW_STOCK_THRESHOLD = 10;

const monthKey = (date) => `${date.getFullYear()}-${date.getMonth()}`;

const summarise = (orders, inventory) => {
    const now = new Date();
    const thisMonth = monthKey(now);
    const lastMonth = monthKey(new Date(now.getFullYear(), now.getMonth() - 1, 1));
    const earning = orders.filter((o) => o.payment_status === 'paid' && o.status !== 'cancelled');

    const revenueIn = (key) => earning
        .filter((o) => monthKey(new Date(o.created_at)) === key)
        .reduce((sum, o) => sum + Number(o.total_amount || 0), 0);

    const productTotals = new Map();
    for (const order of earning) {
        for (const item of order.items || []) {
            const key = item.product?.id || item.product_id;
            const current = productTotals.get(key) || { name: item.product?.name || 'Unknown', units: 0, revenue: 0 };
            current.units += item.quantity;
            current.revenue += item.quantity * Number(item.unit_price || 0);
            productTotals.set(key, current);
        }
    }

    return {
        totalSales: earning.reduce((sum, o) => sum + Number(o.total_amount || 0), 0),
        salesThisMonth: revenueIn(thisMonth),
        salesChange: percentChange(revenueIn(thisMonth), revenueIn(lastMonth)),
        awaitingProcessing: orders.filter((o) => o.status === 'pending').length,
        ordersThisMonth: orders.filter((o) => monthKey(new Date(o.created_at)) === thisMonth).length,
        lowStock: inventory.filter((i) => i.stock_level <= LOW_STOCK_THRESHOLD),
        topProducts: [...productTotals.values()].sort((a, b) => b.units - a.units).slice(0, 5),
    };
};

const PharmacyDashboard = () => {
    const { pharmacy } = useAuth();
    const [data, setData] = useState({ loading: true, error: null, orders: [], inventory: [] });

    const isApproved = pharmacy?.status === 'approved';

    useEffect(() => {
        // Unapproved pharmacies render the review banner and never read `data`.
        if (!pharmacy?.id || !isApproved) return undefined;
        let cancelled = false;

        Promise.all([
            supabase
                .from('orders')
                .select('id, status, payment_status, total_amount, created_at, items:order_items(product_id, quantity, unit_price, product:products(id, name))')
                .eq('pharmacy_id', pharmacy.id)
                .order('created_at', { ascending: false })
                .limit(500),
            supabase
                .from('pharmacy_inventory')
                .select('id, stock_level, product:products(name)')
                .eq('pharmacy_id', pharmacy.id)
                .order('stock_level', { ascending: true }),
        ]).then(([ordersRes, inventoryRes]) => {
            if (cancelled) return;
            const error = ordersRes.error || inventoryRes.error;
            setData({
                loading: false,
                error: error ? 'Some dashboard data could not be loaded.' : null,
                orders: ordersRes.data || [],
                inventory: inventoryRes.data || [],
            });
        });

        return () => { cancelled = true; };
    }, [pharmacy?.id, isApproved]);

    const summary = useMemo(() => summarise(data.orders, data.inventory), [data.orders, data.inventory]);

    if (pharmacy?.status === 'rejected') {
        const availableAt = pharmacyReapplyAvailableAt(pharmacy.rejected_at);
        const canReapply = canPharmacyReapply(pharmacy);
        return (
            <div className="space-y-6">
                <PageHeader title={pharmacy.name} />
                <Alert tone="danger" title="Your pharmacy isn’t approved">
                    {pharmacy.rejection_reason ? (
                        <>
                            <span className="block font-medium">Reason from our compliance team</span>
                            <span className="mt-1 block whitespace-pre-line">{pharmacy.rejection_reason}</span>
                        </>
                    ) : (
                        <>This is usually because a licence or registration document couldn’t be verified.</>
                    )}
                </Alert>
                <Card className="p-6">
                    <h2 className="font-semibold">Apply again</h2>
                    {canReapply ? (
                        <>
                            <p className="mt-1 text-sm text-muted">Fix what the reason mentions, upload current documents, and we’ll review your pharmacy again.</p>
                            <Button to="/pharmacy/reapply" className="mt-4">Update and resubmit <ArrowRight /></Button>
                        </>
                    ) : (
                        <p className="mt-1 text-sm text-muted">
                            You can update your details and upload new documents from <span className="font-medium text-ink">{formatLagosDateTime(availableAt)}</span>.
                            Use the time to get the documents the reason mentions. Questions? <Link to="/contact" className="link">Contact us</Link>.
                        </p>
                    )}
                </Card>
            </div>
        );
    }

    if (!isApproved) {
        return (
            <div className="space-y-6">
                <PageHeader title={pharmacy?.name || 'Your pharmacy'} description="Your application is with our compliance team." />
                <Card className="p-6">
                    <ol className="space-y-5">
                        {[
                            {
                                done: true,
                                title: (pharmacy?.submission_count || 1) > 1 ? 'Application resubmitted' : 'Application submitted',
                                body: `We have your details and documents${pharmacy?.submitted_at ? ` (received ${formatLagosDateTime(pharmacy.submitted_at)})` : ''}. We emailed you a confirmation.`,
                            },
                            { done: false, title: 'Compliance review', body: 'We’re checking your licence and documents. This usually takes 24 to 48 hours.' },
                            { done: false, title: 'Start selling', body: 'We’ll email you our decision. If it’s a no, the email says why and when you can apply again.' },
                        ].map((step, i) => (
                            <li key={step.title} className="flex gap-4">
                                <span className={`flex size-6 shrink-0 items-center justify-center rounded-full text-xs font-medium ${step.done ? 'bg-brand-600 text-white' : i === 1 ? 'border-2 border-brand-600 text-brand-700' : 'border border-line text-muted'}`}>
                                    {step.done ? <Check className="size-3.5" /> : i + 1}
                                </span>
                                <div>
                                    <p className="text-sm font-medium">{step.title}</p>
                                    <p className="text-sm text-muted">{step.body}</p>
                                </div>
                            </li>
                        ))}
                    </ol>
                </Card>
                <p className="text-sm text-muted">Meanwhile, you can complete your pharmacy profile in <Link to="/pharmacy/settings" className="link">Settings</Link>.</p>
            </div>
        );
    }

    if (data.loading) return <PageLoader />;

    const change = summary.salesChange;

    return (
        <div className="space-y-6">
            <PageHeader
                title={pharmacy.name}
                description="Today’s snapshot of your orders and stock."
                actions={<Button to="/pharmacy/inventory" variant="secondary"><Plus /> Add product</Button>}
            />

            {data.error && <Alert tone="danger">{data.error}</Alert>}
            {summary.awaitingProcessing > 0 && (
                <Alert tone="info" title={`${summary.awaitingProcessing} new order${summary.awaitingProcessing === 1 ? '' : 's'} to process`} action={<Button size="sm" to="/pharmacy/orders">Open orders</Button>}>
                    Customers have paid and are waiting for you to start preparing them.
                </Alert>
            )}

            <div className="grid gap-4 sm:grid-cols-3">
                <Stat
                    label="Sales this month"
                    value={formatNairaCompact(summary.salesThisMonth)}
                    icon={TrendingUp}
                    meta={change === null ? `${formatNaira(summary.totalSales)} all time` : (
                        <span className={change >= 0 ? 'text-emerald-700' : 'text-red-600'}>{change >= 0 ? '+' : ''}{change.toFixed(1)}% vs last month</span>
                    )}
                />
                <Stat label="Orders this month" value={summary.ordersThisMonth} icon={ShoppingBag} meta={`${summary.awaitingProcessing} waiting to be processed`} />
                <Stat
                    label={`Low stock (${LOW_STOCK_THRESHOLD} or fewer)`}
                    value={summary.lowStock.length}
                    icon={AlertTriangle}
                    meta={summary.lowStock.length ? <span className="text-red-600">Restock soon</span> : 'Stock levels look healthy'}
                />
            </div>

            <div className="grid gap-6 lg:grid-cols-2">
                <Card>
                    <CardHeader title="Top sellers" description="By units sold, all time" />
                    {summary.topProducts.length === 0 ? (
                        <EmptyState title="No sales yet">Your best-selling products will appear here.</EmptyState>
                    ) : (
                        <table className="data-table">
                            <thead><tr><th>Product</th><th className="text-right">Units</th><th className="text-right">Revenue</th></tr></thead>
                            <tbody>
                                {summary.topProducts.map((p) => (
                                    <tr key={p.name}>
                                        <td className="font-medium">{p.name}</td>
                                        <td className="text-right text-muted tabular">{p.units}</td>
                                        <td className="text-right tabular">{formatNaira(p.revenue)}</td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    )}
                </Card>

                <Card>
                    <CardHeader title="Running low" actions={<Button size="sm" variant="ghost" to="/pharmacy/inventory">Inventory <ArrowRight /></Button>} />
                    {summary.lowStock.length === 0 ? (
                        <EmptyState title="Nothing running low">Products with {LOW_STOCK_THRESHOLD} or fewer units will show here.</EmptyState>
                    ) : (
                        <table className="data-table">
                            <thead><tr><th>Product</th><th className="text-right">In stock</th></tr></thead>
                            <tbody>
                                {summary.lowStock.slice(0, 6).map((item) => (
                                    <tr key={item.id}>
                                        <td className="font-medium">{item.product?.name}</td>
                                        <td className={`text-right tabular ${item.stock_level === 0 ? 'text-red-600' : 'text-amber-700'}`}>{item.stock_level}</td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    )}
                </Card>
            </div>
        </div>
    );
};

export default PharmacyDashboard;
