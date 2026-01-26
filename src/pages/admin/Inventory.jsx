import { useState } from 'react';
import { Package, Search, Filter, Plus, MoreHorizontal, Edit, Trash, ArrowUpDown, Tag } from 'lucide-react';

const Inventory = () => {
    const [items, setItems] = useState([
        { id: 1, name: 'Paracetamol 500mg', category: 'Analgesics', stock: 1200, price: 500, status: 'In Stock' },
        { id: 2, name: 'Amoxicillin 250mg', category: 'Antibiotics', stock: 45, price: 1200, status: 'Low Stock' },
        { id: 3, name: 'Vitamin C 1000mg', category: 'Supplements', stock: 850, price: 3500, status: 'In Stock' },
        { id: 4, name: 'Insulin Syringes', category: 'Medical Supplies', stock: 0, price: 5000, status: 'Out of Stock' },
        { id: 5, name: 'Ibuprofen 400mg', category: 'Analgesics', stock: 300, price: 800, status: 'In Stock' },
    ]);

    const [sortConfig, setSortConfig] = useState({ key: null, direction: 'ascending' });
    const [filter, setFilter] = useState('');
    const [isFormOpen, setIsFormOpen] = useState(false);
    const [newItem, setNewItem] = useState({ name: '', category: '', stock: '', price: '' });

    // Sorting Logic
    const sortedItems = [...items].sort((a, b) => {
        if (!sortConfig.key) return 0;
        if (a[sortConfig.key] < b[sortConfig.key]) {
            return sortConfig.direction === 'ascending' ? -1 : 1;
        }
        if (a[sortConfig.key] > b[sortConfig.key]) {
            return sortConfig.direction === 'ascending' ? 1 : -1;
        }
        return 0;
    });

    const requestSort = (key) => {
        let direction = 'ascending';
        if (sortConfig.key === key && sortConfig.direction === 'ascending') {
            direction = 'descending';
        }
        setSortConfig({ key, direction });
    };

    // Filtering
    const filteredItems = sortedItems.filter(item =>
        item.name.toLowerCase().includes(filter.toLowerCase()) ||
        item.category.toLowerCase().includes(filter.toLowerCase())
    );

    const handleDelete = (id) => {
        if (confirm('Are you sure you want to remove this item?')) {
            setItems(items.filter(item => item.id !== id));
        }
    };

    const handleAddItem = (e) => {
        e.preventDefault();
        const item = {
            id: items.length + 1,
            ...newItem,
            stock: parseInt(newItem.stock),
            price: parseInt(newItem.price),
            status: parseInt(newItem.stock) === 0 ? 'Out of Stock' : parseInt(newItem.stock) < 50 ? 'Low Stock' : 'In Stock'
        };
        setItems([item, ...items]);
        setIsFormOpen(false);
        setNewItem({ name: '', category: '', stock: '', price: '' });
    };

    return (
        <div className="space-y-6">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                <div>
                    <h2 className="text-xl font-bold text-gray-800">Inventory Management</h2>
                    <p className="text-gray-500 text-sm">Track stock levels and manage product listings</p>
                </div>
                <div className="flex items-center gap-3">
                    <div className="relative group">
                        <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 group-focus-within:text-primary transition-colors" size={18} />
                        <input
                            type="text"
                            placeholder="Search inventory..."
                            value={filter}
                            onChange={(e) => setFilter(e.target.value)}
                            className="pl-10 pr-4 py-2.5 bg-white border border-gray-200 focus:border-primary focus:ring-4 focus:ring-blue-500/10 rounded-xl outline-none transition-all w-full md:w-64"
                        />
                    </div>
                    <button className="p-2.5 bg-white border border-gray-200 text-gray-600 hover:text-primary hover:border-primary rounded-xl transition-all">
                        <Filter size={20} />
                    </button>
                    <button
                        onClick={() => setIsFormOpen(true)}
                        className="btn btn-primary shadow-lg shadow-blue-500/30 flex items-center gap-2 rounded-xl py-2.5"
                    >
                        <Plus size={20} />
                        <span className="hidden sm:inline">Add Item</span>
                    </button>
                </div>
            </div>

            {/* Inventory Table */}
            <div className="glass-card overflow-hidden">
                <div className="overflow-x-auto">
                    <table className="w-full text-left">
                        <thead>
                            <tr className="bg-gray-50/50 border-b border-gray-100">
                                <th onClick={() => requestSort('name')} className="px-6 py-4 cursor-pointer hover:bg-gray-100 transition-colors">
                                    <div className="flex items-center gap-2 text-xs font-bold text-gray-500 uppercase tracking-wider">
                                        Product Name <ArrowUpDown size={14} />
                                    </div>
                                </th>
                                <th onClick={() => requestSort('category')} className="px-6 py-4 cursor-pointer hover:bg-gray-100 transition-colors">
                                    <div className="flex items-center gap-2 text-xs font-bold text-gray-500 uppercase tracking-wider">
                                        Category <ArrowUpDown size={14} />
                                    </div>
                                </th>
                                <th onClick={() => requestSort('stock')} className="px-6 py-4 cursor-pointer hover:bg-gray-100 transition-colors">
                                    <div className="flex items-center gap-2 text-xs font-bold text-gray-500 uppercase tracking-wider">
                                        Stock Level <ArrowUpDown size={14} />
                                    </div>
                                </th>
                                <th onClick={() => requestSort('price')} className="px-6 py-4 cursor-pointer hover:bg-gray-100 transition-colors">
                                    <div className="flex items-center gap-2 text-xs font-bold text-gray-500 uppercase tracking-wider">
                                        Unit Price <ArrowUpDown size={14} />
                                    </div>
                                </th>
                                <th className="px-6 py-4 text-xs font-bold text-gray-500 uppercase tracking-wider">Status</th>
                                <th className="px-6 py-4 text-right text-xs font-bold text-gray-500 uppercase tracking-wider">Actions</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-gray-100">
                            {filteredItems.map((item) => (
                                <tr key={item.id} className="hover:bg-blue-50/30 transition-colors group">
                                    <td className="px-6 py-4">
                                        <div className="flex items-center gap-3">
                                            <div className="w-10 h-10 rounded-lg bg-gray-100 flex items-center justify-center text-gray-400">
                                                <Package size={20} />
                                            </div>
                                            <div>
                                                <h4 className="font-semibold text-gray-900">{item.name}</h4>
                                                <span className="text-xs text-gray-500">ID: #{item.id.toString().padStart(4, '0')}</span>
                                            </div>
                                        </div>
                                    </td>
                                    <td className="px-6 py-4">
                                        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-gray-50 text-gray-600 text-xs font-medium border border-gray-100">
                                            <Tag size={12} />
                                            {item.category}
                                        </span>
                                    </td>
                                    <td className="px-6 py-4">
                                        <span className="font-mono text-gray-700 font-medium">{item.stock}</span>
                                    </td>
                                    <td className="px-6 py-4">
                                        <span className="text-gray-900 font-semibold">₦{item.price.toLocaleString()}</span>
                                    </td>
                                    <td className="px-6 py-4">
                                        <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-bold capitalize 
                                            ${item.status === 'In Stock' ? 'bg-green-100 text-green-700' :
                                                item.status === 'Low Stock' ? 'bg-yellow-100 text-yellow-700' :
                                                    'bg-red-100 text-red-700'}`}>
                                            <span className={`w-1.5 h-1.5 rounded-full mr-1.5 
                                                ${item.status === 'In Stock' ? 'bg-green-600' :
                                                    item.status === 'Low Stock' ? 'bg-yellow-600' :
                                                        'bg-red-600'}`}></span>
                                            {item.status}
                                        </span>
                                    </td>
                                    <td className="px-6 py-4 text-right">
                                        <div className="flex items-center justify-end gap-2 opacity-0 group-hover:opacity-100 transition-opacity">
                                            <button className="p-2 text-gray-400 hover:text-primary hover:bg-blue-50 rounded-lg transition-colors" title="Edit">
                                                <Edit size={16} />
                                            </button>
                                            <button onClick={() => handleDelete(item.id)} className="p-2 text-gray-400 hover:text-red-500 hover:bg-red-50 rounded-lg transition-colors" title="Delete">
                                                <Trash size={16} />
                                            </button>
                                        </div>
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            </div>

            {/* Add Item Modal - Simplified for demo */}
            {isFormOpen && (
                <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
                    <div className="absolute inset-0 bg-black/20 backdrop-blur-sm" onClick={() => setIsFormOpen(false)}></div>
                    <div className="bg-white rounded-2xl shadow-2xl w-full max-w-lg p-8 relative z-10 animate-fade-in">
                        <h3 className="text-2xl font-bold text-gray-900 mb-6">Add Inventory Item</h3>
                        <form onSubmit={handleAddItem} className="space-y-4">
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                <div className="col-span-2">
                                    <label className="block text-sm font-semibold text-gray-700 mb-1">Product Name</label>
                                    <input
                                        type="text" required
                                        value={newItem.name}
                                        onChange={(e) => setNewItem({ ...newItem, name: e.target.value })}
                                        className="w-full px-4 py-3 rounded-xl bg-gray-50 border border-gray-200 focus:border-primary focus:ring-2 focus:ring-blue-100 outline-none"
                                        placeholder="e.g. Paracetamol"
                                    />
                                </div>
                                <div className="col-span-2">
                                    <label className="block text-sm font-semibold text-gray-700 mb-1">Category</label>
                                    <select
                                        value={newItem.category}
                                        onChange={(e) => setNewItem({ ...newItem, category: e.target.value })}
                                        className="w-full px-4 py-3 rounded-xl bg-gray-50 border border-gray-200 focus:border-primary outline-none"
                                    >
                                        <option value="">Select Category</option>
                                        <option value="Analgesics">Analgesics</option>
                                        <option value="Antibiotics">Antibiotics</option>
                                        <option value="Supplements">Supplements</option>
                                        <option value="Medical Supplies">Medical Supplies</option>
                                    </select>
                                </div>
                                <div>
                                    <label className="block text-sm font-semibold text-gray-700 mb-1">Stock Quantity</label>
                                    <input
                                        type="number" required
                                        value={newItem.stock}
                                        onChange={(e) => setNewItem({ ...newItem, stock: e.target.value })}
                                        className="w-full px-4 py-3 rounded-xl bg-gray-50 border border-gray-200 focus:border-primary outline-none"
                                        placeholder="0"
                                    />
                                </div>
                                <div>
                                    <label className="block text-sm font-semibold text-gray-700 mb-1">Price (₦)</label>
                                    <input
                                        type="number" required
                                        value={newItem.price}
                                        onChange={(e) => setNewItem({ ...newItem, price: e.target.value })}
                                        className="w-full px-4 py-3 rounded-xl bg-gray-50 border border-gray-200 focus:border-primary outline-none"
                                        placeholder="0.00"
                                    />
                                </div>
                            </div>
                            <div className="flex gap-4 mt-8">
                                <button type="button" onClick={() => setIsFormOpen(false)} className="flex-1 py-3 text-gray-600 font-semibold hover:bg-gray-100 rounded-xl transition-colors">Cancel</button>
                                <button type="submit" className="flex-1 py-3 bg-primary text-white font-semibold rounded-xl hover:bg-blue-600 shadow-lg shadow-blue-500/30 transition-all">Add Product</button>
                            </div>
                        </form>
                    </div>
                </div>
            )}
        </div>
    );
};

export default Inventory;
