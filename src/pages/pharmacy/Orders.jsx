import { useEffect, useMemo, useState } from 'react';
import { FileText, ShoppingBag } from 'lucide-react';
import { supabase } from '../../lib/supabase';
import { apiPost } from '../../lib/apiClient';
import { useAuth } from '../../context/AuthContext';
import { nextOrderStatuses } from '../../../shared/validation';
import { formatDate, formatNaira, shortId } from '../../lib/format';
import Button from '../../components/ui/Button';
import StatusBadge from '../../components/StatusBadge';
import { Card } from '../../components/ui/Card';
import { Alert, Badge, EmptyState, PageLoader } from '../../components/ui/Feedback';
import { DescriptionList, PageHeader, Segmented } from '../../components/ui/Layout';
import PrescriptionFiles from '../../components/PrescriptionFiles';

const actionLabel = (status, method) => ({
    processing: 'Start processing',
    dispatched: 'Mark as dispatched',
    ready_for_pickup: 'Mark ready for pickup',
    delivered: method === 'pickup' ? 'Mark as collected' : 'Mark as delivered',
    cancelled: 'Cancel order',
}[status]);
const FILTERS = ['all', 'pending', 'processing', 'dispatched', 'ready_for_pickup', 'delivered', 'cancelled'];
const FILTER_LABELS = { pending: 'New', ready_for_pickup: 'Ready for pickup' };

const fetchOrders = (pharmacyId) => supabase
    .from('orders')
    .select(`*, customer:profiles(full_name, email), items:order_items(*, product:products(name, type)),
        rx_links:order_prescription_items(quantity, released_at,
            prescription_item:prescription_items(product:products(name),
                prescription:prescriptions(id, prescriber_name, prescriber_license, prescriber_facility, issued_on, valid_until)))`)
    .eq('pharmacy_id', pharmacyId)
    .order('created_at', { ascending: false });

const calendarDate = (isoDate) => (isoDate ? formatDate(`${isoDate}T12:00:00`) : '—');

/** The prescriptions an order was dispensed against, with what it drew from each. */
const groupPrescriptions = (order) => {
    const byId = new Map();
    for (const link of order.rx_links || []) {
        const rx = link.prescription_item?.prescription;
        if (!rx) continue;
        const entry = byId.get(rx.id) || { ...rx, lines: [] };
        entry.lines.push({ name: link.prescription_item.product?.name, quantity: link.quantity, released: Boolean(link.released_at) });
        byId.set(rx.id, entry);
    }
    return [...byId.values()];
};

const OrderPrescriptions = ({ order }) => {
    const [openId, setOpenId] = useState(null);
    const prescriptions = groupPrescriptions(order);

    if (prescriptions.length === 0) {
        return <Alert tone="warning">No prescription is linked to this order. Orders placed before prescription tracking won’t have one; check the customer’s prescription before dispensing.</Alert>;
    }

    return (
        <div className="space-y-3">
            <p className="text-[13px] text-muted">Dispensed against</p>
            {prescriptions.map((rx) => (
                <div key={rx.id} className="rounded-md border border-line">
                    <div className="space-y-1 px-3 py-2.5">
                        <p className="font-medium">{rx.prescriber_name}{rx.prescriber_license ? <span className="font-normal text-muted"> · {rx.prescriber_license}</span> : null}</p>
                        <p className="text-[13px] text-muted">
                            {rx.prescriber_facility ? `${rx.prescriber_facility} · ` : ''}Written {calendarDate(rx.issued_on)} · valid until {calendarDate(rx.valid_until)}
                        </p>
                        <ul className="text-[13px] text-ink-soft">
                            {rx.lines.map((line) => (
                                <li key={line.name}>{line.name} × {line.quantity}{line.released ? ' (returned on cancellation)' : ''}</li>
                            ))}
                        </ul>
                    </div>
                    <div className="border-t border-line px-3 py-2">
                        {openId === rx.id ? <PrescriptionFiles prescriptionId={rx.id} /> : (
                            <Button variant="ghost" size="sm" onClick={() => setOpenId(rx.id)}><FileText /> View prescription</Button>
                        )}
                    </div>
                </div>
            ))}
        </div>
    );
};

const itemsTotal = (order) => (order.items || []).reduce((sum, i) => sum + Number(i.unit_price) * i.quantity, 0);

const OrderPanel = ({ order, onChanged }) => {
    const [busy, setBusy] = useState(null);
    const [error, setError] = useState(null);
    const nextStatuses = nextOrderStatuses(order.status, order.fulfillment_method);
    const hasPom = (order.items || []).some((i) => i.product?.type === 'pom');

    const update = async (status) => {
        if (status === 'cancelled' && !window.confirm('Cancel this order? Stock goes back into your inventory and the customer is notified.')) return;
        setBusy(status);
        setError(null);
        try {
            await apiPost(`/api/orders/${order.id}/status`, { status });
            onChanged();
        } catch (err) {
            setError(err.message || 'Couldn’t update the order.');
            setBusy(null);
        }
    };

    return (
        <Card className="lg:sticky lg:top-20">
            <div className="flex items-center justify-between border-b border-line px-5 py-4">
                <div>
                    <p className="font-mono text-sm">{shortId(order.id)}</p>
                    <p className="text-[13px] text-muted">{formatDate(order.created_at)}</p>
                </div>
                <StatusBadge status={order.status} method={order.fulfillment_method} />
            </div>
            <div className="space-y-5 p-5 text-sm">
                <div className="flex items-center gap-2">
                    {order.fulfillment_method === 'pickup'
                        ? <Badge tone="brand">Customer pickup</Badge>
                        : <Badge>Delivery</Badge>}
                </div>
                <div>
                    <p className="text-[13px] text-muted">Ordered by</p>
                    <p className="font-medium">{order.customer?.full_name || 'Customer'}</p>
                    {order.customer?.email && <p className="text-muted">{order.customer.email}</p>}
                </div>
                {order.recipient_name && (
                    <div>
                        <p className="text-[13px] text-muted">{order.fulfillment_method === 'pickup' ? 'Will be collected by' : 'Deliver to'}</p>
                        <p className="font-medium">{order.recipient_name}</p>
                        <a href={`tel:${order.recipient_phone}`} className="link">{order.recipient_phone}</a>
                    </div>
                )}
                {order.fulfillment_method === 'delivery' && (
                    <div>
                        <p className="text-[13px] text-muted">Delivery address</p>
                        <p className="whitespace-pre-line text-ink-soft">{order.shipping_address}</p>
                    </div>
                )}

                <ul className="divide-y divide-line border-y border-line">
                    {(order.items || []).map((item) => (
                        <li key={item.id} className="flex justify-between gap-3 py-2.5">
                            <span>
                                {item.product?.name} <span className="text-muted">× {item.quantity}</span>
                                {item.product?.type === 'pom' && <Badge tone="warning" className="ml-2">POM</Badge>}
                            </span>
                            <span className="tabular">{formatNaira(Number(item.unit_price) * item.quantity)}</span>
                        </li>
                    ))}
                </ul>

                <DescriptionList items={[
                    { term: 'Items', detail: formatNaira(itemsTotal(order)) },
                    { term: 'Customer paid (incl. delivery)', detail: formatNaira(order.total_amount) },
                ]} />

                {hasPom && <OrderPrescriptions order={order} />}
                {error && <Alert tone="danger">{error}</Alert>}

                {nextStatuses.length === 0 ? (
                    <p className="text-muted">This order is {order.status}. No further updates are needed.</p>
                ) : (
                    <div className="flex flex-col gap-2">
                        {nextStatuses.filter((s) => s !== 'cancelled').map((status) => (
                            <Button key={status} onClick={() => update(status)} loading={busy === status} disabled={Boolean(busy)}>{actionLabel(status, order.fulfillment_method)}</Button>
                        ))}
                        {nextStatuses.includes('cancelled') && (
                            <Button variant="danger-ghost" onClick={() => update('cancelled')} loading={busy === 'cancelled'} disabled={Boolean(busy)}>Cancel order</Button>
                        )}
                    </div>
                )}
            </div>
        </Card>
    );
};

const PharmacyOrders = () => {
    const { pharmacy } = useAuth();
    const [state, setState] = useState({ loading: true, error: null, orders: [] });
    const [filter, setFilter] = useState('pending');
    const [selectedId, setSelectedId] = useState(null);

    useEffect(() => {
        if (!pharmacy?.id) return undefined;
        let cancelled = false;
        fetchOrders(pharmacy.id).then(({ data, error }) => {
            if (!cancelled) setState({ loading: false, error: error ? 'We couldn’t load your orders.' : null, orders: data || [] });
        });
        return () => { cancelled = true; };
    }, [pharmacy?.id]);

    const reload = async () => {
        const { data, error } = await fetchOrders(pharmacy.id);
        setState({ loading: false, error: error ? 'We couldn’t load your orders.' : null, orders: data || [] });
        setSelectedId(null);
    };

    const counts = useMemo(() => Object.fromEntries(FILTERS.map((f) => [
        f, f === 'all' ? state.orders.length : state.orders.filter((o) => o.status === f).length,
    ])), [state.orders]);

    const visible = state.orders.filter((o) => filter === 'all' || o.status === filter);
    const selected = visible.find((o) => o.id === selectedId) || null;

    if (state.loading) return <PageLoader />;

    return (
        <div>
            <PageHeader title="Orders" description="Paid orders from customers. Move each one along as you prepare and dispatch it." />
            <div className="mb-4">
                <Segmented
                    label="Filter orders"
                    value={filter}
                    onChange={(v) => { setFilter(v); setSelectedId(null); }}
                    options={FILTERS.map((f) => ({ value: f, label: FILTER_LABELS[f] || f, count: counts[f] }))}
                />
            </div>

            {state.error && <Alert tone="danger" className="mb-4">{state.error}</Alert>}

            {visible.length === 0 ? (
                <Card>
                    <EmptyState icon={ShoppingBag} title={filter === 'pending' ? 'No new orders' : 'No orders here'}>
                        {filter === 'pending' ? 'New paid orders will appear here, and you’ll get a notification.' : 'Try a different filter.'}
                    </EmptyState>
                </Card>
            ) : (
                <div className="grid items-start gap-6 lg:grid-cols-[1fr_380px]">
                    <Card className="overflow-hidden">
                        <div className="overflow-x-auto">
                            <table className="data-table">
                                <thead>
                                    <tr><th>Order</th><th>Customer</th><th>Method</th><th>Status</th><th className="text-right">Total</th></tr>
                                </thead>
                                <tbody>
                                    {visible.map((order) => (
                                        <tr
                                            key={order.id}
                                            onClick={() => setSelectedId(order.id)}
                                            className={`cursor-pointer ${order.id === selectedId ? '!bg-brand-50/60' : ''}`}
                                        >
                                            <td>
                                                <button type="button" onClick={() => setSelectedId(order.id)} className="font-mono text-[13px] hover:underline">{shortId(order.id)}</button>
                                                <p className="text-[12px] text-muted">{formatDate(order.created_at)}</p>
                                            </td>
                                            <td>{order.customer?.full_name || '—'}</td>
                                            <td className="text-muted">{order.fulfillment_method === 'pickup' ? 'Pickup' : 'Delivery'}</td>
                                            <td><StatusBadge status={order.status} method={order.fulfillment_method} /></td>
                                            <td className="text-right font-medium tabular">{formatNaira(order.total_amount)}</td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    </Card>

                    {selected ? (
                        <OrderPanel key={selected.id} order={selected} onChanged={reload} />
                    ) : (
                        <Card className="hidden lg:block">
                            <EmptyState icon={ShoppingBag} title="Select an order">Choose an order to see items, delivery details and next steps.</EmptyState>
                        </Card>
                    )}
                </div>
            )}
        </div>
    );
};

export default PharmacyOrders;
