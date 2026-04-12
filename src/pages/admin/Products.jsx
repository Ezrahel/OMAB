import { useState, useEffect } from 'react';
import { Package, Search, Plus, Loader2, Edit, Trash, Tag } from 'lucide-react';
import { supabase } from '../../lib/supabase';

const Products = () => {
    const [products, setProducts] = useState([]);
    const [loading, setLoading] = useState(true);
    const [filter, setFilter] = useState('');
    const [isFormOpen, setIsFormOpen] = useState(false);
    const [actionLoading, setActionLoading] = useState(false);
    const [currentProduct, setCurrentProduct] = useState(null); // For editing
    const [formData, setFormData] = useState({
        name: '',
        generic_name: '',
        category: '',
        brand_name: '',
        dosage_form: '',
        strength: '',
        requires_prescription: false,
        target_age: 'All',
        indications: '' // Store as string in form
    });

    const categories = ['Antimalarial', 'Antibiotics', 'Analgesics', 'Supplements', 'Pediatrics', 'Chronic Care', 'Diabetes', 'Hypertension', 'First Aid', 'Vitamins'];

    useEffect(() => {
        fetchProducts();
    }, []);

    const fetchProducts = async () => {
        try {
            setLoading(true);
            const { data, error } = await supabase
                .from('products')
                .select('*')
                .order('name', { ascending: true });

            if (error) throw error;
            setProducts(data || []);
        } catch (error) {
            console.error('Error fetching products:', error);
        } finally {
            setLoading(false);
        }
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        setActionLoading(true);
        try {
            // Convert indications string to array
            const indicationsArray = formData.indications 
                ? formData.indications.split(',').map(s => s.trim()).filter(s => s !== '')
                : [];

            const submitData = {
                ...formData,
                indications: indicationsArray
            };

            if (currentProduct) {
                // Update
                const { error } = await supabase
                    .from('products')
                    .update(submitData)
                    .eq('id', currentProduct.id);
                if (error) throw error;
            } else {
                // Create
                const { error } = await supabase
                    .from('products')
                    .insert([submitData]);
                if (error) throw error;
            }

            await fetchProducts();
            setIsFormOpen(false);
            resetForm();
        } catch (error) {
            console.error('Error saving product:', error);
            alert(error.message);
        } finally {
            setActionLoading(false);
        }
    };

    const handleDelete = async (id) => {
        if (!confirm('Are you sure? This will delete the product from the global catalog.')) return;
        try {
            const { error } = await supabase
                .from('products')
                .delete()
                .eq('id', id);
            if (error) throw error;
            setProducts(products.filter(p => p.id !== id));
        } catch (error) {
            console.error('Error deleting product:', error);
            alert('Failed to delete product. It might be referenced in pharmacy inventories.');
        }
    };

    const openEdit = (product) => {
        setCurrentProduct(product);
        setFormData({
            name: product.name,
            generic_name: product.generic_name || '',
            category: product.category || '',
            brand_name: product.brand_name || '',
            dosage_form: product.dosage_form || '',
            strength: product.strength || '',
            requires_prescription: product.requires_prescription || false,
            target_age: product.target_age || 'All',
            indications: product.indications ? product.indications.join(', ') : ''
        });
        setIsFormOpen(true);
    };

    const resetForm = () => {
        setCurrentProduct(null);
        setFormData({
            name: '',
            generic_name: '',
            category: '',
            brand_name: '',
            dosage_form: '',
            strength: '',
            requires_prescription: false,
            target_age: 'All',
            indications: ''
        });
    };

    const filteredProducts = products.filter(p =>
        p.name?.toLowerCase().includes(filter.toLowerCase()) ||
        p.generic_name?.toLowerCase().includes(filter.toLowerCase()) ||
        p.category?.toLowerCase().includes(filter.toLowerCase())
    );

    if (loading) return <div className="flex items-center justify-center h-64"><Loader2 className="animate-spin text-primary" size={40} /></div>;

    return (
        <div className="space-y-6">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                <div>
                    <h2 className="text-xl font-bold text-gray-800">Global Product Catalog</h2>
                    <p className="text-gray-500 text-sm">Manage the master list of available medicines</p>
                </div>
                <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 w-full md:w-auto">
                    <div className="relative group">
                        <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" size={18} />
                        <input
                            type="text"
                            placeholder="Search products..."
                            value={filter}
                            onChange={(e) => setFilter(e.target.value)}
                            className="pl-10 pr-4 py-2.5 bg-white border border-gray-200 focus:border-primary rounded-xl outline-none w-full md:w-64"
                        />
                    </div>
                    <button
                        onClick={() => { resetForm(); setIsFormOpen(true); }}
                        className="btn btn-primary flex items-center gap-2 rounded-xl py-2.5 px-4 bg-primary text-white font-bold hover:shadow-lg transition-all"
                    >
                        <Plus size={20} />
                        <span>Add Product</span>
                    </button>
                </div>
            </div>

            <div className="glass-card overflow-hidden border-none shadow-none">
                {/* Desktop Product Table */}
                <div className="hidden md:block overflow-x-auto">
                    <table className="w-full text-left">
                        <thead>
                            <tr className="bg-gray-50/50 border-b border-gray-100">
                                <th className="px-6 py-4 text-xs font-bold text-gray-500 uppercase">Product Name</th>
                                <th className="px-6 py-4 text-xs font-bold text-gray-500 uppercase">Generic / Brand</th>
                                <th className="px-6 py-4 text-xs font-bold text-gray-500 uppercase">Category</th>
                                <th className="px-6 py-4 text-xs font-bold text-gray-500 uppercase">Details</th>
                                <th className="px-6 py-4 text-right text-xs font-bold text-gray-500 uppercase">Actions</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-gray-100">
                            {filteredProducts.length === 0 ? (
                                <tr>
                                    <td colSpan="5" className="px-6 py-12 text-center text-gray-400 italic">No products found in the catalog.</td>
                                </tr>
                            ) : (
                                filteredProducts.map((product) => (
                                    <tr key={product.id} className="hover:bg-blue-50/30 transition-colors">
                                        <td className="px-6 py-4">
                                            <div className="flex items-center gap-3">
                                                <div className="w-10 h-10 rounded-lg bg-blue-100 flex items-center justify-center text-blue-600">
                                                    <Package size={20} />
                                                </div>
                                                <div>
                                                    <h4 className="font-semibold text-gray-900">{product.name}</h4>
                                                    {product.requires_prescription && (
                                                        <span className="text-[10px] text-red-500 font-bold border border-red-200 px-1 rounded bg-red-50">RX ONLY</span>
                                                    )}
                                                </div>
                                            </div>
                                        </td>
                                        <td className="px-6 py-4">
                                            <div className="text-sm">
                                                <div className="text-gray-900">{product.brand_name || '-'}</div>
                                                <div className="text-gray-500 text-xs italic">{product.generic_name || '-'}</div>
                                            </div>
                                        </td>
                                        <td className="px-6 py-4">
                                            <div className="flex flex-col gap-1">
                                                <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-white border border-gray-100 text-gray-600 text-[10px] font-bold w-fit">
                                                    <Tag size={12} /> {product.category}
                                                </span>
                                                {product.target_age && product.target_age !== 'All' && (
                                                    <span className="text-[9px] font-black text-primary uppercase ml-1">Target: {product.target_age}</span>
                                                )}
                                            </div>
                                        </td>
                                        <td className="px-6 py-4">
                                            <div className="text-xs text-gray-500">
                                                <span className="font-medium text-gray-700">{product.strength}</span> • {product.dosage_form}
                                            </div>
                                        </td>
                                        <td className="px-6 py-4 text-right">
                                            <div className="flex items-center justify-end gap-2">
                                                <button onClick={() => openEdit(product)} className="p-2 text-gray-400 hover:text-blue-500 transition-colors">
                                                    <Edit size={16} />
                                                </button>
                                                <button onClick={() => handleDelete(product.id)} className="p-2 text-gray-400 hover:text-red-500 transition-colors">
                                                    <Trash size={16} />
                                                </button>
                                            </div>
                                        </td>
                                    </tr>
                                ))
                            )}
                        </tbody>
                    </table>
                </div>

                {/* Mobile Product Card View */}
                <div className="md:hidden divide-y divide-gray-100">
                    {filteredProducts.length === 0 ? (
                        <div className="p-12 text-center text-gray-400 italic">No products found.</div>
                    ) : (
                        filteredProducts.map((product) => (
                            <div key={product.id} className="p-5 bg-white space-y-4">
                                <div className="flex justify-between items-start">
                                    <div className="flex gap-4">
                                        <div className="w-12 h-12 rounded-2xl bg-blue-50 flex items-center justify-center text-blue-600 border border-blue-100">
                                            <Package size={24} />
                                        </div>
                                        <div>
                                            <h4 className="font-bold text-gray-900 leading-tight">{product.name}</h4>
                                            <div className="flex flex-wrap gap-2 mt-1">
                                                <span className="text-[10px] font-bold text-gray-500 italic">{product.generic_name}</span>
                                                {product.requires_prescription && (
                                                    <span className="text-[9px] text-red-500 font-black border border-red-100 px-1.5 rounded-md bg-red-50">RX</span>
                                                )}
                                            </div>
                                        </div>
                                    </div>
                                    <div className="flex gap-1">
                                        <button onClick={() => openEdit(product)} className="p-2 text-gray-400 hover:text-blue-500">
                                            <Edit size={18} />
                                        </button>
                                        <button onClick={() => handleDelete(product.id)} className="p-2 text-gray-400 hover:text-red-500">
                                            <Trash size={18} />
                                        </button>
                                    </div>
                                </div>
                                
                                <div className="flex flex-wrap gap-2">
                                    <span className="inline-flex items-center gap-1 px-2 py-1 rounded-md bg-gray-50 border border-gray-100 text-gray-600 text-[10px] font-bold">
                                        <Tag size={10} /> {product.category}
                                    </span>
                                    {product.target_age && product.target_age !== 'All' && (
                                        <span className="inline-flex items-center gap-1 px-2 py-1 rounded-md bg-blue-50 border border-blue-100 text-primary text-[10px] font-black uppercase">
                                            {product.target_age}
                                        </span>
                                    )}
                                    <span className="text-[10px] text-gray-400 font-medium px-2 py-1">{product.strength} • {product.dosage_form}</span>
                                </div>
                            </div>
                        ))
                    )}
                </div>
            </div>

            {isFormOpen && (
                <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
                    <div className="absolute inset-0 bg-black/40 backdrop-blur-sm" onClick={() => setIsFormOpen(false)}></div>
                    <div className="bg-white rounded-[2rem] shadow-2xl w-full max-w-2xl p-8 relative z-10 animate-in zoom-in-95 duration-200 max-h-[90vh] overflow-y-auto custom-scrollbar">
                        <h3 className="text-2xl font-bold text-gray-900 mb-6 flex items-center gap-2">
                            {currentProduct ? <Edit className="text-primary" /> : <Plus className="text-primary" />}
                            {currentProduct ? 'Edit Product' : 'Add New Product'}
                        </h3>
                        <form onSubmit={handleSubmit} className="space-y-4">
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                <div className="md:col-span-2">
                                    <label className="text-xs font-bold text-gray-400 uppercase ml-1">Product Name</label>
                                    <input type="text" required value={formData.name} onChange={(e) => setFormData({ ...formData, name: e.target.value })} className="w-full px-4 py-3 rounded-xl bg-gray-50 border border-gray-200 focus:border-primary outline-none text-sm" placeholder="e.g. Panadol Extra" />
                                </div>
                                <div className="md:col-span-2">
                                    <label className="text-xs font-bold text-gray-400 uppercase ml-1">Symptoms / Indications (Comma-separated)</label>
                                    <input type="text" value={formData.indications} onChange={(e) => setFormData({ ...formData, indications: e.target.value })} className="w-full px-4 py-3 rounded-xl bg-gray-50 border border-gray-200 focus:border-primary outline-none text-sm font-bold" placeholder="e.g. Fever, Infection, Pain" />
                                </div>
                                <div>
                                    <label className="text-xs font-bold text-gray-400 uppercase ml-1">Generic Name</label>
                                    <input type="text" value={formData.generic_name} onChange={(e) => setFormData({ ...formData, generic_name: e.target.value })} className="w-full px-4 py-3 rounded-xl bg-gray-50 border border-gray-200 focus:border-primary outline-none text-sm" placeholder="e.g. Paracetamol" />
                                </div>
                                <div>
                                    <label className="text-xs font-bold text-gray-400 uppercase ml-1">Brand Name</label>
                                    <input type="text" value={formData.brand_name} onChange={(e) => setFormData({ ...formData, brand_name: e.target.value })} className="w-full px-4 py-3 rounded-xl bg-gray-50 border border-gray-200 focus:border-primary outline-none text-sm" placeholder="e.g. Panadol" />
                                </div>
                                <div>
                                    <label className="text-xs font-bold text-gray-400 uppercase ml-1">Category</label>
                                    <select required value={formData.category} onChange={(e) => setFormData({ ...formData, category: e.target.value })} className="w-full px-4 py-3 rounded-xl bg-gray-50 border border-gray-200 focus:border-primary outline-none text-sm font-bold">
                                        <option value="">Select Category</option>
                                        {categories.map(cat => (
                                            <option key={cat} value={cat}>{cat}</option>
                                        ))}
                                    </select>
                                </div>
                                <div>
                                    <label className="text-xs font-bold text-gray-400 uppercase ml-1">Target Age Group</label>
                                    <select required value={formData.target_age} onChange={(e) => setFormData({ ...formData, target_age: e.target.value })} className="w-full px-4 py-3 rounded-xl bg-gray-50 border border-gray-200 focus:border-primary outline-none text-sm font-bold">
                                        <option value="All">All Ages</option>
                                        <option value="Children">Children</option>
                                        <option value="Adult">Adult</option>
                                        <option value="Senior">Senior</option>
                                    </select>
                                </div>
                                <div>
                                    <label className="text-xs font-bold text-gray-400 uppercase ml-1">Dosage Form</label>
                                    <input type="text" placeholder="e.g. Tablet" value={formData.dosage_form} onChange={(e) => setFormData({ ...formData, dosage_form: e.target.value })} className="w-full px-4 py-3 rounded-xl bg-gray-50 border border-gray-200 focus:border-primary outline-none text-sm" />
                                </div>
                                <div>
                                    <label className="text-xs font-bold text-gray-400 uppercase ml-1">Strength</label>
                                    <input type="text" placeholder="e.g. 500mg" value={formData.strength} onChange={(e) => setFormData({ ...formData, strength: e.target.value })} className="w-full px-4 py-3 rounded-xl bg-gray-50 border border-gray-200 focus:border-primary outline-none text-sm" />
                                </div>
                                <div className="flex items-center gap-3 pt-6">
                                    <input
                                        type="checkbox"
                                        id="rx"
                                        checked={formData.requires_prescription}
                                        onChange={(e) => setFormData({ ...formData, requires_prescription: e.target.checked })}
                                        className="w-5 h-5 rounded border-gray-300 text-primary focus:ring-primary"
                                    />
                                    <label htmlFor="rx" className="text-sm font-bold text-gray-700">Requires Prescription?</label>
                                </div>
                            </div>
                            <div className="flex gap-4 mt-8 pt-4 border-t border-gray-100">
                                <button type="button" onClick={() => setIsFormOpen(false)} className="flex-1 py-4 text-gray-500 font-bold hover:bg-gray-50 rounded-2xl transition-all">Cancel</button>
                                <button type="submit" disabled={actionLoading} className="flex-1 py-4 bg-primary text-white font-bold rounded-2xl flex items-center justify-center gap-2 shadow-lg shadow-blue-200 disabled:opacity-50">
                                    {actionLoading ? <Loader2 className="animate-spin" size={20} /> : (currentProduct ? 'Update Product' : 'Save Product')}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}
        </div>
    );
};

export default Products;
