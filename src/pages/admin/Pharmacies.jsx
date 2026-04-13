import { useState, useEffect } from 'react';
import { supabase } from '../../lib/supabase';
import { ShieldCheck, XCircle, CheckCircle, FileText, Loader2 } from 'lucide-react';

const Pharmacies = () => {
    const [loading, setLoading] = useState(true);
    const [pharmacies, setPharmacies] = useState([]);
    const [actionLoading, setActionLoading] = useState(null);

    useEffect(() => {
        fetchPharmacies();
    }, []);

    const fetchPharmacies = async () => {
        try {
            const { data, error } = await supabase
                .from('pharmacies')
                .select('*')
                .order('created_at', { ascending: false });

            if (error) throw error;

            const pharmaciesWithSignedDocs = await Promise.all((data || []).map(async (pharmacy) => {
                const rawDocs = (pharmacy.documents_url || '')
                    .split(',')
                    .map((entry) => entry.trim())
                    .filter(Boolean);

                const signedDocuments = await Promise.all(rawDocs.map(async (entry) => {
                    if (entry.startsWith('http://') || entry.startsWith('https://')) {
                        return entry;
                    }

                    const { data: signedData, error: signedError } = await supabase.storage
                        .from('pharmacy-docs')
                        .createSignedUrl(entry, 60 * 30);

                    if (signedError) {
                        console.error('Signed pharmacy document URL error:', signedError);
                        return '';
                    }

                    return signedData?.signedUrl || '';
                }));

                return {
                    ...pharmacy,
                    signed_documents: signedDocuments.filter(Boolean)
                };
            }));

            setPharmacies(pharmaciesWithSignedDocs);
        } catch (error) {
            console.error('Error fetching pharmacies:', error);
            alert('Failed to load data');
        } finally {
            setLoading(false);
        }
    };

    const handleStatusUpdate = async (id, newStatus) => {
        setActionLoading(id);
        try {
            const { error } = await supabase
                .from('pharmacies')
                .update({ status: newStatus })
                .eq('id', id);

            if (error) throw error;

            // Update local state
            setPharmacies(pharmacies.map(p =>
                p.id === id ? { ...p, status: newStatus } : p
            ));
        } catch (error) {
            console.error('Error updating status:', error);
            alert('Failed to update status');
        } finally {
            setActionLoading(null);
        }
    };

    if (loading) {
        return (
            <div className="flex items-center justify-center h-full">
                <Loader2 className="animate-spin text-primary" size={40} />
            </div>
        );
    }

    return (
        <div className="space-y-6">
            <div className="flex flex-col sm:flex-row justify-between items-start sm:items-end gap-4">
                <div>
                    <h2 className="text-lg sm:text-xl font-bold text-gray-800">Registration Requests</h2>
                    <p className="text-gray-500 text-sm">Review and approve pharmacy partner applications</p>
                </div>
                <div className="flex gap-2 text-sm font-medium bg-white/50 p-1 rounded-lg w-full sm:w-auto justify-center">
                    <button className="px-3 py-1.5 bg-white shadow-sm rounded-md text-primary">All</button>
                    <button className="px-3 py-1.5 text-gray-500 hover:text-gray-700">Pending</button>
                </div>
            </div>

            <div className="bg-white/60 backdrop-blur-md rounded-2xl shadow-sm border border-gray-100 overflow-hidden">
                <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse">
                        <thead>
                            <tr className="bg-gray-50/50 border-b border-gray-100 text-xs uppercase text-gray-500 font-bold tracking-wider">
                                <th className="px-6 py-4">Pharmacy Name</th>
                                <th className="px-6 py-4">License No.</th>
                                <th className="px-6 py-4">Contact Info</th>
                                <th className="px-6 py-4">Documents</th>
                                <th className="px-6 py-4">Status</th>
                                <th className="px-6 py-4 text-right">Actions</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-gray-100">
                            {pharmacies.length === 0 ? (
                                <tr>
                                    <td colSpan="6" className="px-6 py-12 text-center text-gray-400">
                                        No registrations found.
                                    </td>
                                </tr>
                            ) : (
                                pharmacies.map((pharmacy) => (
                                    <tr key={pharmacy.id} className="hover:bg-blue-50/30 transition-colors group">
                                        <td className="px-6 py-4">
                                            <div className="font-semibold text-gray-900">{pharmacy.name}</div>
                                            <div className="text-xs text-gray-500 truncate max-w-[150px]">{pharmacy.address}</div>
                                        </td>
                                        <td className="px-6 py-4">
                                            <span className="font-mono text-xs bg-gray-100 px-2 py-1 rounded text-gray-700 font-medium">
                                                {pharmacy.license_number}
                                            </span>
                                        </td>
                                        <td className="px-6 py-4">
                                            <div className="text-sm">
                                                <div className="text-gray-900">{pharmacy.email}</div>
                                                <div className="text-gray-500 text-xs">{pharmacy.phone}</div>
                                            </div>
                                        </td>
                                        <td className="px-6 py-4">
                                            {pharmacy.signed_documents?.length ? (
                                                <div className="flex flex-wrap gap-2">
                                                    {pharmacy.signed_documents.map((url, index) => (
                                                        <a
                                                            key={index}
                                                            href={url}
                                                            target="_blank"
                                                            rel="noopener noreferrer"
                                                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-blue-50 text-blue-600 hover:bg-blue-100 hover:text-blue-800 text-xs font-semibold transition-colors"
                                                            title={`Document ${index + 1}`}
                                                        >
                                                            <FileText size={14} />
                                                            Doc {index + 1}
                                                        </a>
                                                    ))}
                                                </div>
                                            ) : (
                                                <span className="text-xs text-gray-400 italic">No file</span>
                                            )}
                                        </td>
                                        <td className="px-6 py-4">
                                            <StatusBadge status={pharmacy.status} />
                                        </td>
                                        <td className="px-6 py-4 text-right">
                                            {pharmacy.status === 'pending' && (
                                                <div className="flex items-center justify-end gap-2">
                                                    <button
                                                        onClick={() => handleStatusUpdate(pharmacy.id, 'approved')}
                                                        disabled={actionLoading === pharmacy.id}
                                                        className="p-2 rounded-xl bg-green-50 text-green-600 hover:bg-green-100 hover:shadow-md transition-all disabled:opacity-50"
                                                        title="Approve"
                                                    >
                                                        {actionLoading === pharmacy.id ? <Loader2 className="animate-spin" size={18} /> : <CheckCircle size={18} />}
                                                    </button>
                                                    <button
                                                        onClick={() => handleStatusUpdate(pharmacy.id, 'rejected')}
                                                        disabled={actionLoading === pharmacy.id}
                                                        className="p-2 rounded-xl bg-red-50 text-red-600 hover:bg-red-100 hover:shadow-md transition-all disabled:opacity-50"
                                                        title="Reject"
                                                    >
                                                        {actionLoading === pharmacy.id ? <Loader2 className="animate-spin" size={18} /> : <XCircle size={18} />}
                                                    </button>
                                                </div>
                                            )}
                                        </td>
                                    </tr>
                                ))
                            )}
                        </tbody>
                    </table>
                </div>
            </div>
        </div>
    );
};

const StatusBadge = ({ status }) => {
    const styles = {
        pending: 'bg-yellow-100 text-yellow-700 border-yellow-200',
        approved: 'bg-green-100 text-green-700 border-green-200',
        rejected: 'bg-red-100 text-red-700 border-red-200'
    };

    return (
        <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-bold border ${styles[status] || styles.pending} capitalize`}>
            {status}
        </span>
    );
};

export default Pharmacies;
