import { Package, Clock, AlertCircle } from 'lucide-react';

const CustomerDashboard = () => {
    return (
        <div className="space-y-6">
            {/* Stats Row */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                <div className="glass-card p-6 flex items-center gap-4">
                    <div className="w-12 h-12 rounded-full bg-blue-100 flex items-center justify-center text-primary">
                        <Package size={24} />
                    </div>
                    <div>
                        <p className="text-gray-500 text-sm">Active Orders</p>
                        <h3 className="text-2xl font-bold">2</h3>
                    </div>
                </div>
                <div className="glass-card p-6 flex items-center gap-4">
                    <div className="w-12 h-12 rounded-full bg-green-100 flex items-center justify-center text-green-600">
                        <Clock size={24} />
                    </div>
                    <div>
                        <p className="text-gray-500 text-sm">Pending Refills</p>
                        <h3 className="text-2xl font-bold">1</h3>
                    </div>
                </div>
                <div className="glass-card p-6 flex items-center gap-4">
                    <div className="w-12 h-12 rounded-full bg-orange-100 flex items-center justify-center text-orange-600">
                        <AlertCircle size={24} />
                    </div>
                    <div>
                        <p className="text-gray-500 text-sm">Action Needed</p>
                        <h3 className="text-2xl font-bold">0</h3>
                    </div>
                </div>
            </div>

            {/* Recent Activity */}
            <div className="glass-card p-6">
                <h3 className="text-lg font-bold mb-4">Recent Orders</h3>
                <div className="overflow-x-auto">
                    <table className="w-full text-left">
                        <thead>
                            <tr className="border-b border-gray-200">
                                <th className="pb-3 text-gray-500 font-medium">Order ID</th>
                                <th className="pb-3 text-gray-500 font-medium">Items</th>
                                <th className="pb-3 text-gray-500 font-medium">Date</th>
                                <th className="pb-3 text-gray-500 font-medium">Status</th>
                                <th className="pb-3 text-gray-500 font-medium">Amount</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-gray-100">
                            <tr>
                                <td className="py-4 font-medium">#ORD-2938</td>
                                <td className="py-4">Panadol Extra, Vitamin C</td>
                                <td className="py-4 text-gray-500">Oct 24, 2024</td>
                                <td className="py-4"><span className="px-2 py-1 bg-green-100 text-green-700 rounded-full text-xs font-bold">Delivered</span></td>
                                <td className="py-4">₦4,500</td>
                            </tr>
                            <tr>
                                <td className="py-4 font-medium">#ORD-2939</td>
                                <td className="py-4">Amoxicillin 500mg</td>
                                <td className="py-4 text-gray-500">Oct 26, 2024</td>
                                <td className="py-4"><span className="px-2 py-1 bg-yellow-100 text-yellow-700 rounded-full text-xs font-bold">Processing</span></td>
                                <td className="py-4">₦2,100</td>
                            </tr>
                        </tbody>
                    </table>
                </div>
            </div>
        </div>
    );
};

export default CustomerDashboard;
