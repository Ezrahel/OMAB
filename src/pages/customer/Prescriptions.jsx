import { useState } from 'react';
import { Upload, FileText, CheckCircle, Clock, AlertCircle, X } from 'lucide-react';

const Prescriptions = () => {
    const [isUploadModalOpen, setIsUploadModalOpen] = useState(false);
    const [uploadStep, setUploadStep] = useState(1); // 1: Select, 2: Review, 3: Success

    const prescriptions = [
        { id: 'RX-9928', date: 'Oct 24, 2024', doctor: 'Dr. A. Ibrahim', status: 'Approved', items: 'Amoxicillin 500mg' },
        { id: 'RX-9929', date: 'Oct 10, 2024', doctor: 'Dr. B. Okafor', status: 'Pending', items: 'Lisinopril 10mg' },
    ];

    const handleUpload = () => {
        // Simulate upload
        setUploadStep(2);
        setTimeout(() => setUploadStep(3), 1500);
    };

    const closeUpload = () => {
        setIsUploadModalOpen(false);
        setUploadStep(1);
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
                {prescriptions.map(rx => (
                    <div key={rx.id} className="glass-card p-6 relative group">
                        <div className="flex justify-between items-start mb-4">
                            <div className="p-3 bg-blue-50 text-primary rounded-xl">
                                <FileText size={24} />
                            </div>
                            <span className={`px-2 py-1 rounded-full text-xs font-bold ${rx.status === 'Approved' ? 'bg-green-100 text-green-700' : 'bg-yellow-100 text-yellow-700'
                                }`}>
                                {rx.status}
                            </span>
                        </div>
                        <h3 className="font-bold text-lg mb-1">{rx.items}</h3>
                        <p className="text-sm text-gray-500 mb-4">Prescribed by {rx.doctor}</p>
                        <div className="flex items-center gap-2 text-xs text-gray-400">
                            <Clock size={12} /> {rx.date}
                        </div>

                        <div className="absolute top-4 right-12 opacity-0 group-hover:opacity-100 transition-opacity">
                            <button className="text-primary text-sm font-semibold hover:underline">View</button>
                        </div>
                    </div>
                ))}

                {/* Empty State / Prompt */}
                <div
                    onClick={() => setIsUploadModalOpen(true)}
                    className="border-2 border-dashed border-gray-300 rounded-2xl p-6 flex flex-col items-center justify-center text-center cursor-pointer hover:bg-white/40 transition-colors min-h-[200px]"
                >
                    <div className="w-12 h-12 bg-gray-100 rounded-full flex items-center justify-center text-gray-400 mb-3">
                        <Upload size={20} />
                    </div>
                    <p className="font-medium text-gray-600">Upload a new prescription</p>
                    <p className="text-xs text-gray-400">PDF, JPG or PNG</p>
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

                                <div className="border-2 border-dashed border-primary/30 bg-blue-50/50 rounded-xl p-8 mb-6 cursor-pointer hover:bg-blue-50 transition-colors">
                                    <p className="text-primary font-medium">Click to browse files</p>
                                </div>

                                <button onClick={handleUpload} className="btn btn-primary w-full">
                                    Simulate Upload
                                </button>
                            </div>
                        )}

                        {uploadStep === 2 && (
                            <div className="text-center py-8">
                                <div className="w-16 h-16 border-4 border-blue-100 border-t-primary rounded-full animate-spin mx-auto mb-4"></div>
                                <h3 className="text-lg font-bold">Verifying Document...</h3>
                                <p className="text-sm text-gray-500">Our AI is checking for validity.</p>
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
