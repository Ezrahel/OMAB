import { useEffect, useState } from 'react';
import { useSearchParams, useNavigate } from 'react-router-dom';
import { 
    Search, Filter, ShoppingCart, Lock, Loader2, Info, ShieldCheck, 
    AlertCircle, MapPin, X, CheckCircle2, Plus, Minus, 
    Baby, User as UserIcon, Users, SlidersHorizontal, ChevronRight,
    Stethoscope, Activity, Pill
} from 'lucide-react';
import { supabase } from '../../lib/supabase';
import { useCart } from '../../context/CartContext';

const BrowseProducts = () => {
    const [searchParams] = useSearchParams();
    const pharmacyId = searchParams.get('pharmacy');
    const [searchTerm, setSearchTerm] = useState('');
    const [category, setCategory] = useState('All');
    const [drugType, setDrugType] = useState('All');
    const [ageGroup, setAgeGroup] = useState('All');
    const [condition, setCondition] = useState('All');
    
    const [products, setProducts] = useState([]);
    const [loading, setLoading] = useState(true);
    const [pharmacyName, setPharmacyName] = useState(null);
    const { addToCart } = useCart();
    const [addedIds, setAddedIds] = useState(new Set());
    const [quantities, setQuantities] = useState({});
    const [showFilters, setShowFilters] = useState(false); // For mobile
    const navigate = useNavigate();

    const categories = ['All', 'Antimalarial', 'Antibiotics', 'Analgesics', 'Supplements', 'Pediatrics', 'Chronic Care', 'Diabetes', 'Hypertension'];
    const ageGroups = [
        { id: 'All', name: 'All Ages', icon: Users },
        { id: 'Children', name: 'Children & Infants', icon: Baby },
        { id: 'Adult', name: 'Adult Health', icon: UserIcon },
        { id: 'Senior', name: 'Elderly Care', icon: Activity },
    ];
    const conditions = ['All', 'Fever', 'Pain Relief', 'Infection', 'Cold & Flu', 'Digestion', 'Skin Care', 'Vitamins'];

    useEffect(() => {
        const fetchProducts = async () => {
            try {
                setLoading(true);

                if (pharmacyId) {
                    const { data: pData } = await supabase.from('pharmacies').select('name').eq('id', pharmacyId).single();
                    if (pData) setPharmacyName(pData.name);
                } else {
                    setPharmacyName(null);
                }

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

                // Advanced multi-step filtering on client side to handle complex schema fields and fuzzy search
                let filtered = data.filter(item => {
                    const matchesSearch = 
                        item.product.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
                        item.product.generic_name?.toLowerCase().includes(searchTerm.toLowerCase()) ||
                        item.product.description?.toLowerCase().includes(searchTerm.toLowerCase());
                    
                    const matchesAge = ageGroup === 'All' || item.product.target_age === ageGroup;
                    
                    const matchesCondition = condition === 'All' || 
                        (item.product.indications && item.product.indications.includes(condition)) ||
                        item.product.description?.toLowerCase().includes(condition.toLowerCase());

                    return matchesSearch && matchesAge && matchesCondition;
                });

                setProducts(filtered);
            } catch (error) {
                console.error('Error fetching products:', error);
            } finally {
                setLoading(false);
            }
        };

        fetchProducts();
    }, [category, drugType, searchTerm, pharmacyId, ageGroup, condition]);

    const clearPharmacyFilter = () => {
        window.history.pushState({}, '', '/customer/browse');
        const url = new URL(window.location);
        url.searchParams.delete('pharmacy');
        window.location.href = url.href;
    };

    return (
        <div className="flex flex-col lg:flex-row gap-8 min-h-[80vh]">
            {/* Mobile Backdrop */}
            {showFilters && (
                <div 
                    className="fixed inset-0 bg-black/40 backdrop-blur-sm z-50 lg:hidden"
                    onClick={() => setShowFilters(false)}
                />
            )}

            {/* Filter Sidebar - Desktop Overlay/Desktop Static */}
            <aside className={`
                lg:w-72 space-y-8 flex-shrink-0
                fixed lg:relative top-0 bottom-0 left-0 z-50 lg:z-0
                bg-white lg:bg-transparent p-6 lg:p-0
                w-[85%] sm:w-80 lg:w-72
                shadow-2xl lg:shadow-none
                transform transition-transform duration-300
                ${showFilters ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'}
            `}>
                <div className="flex items-center justify-between lg:hidden mb-6">
                    <h3 className="text-xl font-bold">Filters</h3>
                    <button onClick={() => setShowFilters(false)}><X /></button>
                </div>

                {/* Age Group Selector */}
                <div className="space-y-4">
                    <h4 className="text-[10px] font-black uppercase tracking-widest text-gray-400">Target Age Group</h4>
                    <div className="grid gap-2">
                        {ageGroups.map(group => {
                            const Icon = group.icon;
                            return (
                                <button
                                    key={group.id}
                                    onClick={() => setAgeGroup(group.id)}
                                    className={`flex items-center gap-3 p-3 rounded-2xl transition-all border ${
                                        ageGroup === group.id 
                                        ? 'bg-primary text-white border-primary shadow-lg shadow-blue-500/20' 
                                        : 'bg-white text-gray-600 border-gray-100 hover:border-primary/50'
                                    }`}
                                >
                                    <div className={`p-2 rounded-xl ${ageGroup === group.id ? 'bg-white/20' : 'bg-gray-50'}`}>
                                        <Icon size={18} />
                                    </div>
                                    <span className="text-sm font-bold">{group.name}</span>
                                </button>
                            );
                        })}
                    </div>
                </div>

                {/* Categories */}
                <div className="space-y-4">
                    <h4 className="text-[10px] font-black uppercase tracking-widest text-gray-400">Medical Category</h4>
                    <div className="space-y-1">
                        {categories.map(cat => (
                            <button
                                key={cat}
                                onClick={() => setCategory(cat)}
                                className={`w-full flex items-center justify-between px-4 py-2.5 rounded-xl text-sm transition-all ${
                                    category === cat ? 'bg-blue-50 text-primary font-bold' : 'text-gray-500 hover:bg-gray-50'
                                }`}
                            >
                                {cat}
                                {category === cat && <ChevronRight size={14} />}
                            </button>
                        ))}
                    </div>
                </div>

                {/* Symptoms / Conditions */}
                <div className="space-y-4">
                    <h4 className="text-[10px] font-black uppercase tracking-widest text-gray-400">Filter by Condition</h4>
                    <div className="flex flex-wrap gap-2">
                        {conditions.map(cond => (
                            <button
                                key={cond}
                                onClick={() => setCondition(cond)}
                                className={`px-4 py-2 rounded-full text-xs font-bold transition-all border ${
                                    condition === cond 
                                    ? 'bg-gray-900 text-white border-gray-900' 
                                    : 'bg-gray-50 text-gray-500 border-gray-100 hover:border-gray-300'
                                }`}
                            >
                                {cond}
                            </button>
                        ))}
                    </div>
                </div>

                {/* Prescription Requirement */}
                <div className="pt-4 border-t border-gray-100">
                    <h4 className="text-[10px] font-black uppercase tracking-widest text-gray-400 mb-4">Medication Type</h4>
                    <div className="flex bg-gray-50 p-1 rounded-2xl border border-gray-100">
                        {['All', 'OTC', 'POM'].map(type => (
                            <button
                                key={type}
                                onClick={() => setDrugType(type)}
                                className={`flex-1 py-2 text-xs font-bold rounded-xl transition-all ${
                                    drugType === type ? 'bg-white text-primary shadow-sm' : 'text-gray-400 hover:text-gray-600'
                                }`}
                            >
                                {type}
                            </button>
                        ))}
                    </div>
                </div>
            </aside>

            {/* Main Content Area */}
            <div className="flex-1 space-y-6">
                {/* Search Bar & Stats */}
                <div className="flex flex-col sm:flex-row gap-4">
                    <div className="relative flex-1">
                        <Search className="absolute left-5 top-1/2 transform -translate-y-1/2 text-gray-400" size={20} />
                        <input
                            type="text"
                            className="w-full bg-white border border-gray-100 rounded-[2rem] py-4 pl-14 pr-6 text-sm focus:ring-8 focus:ring-primary/5 focus:border-primary transition-all outline-none shadow-sm font-medium"
                            placeholder="Find your medication by name, generic or symptom..."
                            value={searchTerm}
                            onChange={(e) => setSearchTerm(e.target.value)}
                        />
                    </div>
                    <button 
                        onClick={() => setShowFilters(true)}
                        className="lg:hidden btn bg-white border border-gray-100 flex items-center gap-2"
                    >
                        <SlidersHorizontal size={18} /> Filters
                    </button>
                </div>

                {pharmacyName && (
                    <div className="flex items-center gap-3 text-xs font-bold text-primary bg-blue-50/50 w-fit px-6 py-2.5 rounded-full border border-blue-100 shadow-inner">
                        <MapPin size={14} />
                        <span className="opacity-60">Displaying results for:</span>
                        <span className="text-gray-900">{pharmacyName}</span>
                        <X 
                            size={16} 
                            className="ml-2 cursor-pointer hover:text-red-500 transition-colors" 
                            onClick={clearPharmacyFilter}
                        />
                    </div>
                )}

            {/* Product Grid */}
            {loading ? (
                <div className="flex items-center justify-center p-20">
                    <Loader2 className="animate-spin text-primary" size={40} />
                </div>
            ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-8">
                    {products.length === 0 ? (
                        <div className="col-span-full text-center py-20 bg-white/40 rounded-3xl border border-dashed border-gray-200">
                            <p className="text-gray-400 font-medium">No medicines found matching your criteria.</p>
                        </div>
                    ) : (
                        products.map(item => (
                            <div key={item.id} className="glass-card p-6 flex flex-col h-full group hover:shadow-xl transition-all duration-300">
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
                                    <div className="flex items-center gap-2 mb-2">
                                        <p className="text-[10px] uppercase tracking-wider text-primary font-bold">{item.product.category}</p>
                                        {item.product.target_age && item.product.target_age !== 'All' && (
                                            <span className="px-2 py-0.5 bg-gray-100 text-gray-500 rounded-full text-[9px] font-bold">
                                                {item.product.target_age}
                                            </span>
                                        )}
                                    </div>
                                    <h3 className="font-bold text-gray-800 text-sm mb-1 leading-tight">{item.product.name}</h3>
                                    <p className="text-xs text-gray-400 mb-2">{item.product.strength} • {item.product.dosage_form}</p>
                                    
                                    {/* Indications tags */}
                                    {item.product.indications && item.product.indications.length > 0 && (
                                        <div className="flex flex-wrap gap-1 mb-3">
                                            {item.product.indications.slice(0, 3).map(tag => (
                                                <span key={tag} className="text-[9px] bg-blue-50/50 text-blue-500 px-2 py-0.5 rounded-md border border-blue-100/30">
                                                    {tag}
                                                </span>
                                            ))}
                                        </div>
                                    )}
                                    
                                    {/* Quantity Selector & Subtotal */}
                                    <div className="flex flex-col sm:flex-row items-center justify-between gap-4 mt-6 mb-2">
                                        <div className="flex items-center bg-gray-50 rounded-xl border border-gray-100 p-1 w-full sm:w-auto">
                                            <button 
                                                onClick={() => setQuantities(prev => ({ ...prev, [item.id]: Math.max(1, (prev[item.id] || 1) - 1) }))}
                                                className="w-8 h-8 flex items-center justify-center bg-white rounded-lg text-gray-500 hover:text-primary transition-all shadow-sm"
                                            >
                                                <Minus size={14} />
                                            </button>
                                            <span className="w-10 text-center text-sm font-black text-gray-800">{quantities[item.id] || 1}</span>
                                            <button 
                                                onClick={() => setQuantities(prev => ({ ...prev, [item.id]: Math.min(item.stock_level, (prev[item.id] || 1) + 1) }))}
                                                className="w-8 h-8 flex items-center justify-center bg-white rounded-lg text-gray-500 hover:text-primary transition-all shadow-sm"
                                            >
                                                <Plus size={14} />
                                            </button>
                                        </div>
                                        <div className="text-right">
                                            <p className="text-[10px] text-gray-400 font-bold uppercase tracking-widest leading-none mb-1">Subtotal</p>
                                            <p className="font-black text-gray-900 text-base">₦{(parseFloat(item.price) * (quantities[item.id] || 1)).toLocaleString()}</p>
                                        </div>
                                    </div>

                                    {item.product.type === 'pom' && (
                                        <p className="text-[9px] text-red-500 font-bold flex items-center gap-1 mt-1 bg-red-50 p-1 rounded-md border border-red-100/50">
                                            <Info size={10} /> Valid prescription required
                                        </p>
                                    )}
                                </div>

                                <div className="flex flex-col mt-auto pt-6 gap-4 border-t border-gray-100/50">
                                    <div className="flex items-center justify-between">
                                        <div>
                                            <span className="text-[10px] text-gray-400 block -mb-1 font-bold uppercase tracking-tight">Unit Price</span>
                                            <span className="font-black text-2xl text-primary">₦{parseFloat(item.price).toLocaleString()}</span>
                                        </div>
                                    </div>
                                    <div className="flex gap-3 w-full">
                                        <button 
                                            onClick={() => {
                                                const qty = quantities[item.id] || 1;
                                                const result = addToCart({
                                                    inventory_id: item.id,
                                                    product_id: item.product.id,
                                                    name: item.product.name,
                                                    price: parseFloat(item.price),
                                                    image: item.product.image_url,
                                                    pharmacy_id: item.pharmacy_id,
                                                    category: item.product.category,
                                                    type: item.product.type,
                                                    quantity: qty,
                                                    stock_level: item.stock_level
                                                });
                                                if (!result.added) {
                                                    if (result.reason === 'mixed_pharmacy') {
                                                        alert('Your bag can only contain items from one pharmacy at a time. Clear it before adding products from another pharmacy.');
                                                    } else {
                                                        alert('This product could not be added to your bag.');
                                                    }
                                                    return;
                                                }

                                                setAddedIds(prev => new Set([...prev, item.id]));
                                                setTimeout(() => {
                                                    setAddedIds(prev => {
                                                        const next = new Set(prev);
                                                        next.delete(item.id);
                                                        return next;
                                                    });
                                                }, 2000);
                                            }}
                                            className={`flex-1 h-12 px-4 rounded-2xl flex items-center justify-center transition-all hover:-translate-y-1 gap-2 font-bold ${
                                                addedIds.has(item.id) 
                                                ? 'bg-green-500 text-white shadow-lg shadow-green-200' 
                                                : 'bg-primary/10 text-primary hover:bg-primary hover:text-white'
                                            }`}
                                            title="Add to Cart"
                                        >
                                            {addedIds.has(item.id) ? <CheckCircle2 size={18} /> : <ShoppingCart size={18} />}
                                            <span className="text-sm">Add</span>
                                        </button>

                                        <button 
                                            onClick={() => {
                                                const qty = quantities[item.id] || 1;
                                                navigate('/checkout', { 
                                                    state: { 
                                                        instantBuy: true, 
                                                        product: {
                                                            inventory_id: item.id,
                                                            product_id: item.product.id,
                                                            name: item.product.name,
                                                            price: parseFloat(item.price),
                                                            image: item.product.image_url,
                                                            pharmacy_id: item.pharmacy_id,
                                                            category: item.product.category,
                                                            type: item.product.type,
                                                            quantity: qty,
                                                            stock_level: item.stock_level
                                                        } 
                                                    } 
                                                });
                                            }}
                                            className="flex-[1.5] h-12 px-2 rounded-2xl bg-orange-500 text-white flex items-center justify-center hover:shadow-lg hover:shadow-orange-500/30 transition-all hover:-translate-y-1 gap-2 font-black text-sm uppercase tracking-widest"
                                        >
                                            Buy Now
                                        </button>
                                    </div>
                                </div>
                            </div>
                        ))
                    )}
                </div>
            )}
            </div>
        </div>
    );
};

export default BrowseProducts;
