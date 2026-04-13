import { useState, useEffect, useRef, useCallback } from 'react';
import { Upload, FileText, CheckCircle, Clock, X, Loader2 } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';

const Prescriptions = () => {
    const { uploadPrescriptions, fetchPrescriptions } = useAuth();
    const [isUploadModalOpen, setIsUploadModalOpen] = useState(false);
    const [uploadStep, setUploadStep] = useState(1); // 1: Select, 2: Review, 3: Success
    const [prescriptions, setPrescriptions] = useState([]);
    const [loading, setLoading] = useState(true);
    const [uploading, setUploading] = useState(false);
    const [selectedFiles, setSelectedFiles] = useState([]);
    const [notes, setNotes] = useState('');
    const fileInputRef = useRef(null);

    const loadPrescriptions = useCallback(async () => {
        try {
            const data = await fetchPrescriptions();
            setPrescriptions(data);
        } finally {
            setLoading(false);
        }
    }, [fetchPrescriptions]);

    useEffect(() => {
        loadPrescriptions();
    }, [loadPrescriptions]);

    const handleFileChange = (e) => {
        const files = Array.from(e.target.files);
        setSelectedFiles(files);
        if (files.length > 0) setUploadStep(2);
    };

    const handleUpload = async () => {
        if (selectedFiles.length === 0) return;
        setUploading(true);
        try {
            await uploadPrescriptions(selectedFiles, notes);
            setUploadStep(3);
            await loadPrescriptions();
        } catch (error) {
            console.error(error);
            alert("Failed to upload prescriptions: " + error.message);
            setUploadStep(1);
        } finally {
            setUploading(false);
        }
    };

    const closeUpload = () => {
        setIsUploadModalOpen(false);
        setUploadStep(1);
        setSelectedFiles([]);
        setNotes('');
    };

    const formatDate = (dateString) => {
        return new Date(dateString).toLocaleDateString('en-US', {
            month: 'short',
            day: 'numeric',
            year: 'numeric'
        });
    };

    return (
        <div className="space-y-6">
            <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 mb-6">
                <h2 className="text-xl sm:text-2xl font-bold text-gray-800">My Prescriptions</h2>
                <button
                    onClick={() => setIsUploadModalOpen(true)}
                    className="btn btn-primary gap-2 w-full sm:w-auto"
                >
                    <Upload size={18} /> Upload New
                </button>
            </div>

            {/* Prescription List */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-6">
                {loading ? (
                    <div className="col-span-full flex justify-center py-12">
                        <Loader2 className="animate-spin text-primary" size={40} />
                    </div>
                ) : prescriptions.length > 0 ? (
                    prescriptions.map(rx => (
                        <div key={rx.id} className="glass-card p-6 relative group">
                            <div className="flex justify-between items-start mb-4">
                                <div className="p-3 bg-blue-50 text-primary rounded-xl">
                                    <FileText size={24} />
                                </div>
                                <span className={`px-2 py-1 rounded-full text-xs font-bold ${rx.status === 'verified' ? 'bg-green-100 text-green-700' :
                                    rx.status === 'rejected' ? 'bg-red-100 text-red-700' :
                                        'bg-yellow-100 text-yellow-700'
                                    }`}>
                                    {rx.status.charAt(0).toUpperCase() + rx.status.slice(1)}
                                </span>
                            </div>
                            <h3 className="font-bold text-lg mb-1">
                                {rx.image_urls ? `${rx.image_urls.split(',').length} Document(s)` : 'No Documents'}
                            </h3>
                            <p className="text-sm text-gray-500 mb-4 truncate">
                                {rx.notes || 'No notes provided'}
                            </p>
                            <div className="flex items-center gap-2 text-xs text-gray-400">
                                <Clock size={12} /> {formatDate(rx.created_at)}
                            </div>

                            {rx.pharmacist_notes && (
                                <div className="mt-3 p-2 bg-gray-50 rounded-lg border border-gray-100 italic text-[10px] text-gray-500">
                                    <span className="font-bold not-italic">Pharmacist:</span> {rx.pharmacist_notes}
                                </div>
                            )}

                            <div className="absolute top-4 right-12 flex gap-2 opacity-0 group-hover:opacity-100 transition-opacity">
                                {rx.image_urls?.split(',').map((url, i) => (
                                    <a
                                        key={i}
                                        href={url}
                                        target="_blank"
                                        rel="noreferrer"
                                        className="text-primary text-[10px] font-bold bg-blue-50 px-2 py-1 rounded hover:bg-primary hover:text-white"
                                    >
                                        Doc {i + 1}
                                    </a>
                                ))}
                            </div>
                        </div>
                    ))
                ) : null}

                {/* Empty State / Prompt */}
                <div
                    onClick={() => setIsUploadModalOpen(true)}
                    className="border-2 border-dashed border-gray-300 rounded-2xl p-6 flex flex-col items-center justify-center text-center cursor-pointer hover:bg-white/40 transition-colors min-h-[200px]"
                >
                    <div className="w-12 h-12 bg-gray-100 rounded-full flex items-center justify-center text-gray-400 mb-3">
                        <Upload size={20} />
                    </div>
                    <p className="font-medium text-gray-600">Upload a new prescription</p>
                    <p className="text-xs text-gray-400">Multiple files supported (PDF, JPG, PNG)</p>
                </div>
            </div>

            {/* Upload Modal */}
            {isUploadModalOpen && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/20 backdrop-blur-sm p-4">
                    <div className="bg-white rounded-3xl p-8 max-w-md w-full shadow-2xl relative animate-blob">
                        <button onClick={closeUpload} className="absolute top-4 right-4 text-gray-400 hover:text-gray-600">
                            <X size={24} />
                        </button>

                        {uploadStep === 1 && (
                            <div className="text-center">
                                <div className="w-16 h-16 bg-blue-50 text-primary rounded-full flex items-center justify-center mx-auto mb-4">
                                    <Upload size={32} />
                                </div>
                                <h3 className="text-xl font-bold mb-2">Upload Prescription</h3>
                                <p className="text-gray-500 mb-6 text-sm">Please ensure the doctor’s name and date are clearly visible.</p>

                                <div
                                    onClick={() => fileInputRef.current?.click()}
                                    className="border-2 border-dashed border-primary/30 bg-blue-50/50 rounded-xl p-8 mb-6 cursor-pointer hover:bg-blue-50 transition-colors"
                                >
                                    <p className="text-primary font-medium">Click to browse files</p>
                                    <p className="text-xs text-gray-400 mt-1">You can select multiple files</p>
                                </div>
                                <input
                                    type="file"
                                    ref={fileInputRef}
                                    onChange={handleFileChange}
                                    multiple
                                    accept="image/*,.pdf"
                                    className="hidden"
                                />

                                <button onClick={() => setIsUploadModalOpen(false)} className="text-gray-400 text-sm font-bold hover:text-gray-600">
                                    Cancel
                                </button>
                            </div>
                        )}

                        {uploadStep === 2 && (
                            <div className="space-y-6">
                                <div className="text-center">
                                    <h3 className="text-xl font-bold mb-1">Confirm Upload</h3>
                                    <p className="text-sm text-gray-500">{selectedFiles.length} file(s) selected</p>
                                </div>

                                <div className="max-h-32 overflow-y-auto space-y-2 py-2">
                                    {selectedFiles.map((file, idx) => (
                                        <div key={idx} className="flex items-center gap-2 p-3 bg-gray-50 rounded-xl text-xs font-medium text-gray-600">
                                            <FileText size={16} className="text-primary" />
                                            {file.name}
                                        </div>
                                    ))}
                                </div>

                                <div className="space-y-2">
                                    <label className="text-xs font-bold text-gray-400 uppercase tracking-widest ml-1">Notes (Optional)</label>
                                    <textarea
                                        value={notes}
                                        onChange={(e) => setNotes(e.target.value)}
                                        className="w-full bg-gray-50/50 border border-gray-100 rounded-2xl px-4 py-3 outline-none focus:ring-4 focus:ring-primary/10 transition-all text-sm h-24"
                                        placeholder="Add any specific instructions for the pharmacist..."
                                    />
                                </div>

                                <button
                                    onClick={handleUpload}
                                    disabled={uploading}
                                    className="btn btn-primary w-full gap-2 h-14 text-lg"
                                >
                                    {uploading ? (
                                        <Loader2 className="animate-spin" />
                                    ) : (
                                        <>Upload Now</>
                                    )}
                                </button>
                            </div>
                        )}

                        {uploadStep === 3 && (
                            <div className="text-center">
                                <div className="w-16 h-16 bg-green-100 text-green-600 rounded-full flex items-center justify-center mx-auto mb-4">
                                    <CheckCircle size={32} />
                                </div>
                                <h3 className="text-xl font-bold mb-2">Upload Successful!</h3>
                                <p className="text-gray-500 mb-6 text-sm">Your prescription has been submitted for pharmacist review. You will be notified shortly.</p>
                                <button onClick={closeUpload} className="btn btn-primary w-full">
                                    Done
                                </button>
                            </div>
                        )}
                    </div>
                </div>
            )}
        </div>
    );
};

export default Prescriptions;
