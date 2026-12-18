import { useEffect, useMemo, useState } from 'react';
import { Search, ShoppingBag } from 'lucide-react';
import { supabase } from '../../lib/supabase';
import Button from '../../components/ui/Button';
import Modal from '../../components/ui/Modal';
import StatusBadge from '../../components/StatusBadge';
import { Card } from '../../components/ui/Card';
import { Alert, EmptyState, PageLoader } from '../../components/ui/Feedback';
import { DescriptionList, PageHeader, Segmented } from '../../components/ui/Layout';
import { formatDate, formatNaira, shortId } from '../../lib/format';

const FILTERS = ['all', 'pending', 'processing', 'dispatched', 'ready_for_pickup', 'delivered', 'cancelled'];
const FILTER_LABELS = { ready_for_pickup: 'Ready for pickup' };

const OrderDialog = ({ order, onClose }) => (
    <Modal open onClose={onClose} title={`Order ${shortId(order.id)}`} description={`Placed ${formatDate(order.created_at)}`} size="lg">
        <div className="space-y-6 text-sm">
            <DescriptionList items={[
                { term: 'Status', detail: <StatusBadge status={order.status} method={order.fulfillment_method} /> },
                { term: 'Fulfilment', detail: order.fulfillment_method === 'pickup' ? 'Customer pickup' : 'Delivery' },
                { term: 'Payment', detail: <span className="capitalize">{order.payment_status}</span> },
                { term: 'Payment reference', detail: <span className="font-mono text-[13px]">{order.payment_ref || '—'}</span> },
                { term: 'Customer', detail: `${order.customer?.full_name || '—'}${order.customer?.email ? ` · ${order.customer.email}` : ''}` },
                { term: 'Pharmacy', detail: order.pharmacy?.name || '—' },
                order.recipient_name && { term: 'Recipient', detail: `${order.recipient_name} · ${order.recipient_phone}` },
            ]} />
            <div>
                <p className="mb-2 font-medium">Items</p>
                <ul className="divide-y divide-line rounded-lg border border-line">
                    {(order.items || []).map((item) => (
                        <li key={item.id} className="flex justify-between gap-3 px-4 py-2.5">
                            <span>{item.product?.name} <span className="text-muted">× {item.quantity}</span></span>
                            <span className="tabular">{formatNaira(Number(item.unit_price) * item.quantity)}</span>
                        </li>
                    ))}
                    <li className="flex justify-between gap-3 bg-surface px-4 py-2.5 font-medium">
                        <span>Total paid (incl. delivery)</span>
                        <span className="tabular">{formatNaira(order.total_amount)}</span>
                    </li>
                </ul>
            </div>
            {order.fulfillment_method !== 'pickup' && (
                <div>
                    <p className="font-medium">Delivery address</p>
                    <p className="mt-1 whitespace-pre-line text-muted">{order.shipping_address}</p>
                </div>
            )}
        </div>
    </Modal>
);

const Orders = () => {
    const [state, setState] = useState({ loading: true, error: null, orders: [] });
    const [search, setSearch] = useState('');
    const [status, setStatus] = useState('all');
    const [viewing, setViewing] = useState(null);

    useEffect(() => {
        let cancelled = false;
        supabase
            .from('orders')
            .select('*, pharmacy:pharmacies(name), customer:profiles(full_name, email), items:order_items(id, quantity, unit_price, product:products(name))')
            .order('created_at', { ascending: false })
            .limit(500)
            .then(({ data, error }) => {
                if (!cancelled) setState({ loading: false, error: error ? 'We couldn’t load orders.' : null, orders: data || [] });
            });
        return () => { cancelled = true; };
    }, []);

    const counts = useMemo(() => Object.fromEntries(FILTERS.map((f) => [f, f === 'all' ? state.orders.length : state.orders.filter((o) => o.status === f).length])), [state.orders]);

    const visible = useMemo(() => {
        const term = search.trim().toLowerCase();
        return state.orders.filter((o) => (status === 'all' || o.status === status) && (!term
            || o.id.toLowerCase().includes(term)
            || o.customer?.full_name?.toLowerCase().includes(term)
            || o.customer?.email?.toLowerCase().includes(term)
            || o.pharmacy?.name?.toLowerCase().includes(term)));
    }, [state.orders, search, status]);

    if (state.loading) return <PageLoader />;

    return (
        <div>
            <PageHeader title="Orders" description="Every order across the marketplace." />
            <div className="mb-4 flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
                <Segmented label="Filter by status" value={status} onChange={setStatus} options={FILTERS.map((f) => ({ value: f, label: FILTER_LABELS[f] || f, count: counts[f] }))} />
                <div className="relative w-full lg:w-72">
                    <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted" aria-hidden="true" />
                    <input type="search" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Order, customer or pharmacy" aria-label="Search orders" className="field-control pl-9" />
                </div>
            </div>
            {state.error && <Alert tone="danger" className="mb-4">{state.error}</Alert>}

            <Card className="overflow-hidden">
                {visible.length === 0 ? (
                    <EmptyState icon={ShoppingBag} title="No orders found">{search ? 'Try a different search.' : 'Orders will appear here as customers check out.'}</EmptyState>
                ) : (
                    <div className="overflow-x-auto">
                        <table className="data-table">
                            <thead><tr><th>Order</th><th>Customer</th><th>Pharmacy</th><th>Status</th><th className="text-right">Amount</th><th className="text-right">Date</th><th><span className="sr-only">Action</span></th></tr></thead>
                            <tbody>
                                {visible.map((order) => (
                                    <tr key={order.id}>
                                        <td className="font-mono text-[13px]">{shortId(order.id)}</td>
                                        <td>
                                            <p>{order.customer?.full_name || '—'}</p>
                                            <p className="text-[13px] text-muted">{order.customer?.email}</p>
                                        </td>
                                        <td className="text-muted">{order.pharmacy?.name || '—'}</td>
                                        <td><StatusBadge status={order.status} method={order.fulfillment_method} /></td>
                                        <td className="text-right font-medium tabular">{formatNaira(order.total_amount)}</td>
                                        <td className="whitespace-nowrap text-right text-muted">{formatDate(order.created_at)}</td>
                                        <td className="text-right"><Button size="sm" variant="secondary" onClick={() => setViewing(order)}>View</Button></td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                )}
            </Card>

            {viewing && <OrderDialog order={viewing} onClose={() => setViewing(null)} />}
        </div>
    );
};

export default Orders;
