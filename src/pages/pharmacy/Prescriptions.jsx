import { useState, useEffect } from 'react';
import { FileText, CheckCircle, XCircle, Loader2, Eye, Clock, User, AlertCircle, MessageSquare } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { sendNotification } from '../../utils/notifications';
import { sendEmail, emailTemplates } from '../../utils/emails';

const PharmacyPrescriptions = () => {
    const { fetchAllPrescriptions, updatePrescriptionStatus } = useAuth();
    const [prescriptions, setPrescriptions] = useState([]);
    const [loading, setLoading] = useState(true);
    const [selectedRx, setSelectedRx] = useState(null);
    const [reviewNotes, setReviewNotes] = useState('');
    const [processing, setProcessing] = useState(false);
    const [filter, setFilter] = useState('pending');

    useEffect(() => {
        loadPrescriptions();
    }, []);

    const loadPrescriptions = async () => {
        setLoading(true);
        const data = await fetchAllPrescriptions();
        setPrescriptions(data);
        setLoading(false);
    };

    const handleStatusUpdate = async (id, status) => {
        setProcessing(true);
        try {
            await updatePrescriptionStatus(id, status, reviewNotes);
            
            // Notify customer
            await sendNotification({
                userId: selectedRx.customer_id,
                title: status === 'verified' ? 'Prescription Verified' : 'Prescription Rejected',
                message: status === 'verified' 
                    ? 'Your prescription has been approved by the pharmacist.' 
                    : `Your prescription was rejected. Note: ${reviewNotes || 'Please contact the pharmacy for details.'}`,
                type: 'prescription',
                link: '/customer/prescriptions'
            });

            // Send Email Notification
            if (selectedRx.customer?.email) {
                const { subject, html } = emailTemplates.prescriptionUpdate(status, reviewNotes);
                await sendEmail({ to: selectedRx.customer.email, subject, html });
            }

            await loadPrescriptions();
            setSelectedRx(null);
            setReviewNotes('');
        } catch (error) {
            console.error(error);
            alert("Failed to update status");
        } finally {
            setProcessing(false);
        }
    };

    const filteredRx = prescriptions.filter(rx => 
        filter === 'all' ? true : rx.status === filter
    );

    if (loading) return (
        <div className="flex items-center justify-center h-64">
            <Loader2 className="animate-spin text-primary" size={40} />
        </div>
    );

    return (
        <div className="space-y-6">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                <div>
                    <h2 className="text-xl font-bold text-gray-800">Prescription Verification</h2>
                    <p className="text-gray-500 text-sm">Review and validate customer uploaded prescriptions</p>
                </div>
                <div className="flex gap-2 bg-white/50 p-1 rounded-2xl border border-gray-100 shadow-sm overflow-x-auto">
                    {['pending', 'verified', 'rejected', 'all'].map(s => (
                        <button
                            key={s}
                            onClick={() => setFilter(s)}
                            className={`px-4 py-2 rounded-xl text-xs font-bold transition-all whitespace-nowrap ${filter === s ? 'bg-primary text-white shadow-md' : 'text-gray-400 hover:bg-white hover:text-gray-600'}`}
                        >
                            {s.toUpperCase()}
                        </button>
                    ))}
                </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                <div className="lg:col-span-2 space-y-4">
                    {filteredRx.length === 0 ? (
                        <div className="glass-card p-12 text-center text-gray-400 italic">
                            No {filter !== 'all' ? filter : ''} prescriptions found.
                        </div>
                    ) : (
                        filteredRx.map(rx => (
                            <div 
                                key={rx.id}
                                onClick={() => setSelectedRx(rx)}
                                className={`glass-card p-6 cursor-pointer transition-all hover:translate-x-1 border-l-4 ${
                                    rx.status === 'verified' ? 'border-l-green-500' : 
                                    rx.status === 'rejected' ? 'border-l-red-500' : 'border-l-amber-500'
                                } ${selectedRx?.id === rx.id ? 'ring-2 ring-primary shadow-xl' : ''}`}
                            >
                                <div className="flex justify-between items-start">
                                    <div className="flex gap-4">
                                        <div className="w-12 h-12 bg-blue-50 text-primary rounded-xl flex items-center justify-center">
                                            <FileText size={24} />
                                        </div>
                                        <div>
                                            <h3 className="font-bold text-gray-900">{rx.customer?.full_name || 'Anonymous Customer'}</h3>
                                            <p className="text-xs text-gray-400 flex items-center gap-1">
                                                <Clock size={12} /> {new Date(rx.created_at).toLocaleDateString()}
                                            </p>
                                        </div>
                                    </div>
                                    <span className={`px-2 py-1 rounded-full text-[10px] font-black uppercase ${
                                        rx.status === 'verified' ? 'bg-green-50 text-green-600' :
                                        rx.status === 'rejected' ? 'bg-red-50 text-red-600' : 'bg-amber-50 text-amber-600'
                                    }`}>
                                        {rx.status}
                                    </span>
                                </div>
                                <div className="mt-4 flex items-center gap-2">
                                    <span className="text-xs text-gray-500">Documents:</span>
                                    <div className="flex -space-x-1">
                                        {rx.image_urls?.split(',').map((_, i) => (
                                            <div key={i} className="w-6 h-6 rounded-md bg-gray-100 border border-white flex items-center justify-center text-[8px] font-bold">
                                                {i + 1}
                                            </div>
                                        ))}
                                    </div>
                                </div>
                            </div>
                        ))
                    )}
                </div>

                <div className="lg:col-span-1">
                    {selectedRx ? (
                        <div className="glass-card p-6 sticky top-6 space-y-6">
                            <h3 className="font-bold text-lg">Review Details</h3>
                            
                            <div className="space-y-4">
                                <div className="p-4 bg-gray-50 rounded-2xl">
                                    <p className="text-[10px] font-black text-gray-400 uppercase tracking-widest mb-1">Customer Notes</p>
                                    <p className="text-sm text-gray-700">{selectedRx.notes || 'No notes provided by customer.'}</p>
                                </div>

                                <div>
                                    <p className="text-[10px] font-black text-gray-400 uppercase tracking-widest mb-2">Prescription Images</p>
                                    <div className="grid grid-cols-2 gap-2">
                                        {selectedRx.image_urls?.split(',').map((url, i) => (
                                            <a key={i} href={url} target="_blank" rel="noreferrer" className="relative group">
                                                <img src={url} alt={`Rx ${i+1}`} className="w-full h-24 object-cover rounded-xl border border-gray-100" />
                                                <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center rounded-xl">
                                                    <Eye className="text-white" size={20} />
                                                </div>
                                            </a>
                                        ))}
                                    </div>
                                </div>

                                <div className="space-y-2 pt-4 border-t border-gray-100">
                                    <label className="text-[10px] font-black text-gray-400 uppercase tracking-widest">Review Decision</label>
                                    <textarea 
                                        value={reviewNotes}
                                        onChange={(e) => setReviewNotes(e.target.value)}
                                        placeholder="Add notes for the customer (e.g. why rejected)..."
                                        className="w-full bg-gray-50 border-none rounded-2xl p-3 text-sm focus:ring-2 ring-primary/20 outline-none h-24"
                                    />
                                    <div className="grid grid-cols-2 gap-2 mt-2">
                                        <button 
                                            onClick={() => handleStatusUpdate(selectedRx.id, 'rejected')}
                                            disabled={processing}
                                            className="py-3 bg-red-50 text-red-600 text-[10px] font-black rounded-xl hover:bg-red-600 hover:text-white transition-all"
                                        >REJECT</button>
                                        <button 
                                            onClick={() => handleStatusUpdate(selectedRx.id, 'verified')}
                                            disabled={processing}
                                            className="py-3 bg-green-500 text-white text-[10px] font-black rounded-xl shadow-lg shadow-green-200 hover:bg-green-600 transition-all"
                                        >APPROVE</button>
                                    </div>
                                </div>
                            </div>
                        </div>
                    ) : (
                        <div className="glass-card p-12 text-center text-gray-400 flex flex-col items-center justify-center gap-4 h-[400px]">
                            <FileText size={48} className="opacity-20" />
                            <p className="text-sm font-medium">Select a prescription to start reviewing</p>
                        </div>
                    ) }
                </div>
            </div>
        </div>
    );
};

export default PharmacyPrescriptions;
