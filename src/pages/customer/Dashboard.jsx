import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, FileText, Package, Pill, Upload } from 'lucide-react';
import { supabase } from '../../lib/supabase';
import { useAuth } from '../../context/AuthContext';
import StatusBadge from '../../components/StatusBadge';
import Button from '../../components/ui/Button';
import { Card, CardHeader } from '../../components/ui/Card';
import { Alert, EmptyState, PageLoader } from '../../components/ui/Feedback';
import { PageHeader, Stat } from '../../components/ui/Layout';
import { formatDate, formatNaira, shortId } from '../../lib/format';

const ACTIVE_ORDER_STATUSES = ['pending', 'processing', 'dispatched'];

const greeting = () => {
    const hour = new Date().getHours();
    if (hour < 12) return 'Good morning';
    if (hour < 17) return 'Good afternoon';
    return 'Good evening';
};

const CustomerDashboard = () => {
    const { user, profile } = useAuth();
    const [state, setState] = useState({ loading: true, error: null, orders: [], prescriptions: [] });

    useEffect(() => {
        if (!user) return undefined;
        let cancelled = false;

        Promise.all([
            supabase
                .from('orders')
                .select('id, status, total_amount, created_at, items:order_items(quantity, product:products(name))')
                .eq('customer_id', user.id)
                .order('created_at', { ascending: false })
                .limit(50),
            supabase.from('prescriptions').select('id, status').eq('customer_id', user.id),
        ]).then(([ordersRes, prescriptionsRes]) => {
            if (cancelled) return;
            setState({
                loading: false,
                error: ordersRes.error || prescriptionsRes.error ? 'Some of your information couldn’t be loaded. Please refresh.' : null,
                orders: ordersRes.data || [],
                prescriptions: prescriptionsRes.data || [],
            });
        });

        return () => { cancelled = true; };
    }, [user]);

    if (state.loading) return <PageLoader />;

    const firstName = (profile?.full_name || '').split(' ')[0];
    const activeOrders = state.orders.filter((o) => ACTIVE_ORDER_STATUSES.includes(o.status)).length;
    const pending = state.prescriptions.filter((p) => p.status === 'pending').length;
    const verified = state.prescriptions.filter((p) => p.status === 'verified').length;
    const rejected = state.prescriptions.filter((p) => p.status === 'rejected').length;

    return (
        <div className="space-y-6">
            <PageHeader
                title={`${greeting()}${firstName ? `, ${firstName}` : ''}`}
                description="Here’s what’s happening with your orders and prescriptions."
                actions={<Button to="/customer/browse"><Pill /> Shop medicines</Button>}
            />

            {state.error && <Alert tone="danger">{state.error}</Alert>}
            {rejected > 0 && (
                <Alert tone="warning" title={`${rejected} prescription${rejected === 1 ? ' was' : 's were'} not approved`} action={<Button size="sm" variant="secondary" to="/customer/prescriptions">Review</Button>}>
                    See the pharmacist’s note and upload a clearer copy if needed.
                </Alert>
            )}

            <div className="grid gap-4 sm:grid-cols-3">
                <Stat label="Orders in progress" value={activeOrders} icon={Package} meta={<Link to="/customer/orders" className="hover:text-ink">View orders</Link>} />
                <Stat label="Prescriptions under review" value={pending} icon={FileText} meta="A pharmacist will review them shortly" />
                <Stat label="Verified prescriptions" value={verified} icon={FileText} meta={verified ? 'Prescription medicines unlocked' : 'None yet'} />
            </div>

            <Card>
                <CardHeader title="Recent orders" actions={<Button variant="ghost" size="sm" to="/customer/orders">View all <ArrowRight /></Button>} />
                {state.orders.length === 0 ? (
                    <EmptyState icon={Package} title="No orders yet" action={<Button variant="secondary" to="/customer/browse">Start shopping</Button>}>
                        When you place an order, you can follow it here.
                    </EmptyState>
                ) : (
                    <div className="overflow-x-auto">
                        <table className="data-table">
                            <thead>
                                <tr><th>Order</th><th>Items</th><th>Date</th><th>Status</th><th className="text-right">Total</th></tr>
                            </thead>
                            <tbody>
                                {state.orders.slice(0, 5).map((order) => (
                                    <tr key={order.id}>
                                        <td className="font-mono text-[13px]">{shortId(order.id)}</td>
                                        <td className="max-w-[16rem] truncate text-muted">
                                            {(order.items || []).map((i) => i.product?.name).filter(Boolean).join(', ') || '—'}
                                        </td>
                                        <td className="whitespace-nowrap text-muted">{formatDate(order.created_at)}</td>
                                        <td><StatusBadge status={order.status} /></td>
                                        <td className="text-right font-medium tabular">{formatNaira(order.total_amount)}</td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                )}
            </Card>

            {verified === 0 && (
                <Card className="flex flex-col items-start justify-between gap-4 p-5 sm:flex-row sm:items-center">
                    <div>
                        <p className="font-medium">Need a prescription medicine?</p>
                        <p className="text-sm text-muted">Upload your prescription now so it’s verified before you check out.</p>
                    </div>
                    <Button variant="secondary" to="/customer/prescriptions"><Upload /> Upload prescription</Button>
                </Card>
            )}
        </div>
    );
};

export default CustomerDashboard;
