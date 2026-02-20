import { useState, useEffect } from 'react';
import { Search, ShoppingCart, Loader2, Package, Info } from 'lucide-react';
import { supabase } from '../../lib/supabase';

const Wholesale = () => {
    const [searchTerm, setSearchTerm] = useState('');
    const [products, setProducts] = useState([]);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        const fetchBulkProducts = async () => {
            try {
                setLoading(true);
                // Fetch products that are marked as bulk available
                let { data, error } = await supabase
                    .from('products')
                    .select('*')
                    .eq('is_bulk_available', true);

                if (error) throw error;

                // Simple filtering on client side for search term
                const filtered = data.filter(item =>
                    item.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
                    item.generic_name?.toLowerCase().includes(searchTerm.toLowerCase())
                );

                setProducts(filtered);
            } catch (error) {
                console.error('Error fetching wholesale products:', error);
            } finally {
                setLoading(false);
            }
        };

        fetchBulkProducts();
    }, [searchTerm]);

    return (
        <div className="space-y-6">
            <div className="bg-gradient-to-r from-blue-600 to-primary rounded-[2rem] p-8 sm:p-12 text-white relative overflow-hidden shadow-2xl shadow-blue-500/20">
                <Package className="absolute -right-8 -bottom-8 text-white/10" size={240} />
                <div className="relative z-10 max-w-2xl">
                    <h2 className="text-3xl sm:text-4xl font-black mb-4 tracking-tight">Wholesale & Bulk Registry</h2>
                    <p className="text-blue-50 font-medium text-lg mb-0 leading-relaxed opacity-90">
                        Get massive discounts on bulk medical supplies. Ideal for smaller clinics, retail pharmacies, and institutional buyers.
                    </p>
                </div>
            </div>

            {/* Search */}
            <div className="flex flex-col md:flex-row gap-4 items-center justify-between">
                <div className="relative w-full md:w-96">
                    <Search className="absolute left-4 top-1/2 transform -translate-y-1/2 text-gray-400" size={18} />
                    <input
                        type="text"
                        className="w-full bg-white/50 border border-white/20 backdrop-blur-md rounded-2xl py-3 pl-12 pr-4 text-sm focus:ring-2 focus:ring-primary/20 transition-all outline-none shadow-sm"
                        placeholder="Search bulk supplies..."
                        value={searchTerm}
                        onChange={(e) => setSearchTerm(e.target.value)}
                    />
                </div>
            </div>

            {/* Info Box */}
            <div className="bg-amber-50 border border-amber-100/50 rounded-2xl p-4 flex gap-3 text-amber-800">
                <Info className="flex-shrink-0 mt-0.5" size={18} />
                <div className="text-xs font-semibold leading-relaxed">
                    Bulk purchases require a minimum quantity specified on each product. Prices shown are pre-tax and exclusive of delivery fees.
                </div>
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
                            <p className="text-gray-400 font-medium">No bulk items available at the moment.</p>
                        </div>
                    ) : (
                        products.map(product => (
                            <div key={product.id} className="glass-card p-4 flex flex-col h-full group hover:shadow-xl transition-all duration-300">
                                <div className="relative h-44 mb-4 bg-gray-50 rounded-2xl overflow-hidden shadow-inner">
                                    <div className="absolute inset-0 bg-gradient-to-t from-gray-900/10 to-transparent"></div>
                                    <img
                                        src={product.image_url || '/placeholder-med.jpg'}
                                        alt={product.name}
                                        className="w-full h-full object-contain p-4 group-hover:scale-110 transition-transform duration-500"
                                    />
                                    <div className="absolute top-2 left-2 bg-blue-600 text-white text-[10px] font-black px-2.5 py-1 rounded-lg shadow-lg flex items-center gap-1">
                                        BATCH OFFER
                                    </div>
                                </div>

                                <div className="mb-auto">
                                    <p className="text-[10px] uppercase tracking-wider text-primary font-bold mb-1">{product.category}</p>
                                    <h3 className="font-bold text-gray-800 text-sm mb-1 leading-tight">{product.name}</h3>
                                    <div className="bg-gray-50 rounded-lg px-2 py-1 inline-flex items-center gap-1.5 mb-3 border border-gray-100">
                                        <Package size={12} className="text-gray-400" />
                                        <span className="text-[10px] text-gray-500 font-bold">Min: {product.bulk_min_quantity} units</span>
                                    </div>
                                </div>

                                <div className="flex items-center justify-between mt-4">
                                    <div>
                                        <span className="text-[10px] text-gray-400 block -mb-1 font-medium italic">Bulk Price</span>
                                        <span className="font-black text-xl text-blue-600 tracking-tighter">₦{parseFloat(product.bulk_price).toLocaleString()}</span>
                                    </div>
                                    <button className="w-11 h-11 rounded-2xl bg-primary text-white flex items-center justify-center hover:shadow-lg hover:shadow-blue-500/40 transition-all hover:-translate-y-1">
                                        <ShoppingCart size={18} />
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

export default Wholesale;
