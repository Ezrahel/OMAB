import { useState, useEffect, useCallback } from 'react';
import { Package, Search, Tag, Loader2, Plus, Trash, AlertCircle, Info, ShieldCheck, AlertTriangle } from 'lucide-react';
import { supabase } from '../../lib/supabase';
import { useAuth } from '../../context/AuthContext';

const PharmacyInventory = () => {
    const { profile } = useAuth();
    const [items, setItems] = useState([]);
    const [loading, setLoading] = useState(true);
    const [filter, setFilter] = useState('');
    const [isFormOpen, setIsFormOpen] = useState(false);
    const [actionLoading, setActionLoading] = useState(false);
    const [newItem, setNewItem] = useState({
        name: '',
        generic_name: '',
        category: '',
        stock: '',
        price: '',
        dosage_form: '',
        strength: '',
        type: 'otc',
        target_age: 'All',
        indications: '', // Store as string in form, convert to array for DB
        is_bulk_available: false,
        bulk_price: '',
        bulk_min_quantity: '10'
    });

    const categories = ['Antimalarial', 'Antibiotics', 'Analgesics', 'Supplements', 'Pediatrics', 'Chronic Care', 'Diabetes', 'Hypertension', 'First Aid', 'Vitamins'];

    const isPending = profile?.status === 'pending';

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
            // Convert indications string to array
            const indicationsArray = newItem.indications 
                ? newItem.indications.split(',').map(s => s.trim()).filter(s => s !== '')
                : [];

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
                    (product.strength || null) !== normalizedStrength ||
                    (product.type || 'otc') !== newItem.type;

                if (catalogMismatch) {
                    throw new Error(`"${normalizedName}" already exists in the shared catalog with different canonical details. Ask an admin to review the catalog entry instead of overwriting it.`);
                }
            } else {
                const { data: insertedProduct, error: insertProductError } = await supabase
                .from('products')
                .insert([{
                    name: normalizedName,
                    generic_name: normalizedGenericName,
                    category: normalizedCategory,
                    dosage_form: normalizedDosageForm,
                    strength: normalizedStrength,
                    type: newItem.type,
                    target_age: newItem.target_age,
                    indications: indicationsArray,
                    is_bulk_available: newItem.is_bulk_available,
                    bulk_price: newItem.is_bulk_available ? parseFloat(newItem.bulk_price) : null,
                    bulk_min_quantity: newItem.is_bulk_available ? parseInt(newItem.bulk_min_quantity, 10) : null
                }])
                .select()
                .single();

                if (insertProductError) throw insertProductError;
                product = insertedProduct;
            }

            // 2. Add to pharmacy inventory
            const { error: iError } = await supabase
                .from('pharmacy_inventory')
                .upsert({
                    pharmacy_id: profile.id,
                    product_id: product.id,
                    stock_level: parseInt(newItem.stock, 10),
                    price: parseFloat(newItem.price),
                    is_available: true
                }, { onConflict: 'pharmacy_id, product_id' });

            if (iError) throw iError;

            await fetchInventory();
            setIsFormOpen(false);
            setNewItem({
                name: '', generic_name: '', category: '', stock: '', price: '',
                dosage_form: '', strength: '', type: 'otc', target_age: 'All', indications: '',
                is_bulk_available: false, bulk_price: '', bulk_min_quantity: '10'
            });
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
                    <p className="text-gray-500 text-sm">Manage products and stock levels for your pharmacy</p>
                </div>
                {!isPending && (
                    <div className="flex items-center gap-3">
                        <div className="relative group">
                            <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" size={18} />
                            <input
                                type="text"
                                placeholder="Search inventory..."
                                value={filter}
                                onChange={(e) => setFilter(e.target.value)}
                                className="pl-10 pr-4 py-2.5 bg-white border border-gray-200 focus:border-primary rounded-xl outline-none w-full md:w-64 shadow-sm"
                            />
                        </div>
                        <button
                            onClick={() => setIsFormOpen(true)}
                            className="btn btn-primary flex items-center gap-2 rounded-xl py-2.5 shadow-lg shadow-blue-500/20"
                        >
                            <Plus size={20} />
                            <span>Add Product</span>
                        </button>
                    </div>
                )}
            </div>

            {isPending ? (
                <div className="bg-amber-50 border border-amber-100/50 rounded-3xl p-12 text-center text-amber-900">
                    <AlertTriangle className="mx-auto mb-4 text-amber-500" size={48} />
                    <h3 className="text-xl font-bold mb-2">Inventory access disabled</h3>
                    <p className="max-w-md mx-auto text-sm opacity-80">
                        You can manage your inventory once your pharmacy license has been verified by the OMAB compliance team.
                    </p>
                </div>
            ) : (
                <div className="glass-card overflow-hidden border-none shadow-none">
                    {/* Desktop/Tablet Table View */}
                    <div className="hidden md:block overflow-x-auto">
                        <table className="w-full text-left">
                            <thead>
                                <tr className="bg-gray-50/50 border-b border-gray-100 text-gray-400">
                                    <th className="px-6 py-4 text-[10px] font-black uppercase tracking-widest">Product Details</th>
                                    <th className="px-6 py-4 text-[10px] font-black uppercase tracking-widest">Classification</th>
                                    <th className="px-6 py-4 text-[10px] font-black uppercase tracking-widest text-center">Stock Level</th>
                                    <th className="px-6 py-4 text-[10px] font-black uppercase tracking-widest">Pricing</th>
                                    <th className="px-6 py-4 text-right text-[10px] font-black uppercase tracking-widest">Actions</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-gray-100">
                                {filteredItems.length === 0 ? (
                                    <tr>
                                        <td colSpan="5" className="px-6 py-12 text-center text-gray-400 italic font-medium">No products in your inventory matches this search.</td>
                                    </tr>
                                ) : (
                                    filteredItems.map((item) => (
                                        <tr key={item.id} className="hover:bg-blue-50/30 transition-colors group">
                                            <td className="px-6 py-4">
                                                <div className="flex items-center gap-3">
                                                    <div className="w-10 h-10 rounded-lg bg-gray-100 flex items-center justify-center text-gray-400 group-hover:scale-110 group-hover:bg-primary group-hover:text-white transition-all duration-300">
                                                        <Package size={20} />
                                                    </div>
                                                    <div>
                                                        <h4 className="font-bold text-gray-900 leading-tight">{item.product.name}</h4>
                                                        <div className="flex items-center gap-2 mt-0.5">
                                                            <span className="text-[10px] text-gray-500 font-bold uppercase tracking-tighter bg-gray-50 px-1 rounded">{item.product.category}</span>
                                                            <span className="text-[10px] text-gray-400">{item.product.strength}</span>
                                                            {item.product.target_age && item.product.target_age !== 'All' && (
                                                                <span className="text-[9px] font-black text-primary uppercase bg-blue-50 px-1 rounded">{item.product.target_age}</span>
                                                            )}
                                                        </div>
                                                    </div>
                                                </div>
                                            </td>
                                            <td className="px-6 py-4">
                                                <div className="flex flex-col gap-1.5">
                                                    {item.product.type === 'pom' ? (
                                                        <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-lg bg-red-50 text-red-600 text-[10px] font-black border border-red-100 w-fit">
                                                            <AlertCircle size={10} strokeWidth={3} /> POM
                                                        </span>
                                                    ) : (
                                                        <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-lg bg-green-50 text-green-600 text-[10px] font-black border border-green-100 w-fit">
                                                            <ShieldCheck size={10} strokeWidth={3} /> OTC
                                                        </span>
                                                    )}
                                                </div>
                                            </td>
                                            <td className="px-6 py-4 text-center">
                                                <div className="flex flex-col items-center">
                                                    <span className={`text-sm font-black tracking-tight ${item.stock_level < 50 ? 'text-red-500' : 'text-gray-900'}`}>{item.stock_level}</span>
                                                    <div className="w-12 h-1 bg-gray-100 rounded-full mt-1 overflow-hidden">
                                                        <div
                                                            className={`h-full rounded-full transition-all duration-500 ${item.stock_level < 20 ? 'bg-red-500' : item.stock_level < 50 ? 'bg-amber-500' : 'bg-green-500'}`}
                                                            style={{ width: `${Math.min(100, (item.stock_level / 200) * 100)}%` }}
                                                        ></div>
                                                    </div>
                                                </div>
                                            </td>
                                            <td className="px-6 py-4">
                                                <div className="flex flex-col">
                                                    <span className="text-gray-900 font-black text-sm">₦{parseFloat(item.price).toLocaleString()}</span>
                                                    {item.product.is_bulk_available && (
                                                        <span className="text-[9px] text-blue-500 font-black uppercase tracking-tighter">Bulk Option Active</span>
                                                    )}
                                                </div>
                                            </td>
                                            <td className="px-6 py-4 text-right">
                                                <button onClick={() => handleDelete(item.id)} className="p-3 text-gray-400 hover:text-red-500 hover:bg-red-50 rounded-xl transition-all">
                                                    <Trash size={18} />
                                                </button>
                                            </td>
                                        </tr>
                                    )
                                ))}
                            </tbody>
                        </table>
                    </div>

                    {/* Mobile Dynamic Card View */}
                    <div className="md:hidden divide-y divide-gray-100">
                        {filteredItems.length === 0 ? (
                            <div className="p-12 text-center text-gray-400 italic bg-white">No products found.</div>
                        ) : (
                            filteredItems.map((item) => (
                                <div key={item.id} className="p-5 bg-white space-y-4 active:bg-gray-50 transition-colors">
                                    <div className="flex justify-between items-start">
                                        <div className="flex gap-4">
                                            <div className="w-12 h-12 rounded-2xl bg-gray-50 flex items-center justify-center text-primary border border-gray-100">
                                                <Package size={24} />
                                            </div>
                                            <div>
                                                <h4 className="font-black text-gray-900 leading-tight">{item.product.name}</h4>
                                                <div className="flex flex-wrap gap-2 mt-1">
                                                    <span className={`px-2 py-0.5 rounded-md text-[9px] font-black uppercase ${item.product.type === 'pom' ? 'bg-red-50 text-red-600 border border-red-100' : 'bg-green-50 text-green-600 border border-green-100'}`}>
                                                        {item.product.type || 'otc'}
                                                    </span>
                                                    {item.product.target_age && item.product.target_age !== 'All' && (
                                                        <span className="text-[9px] font-black text-primary uppercase bg-blue-50 px-2 py-0.5 rounded-md border border-blue-100">{item.product.target_age}</span>
                                                    )}
                                                </div>
                                            </div>
                                        </div>
                                    </div>

                                    <div className="grid grid-cols-2 gap-3 bg-gray-50/50 p-4 rounded-2xl border border-gray-100/50">
                                        <div>
                                            <p className="text-[10px] font-black text-gray-400 uppercase mb-1 tracking-wider">Unit Price</p>
                                            <p className="font-black text-gray-900">₦{parseFloat(item.price).toLocaleString()}</p>
                                        </div>
                                        <div className="text-right">
                                            <p className="text-[10px] font-black text-gray-400 uppercase mb-1 tracking-wider">Stock Level</p>
                                            <p className={`font-black ${item.stock_level < 20 ? 'text-red-500' : 'text-gray-900'}`}>{item.stock_level} pcs</p>
                                        </div>
                                    </div>

                                    <div className="flex gap-3 pt-1">
                                        <button
                                            onClick={() => handleDelete(item.id)}
                                            className="flex-1 py-3 px-4 bg-white text-red-500 border border-red-50 font-black text-[10px] uppercase tracking-widest rounded-xl hover:bg-red-50 transition-all flex items-center justify-center gap-2"
                                        >
                                            <Trash size={14} /> Remove Item
                                        </button>
                                    </div>
                                </div>
                            ))
                        )}
                    </div>
                </div>
            )}

            {isFormOpen && (
                <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
                    <div className="absolute inset-0 bg-black/40 backdrop-blur-sm" onClick={() => setIsFormOpen(false)}></div>
                    <div className="bg-white rounded-[2.5rem] shadow-2xl w-full max-w-2xl p-8 relative z-10 animate-in zoom-in-95 duration-300 max-h-[90vh] overflow-y-auto custom-scrollbar">
                        <div className="flex items-center justify-between mb-8">
                            <div>
                                <h3 className="text-2xl font-black text-gray-900 flex items-center gap-2">
                                    <Package className="text-primary" /> Add New Medicine
                                </h3>
                                <p className="text-sm text-gray-500 font-medium">Add to global catalog and your inventory</p>
                            </div>
                            <button onClick={() => setIsFormOpen(false)} className="w-10 h-10 rounded-full bg-gray-50 flex items-center justify-center text-gray-400 hover:bg-gray-100 transition-colors">×</button>
                        </div>

                        <form onSubmit={handleAddItem} className="space-y-6">
                            <section className="space-y-4">
                                <h4 className="text-xs font-black text-primary uppercase tracking-widest flex items-center gap-2">
                                    <div className="w-1.5 h-1.5 rounded-full bg-primary"></div>
                                    Basic Information
                                </h4>
                                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                    <div className="md:col-span-2">
                                        <label className="text-[10px] font-black text-gray-400 uppercase tracking-wider ml-1">Brand Name</label>
                                        <input type="text" required value={newItem.name} onChange={(e) => setNewItem({ ...newItem, name: e.target.value })} className="w-full px-4 py-3 rounded-2xl bg-gray-50 border border-gray-100 focus:border-primary focus:ring-4 focus:ring-primary/10 outline-none transition-all text-sm font-bold" placeholder="e.g. Panadol Extra" />
                                    </div>
                                    <div className="md:col-span-2">
                                        <label className="text-[10px] font-black text-gray-400 uppercase tracking-wider ml-1">Generic Name</label>
                                        <input type="text" value={newItem.generic_name} onChange={(e) => setNewItem({ ...newItem, generic_name: e.target.value })} className="w-full px-4 py-3 rounded-2xl bg-gray-50 border border-gray-100 focus:border-primary focus:ring-4 focus:ring-primary/10 outline-none transition-all text-sm font-bold" placeholder="e.g. Paracetamol + Caffeine" />
                                    </div>
                                    <div>
                                        <label className="text-[10px] font-black text-gray-400 uppercase tracking-wider ml-1">Category</label>
                                        <select required value={newItem.category} onChange={(e) => setNewItem({ ...newItem, category: e.target.value })} className="w-full px-4 py-3 rounded-2xl bg-gray-50 border border-gray-100 focus:border-primary focus:ring-4 focus:ring-primary/10 outline-none transition-all text-sm font-bold">
                                            <option value="">Select Category</option>
                                            {categories.map(cat => (
                                                <option key={cat} value={cat}>{cat}</option>
                                            ))}
                                        </select>
                                    </div>
                                    <div>
                                        <label className="text-[10px] font-black text-gray-400 uppercase tracking-wider ml-1">Target Age Group</label>
                                        <select required value={newItem.target_age} onChange={(e) => setNewItem({ ...newItem, target_age: e.target.value })} className="w-full px-4 py-3 rounded-2xl bg-gray-50 border border-gray-100 focus:border-primary focus:ring-4 focus:ring-primary/10 outline-none transition-all text-sm font-bold">
                                            <option value="All">All Ages</option>
                                            <option value="Children">Children & Infants</option>
                                            <option value="Adult">Adults</option>
                                            <option value="Senior">Seniors (Elderly)</option>
                                        </select>
                                    </div>
                                    <div className="md:col-span-2">
                                        <label className="text-[10px] font-black text-gray-400 uppercase tracking-wider ml-1">Symptoms / Indications (Comma separated)</label>
                                        <input type="text" value={newItem.indications} onChange={(e) => setNewItem({ ...newItem, indications: e.target.value })} className="w-full px-4 py-3 rounded-2xl bg-gray-50 border border-gray-100 focus:border-primary focus:ring-4 focus:ring-primary/10 outline-none transition-all text-sm font-bold" placeholder="e.g. Fever, Pain, Infection, Headache" />
                                    </div>
                                    <div>
                                        <label className="text-[10px] font-black text-gray-400 uppercase tracking-wider ml-1">Classification (POM/OTC)</label>
                                        <div className="flex gap-2">
                                            <button
                                                type="button"
                                                onClick={() => setNewItem({ ...newItem, type: 'otc' })}
                                                className={`flex-1 py-3 rounded-xl text-xs font-black transition-all ${newItem.type === 'otc' ? 'bg-green-500 text-white shadow-lg shadow-green-200' : 'bg-gray-50 text-gray-400 border border-gray-100'}`}
                                            >OTC</button>
                                            <button
                                                type="button"
                                                onClick={() => setNewItem({ ...newItem, type: 'pom' })}
                                                className={`flex-1 py-3 rounded-xl text-xs font-black transition-all ${newItem.type === 'pom' ? 'bg-red-500 text-white shadow-lg shadow-red-200' : 'bg-gray-50 text-gray-400 border border-gray-100'}`}
                                            >POM</button>
                                        </div>
                                    </div>
                                    <div>
                                        <label className="text-[10px] font-black text-gray-400 uppercase tracking-wider ml-1">Dosage Form</label>
                                        <input type="text" placeholder="e.g. Tablet" value={newItem.dosage_form} onChange={(e) => setNewItem({ ...newItem, dosage_form: e.target.value })} className="w-full px-4 py-3 rounded-2xl bg-gray-50 border border-gray-100 focus:border-primary focus:ring-4 focus:ring-primary/10 outline-none transition-all text-sm font-bold" />
                                    </div>
                                    <div>
                                        <label className="text-[10px] font-black text-gray-400 uppercase tracking-wider ml-1">Strength</label>
                                        <input type="text" placeholder="e.g. 500mg" value={newItem.strength} onChange={(e) => setNewItem({ ...newItem, strength: e.target.value })} className="w-full px-4 py-3 rounded-2xl bg-gray-50 border border-gray-100 focus:border-primary focus:ring-4 focus:ring-primary/10 outline-none transition-all text-sm font-bold" />
                                    </div>
                                </div>
                            </section>

                            <section className="space-y-4 pt-4 border-t border-gray-100">
                                <h4 className="text-xs font-black text-blue-600 uppercase tracking-widest flex items-center gap-2">
                                    <div className="w-1.5 h-1.5 rounded-full bg-blue-600"></div>
                                    Inventory & Wholesale
                                </h4>
                                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                    <div>
                                        <label className="text-[10px] font-black text-gray-400 uppercase tracking-wider ml-1">Stock Level</label>
                                        <input type="number" required value={newItem.stock} onChange={(e) => setNewItem({ ...newItem, stock: e.target.value })} className="w-full px-4 py-3 rounded-2xl bg-gray-50 border border-gray-100 focus:border-primary focus:ring-4 focus:ring-primary/10 outline-none transition-all text-sm font-bold" placeholder="0" />
                                    </div>
                                    <div>
                                        <label className="text-[10px] font-black text-gray-400 uppercase tracking-wider ml-1">Retail Unit Price (₦)</label>
                                        <input type="number" step="0.01" required value={newItem.price} onChange={(e) => setNewItem({ ...newItem, price: e.target.value })} className="w-full px-4 py-3 rounded-2xl bg-blue-50/50 border border-blue-100 text-primary focus:ring-4 focus:ring-blue-100 outline-none transition-all text-lg font-black" placeholder="0.00" />
                                    </div>
                                </div>

                                <div className={`p-6 rounded-[1.5rem] transition-all border ${newItem.is_bulk_available ? 'bg-blue-600 text-white border-blue-400 shadow-xl shadow-blue-200' : 'bg-gray-50 text-gray-400 border-gray-100'}`}>
                                    <div className="flex items-center justify-between mb-4">
                                        <div className="flex items-center gap-3">
                                            <Package size={24} />
                                            <div>
                                                <h5 className="font-black text-sm">Wholesale Distribution</h5>
                                                <p className={`text-[10px] font-bold ${newItem.is_bulk_available ? 'text-blue-100' : 'text-gray-400'}`}>Allow bulk purchases by wholesalers</p>
                                            </div>
                                        </div>
                                        <div
                                            onClick={() => setNewItem({ ...newItem, is_bulk_available: !newItem.is_bulk_available })}
                                            className={`w-12 h-6 rounded-full relative cursor-pointer transition-colors ${newItem.is_bulk_available ? 'bg-white/20' : 'bg-gray-200'}`}
                                        >
                                            <div className={`absolute top-1 w-4 h-4 rounded-full transition-all ${newItem.is_bulk_available ? 'right-1 bg-white' : 'left-1 bg-gray-400'}`}></div>
                                        </div>
                                    </div>

                                    {newItem.is_bulk_available && (
                                        <div className="grid grid-cols-2 gap-4 animate-in slide-in-from-top-2 duration-300">
                                            <div>
                                                <label className="text-[9px] font-bold text-blue-100 uppercase tracking-widest ml-1">Bulk Min Qty</label>
                                                <input type="number" required value={newItem.bulk_min_quantity} onChange={(e) => setNewItem({ ...newItem, bulk_min_quantity: e.target.value })} className="w-full px-4 py-2 rounded-xl bg-white/10 border border-white/20 focus:bg-white/20 outline-none text-white text-sm font-bold" />
                                            </div>
                                            <div>
                                                <label className="text-[9px] font-bold text-blue-100 uppercase tracking-widest ml-1">Wholesale Price (₦)</label>
                                                <input type="number" step="0.01" required value={newItem.bulk_price} onChange={(e) => setNewItem({ ...newItem, bulk_price: e.target.value })} className="w-full px-4 py-2 rounded-xl bg-white text-blue-600 outline-none text-sm font-black" placeholder="0.00" />
                                            </div>
                                        </div>
                                    )}
                                </div>
                            </section>

                            <div className="flex gap-4 mt-8 pt-4">
                                <button type="button" onClick={() => setIsFormOpen(false)} className="px-8 py-4 text-gray-500 font-bold hover:bg-gray-50 rounded-2xl transition-all">Cancel</button>
                                <button type="submit" disabled={actionLoading} className="flex-1 py-4 bg-primary text-white font-black rounded-2xl flex items-center justify-center gap-2 shadow-xl shadow-blue-500/30 hover:shadow-blue-500/40 hover:-translate-y-1 active:translate-y-0 transition-all disabled:opacity-50">
                                    {actionLoading ? <Loader2 className="animate-spin" size={20} /> : (
                                        <>
                                            <ShieldCheck size={20} /> List Medicine Now
                                        </>
                                    )}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}
        </div>
    );
};

export default PharmacyInventory;
