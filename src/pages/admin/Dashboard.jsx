import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, ChevronRight } from 'lucide-react';
import { Area, AreaChart, Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { supabase } from '../../lib/supabase';
import { formatDate, formatNaira, formatNairaCompact, percentChange, shortId } from '../../lib/format';
import StatusBadge from '../../components/StatusBadge';
import Button from '../../components/ui/Button';
import { Card, CardHeader } from '../../components/ui/Card';
import { Alert, EmptyState, PageLoader } from '../../components/ui/Feedback';
import { PageHeader, Segmented, Stat } from '../../components/ui/Layout';

// Series colours validated for colour-vision-deficiency separation on a white surface.
const SERIES = { customers: '#1f97d0', pharmacies: '#eb6834', revenue: '#1f97d0' };
const AXIS_TICK = { fill: '#737373', fontSize: 12 };
const GRID_STROKE = '#eeeeee';
const RANGE_OPTIONS = [
    { value: 7, label: '7 days' },
    { value: 14, label: '14 days' },
    { value: 30, label: '30 days' },
];

const monthLabel = (yyyyMm) => {
    const [year, month] = yyyyMm.split('-').map(Number);
    return new Date(year, month - 1, 1).toLocaleDateString('en-NG', { month: 'short' });
};
const dayLabel = (yyyyMmDd) => new Date(`${yyyyMmDd}T00:00:00`).toLocaleDateString('en-NG', { day: 'numeric', month: 'short' });

const ChartTooltip = ({ active, payload, label, formatter }) => {
    if (!active || !payload?.length) return null;
    return (
        <div className="rounded-md bg-white px-3 py-2 text-[13px] shadow-pop">
            <p className="mb-1 font-medium">{label}</p>
            {payload.map((entry) => (
                <p key={entry.dataKey} className="flex items-center gap-2 text-muted">
                    <span className="size-2 rounded-sm" style={{ background: entry.color }} />
                    {entry.name} <span className="ml-auto pl-4 font-medium text-ink tabular">{formatter(entry.value)}</span>
                </p>
            ))}
        </div>
    );
};

const Trend = ({ change, fallback }) => {
    if (change === null || !Number.isFinite(change)) return <span>{fallback}</span>;
    return (
        <span>
            <span className={change >= 0 ? 'text-emerald-700' : 'text-red-600'}>{change >= 0 ? '+' : '−'}{Math.abs(change).toFixed(1)}%</span> vs last month
        </span>
    );
};

const TaskRow = ({ to, label, count }) => (
    <Link to={to} className="flex items-center justify-between gap-3 px-5 py-3.5 text-sm transition-colors hover:bg-surface">
        <span className={count ? 'text-ink' : 'text-muted'}>{label}</span>
        <span className="flex items-center gap-2">
            <span className={`min-w-[1.75rem] rounded-full px-2 py-0.5 text-center text-xs font-medium tabular ${count ? 'bg-amber-50 text-amber-800' : 'bg-subtle text-muted'}`}>{count}</span>
            <ChevronRight className="size-4 text-muted" aria-hidden="true" />
        </span>
    </Link>
);

const AdminDashboard = () => {
    const [days, setDays] = useState(14);
    const [metrics, setMetrics] = useState(null);
    const [recentOrders, setRecentOrders] = useState([]);
    const [loadedDays, setLoadedDays] = useState(null);
    const [error, setError] = useState(null);

    useEffect(() => {
        let cancelled = false;
        Promise.all([
            supabase.rpc('admin_dashboard_metrics', { p_days: days }),
            supabase
                .from('orders')
                .select('id, total_amount, status, created_at, customer:profiles(full_name), pharmacy:pharmacies(name)')
                .order('created_at', { ascending: false })
                .limit(6),
        ]).then(([metricsRes, ordersRes]) => {
            if (cancelled) return;
            if (metricsRes.error) {
                console.error('Dashboard metrics error:', metricsRes.error);
                setError('Dashboard metrics couldn’t be loaded. Check that database migration 018 has been applied.');
            } else {
                setError(null);
                setMetrics(metricsRes.data);
            }
            setRecentOrders(ordersRes.data || []);
            setLoadedDays(days);
        });
        return () => { cancelled = true; };
    }, [days]);

    const revenueSeries = useMemo(() => (metrics?.revenue_by_month || []).map((r) => ({ ...r, label: monthLabel(r.month) })), [metrics]);
    const signupSeries = useMemo(() => (metrics?.signups_by_day || []).map((r) => ({ ...r, label: dayLabel(r.day) })), [metrics]);

    if (loadedDays === null) return <PageLoader />;

    const totals = metrics?.totals || {};
    const thisMonth = revenueSeries.at(-1) || { revenue: 0, orders: 0 };
    const lastMonth = revenueSeries.at(-2) || { revenue: 0, orders: 0 };
    const signupsInRange = signupSeries.reduce((sum, d) => sum + d.customers, 0);

    return (
        <div className="space-y-6">
            <PageHeader title="Overview" description="Marketplace activity at a glance." />
            {error && <Alert tone="danger">{error}</Alert>}

            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
                <Stat label="Revenue this month" value={formatNairaCompact(thisMonth.revenue)} meta={<Trend change={percentChange(thisMonth.revenue, lastMonth.revenue)} fallback={`${formatNaira(totals.revenue)} all time`} />} />
                <Stat label="Orders this month" value={thisMonth.orders} meta={<Trend change={percentChange(thisMonth.orders, lastMonth.orders)} fallback={`${totals.orders || 0} all time`} />} />
                <Stat label="Customers" value={(totals.customers || 0).toLocaleString()} meta={`+${signupsInRange} in the last ${days} days`} />
                <Stat label="Active pharmacies" value={totals.approved_pharmacies || 0} meta={`${totals.pending_pharmacies || 0} awaiting approval`} />
            </div>

            <div className="grid gap-6 xl:grid-cols-[1fr_320px]">
                <Card>
                    <CardHeader title="Revenue" description="Paid, non-cancelled orders over the last 12 months" />
                    <div className="h-[280px] px-2 pb-4 pt-6" role="img" aria-label="Monthly revenue for the last 12 months">
                        <ResponsiveContainer width="100%" height="100%">
                            <AreaChart data={revenueSeries} margin={{ top: 4, right: 16, left: 0, bottom: 0 }}>
                                <defs>
                                    <linearGradient id="revenueFill" x1="0" y1="0" x2="0" y2="1">
                                        <stop offset="0%" stopColor={SERIES.revenue} stopOpacity={0.14} />
                                        <stop offset="100%" stopColor={SERIES.revenue} stopOpacity={0} />
                                    </linearGradient>
                                </defs>
                                <CartesianGrid stroke={GRID_STROKE} vertical={false} />
                                <XAxis dataKey="label" axisLine={false} tickLine={false} tick={AXIS_TICK} dy={8} />
                                <YAxis axisLine={false} tickLine={false} tick={AXIS_TICK} width={64} tickFormatter={formatNairaCompact} />
                                <Tooltip content={<ChartTooltip formatter={formatNaira} />} cursor={{ stroke: '#a3a3a3', strokeWidth: 1, strokeDasharray: '3 3' }} />
                                <Area type="monotone" dataKey="revenue" name="Revenue" stroke={SERIES.revenue} strokeWidth={2} fill="url(#revenueFill)" activeDot={{ r: 4, stroke: '#fff', strokeWidth: 2 }} />
                            </AreaChart>
                        </ResponsiveContainer>
                    </div>
                </Card>

                <Card className="overflow-hidden">
                    <CardHeader title="Needs attention" />
                    <div className="divide-y divide-line">
                        <TaskRow to="/admin/pharmacies" label="Pharmacy applications" count={totals.pending_pharmacies || 0} />
                        <TaskRow to="/admin/orders" label="Prescriptions awaiting review" count={totals.pending_prescriptions || 0} />
                        <TaskRow to="/admin/orders" label="Payments needing follow-up" count={totals.payments_requiring_attention || 0} />
                        <TaskRow to="/admin/inbox" label="Unanswered messages" count={totals.open_contact_requests || 0} />
                    </div>
                </Card>
            </div>

            <Card>
                <CardHeader
                    title="Sign-ups"
                    description="New customer and pharmacy accounts per day"
                    actions={<Segmented label="Sign-up range" options={RANGE_OPTIONS} value={days} onChange={setDays} />}
                />
                <div className="flex gap-5 px-5 pt-4 text-[13px] text-muted">
                    <span className="flex items-center gap-2"><span className="size-2.5 rounded-sm" style={{ background: SERIES.customers }} /> Customers</span>
                    <span className="flex items-center gap-2"><span className="size-2.5 rounded-sm" style={{ background: SERIES.pharmacies }} /> Pharmacies</span>
                </div>
                <div className={`h-[240px] px-2 pb-4 pt-4 transition-opacity ${loadedDays !== days ? 'opacity-50' : ''}`} role="img" aria-label={`Daily sign-ups for the last ${days} days`}>
                    <ResponsiveContainer width="100%" height="100%">
                        <BarChart data={signupSeries} margin={{ top: 4, right: 16, left: -16, bottom: 0 }}>
                            <CartesianGrid stroke={GRID_STROKE} vertical={false} />
                            <XAxis dataKey="label" axisLine={false} tickLine={false} tick={AXIS_TICK} interval="preserveStartEnd" minTickGap={24} />
                            <YAxis axisLine={false} tickLine={false} tick={AXIS_TICK} allowDecimals={false} />
                            <Tooltip content={<ChartTooltip formatter={(v) => v} />} cursor={{ fill: 'rgba(0,0,0,0.03)' }} />
                            <Bar dataKey="customers" name="Customers" stackId="signups" fill={SERIES.customers} stroke="#fff" strokeWidth={2} maxBarSize={20} />
                            <Bar dataKey="pharmacies" name="Pharmacies" stackId="signups" fill={SERIES.pharmacies} stroke="#fff" strokeWidth={2} radius={[4, 4, 0, 0]} maxBarSize={20} />
                        </BarChart>
                    </ResponsiveContainer>
                </div>
            </Card>

            <Card className="overflow-hidden">
                <CardHeader title="Recent orders" actions={<Button variant="ghost" size="sm" to="/admin/orders">View all <ArrowRight /></Button>} />
                {recentOrders.length === 0 ? (
                    <EmptyState title="No orders yet">Orders will appear here as customers check out.</EmptyState>
                ) : (
                    <div className="overflow-x-auto">
                        <table className="data-table">
                            <thead><tr><th>Order</th><th>Customer</th><th>Pharmacy</th><th>Status</th><th className="text-right">Amount</th><th className="text-right">Date</th></tr></thead>
                            <tbody>
                                {recentOrders.map((order) => (
                                    <tr key={order.id}>
                                        <td className="font-mono text-[13px]">{shortId(order.id)}</td>
                                        <td>{order.customer?.full_name || '—'}</td>
                                        <td className="text-muted">{order.pharmacy?.name || '—'}</td>
                                        <td><StatusBadge status={order.status} /></td>
                                        <td className="text-right font-medium tabular">{formatNaira(order.total_amount)}</td>
                                        <td className="whitespace-nowrap text-right text-muted">{formatDate(order.created_at)}</td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                )}
            </Card>
        </div>
    );
};

export default AdminDashboard;
