import { useNavigate } from 'react-router-dom';
import Button from '../components/ui/Button';

const NotFound = () => {
    const navigate = useNavigate();
    return (
        <div className="page-container flex min-h-[60vh] flex-col items-start justify-center py-20">
            <p className="font-mono text-sm text-muted">404</p>
            <h1 className="mt-3 text-4xl font-semibold">We couldn’t find that page.</h1>
            <p className="mt-3 max-w-md text-muted">The link may be broken, or the page may have moved.</p>
            <div className="mt-8 flex gap-3">
                <Button to="/">Back to home</Button>
                <Button variant="secondary" onClick={() => navigate(-1)}>Go back</Button>
            </div>
        </div>
    );
};

export default NotFound;
