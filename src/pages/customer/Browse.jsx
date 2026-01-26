import { useState } from 'react';
import { Search, Filter, ShoppingCart, Lock } from 'lucide-react';
import { PRODUCTS } from '../../data/products';

const BrowseProducts = () => {
    const [searchTerm, setSearchTerm] = useState('');
    const [category, setCategory] = useState('All');

    const filteredProducts = PRODUCTS.filter(p => {
        const matchesSearch = p.name.toLowerCase().includes(searchTerm.toLowerCase());
        const matchesCategory = category === 'All' || p.category === category;
        return matchesSearch && matchesCategory;
    });

    const categories = ['All', 'Pain Relief', 'Antibiotics', 'Supplements', 'Cold & Flu', 'Malaria', 'Equipment'];

    return (
        <div className="space-y-6">
            {/* Header & Filters */}
            <div className="flex flex-col md:flex-row gap-4 items-center justify-between">
                <div className="relative w-full md:w-96">
                    <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400" size={20} />
                    <input
                        type="text"
                        className="input-glass pl-10"
                        placeholder="Search medicines..."
                        value={searchTerm}
                        onChange={(e) => setSearchTerm(e.target.value)}
                    />
                </div>

                <div className="flex gap-2 overflow-x-auto w-full md:w-auto pb-2">
                    {categories.map(cat => (
                        <button
                            key={cat}
                            onClick={() => setCategory(cat)}
                            className={`px-4 py-2 rounded-full text-sm font-medium whitespace-nowrap transition-colors ${category === cat
                                ? 'bg-primary text-white shadow-lg shadow-blue-500/30'
                                : 'bg-white/50 text-gray-600 hover:bg-white'
                                }`}
                        >
                            {cat}
                        </button>
                    ))}
                </div>
            </div>

            {/* Product Grid */}
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4 sm:gap-6">
                {filteredProducts.map(product => (
                    <div key={product.id} className="glass-card p-4 flex flex-col h-full group">
                        <div className="relative h-48 mb-4 bg-gray-100 rounded-xl overflow-hidden">
                            <img src={product.image} alt={product.name} className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500" />
                            {!product.isOtC && (
                                <div className="absolute top-2 right-2 bg-red-500 text-white text-xs font-bold px-2 py-1 rounded-md flex items-center gap-1">
                                    <Lock size={12} /> POM
                                </div>
                            )}
                        </div>

                        <div className="mb-auto">
                            <p className="text-xs text-gray-500 mb-1">{product.category}</p>
                            <h3 className="font-bold text-gray-800 mb-1">{product.name}</h3>
                            <div className="flex items-center gap-1 mb-3">
                                <span className="text-yellow-400 text-sm">★</span>
                                <span className="text-sm font-medium text-gray-600">{product.rating}</span>
                            </div>
                        </div>

                        <div className="flex items-center justify-between mt-4">
                            <span className="font-bold text-lg text-primary">₦{product.price.toLocaleString()}</span>
                            <button className="w-10 h-10 rounded-full bg-blue-50 text-primary flex items-center justify-center hover:bg-primary hover:text-white transition-colors">
                                <ShoppingCart size={18} />
                            </button>
                        </div>
                    </div>
                ))}
            </div>
        </div>
    );
};

export default BrowseProducts;
