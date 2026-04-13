import { useState, useEffect, useCallback } from 'react';
import { Package, Search, Filter, Plus, ArrowUpDown, Tag, Loader2, Edit, Trash, AlertCircle } from 'lucide-react';
import { supabase } from '../../lib/supabase';
import { useAuth } from '../../context/AuthContext';

const Inventory = () => {
    const { profile } = useAuth();
    const [items, setItems] = useState([]);
    const [loading, setLoading] = useState(true);
    const [filter, setFilter] = useState('');
    const [isFormOpen, setIsFormOpen] = useState(false);
    const [actionLoading, setActionLoading] = useState(false);
    const [newItem, setNewItem] = useState({ name: '', generic_name: '', category: '', stock: '', price: '', dosage_form: '', strength: '' });

    const fetchInventory = useCallback(async () => {
        try {
            setLoading(true);
            const { data, error } = await supabase
                .from('pharmacy_inventory')
                .select(`
                    *,
                    product:products(*)
                `)
                .eq('pharmacy_id', profile.id);

            if (error) throw error;
            setItems(data || []);
        } catch (error) {
            console.error('Error fetching inventory:', error);
        } finally {
            setLoading(false);
        }
    }, [profile]);

    useEffect(() => {
        if (profile?.id) {
            fetchInventory();
        }
    }, [profile, fetchInventory]);

    const handleAddItem = async (e) => {
        e.preventDefault();
        setActionLoading(true);
        try {
            const normalizedName = newItem.name.trim();
            const normalizedGenericName = newItem.generic_name.trim() || null;
            const normalizedCategory = newItem.category.trim();
            const normalizedDosageForm = newItem.dosage_form.trim() || null;
            const normalizedStrength = newItem.strength.trim() || null;

            const { data: existingProduct, error: existingProductError } = await supabase
                .from('products')
                .select('*')
                .ilike('name', normalizedName)
                .maybeSingle();

            if (existingProductError) throw existingProductError;

            let product = existingProduct;

            if (product) {
                const catalogMismatch =
                    (product.generic_name || null) !== normalizedGenericName ||
                    (product.category || null) !== normalizedCategory ||
                    (product.dosage_form || null) !== normalizedDosageForm ||
                    (product.strength || null) !== normalizedStrength;

                if (catalogMismatch) {
                    throw new Error(`"${normalizedName}" already exists in the global catalog with different canonical details. Edit the product record directly instead of overwriting it from inventory.`);
                }
            } else {
                const { data: insertedProduct, error: insertProductError } = await supabase
                .from('products')
                .insert([{
                    name: normalizedName,
                    generic_name: normalizedGenericName,
                    category: normalizedCategory,
                    dosage_form: normalizedDosageForm,
                    strength: normalizedStrength
                }])
                .select()
                .single();

                if (insertProductError) throw insertProductError;
                product = insertedProduct;
            }

            // 2. Add to pharmacy inventory
            const { error: iError } = await supabase
                .from('pharmacy_inventory')
                .insert([{
                    pharmacy_id: profile.id,
                    product_id: product.id,
                    stock_level: parseInt(newItem.stock, 10),
                    price: parseFloat(newItem.price)
                }]);

            if (iError) throw iError;

            await fetchInventory();
            setIsFormOpen(false);
            setNewItem({ name: '', generic_name: '', category: '', stock: '', price: '', dosage_form: '', strength: '' });
        } catch (error) {
            console.error('Error adding item:', error);
            alert(error.message);
        } finally {
            setActionLoading(false);
        }
    };

    const handleDelete = async (id) => {
        if (!confirm('Are you sure you want to remove this item from your inventory?')) return;
        try {
            const { error } = await supabase
                .from('pharmacy_inventory')
                .delete()
                .eq('id', id);
            if (error) throw error;
            setItems(items.filter(item => item.id !== id));
        } catch (error) {
            console.error('Error deleting item:', error);
        }
    };

    const filteredItems = items.filter(item =>
        item.product.name.toLowerCase().includes(filter.toLowerCase()) ||
        item.product.category.toLowerCase().includes(filter.toLowerCase())
    );

    if (loading) return <div className="flex items-center justify-center h-64"><Loader2 className="animate-spin text-primary" size={40} /></div>;

    return (
        <div className="space-y-6">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                <div>
                    <h2 className="text-xl font-bold text-gray-800">Inventory Management</h2>
                    <p className="text-gray-500 text-sm">Manage products for your pharmacy</p>
                </div>
                <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 w-full md:w-auto">
                    <div className="relative group">
                        <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" size={18} />
                        <input
                            type="text"
                            placeholder="Search inventory..."
                            value={filter}
                            onChange={(e) => setFilter(e.target.value)}
                            className="pl-10 pr-4 py-2.5 bg-white border border-gray-200 focus:border-primary rounded-xl outline-none w-full md:w-64"
                        />
                    </div>
                    <button
                        onClick={() => setIsFormOpen(true)}
                        className="btn btn-primary flex items-center gap-2 rounded-xl py-2.5"
                    >
                        <Plus size={20} />
                        <span>Add Item</span>
                    </button>
                </div>
            </div>

            <div className="glass-card overflow-hidden">
                <div className="overflow-x-auto">
                    <table className="w-full text-left">
                        <thead>
                            <tr className="bg-gray-50/50 border-b border-gray-100">
                                <th className="px-6 py-4 text-xs font-bold text-gray-500 uppercase">Product</th>
                                <th className="px-6 py-4 text-xs font-bold text-gray-500 uppercase">Category</th>
                                <th className="px-6 py-4 text-xs font-bold text-gray-500 uppercase text-center">Stock</th>
                                <th className="px-6 py-4 text-xs font-bold text-gray-500 uppercase">Price</th>
                                <th className="px-6 py-4 text-right text-xs font-bold text-gray-500 uppercase">Actions</th>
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
                                                <h4 className="font-semibold text-gray-900">{item.product.name}</h4>
                                                <span className="text-[10px] text-gray-400 uppercase tracking-tighter">{item.product.strength} • {item.product.dosage_form}</span>
                                            </div>
                                        </div>
                                    </td>
                                    <td className="px-6 py-4">
                                        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-white border border-gray-100 text-gray-600 text-[10px] font-bold">
                                            <Tag size={12} /> {item.product.category}
                                        </span>
                                    </td>
                                    <td className="px-6 py-4 text-center">
                                        <div className="flex flex-col items-center">
                                            <span className={`font-mono font-bold ${item.stock_level < 50 ? 'text-red-500' : 'text-gray-700'}`}>{item.stock_level}</span>
                                            {item.stock_level < 50 && <span className="text-[8px] text-red-400 font-bold uppercase">Low Stock</span>}
                                        </div>
                                    </td>
                                    <td className="px-6 py-4">
                                        <span className="text-gray-900 font-black">₦{item.price.toLocaleString()}</span>
                                    </td>
                                    <td className="px-6 py-4 text-right">
                                        <button onClick={() => handleDelete(item.id)} className="p-2 text-gray-400 hover:text-red-500 transition-colors">
                                            <Trash size={16} />
                                        </button>
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            </div>

            {isFormOpen && (
                <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
                    <div className="absolute inset-0 bg-black/40 backdrop-blur-sm" onClick={() => setIsFormOpen(false)}></div>
                    <div className="bg-white rounded-[2rem] shadow-2xl w-full max-w-xl p-8 relative z-10 animate-in zoom-in-95 duration-200">
                        <h3 className="text-2xl font-bold text-gray-900 mb-6 flex items-center gap-2">
                            <Plus className="text-primary" /> Add New Product
                        </h3>
                        <form onSubmit={handleAddItem} className="space-y-4">
                            <div className="grid grid-cols-2 gap-4">
                                <div className="col-span-2">
                                    <label className="text-xs font-bold text-gray-400 uppercase ml-1">Product Name</label>
                                    <input type="text" required value={newItem.name} onChange={(e) => setNewItem({ ...newItem, name: e.target.value })} className="w-full px-4 py-3 rounded-xl bg-gray-50 border border-gray-200 focus:border-primary outline-none text-sm" placeholder="e.g. Panadol Extra" />
                                </div>
                                <div className="col-span-2">
                                    <label className="text-xs font-bold text-gray-400 uppercase ml-1">Generic Name</label>
                                    <input type="text" value={newItem.generic_name} onChange={(e) => setNewItem({ ...newItem, generic_name: e.target.value })} className="w-full px-4 py-3 rounded-xl bg-gray-50 border border-gray-200 focus:border-primary outline-none text-sm" placeholder="e.g. Paracetamol + Caffeine" />
                                </div>
                                <div>
                                    <label className="text-xs font-bold text-gray-400 uppercase ml-1">Category</label>
                                    <select required value={newItem.category} onChange={(e) => setNewItem({ ...newItem, category: e.target.value })} className="w-full px-4 py-3 rounded-xl bg-gray-50 border border-gray-200 focus:border-primary outline-none text-sm">
                                        <option value="">Select</option>
                                        <option value="Antimalarial">Antimalarial</option>
                                        <option value="Antibiotics">Antibiotics</option>
                                        <option value="Analgesics">Analgesics</option>
                                        <option value="Supplements">Supplements</option>
                                    </select>
                                </div>
                                <div>
                                    <label className="text-xs font-bold text-gray-400 uppercase ml-1">Dosage Form</label>
                                    <input type="text" placeholder="e.g. Tablet" value={newItem.dosage_form} onChange={(e) => setNewItem({ ...newItem, dosage_form: e.target.value })} className="w-full px-4 py-3 rounded-xl bg-gray-50 border border-gray-200 focus:border-primary outline-none text-sm" />
                                </div>
                                <div>
                                    <label className="text-xs font-bold text-gray-400 uppercase ml-1">Strength</label>
                                    <input type="text" placeholder="e.g. 500mg" value={newItem.strength} onChange={(e) => setNewItem({ ...newItem, strength: e.target.value })} className="w-full px-4 py-3 rounded-xl bg-gray-50 border border-gray-200 focus:border-primary outline-none text-sm" />
                                </div>
                                <div>
                                    <label className="text-xs font-bold text-gray-400 uppercase ml-1">Stock</label>
                                    <input type="number" required value={newItem.stock} onChange={(e) => setNewItem({ ...newItem, stock: e.target.value })} className="w-full px-4 py-3 rounded-xl bg-gray-50 border border-gray-200 focus:border-primary outline-none text-sm" placeholder="0" />
                                </div>
                                <div className="col-span-2">
                                    <label className="text-xs font-bold text-gray-400 uppercase ml-1">Unit Price (₦)</label>
                                    <input type="number" step="0.01" required value={newItem.price} onChange={(e) => setNewItem({ ...newItem, price: e.target.value })} className="w-full px-4 py-3 rounded-xl bg-gray-50 border border-gray-200 focus:border-primary outline-none text-lg font-bold" placeholder="0.00" />
                                </div>
                            </div>
                            <div className="flex gap-4 mt-8">
                                <button type="button" onClick={() => setIsFormOpen(false)} className="flex-1 py-4 text-gray-500 font-bold hover:bg-gray-50 rounded-2xl transition-all">Cancel</button>
                                <button type="submit" disabled={actionLoading} className="flex-1 py-4 bg-primary text-white font-bold rounded-2xl flex items-center justify-center gap-2 shadow-lg shadow-blue-200 disabled:opacity-50">
                                    {actionLoading ? <Loader2 className="animate-spin" size={20} /> : 'Save Product'}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}
        </div>
    );
};

export default Inventory;
