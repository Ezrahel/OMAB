import { TrendingUp, Users, AlertTriangle, Clock, ShieldAlert } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';

const PharmacyDashboard = () => {
    const { profile } = useAuth();
    const isPending = profile?.status === 'pending';
    const isRejected = profile?.status === 'rejected';

    if (isRejected) {
        return (
            <div className="flex items-center justify-center min-h-[60vh]">
                <div className="glass-card p-12 max-w-lg text-center">
                    <div className="w-20 h-20 bg-red-100 text-red-600 rounded-full flex items-center justify-center mx-auto mb-6">
                        <ShieldAlert size={40} />
                    </div>
                    <h2 className="text-2xl font-bold text-gray-900 mb-4">Application Rejected</h2>
                    <p className="text-gray-600 mb-6">
                        Unfortunately, your pharmacy application was not approved at this time. This could be due to invalid documentation or license verification issues.
                    </p>
                    <button className="btn btn-primary px-8">Contact Support</button>
                </div>
            </div>
        );
    }

    return (
        <div className="space-y-6">
            {isPending && (
                <div className="bg-gradient-to-r from-amber-500 to-orange-600 rounded-3xl p-6 text-white shadow-lg shadow-orange-200 animate-in slide-in-from-top-4 duration-500">
                    <div className="flex flex-col md:flex-row items-center gap-6">
                        <div className="w-16 h-16 bg-white/20 backdrop-blur-md rounded-2xl flex items-center justify-center shrink-0">
                            <Clock size={32} className="animate-pulse" />
                        </div>
                        <div className="flex-1 text-center md:text-left">
                            <h3 className="text-xl font-bold mb-1">Account Under Review</h3>
                            <p className="text-white/80 text-sm">
                                Your registration is currently being verified by OMAB compliance. Some features will be limited until approval. This usually takes 24-48 hours.
                            </p>
                        </div>
                        <div className="shrink-0 flex gap-3">
                            <div className="px-4 py-2 bg-white/10 backdrop-blur-md rounded-xl text-xs font-bold border border-white/20 italic">
                                STATUS: PENDING
                            </div>
                        </div>
                    </div>
                </div>
            )}

            {/* Metrics Row */}
            <div className={`grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-6 ${isPending ? 'opacity-60 grayscale' : ''}`}>
                <div className="glass-card p-6">
                    <div className="flex justify-between items-start mb-4">
                        <div>
                            <p className="text-gray-500 text-sm">Total Sales</p>
                            <h3 className="text-2xl font-bold">₦1.2M</h3>
                        </div>
                        <div className="p-2 bg-blue-50 text-primary rounded-lg">
                            <TrendingUp size={20} />
                        </div>
                    </div>
                    <p className="text-green-500 text-sm font-medium">+12% from last month</p>
                </div>

                <div className="glass-card p-6">
                    <div className="flex justify-between items-start mb-4">
                        <div>
                            <p className="text-gray-500 text-sm">New Orders</p>
                            <h3 className="text-2xl font-bold">45</h3>
                        </div>
                        <div className="p-2 bg-purple-50 text-purple-600 rounded-lg">
                            <Users size={20} />
                        </div>
                    </div>
                    <p className="text-gray-400 text-sm">15 awaiting processing</p>
                </div>

                <div className="glass-card p-6">
                    <div className="flex justify-between items-start mb-4">
                        <div>
                            <p className="text-gray-500 text-sm">Low Stock</p>
                            <h3 className="text-2xl font-bold">8</h3>
                        </div>
                        <div className="p-2 bg-red-50 text-red-600 rounded-lg">
                            <AlertTriangle size={20} />
                        </div>
                    </div>
                    <p className="text-red-500 text-sm font-medium">Restock needed</p>
                </div>
            </div>

            {/* Inventory Snapshot */}
            <div className="grid md:grid-cols-2 gap-6">
                <div className="glass-card p-6">
                    <h3 className="text-lg font-bold mb-4">Top Selling Products</h3>
                    <div className="space-y-4">
                        {[1, 2, 3].map(i => (
                            <div key={i} className="flex items-center justify-between p-3 bg-white/40 rounded-lg">
                                <div className="flex items-center gap-3">
                                    <div className="w-10 h-10 bg-gray-200 rounded-md"></div>
                                    <div>
                                        <p className="font-semibold text-sm">Emzor Paracetamol</p>
                                        <p className="text-xs text-gray-500">500mg • 100 units sold</p>
                                    </div>
                                </div>
                                <span className="font-bold text-gray-700">₦15,000</span>
                            </div>
                        ))}
                    </div>
                </div>

                <div className="glass-card p-6">
                    <h3 className="text-lg font-bold mb-4">Recent Notifications</h3>
                    <div className="space-y-4">
                        <div className="flex gap-3 text-sm">
                            <div className="w-2 h-2 rounded-full bg-blue-500 mt-2"></div>
                            <p className="text-gray-600">Order #392 has been delivered successfully.</p>
                        </div>
                        <div className="flex gap-3 text-sm">
                            <div className="w-2 h-2 rounded-full bg-red-500 mt-2"></div>
                            <p className="text-gray-600">Malaria test kit stock is running low (5 items left).</p>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
};

export default PharmacyDashboard;
