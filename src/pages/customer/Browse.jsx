import { useState, useEffect } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Search, Filter, ShoppingCart, Lock, Loader2, Info, ShieldCheck, AlertCircle, MapPin, X } from 'lucide-react';
import { supabase } from '../../lib/supabase';

const BrowseProducts = () => {
    const [searchParams] = useSearchParams();
    const pharmacyId = searchParams.get('pharmacy');
    const [searchTerm, setSearchTerm] = useState('');
    const [category, setCategory] = useState('All');
    const [drugType, setDrugType] = useState('All');
    const [products, setProducts] = useState([]);
    const [loading, setLoading] = useState(true);
    const [pharmacyName, setPharmacyName] = useState(null);

    useEffect(() => {
        const fetchProducts = async () => {
            try {
                setLoading(true);

                // If filtering by pharmacy, get pharmacy name for header
                if (pharmacyId) {
                    const { data: pData } = await supabase.from('pharmacies').select('name').eq('id', pharmacyId).single();
                    if (pData) setPharmacyName(pData.name);
                } else {
                    setPharmacyName(null);
                }

                // Fetch products joined with inventory to get prices and stock
                let query = supabase
                    .from('pharmacy_inventory')
                    .select(`
                        *,
                        product:products(*)
                    `);

                if (pharmacyId) {
                    query = query.eq('pharmacy_id', pharmacyId);
                }

                if (category !== 'All') {
                    query = query.eq('product.category', category);
                }

                if (drugType !== 'All') {
                    query = query.eq('product.type', drugType.toLowerCase());
                }

                const { data, error } = await query;
                if (error) throw error;

                // Simple filtering on client side for search term
                const filtered = data.filter(item =>
                    item.product.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
                    item.product.generic_name?.toLowerCase().includes(searchTerm.toLowerCase())
                );

                setProducts(filtered);
            } catch (error) {
                console.error('Error fetching products:', error);
            } finally {
                setLoading(false);
            }
        };

        fetchProducts();
    }, [category, drugType, searchTerm, pharmacyId]);

    const categories = ['All', 'Antimalarial', 'Antibiotics', 'Analgesics', 'Supplements', 'Pediatrics'];

    const clearPharmacyFilter = () => {
        window.history.pushState({}, '', '/customer/browse');
        // Force a re-fetch by triggering effect
        const url = new URL(window.location);
        url.searchParams.delete('pharmacy');
        window.location.href = url.href;
    };

    return (
        <div className="space-y-6">
            {/* Header & Filters */}
            <div className="flex flex-col gap-4">
                {pharmacyName && (
                    <div className="flex items-center gap-2 text-sm font-bold text-primary bg-blue-50 w-fit px-4 py-2 rounded-2xl border border-blue-100 shadow-sm animate-in zoom-in duration-300">
                        <MapPin size={16} />
                        <span>Store: <span className="text-gray-900">{pharmacyName}</span></span>
                        <button
                            onClick={clearPharmacyFilter}
                            className="ml-2 p-1 hover:bg-white rounded-full transition-colors text-gray-400 hover:text-red-500"
                            title="Clear store filter"
                        >
                            <X size={14} />
                        </button>
                    </div>
                )}

                <div className="flex flex-col md:flex-row gap-4 items-center justify-between">
                    <div className="relative w-full md:w-96">
                        <Search className="absolute left-4 top-1/2 transform -translate-y-1/2 text-gray-400" size={18} />
                        <input
                            type="text"
                            className="w-full bg-white border border-gray-100 rounded-2xl py-3.5 pl-12 pr-4 text-sm focus:ring-4 focus:ring-primary/10 focus:border-primary transition-all outline-none shadow-sm"
                            placeholder="Search medicines or generic name..."
                            value={searchTerm}
                            onChange={(e) => setSearchTerm(e.target.value)}
                        />
                    </div>

                    <div className="flex gap-2 overflow-x-auto w-full md:w-auto pb-2 custom-scrollbar no-scrollbar">
                        {categories.map(cat => (
                            <button
                                key={cat}
                                onClick={() => setCategory(cat)}
                                className={`px-5 py-2.5 rounded-xl text-xs font-bold whitespace-nowrap transition-all ${category === cat
                                    ? 'bg-primary text-white shadow-lg shadow-blue-500/20'
                                    : 'bg-white/60 text-gray-500 hover:bg-white hover:text-primary border border-gray-100 shadow-sm'
                                    }`}
                            >
                                {cat}
                            </button>
                        ))}
                    </div>
                </div>
            </div>

            {/* Drug Type Tabs (OTC/POM) */}
            <div className="flex gap-4 border-b border-gray-100 pb-px">
                {['All', 'OTC', 'POM'].map(type => (
                    <button
                        key={type}
                        onClick={() => setDrugType(type)}
                        className={`pb-3 px-2 text-sm font-bold transition-all relative ${drugType === type ? 'text-primary' : 'text-gray-400 hover:text-gray-600'}`}
                    >
                        {type} Medications
                        {drugType === type && (
                            <div className="absolute bottom-0 left-0 w-full h-0.5 bg-primary rounded-full"></div>
                        )}
                    </button>
                ))}
            </div>

            {/* Product Grid */}
            {loading ? (
                <div className="flex items-center justify-center p-20">
                    <Loader2 className="animate-spin text-primary" size={40} />
                </div>
            ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
                    {products.length === 0 ? (
                        <div className="col-span-full text-center py-20 bg-white/40 rounded-3xl border border-dashed border-gray-200">
                            <p className="text-gray-400 font-medium">No medicines found matching your criteria.</p>
                        </div>
                    ) : (
                        products.map(item => (
                            <div key={item.id} className="glass-card p-4 flex flex-col h-full group hover:shadow-xl transition-all duration-300">
                                <div className="relative h-44 mb-4 bg-gray-50 rounded-2xl overflow-hidden shadow-inner">
                                    <img
                                        src={item.product.image_url || '/placeholder-med.jpg'}
                                        alt={item.product.name}
                                        className="w-full h-full object-contain p-4 group-hover:scale-110 transition-transform duration-500"
                                    />
                                    {item.product.type === 'pom' && (
                                        <div className="absolute top-2 right-2 bg-red-50/90 backdrop-blur-md border border-red-100 text-red-600 text-[10px] font-black px-2.5 py-1 rounded-lg flex items-center gap-1.5 shadow-sm">
                                            <AlertCircle size={12} strokeWidth={3} /> POM
                                        </div>
                                    )}
                                    {item.product.type === 'otc' && (
                                        <div className="absolute top-2 right-2 bg-green-50/90 backdrop-blur-md border border-green-100 text-green-600 text-[10px] font-black px-2.5 py-1 rounded-lg flex items-center gap-1.5 shadow-sm">
                                            <ShieldCheck size={12} strokeWidth={3} /> OTC
                                        </div>
                                    )}
                                </div>

                                <div className="mb-auto">
                                    <p className="text-[10px] uppercase tracking-wider text-primary font-bold mb-1">{item.product.category}</p>
                                    <h3 className="font-bold text-gray-800 text-sm mb-1 leading-tight">{item.product.name}</h3>
                                    <p className="text-xs text-gray-400 mb-1">{item.product.strength} • {item.product.dosage_form}</p>
                                    {item.product.type === 'pom' && (
                                        <p className="text-[9px] text-red-500 font-bold flex items-center gap-1 mt-1 bg-red-50 p-1 rounded-md border border-red-100/50">
                                            <Info size={10} /> Valid prescription required for checkout
                                        </p>
                                    )}
                                </div>

                                <div className="flex flex-row sm:flex-col items-center sm:items-stretch justify-between mt-4 gap-3">
                                    <div className="flex-1">
                                        <span className="text-[10px] text-gray-400 block -mb-1 font-medium italic">Price</span>
                                        <span className="font-black text-lg text-gray-800">₦{parseFloat(item.price).toLocaleString()}</span>
                                    </div>
                                    <button className="w-full sm:w-11 h-11 rounded-2xl bg-primary text-white flex items-center justify-center hover:shadow-lg hover:shadow-blue-500/40 transition-all hover:-translate-y-1 gap-2 sm:gap-0">
                                        <ShoppingCart size={18} />
                                        <span className="sm:hidden font-bold">Add to Cart</span>
                                    </button>
                                </div>
                            </div>
                        ))
                    )}
                </div>
            )}
        </div>
    );
};

export default BrowseProducts;
