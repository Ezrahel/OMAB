import { TrendingUp, Users, AlertTriangle } from 'lucide-react';

const PharmacyDashboard = () => {
    return (
        <div className="space-y-6">
            {/* Metrics Row */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-6">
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
