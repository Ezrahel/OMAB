import { useState } from 'react';
import { Users, Plus, MoreVertical, Edit2, Trash2, Check, X, Shield } from 'lucide-react';

const Roles = () => {
    // Mock Data
    const [roles, setRoles] = useState([
        { id: 1, name: 'Super Admin', users: 3, permissions: ['All Access'], status: 'active' },
        { id: 2, name: 'Pharmacy Manager', users: 45, permissions: ['Manage Inventory', 'View Orders'], status: 'active' },
        { id: 3, name: 'Customer Support', users: 12, permissions: ['View Users', 'Manage Tickets'], status: 'active' },
        { id: 4, name: 'Analyst', users: 5, permissions: ['View Analytics'], status: 'inactive' },
    ]);

    const [isModalOpen, setIsModalOpen] = useState(false);
    const [newRole, setNewRole] = useState({ name: '', permissions: [] });

    // Mock Permission List
    const availablePermissions = [
        'All Access', 'Manage Users', 'Approve Pharmacies', 'Manage Inventory', 'View Analytics', 'System Settings', 'View Orders'
    ];

    const togglePermission = (perm) => {
        if (newRole.permissions.includes(perm)) {
            setNewRole({ ...newRole, permissions: newRole.permissions.filter(p => p !== perm) });
        } else {
            setNewRole({ ...newRole, permissions: [...newRole.permissions, perm] });
        }
    };

    const handleCreateRole = (e) => {
        e.preventDefault();
        const id = roles.length + 1;
        setRoles([...roles, { ...newRole, id, users: 0, status: 'active' }]);
        setNewRole({ name: '', permissions: [] });
        setIsModalOpen(false);
    };

    const handleDelete = (id) => {
        if (confirm('Are you sure you want to delete this role?')) {
            setRoles(roles.filter(r => r.id !== id));
        }
    };

    return (
        <div className="space-y-6">
            <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
                <div>
                    <h2 className="text-lg sm:text-xl font-bold text-gray-800">Role Management</h2>
                    <p className="text-gray-500 text-sm">Define user roles and assign permissions</p>
                </div>
                <button
                    onClick={() => setIsModalOpen(true)}
                    className="btn btn-primary shadow-lg shadow-blue-500/30 flex items-center gap-2 rounded-xl w-full sm:w-auto justify-center"
                >
                    <Plus size={20} />
                    <span>Create Role</span>
                </button>
            </div>

            {/* Roles Table */}
            <div className="glass-card overflow-hidden">
                <div className="overflow-x-auto">
                    <table className="w-full text-left">
                        <thead>
                            <tr className="border-b border-gray-100 bg-gray-50/50">
                                <th className="px-6 py-4 text-xs font-bold text-gray-500 uppercase tracking-wider">Role Name</th>
                                <th className="px-6 py-4 text-xs font-bold text-gray-500 uppercase tracking-wider">Active Users</th>
                                <th className="px-6 py-4 text-xs font-bold text-gray-500 uppercase tracking-wider">Permissions</th>
                                <th className="px-6 py-4 text-xs font-bold text-gray-500 uppercase tracking-wider">Status</th>
                                <th className="px-6 py-4 text-right text-xs font-bold text-gray-500 uppercase tracking-wider">Actions</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-gray-100">
                            {roles.map((role) => (
                                <tr key={role.id} className="hover:bg-blue-50/30 transition-colors group">
                                    <td className="px-6 py-4">
                                        <div className="flex items-center gap-3">
                                            <div className="w-10 h-10 rounded-lg bg-blue-100 flex items-center justify-center text-primary">
                                                <Shield size={20} />
                                            </div>
                                            <span className="font-semibold text-gray-900">{role.name}</span>
                                        </div>
                                    </td>
                                    <td className="px-6 py-4">
                                        <div className="flex -space-x-2">
                                            {[...Array(Math.min(role.users, 4))].map((_, i) => (
                                                <div key={i} className="w-8 h-8 rounded-full border-2 border-white bg-gray-200 flex items-center justify-center text-xs font-bold text-gray-500">
                                                    U{i + 1}
                                                </div>
                                            ))}
                                            {role.users > 4 && (
                                                <div className="w-8 h-8 rounded-full border-2 border-white bg-gray-100 flex items-center justify-center text-xs font-bold text-gray-500">
                                                    +{role.users - 4}
                                                </div>
                                            )}
                                        </div>
                                    </td>
                                    <td className="px-6 py-4">
                                        <div className="flex flex-wrap gap-1">
                                            {role.permissions.map((perm, index) => (
                                                <span key={index} className="px-2 py-1 bg-gray-100 text-gray-600 rounded-md text-xs font-medium border border-gray-200">
                                                    {perm}
                                                </span>
                                            ))}
                                        </div>
                                    </td>
                                    <td className="px-6 py-4">
                                        <span className={`px-2 py-1 rounded-full text-xs font-bold capitalize ${role.status === 'active' ? 'bg-green-100 text-green-700' : 'bg-gray-100 text-gray-600'}`}>
                                            {role.status}
                                        </span>
                                    </td>
                                    <td className="px-6 py-4 text-right">
                                        <div className="flex items-center justify-end gap-2 opacity-100 sm:opacity-0 sm:group-hover:opacity-100 transition-opacity">
                                            <button className="p-2 text-gray-400 hover:text-primary hover:bg-blue-50 rounded-lg transition-colors">
                                                <Edit2 size={16} />
                                            </button>
                                            <button onClick={() => handleDelete(role.id)} className="p-2 text-gray-400 hover:text-red-500 hover:bg-red-50 rounded-lg transition-colors">
                                                <Trash2 size={16} />
                                            </button>
                                        </div>
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            </div>

            {/* Create Role Modal */}
            {isModalOpen && (
                <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
                    <div className="absolute inset-0 bg-black/20 backdrop-blur-sm" onClick={() => setIsModalOpen(false)}></div>
                    <div className="bg-white rounded-2xl shadow-2xl w-full max-w-md p-6 relative z-10 animate-fade-in">
                        <div className="flex justify-between items-center mb-6">
                            <h3 className="text-xl font-bold text-gray-900">Create New Role</h3>
                            <button onClick={() => setIsModalOpen(false)} className="text-gray-400 hover:text-gray-600">
                                <X size={24} />
                            </button>
                        </div>

                        <form onSubmit={handleCreateRole} className="space-y-4">
                            <div>
                                <label className="block text-sm font-semibold text-gray-700 mb-1">Role Name</label>
                                <input
                                    type="text"
                                    required
                                    value={newRole.name}
                                    onChange={(e) => setNewRole({ ...newRole, name: e.target.value })}
                                    className="w-full px-4 py-2 rounded-xl bg-gray-50 border border-gray-200 focus:border-primary focus:ring-2 focus:ring-blue-100 outline-none transition-all"
                                    placeholder="e.g. Marketing Manager"
                                />
                            </div>

                            <div>
                                <label className="block text-sm font-semibold text-gray-700 mb-2">Permissions</label>
                                <div className="space-y-2 max-h-48 overflow-y-auto pr-2 custom-scrollbar">
                                    {availablePermissions.map(perm => (
                                        <label key={perm} className="flex items-center gap-3 p-3 rounded-xl border border-gray-100 hover:bg-gray-50 cursor-pointer transition-colors">
                                            <div className={`w-5 h-5 rounded-md border flex items-center justify-center transition-colors ${newRole.permissions.includes(perm) ? 'bg-primary border-primary text-white' : 'border-gray-300 bg-white'}`}>
                                                {newRole.permissions.includes(perm) && <Check size={14} />}
                                            </div>
                                            <input
                                                type="checkbox"
                                                className="hidden"
                                                checked={newRole.permissions.includes(perm)}
                                                onChange={() => togglePermission(perm)}
                                            />
                                            <span className="text-sm text-gray-700 font-medium">{perm}</span>
                                        </label>
                                    ))}
                                </div>
                            </div>

                            <div className="flex gap-3 mt-6">
                                <button type="button" onClick={() => setIsModalOpen(false)} className="flex-1 py-3 text-gray-600 font-semibold hover:bg-gray-100 rounded-xl transition-colors">Cancel</button>
                                <button type="submit" className="flex-1 py-3 bg-primary text-white font-semibold rounded-xl hover:bg-blue-600 shadow-lg shadow-blue-500/30 transition-all">Create Role</button>
                            </div>
                        </form>
                    </div>
                </div>
            )}
        </div>
    );
};

export default Roles;
