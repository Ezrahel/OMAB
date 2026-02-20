import { Link } from 'react-router-dom';
import { Home, ArrowLeft } from 'lucide-react';

const NotFound = () => {
    return (
        <div className="min-h-[70vh] flex items-center justify-center px-6">
            <div className="text-center relative">
                {/* Background Blobs */}
                <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-64 h-64 bg-primary/20 rounded-full blur-3xl -z-10"></div>

                <h1 className="text-9xl font-black text-primary/20 mb-4">404</h1>
                <h2 className="text-3xl font-bold text-gray-900 mb-4">Oops! Page Not Found</h2>
                <p className="text-gray-600 mb-10 max-w-md mx-auto leading-relaxed">
                    The page you are looking for might have been removed, had its name changed, or is temporarily unavailable.
                </p>

                <div className="flex flex-col sm:flex-row gap-4 justify-center">
                    <Link to="/" className="btn btn-primary px-8 py-3 flex items-center gap-2 justify-center">
                        <Home size={18} />
                        Back to Home
                    </Link>
                    <button
                        onClick={() => window.history.back()}
                        className="btn bg-white border border-gray-200 text-gray-700 px-8 py-3 flex items-center gap-2 justify-center hover:bg-gray-50"
                    >
                        <ArrowLeft size={18} />
                        Go Back
                    </button>
                </div>
            </div>
        </div>
    );
};

export default NotFound;
