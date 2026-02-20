import {
    Users,
    ShoppingCart,
    TrendingUp,
    Activity,
    ArrowUpRight,
    ArrowDownRight,
    Loader2
} from 'lucide-react';
import {
    AreaChart,
    Area,
    XAxis,
    YAxis,
    CartesianGrid,
    Tooltip,
    ResponsiveContainer,
    BarChart,
    Bar
} from 'recharts';
import { useState, useEffect } from 'react';
import { supabase } from '../../lib/supabase';

const AdminDashboard = () => {
    const [stats, setStats] = useState({
        revenue: 0,
        users: 0,
        orders: 0,
        pharmacies: 0
    });
    const [recentActivity, setRecentActivity] = useState([]);
    const [loading, setLoading] = useState(true);

    // Mock Data for Charts (keeping mock for charts to ensure visual appeal without complex backend aggregation)
    const revenueData = [
        { name: 'Jan', value: 4000 },
        { name: 'Feb', value: 3000 },
        { name: 'Mar', value: 2000 },
        { name: 'Apr', value: 2780 },
        { name: 'May', value: 1890 },
        { name: 'Jun', value: 2390 },
        { name: 'Jul', value: 3490 },
    ];

    const userGrowthData = [
        { name: 'Mon', customers: 20, pharmacies: 5 },
        { name: 'Tue', customers: 30, pharmacies: 3 },
        { name: 'Wed', customers: 45, pharmacies: 8 },
        { name: 'Thu', customers: 50, pharmacies: 4 },
        { name: 'Fri', customers: 70, pharmacies: 10 },
        { name: 'Sat', customers: 90, pharmacies: 2 },
        { name: 'Sun', customers: 60, pharmacies: 1 },
    ];

    useEffect(() => {
        fetchDashboardData();
    }, []);

    const fetchDashboardData = async () => {
        try {
            setLoading(true);

            // 1. Revenue & Orders
            const { data: orders, error: ordersError } = await supabase
                .from('orders')
                .select('total_amount, created_at, status, customer:profiles(full_name)')
                .order('created_at', { ascending: false });

            if (ordersError) throw ordersError;

            const totalRevenue = orders?.reduce((acc, order) => acc + (parseFloat(order.total_amount) || 0), 0) || 0;
            const totalOrders = orders?.length || 0;

            // 2. Users (Customers)
            const { count: userCount, error: userError } = await supabase
                .from('profiles')
                .select('*', { count: 'exact', head: true })
                .eq('role', 'customer');

            if (userError) throw userError;

            // 3. Pharmacies
            const { count: pharmacyCount, error: pharmacyError } = await supabase
                .from('pharmacies')
                .select('*', { count: 'exact', head: true })
                .eq('status', 'approved');

            if (pharmacyError) throw pharmacyError;

            setStats({
                revenue: totalRevenue,
                users: userCount || 0,
                orders: totalOrders,
                pharmacies: pharmacyCount || 0
            });

            // Recent Activity from orders
            const activities = orders?.slice(0, 5).map(order => ({
                id: order.id,
                user: order.customer?.full_name?.split(' ').map(n => n[0]).join('') || '?',
                message: `New order placed worth ₦${order.total_amount}`,
                time: new Date(order.created_at).toLocaleDateString()
            })) || [];

            setRecentActivity(activities);

        } catch (error) {
            console.error('Error fetching dashboard data:', error);
        } finally {
            setLoading(false);
        }
    };

    // eslint-disable-next-line no-unused-vars
    const StatCard = ({ title, value, trend, trendValue, icon: IconComponent, color }) => (
        <div className="glass-card p-6 relative overflow-hidden group">
            <div className={`absolute top-0 right-0 p-4 opacity-10 group-hover:opacity-20 transition-opacity ${color}`}>
                <IconComponent size={64} />
            </div>

            <div className="relative z-10">
                <div className={`w-12 h-12 rounded-xl flex items-center justify-center mb-4 ${color} bg-opacity-10 text-current`}>
                    <IconComponent size={24} className={color.replace('bg-', 'text-')} />
                </div>
                <p className="text-gray-500 font-medium text-sm">{title}</p>
                <h3 className="text-3xl font-bold text-gray-800 mt-1">{value}</h3>

                <div className="flex items-center gap-1 mt-3">
                    <span className={`flex items-center text-xs font-bold px-2 py-1 rounded-full ${trend === 'up' ? 'text-green-600 bg-green-50' : 'text-red-600 bg-red-50'}`}>
                        {trend === 'up' ? <ArrowUpRight size={14} className="mr-1" /> : <ArrowDownRight size={14} className="mr-1" />}
                        {trendValue}
                    </span>
                    <span className="text-gray-400 text-xs ml-1">vs last month</span>
                </div>
            </div>
        </div>
    );

    return (
        <div className="space-y-6">
            {/* Stats Grid */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-6">
                <StatCard
                    title="Total Revenue"
                    value={`₦${stats.revenue.toLocaleString()}`}
                    trend="up"
                    trendValue="12.5%"
                    icon={TrendingUp}
                    color="bg-blue-500"
                />
                <StatCard
                    title="Active Users"
                    value={stats.users}
                    trend="up"
                    trendValue="5.2%"
                    icon={Users}
                    color="bg-purple-500"
                />
                <StatCard
                    title="Total Orders"
                    value={stats.orders}
                    trend="down"
                    trendValue="2.1%"
                    icon={ShoppingCart}
                    color="bg-orange-500"
                />
                <StatCard
                    title="Active Pharmacies"
                    value={stats.pharmacies}
                    trend="up"
                    trendValue="8.4%"
                    icon={Activity}
                    color="bg-green-500"
                />
            </div>

            {/* Charts Section */}
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 sm:gap-6">
                {/* Revenue Chart */}
                <div className="glass-card p-6 lg:col-span-2">
                    <div className="flex justify-between items-center mb-6">
                        <h3 className="text-xl font-bold text-gray-800">Revenue Overview</h3>
                        <select className="bg-gray-50 border-none text-sm font-medium text-gray-500 rounded-lg p-2 outline-none cursor-pointer hover:bg-gray-100 transition-colors">
                            <option>Last 7 Days</option>
                            <option>Last Month</option>
                            <option>Last Year</option>
                        </select>
                    </div>
                    <div className="h-[300px] w-full">
                        <ResponsiveContainer width="100%" height="100%">
                            <AreaChart data={revenueData}>
                                <defs>
                                    <linearGradient id="colorRevenue" x1="0" y1="0" x2="0" y2="1">
                                        <stop offset="5%" stopColor="#4DA6FF" stopOpacity={0.3} />
                                        <stop offset="95%" stopColor="#4DA6FF" stopOpacity={0} />
                                    </linearGradient>
                                </defs>
                                <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" vertical={false} />
                                <XAxis dataKey="name" axisLine={false} tickLine={false} tick={{ fill: '#9CA3AF', fontSize: 12 }} dy={10} />
                                <YAxis axisLine={false} tickLine={false} tick={{ fill: '#9CA3AF', fontSize: 12 }} />
                                <Tooltip
                                    contentStyle={{ borderRadius: '12px', border: 'none', boxShadow: '0 4px 20px rgba(0,0,0,0.1)' }}
                                    cursor={{ stroke: '#4DA6FF', strokeWidth: 1, strokeDasharray: '5 5' }}
                                />
                                <Area type="monotone" dataKey="value" stroke="#4DA6FF" strokeWidth={3} fillOpacity={1} fill="url(#colorRevenue)" />
                            </AreaChart>
                        </ResponsiveContainer>
                    </div>
                </div>

                {/* User Growth Chart */}
                <div className="glass-card p-6">
                    <h3 className="text-xl font-bold text-gray-800 mb-6">User Acquisition</h3>
                    <div className="h-[300px] w-full">
                        <ResponsiveContainer width="100%" height="100%">
                            <BarChart data={userGrowthData}>
                                <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" vertical={false} />
                                <XAxis dataKey="name" axisLine={false} tickLine={false} tick={{ fill: '#9CA3AF', fontSize: 10 }} dy={10} />
                                <Tooltip
                                    contentStyle={{ borderRadius: '12px', border: 'none', boxShadow: '0 4px 20px rgba(0,0,0,0.1)' }}
                                    cursor={{ fill: 'transparent' }}
                                />
                                <Bar dataKey="customers" fill="#4DA6FF" radius={[4, 4, 0, 0]} stackId="a" />
                                <Bar dataKey="pharmacies" fill="#A855F7" radius={[4, 4, 0, 0]} stackId="a" />
                            </BarChart>
                        </ResponsiveContainer>
                    </div>
                    <div className="flex justify-center gap-4 mt-4">
                        <div className="flex items-center gap-2 text-xs text-gray-500">
                            <span className="w-3 h-3 rounded-full bg-blue-400"></span> Customers
                        </div>
                        <div className="flex items-center gap-2 text-xs text-gray-500">
                            <span className="w-3 h-3 rounded-full bg-purple-500"></span> Pharmacies
                        </div>
                    </div>
                </div>
            </div>

            {/* Recent Activity */}
            <div className="glass-card p-6">
                <h3 className="text-xl font-bold text-gray-800 mb-6">Recent System Activity (Orders)</h3>
                <div className="space-y-6">
                    {loading ? <Loader2 className="animate-spin" /> : recentActivity.length === 0 ? <p className="text-gray-400">No recent activity</p> : recentActivity.map((item, index) => (
                        <div key={index} className="flex gap-4 items-start pb-6 border-b border-gray-100 last:border-0 last:pb-0">
                            <div className="min-w-[40px] h-10 rounded-full bg-blue-50 flex items-center justify-center text-primary font-bold">
                                {item.user}
                            </div>
                            <div>
                                <p className="text-gray-800 font-medium text-sm">
                                    {item.message}
                                </p>
                                <span className="text-xs text-gray-400 block mt-1">{item.time}</span>
                            </div>
                        </div>
                    ))}
                </div>
            </div>
        </div>
    );
};

export default AdminDashboard;
