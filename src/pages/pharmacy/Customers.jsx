import { useEffect, useMemo, useState } from 'react';
import { HeartPulse, Mail, Search, Users } from 'lucide-react';
import { supabase } from '../../lib/supabase';
import { useAuth } from '../../context/AuthContext';
import { Avatar } from '../../components/AppShell';
import Button from '../../components/ui/Button';
import Modal from '../../components/ui/Modal';
import StatusBadge from '../../components/StatusBadge';
import { Card } from '../../components/ui/Card';
import { Textarea } from '../../components/ui/Field';
import { Alert, Badge, EmptyState, PageLoader } from '../../components/ui/Feedback';
import { PageHeader, Segmented, Stat } from '../../components/ui/Layout';
import { formatDate, formatNaira, shortId } from '../../lib/format';

const LAPSED_AFTER_DAYS = 60;
const DAY_MS = 24 * 60 * 60 * 1000;

/** Groups this pharmacy's orders by customer. */
const buildCustomers = (orders, notes) => {
    const notesByCustomer = new Map(notes.map((n) => [n.customer_id, n]));
    const byCustomer = new Map();

    for (const order of orders) {
        const entry = byCustomer.get(order.customer_id) || {
            id: order.customer_id,
            profile: order.customer,
            orders: [],
            spent: 0,
            lastOrderAt: null,
        };
        entry.orders.push(order);
        if (order.payment_status === 'paid' && order.status !== 'cancelled') entry.spent += Number(order.total_amount || 0);
        if (!entry.lastOrderAt || order.created_at > entry.lastOrderAt) entry.lastOrderAt = order.created_at;
        byCustomer.set(order.customer_id, entry);
    }

    return [...byCustomer.values()]
        .map((c) => ({
            ...c,
            note: notesByCustomer.get(c.id) || null,
            daysSinceLastOrder: Math.floor((Date.now() - new Date(c.lastOrderAt).getTime()) / DAY_MS),
        }))
        .sort((a, b) => (a.lastOrderAt < b.lastOrderAt ? 1 : -1));
};

const CustomerDialog = ({ customer, pharmacyId, onClose, onSaved }) => {
    const [isChronic, setIsChronic] = useState(customer.note?.is_chronic || false);
    const [note, setNote] = useState(customer.note?.note || '');
    const [saving, setSaving] = useState(false);
    const [error, setError] = useState(null);

    const save = async () => {
        setSaving(true);
        setError(null);
        const row = { pharmacy_id: pharmacyId, customer_id: customer.id, is_chronic: isChronic, note: note.trim() || null, updated_at: new Date().toISOString() };
        const { error: saveError } = await supabase.from('pharmacy_customer_notes').upsert(row, { onConflict: 'pharmacy_id,customer_id' });
        setSaving(false);
        if (saveError) {
            setError(saveError.message);
            return;
        }
        onSaved(row);
    };

    return (
        <Modal
            open
            onClose={onClose}
            size="lg"
            title={customer.profile?.full_name || 'Customer'}
            description={`Customer since ${formatDate(customer.orders.at(-1)?.created_at)}`}
            footer={<>
                <Button variant="secondary" onClick={onClose}>Close</Button>
                <Button onClick={save} loading={saving}>Save notes</Button>
            </>}
        >
            <div className="space-y-6">
                {error && <Alert tone="danger">{error}</Alert>}
                <div className="grid grid-cols-3 gap-3 text-sm">
                    <div className="rounded-lg border border-line p-3"><p className="text-muted">Orders</p><p className="mt-1 font-semibold tabular">{customer.orders.length}</p></div>
                    <div className="rounded-lg border border-line p-3"><p className="text-muted">Spent</p><p className="mt-1 font-semibold tabular">{formatNaira(customer.spent)}</p></div>
                    <div className="rounded-lg border border-line p-3"><p className="text-muted">Last order</p><p className="mt-1 font-semibold">{customer.daysSinceLastOrder === 0 ? 'Today' : `${customer.daysSinceLastOrder}d ago`}</p></div>
                </div>

                {customer.profile?.email && (
                    <Button variant="secondary" size="sm" href={`mailto:${customer.profile.email}`}><Mail /> Email {customer.profile.full_name?.split(' ')[0] || 'customer'}</Button>
                )}

                <div className="space-y-3 rounded-lg border border-line p-4">
                    <label className="flex cursor-pointer gap-3">
                        <input type="checkbox" checked={isChronic} onChange={(e) => setIsChronic(e.target.checked)} className="mt-0.5 size-4 rounded border-line-strong text-brand-600 focus:ring-brand-500" />
                        <span>
                            <span className="block text-sm font-medium">Chronic care patient</span>
                            <span className="block text-[13px] text-muted">Flag customers on long-term medication so you can follow up on refills.</span>
                        </span>
                    </label>
                    <Textarea
                        label="Private notes"
                        hint="Only your pharmacy can see these. Keep them clinical and relevant to care."
                        value={note}
                        onChange={(e) => setNote(e.target.value)}
                        maxLength={2000}
                        placeholder="e.g. Amlodipine 5mg monthly; prefers pickup on Saturdays."
                    />
                </div>

                <div>
                    <p className="mb-2 text-sm font-medium">Order history</p>
                    <ul className="divide-y divide-line rounded-lg border border-line text-sm">
                        {customer.orders.map((order) => (
                            <li key={order.id} className="flex flex-wrap items-center justify-between gap-2 px-4 py-2.5">
                                <span className="font-mono text-[13px]">{shortId(order.id)}</span>
                                <span className="text-muted">{formatDate(order.created_at)}</span>
                                <span className="min-w-0 flex-1 truncate text-muted">{(order.items || []).map((i) => i.product?.name).filter(Boolean).join(', ')}</span>
                                <StatusBadge status={order.status} method={order.fulfillment_method} />
                                <span className="w-24 text-right tabular">{formatNaira(order.total_amount)}</span>
                            </li>
                        ))}
                    </ul>
                </div>
            </div>
        </Modal>
    );
};

const PharmacyCustomers = () => {
    const { pharmacy } = useAuth();
    const isApproved = pharmacy?.status === 'approved';
    const [state, setState] = useState({ loading: true, error: null, orders: [], notes: [] });
    const [filter, setFilter] = useState('all');
    const [search, setSearch] = useState('');
    const [selectedId, setSelectedId] = useState(null);

    useEffect(() => {
        if (!pharmacy?.id || !isApproved) return undefined;
        let cancelled = false;
        Promise.all([
            supabase
                .from('orders')
                .select('id, customer_id, total_amount, status, payment_status, fulfillment_method, created_at, customer:profiles(id, full_name, email, avatar_url), items:order_items(quantity, product:products(name))')
                .eq('pharmacy_id', pharmacy.id)
                .order('created_at', { ascending: false })
                .limit(2000),
            supabase.from('pharmacy_customer_notes').select('*').eq('pharmacy_id', pharmacy.id),
        ]).then(([ordersRes, notesRes]) => {
            if (cancelled) return;
            setState({
                loading: false,
                error: ordersRes.error || notesRes.error ? 'We couldn’t load your customers.' : null,
                orders: ordersRes.data || [],
                notes: notesRes.data || [],
            });
        });
        return () => { cancelled = true; };
    }, [pharmacy?.id, isApproved]);

    const customers = useMemo(() => buildCustomers(state.orders, state.notes), [state.orders, state.notes]);

    const counts = useMemo(() => ({
        all: customers.length,
        chronic: customers.filter((c) => c.note?.is_chronic).length,
        lapsed: customers.filter((c) => c.daysSinceLastOrder >= LAPSED_AFTER_DAYS).length,
    }), [customers]);

    const visible = useMemo(() => {
        const term = search.trim().toLowerCase();
        return customers.filter((c) => {
            if (filter === 'chronic' && !c.note?.is_chronic) return false;
            if (filter === 'lapsed' && c.daysSinceLastOrder < LAPSED_AFTER_DAYS) return false;
            if (!term) return true;
            return c.profile?.full_name?.toLowerCase().includes(term) || c.profile?.email?.toLowerCase().includes(term);
        });
    }, [customers, filter, search]);

    const selected = customers.find((c) => c.id === selectedId) || null;

    if (!isApproved) {
        return (
            <div>
                <PageHeader title="Customers" />
                <Alert tone="info">Your customer list will appear here once your pharmacy is approved and starts receiving orders.</Alert>
            </div>
        );
    }

    if (state.loading) return <PageLoader />;

    return (
        <div>
            <PageHeader title="Customers" description="Everyone who has ordered from your pharmacy, with private notes for continuing care." />

            {state.error && <Alert tone="danger" className="mb-4">{state.error}</Alert>}

            <div className="mb-6 grid gap-4 sm:grid-cols-3">
                <Stat label="Customers" value={counts.all} icon={Users} />
                <Stat label="Chronic care patients" value={counts.chronic} icon={HeartPulse} meta="Flagged by your team" />
                <Stat label={`No order in ${LAPSED_AFTER_DAYS}+ days`} value={counts.lapsed} meta={counts.lapsed ? 'Consider a refill check-in' : 'Everyone ordered recently'} />
            </div>

            <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <Segmented
                    label="Filter customers"
                    value={filter}
                    onChange={setFilter}
                    options={[
                        { value: 'all', label: 'All', count: counts.all },
                        { value: 'chronic', label: 'Chronic care', count: counts.chronic },
                        { value: 'lapsed', label: 'Due a check-in', count: counts.lapsed },
                    ]}
                />
                <div className="relative w-full sm:w-72">
                    <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted" aria-hidden="true" />
                    <input type="search" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Name or email" aria-label="Search customers" className="field-control pl-9" />
                </div>
            </div>

            <Card className="overflow-hidden">
                {visible.length === 0 ? (
                    <EmptyState icon={Users} title={customers.length ? 'No customers match' : 'No customers yet'}>
                        {customers.length ? 'Try a different filter or search.' : 'Customers appear here after their first order with you.'}
                    </EmptyState>
                ) : (
                    <div className="overflow-x-auto">
                        <table className="data-table">
                            <thead><tr><th>Customer</th><th className="text-right">Orders</th><th className="text-right">Spent</th><th>Last order</th><th><span className="sr-only">Action</span></th></tr></thead>
                            <tbody>
                                {visible.map((c) => (
                                    <tr key={c.id} className="cursor-pointer" onClick={() => setSelectedId(c.id)}>
                                        <td>
                                            <div className="flex items-center gap-3">
                                                <Avatar src={c.profile?.avatar_url} name={c.profile?.full_name || c.profile?.email} />
                                                <div className="min-w-0">
                                                    <p className="flex items-center gap-2 font-medium">
                                                        {c.profile?.full_name || 'Customer'}
                                                        {c.note?.is_chronic && <Badge tone="brand">Chronic care</Badge>}
                                                    </p>
                                                    <p className="truncate text-[13px] text-muted">{c.profile?.email}</p>
                                                </div>
                                            </div>
                                        </td>
                                        <td className="text-right tabular">{c.orders.length}</td>
                                        <td className="text-right tabular">{formatNaira(c.spent)}</td>
                                        <td className={`whitespace-nowrap ${c.daysSinceLastOrder >= LAPSED_AFTER_DAYS ? 'text-amber-700' : 'text-muted'}`}>{formatDate(c.lastOrderAt)}</td>
                                        <td className="text-right"><Button size="sm" variant="secondary" onClick={(e) => { e.stopPropagation(); setSelectedId(c.id); }}>Open</Button></td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                )}
            </Card>

            {selected && (
                <CustomerDialog
                    key={selected.id}
                    customer={selected}
                    pharmacyId={pharmacy.id}
                    onClose={() => setSelectedId(null)}
                    onSaved={(row) => {
                        setState((s) => ({ ...s, notes: [...s.notes.filter((n) => n.customer_id !== row.customer_id), row] }));
                        setSelectedId(null);
                    }}
                />
            )}
        </div>
    );
};

export default PharmacyCustomers;
