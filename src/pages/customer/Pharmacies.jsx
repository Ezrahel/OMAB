import { useState, useEffect } from 'react';
import { supabase } from '../../lib/supabase';
import { MapPin, Phone, Mail, ArrowRight, Loader2, Search } from 'lucide-react';
import { useNavigate } from 'react-router-dom';

const Pharmacies = () => {
    const [loading, setLoading] = useState(true);
    const [pharmacies, setPharmacies] = useState([]);
    const [searchTerm, setSearchTerm] = useState('');
    const navigate = useNavigate();

    useEffect(() => {
        fetchPharmacies();
    }, []);

    const fetchPharmacies = async () => {
        try {
            const { data, error } = await supabase
                .from('pharmacies')
                .select('*')
                .eq('status', 'approved')
                .order('name');

            if (error) throw error;
            setPharmacies(data || []);
        } catch (error) {
            console.error('Error fetching pharmacies:', error);
        } finally {
            setLoading(false);
        }
    };

    const filteredPharmacies = pharmacies.filter(p =>
        p.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
        p.address.toLowerCase().includes(searchTerm.toLowerCase())
    );

    if (loading) {
        return (
            <div className="flex items-center justify-center h-full min-h-[400px]">
                <Loader2 className="animate-spin text-primary" size={40} />
            </div>
        );
    }

    return (
        <div className="space-y-8 animate-in fade-in slide-in-from-bottom-4 duration-700">
            <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-6">
                <div>
                    <h2 className="text-3xl font-black text-gray-900 tracking-tight">Browse Pharmacies</h2>
                    <p className="text-gray-500 mt-1 font-medium">Find and shop from our verified pharmacy partners</p>
                </div>

                <div className="relative group w-full md:w-80">
                    <input
                        type="text"
                        placeholder="Search pharmacies by name or location..."
                        value={searchTerm}
                        onChange={(e) => setSearchTerm(e.target.value)}
                        className="w-full bg-white border border-gray-100 rounded-2xl px-5 py-3 pl-12 focus:ring-4 focus:ring-primary/10 focus:border-primary outline-none transition-all font-medium text-gray-800 shadow-sm"
                    />
                    <Search className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400 group-focus-within:text-primary transition-colors" size={20} />
                </div>
            </div>

            {filteredPharmacies.length === 0 ? (
                <div className="glass-card p-16 text-center space-y-4">
                    <div className="w-20 h-20 bg-gray-50 rounded-full flex items-center justify-center text-gray-300 mx-auto">
                        <MapPin size={40} />
                    </div>
                    <h3 className="text-xl font-bold text-gray-800">No pharmacies found</h3>
                    <p className="text-gray-500 max-w-xs mx-auto">Try adjusting your search or check back later for new partners.</p>
                </div>
            ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                    {filteredPharmacies.map((pharmacy) => (
                        <div key={pharmacy.id} className="glass-card group hover:shadow-2xl hover:shadow-blue-500/10 transition-all duration-500 border-transparent hover:border-blue-100/50 overflow-hidden flex flex-col h-full">
                            <div className="p-8 space-y-6 flex-1">
                                <div className="flex items-start justify-between">
                                    <div className="w-16 h-16 rounded-2xl bg-blue-50 border border-blue-100 flex items-center justify-center group-hover:scale-110 transition-transform duration-500">
                                        <span className="text-2xl font-black text-primary">{pharmacy.name[0]}</span>
                                    </div>
                                    <div className="px-3 py-1 bg-green-50 text-green-600 rounded-full text-[10px] font-black uppercase tracking-widest border border-green-100">
                                        Verified
                                    </div>
                                </div>

                                <div>
                                    <h3 className="text-xl font-bold text-gray-900 group-hover:text-primary transition-colors">{pharmacy.name}</h3>
                                    <div className="flex items-start gap-2 mt-3 text-gray-500">
                                        <MapPin size={16} className="mt-0.5 flex-shrink-0" />
                                        <p className="text-sm leading-relaxed">{pharmacy.address}</p>
                                    </div>
                                </div>

                                <div className="space-y-2 pt-4 border-t border-gray-100/50">
                                    <div className="flex items-center gap-2 text-xs font-medium text-gray-400">
                                        <Phone size={14} /> {pharmacy.phone}
                                    </div>
                                    <div className="flex items-center gap-2 text-xs font-medium text-gray-400">
                                        <Mail size={14} /> {pharmacy.email}
                                    </div>
                                </div>
                            </div>

                            <button
                                onClick={() => navigate(`/customer/browse?pharmacy=${pharmacy.id}`)}
                                className="w-full py-4 bg-gray-50 group-hover:bg-primary group-hover:text-white transition-all font-black text-sm uppercase tracking-widest flex items-center justify-center gap-2"
                            >
                                View Catalog <ArrowRight size={18} className="group-hover:translate-x-2 transition-transform" />
                            </button>
                        </div>
                    ))}
                </div>
            )}
        </div>
    );
};

export default Pharmacies;
