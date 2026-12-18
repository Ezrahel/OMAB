import { useEffect, useMemo, useState } from 'react';
import { ChevronDown, Package } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { api } from '../../lib/api';
import Button from '../../components/ui/Button';
import StatusBadge from '../../components/StatusBadge';
import { Alert, EmptyState, PageLoader } from '../../components/ui/Feedback';
import { PageHeader, Segmented } from '../../components/ui/Layout';
import { formatDate, formatNaira, shortId } from '../../lib/format';

const FILTERS = [
    { value: 'active', label: 'Active' },
    { value: 'delivered', label: 'Delivered' },
    { value: 'cancelled', label: 'Cancelled' },
    { value: 'all', label: 'All' },
];
const ACTIVE = ['pending', 'processing', 'dispatched', 'ready_for_pickup'];
const PROGRESS = {
    delivery: [['pending', 'Received'], ['processing', 'Preparing'], ['dispatched', 'On the way'], ['delivered', 'Delivered']],
    pickup: [['pending', 'Received'], ['processing', 'Preparing'], ['ready_for_pickup', 'Ready to collect'], ['delivered', 'Collected']],
};

const OrderProgress = ({ status, method }) => {
    if (status === 'cancelled') return null;
    const steps = PROGRESS[method] || PROGRESS.delivery;
    const reached = steps.findIndex(([key]) => key === status);
    return (
        <ol className="grid grid-cols-4 gap-2 text-[12px]" aria-label="Order progress">
            {steps.map(([key, label], i) => (
                <li key={key} className="space-y-1.5">
                    <span className={`block h-1 rounded-full ${i <= reached ? 'bg-brand-600' : 'bg-line'}`} />
                    <span className={i <= reached ? 'text-ink' : 'text-muted'}>{label}</span>
                </li>
            ))}
        </ol>
    );
};

const OrderRow = ({ order }) => {
    const [open, setOpen] = useState(false);
    const itemNames = (order.items || []).map((i) => i.product?.name).filter(Boolean);

    return (
        <li className="rounded-lg border border-line bg-white">
            <button type="button" onClick={() => setOpen((v) => !v)} aria-expanded={open} className="flex w-full flex-wrap items-center gap-x-6 gap-y-2 px-5 py-4 text-left">
                <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-3">
                        <span className="font-mono text-sm">{shortId(order.id)}</span>
                        <StatusBadge status={order.status} method={order.fulfillment_method} />
                    </div>
                    <p className="mt-1 truncate text-sm text-muted">
                        {formatDate(order.created_at)} · {order.fulfillment_method === 'pickup' ? 'Pickup' : 'Delivery'} · {order.pharmacy?.name || 'Pharmacy'} · {itemNames.length} item{itemNames.length === 1 ? '' : 's'}
                    </p>
                </div>
                <span className="font-semibold tabular">{formatNaira(order.total_amount)}</span>
                <ChevronDown className={`size-4 text-muted transition-transform ${open ? 'rotate-180' : ''}`} aria-hidden="true" />
            </button>

            {open && (
                <div className="space-y-5 border-t border-line px-5 py-5">
                    <OrderProgress status={order.status} method={order.fulfillment_method} />
                    {order.status === 'ready_for_pickup' && (
                        <Alert tone="info" title="Ready to collect">
                            Go to {order.pharmacy?.name || 'the pharmacy'}{order.pharmacy?.address ? `, ${order.pharmacy.address}` : ''}. Bring your order number <span className="font-mono">{shortId(order.id)}</span>.
                        </Alert>
                    )}
                    {order.status === 'cancelled' && (
                        <Alert tone="warning">This order was cancelled. If you were charged, our team will arrange a refund.</Alert>
                    )}
                    <ul className="divide-y divide-line text-sm">
                        {(order.items || []).map((item) => (
                            <li key={item.id} className="flex justify-between gap-4 py-2.5">
                                <span>{item.product?.name} <span className="text-muted">× {item.quantity}</span></span>
                                <span className="tabular">{formatNaira(Number(item.unit_price) * item.quantity)}</span>
                            </li>
                        ))}
                    </ul>
                    <div className="grid gap-4 text-sm sm:grid-cols-2">
                        {order.fulfillment_method === 'pickup' ? (
                            <div>
                                <p className="text-muted">Pick up from</p>
                                <p className="mt-0.5">{order.pharmacy?.name}</p>
                                {order.pharmacy?.address && <p className="text-muted">{order.pharmacy.address}</p>}
                                {order.pharmacy?.phone && <a href={`tel:${order.pharmacy.phone}`} className="link">{order.pharmacy.phone}</a>}
                            </div>
                        ) : order.shipping_address && (
                            <div>
                                <p className="text-muted">Delivering to</p>
                                <p className="mt-0.5 whitespace-pre-line">{order.shipping_address}</p>
                            </div>
                        )}
                        {order.recipient_name && (
                            <div>
                                <p className="text-muted">{order.fulfillment_method === 'pickup' ? 'Collected by' : 'Received by'}</p>
                                <p className="mt-0.5">{order.recipient_name}</p>
                                <p className="text-muted">{order.recipient_phone}</p>
                            </div>
                        )}
                    </div>
                </div>
            )}
        </li>
    );
};

const CustomerOrders = () => {
    const { user } = useAuth();
    const [state, setState] = useState({ loading: true, error: null, orders: [] });
    const [filter, setFilter] = useState('active');

    useEffect(() => {
        if (!user) return undefined;
        let cancelled = false;
        api.orders.getForCustomer(user.id)
            .then((orders) => { if (!cancelled) setState({ loading: false, error: null, orders: orders || [] }); })
            .catch(() => { if (!cancelled) setState({ loading: false, error: 'We couldn’t load your orders.', orders: [] }); });
        return () => { cancelled = true; };
    }, [user]);

    const counts = useMemo(() => ({
        active: state.orders.filter((o) => ACTIVE.includes(o.status)).length,
        delivered: state.orders.filter((o) => o.status === 'delivered').length,
        cancelled: state.orders.filter((o) => o.status === 'cancelled').length,
        all: state.orders.length,
    }), [state.orders]);

    const visible = state.orders.filter((o) =>
        filter === 'all' ? true : filter === 'active' ? ACTIVE.includes(o.status) : o.status === filter);

    return (
        <div>
            <PageHeader title="Orders" description="Track deliveries and see what you’ve bought before." />
            <div className="mb-4">
                <Segmented label="Filter orders" value={filter} onChange={setFilter} options={FILTERS.map((f) => ({ ...f, count: counts[f.value] }))} />
            </div>

            {state.loading ? <PageLoader /> : state.error ? <Alert tone="danger">{state.error}</Alert> : visible.length === 0 ? (
                <EmptyState icon={Package} title={filter === 'active' ? 'No orders in progress' : 'Nothing here yet'} action={<Button variant="secondary" to="/customer/browse">Shop medicines</Button>}>
                    Orders you place will show up here with live status updates.
                </EmptyState>
            ) : (
                <ul className="space-y-3">
                    {visible.map((order) => <OrderRow key={order.id} order={order} />)}
                </ul>
            )}
        </div>
    );
};

export default CustomerOrders;
