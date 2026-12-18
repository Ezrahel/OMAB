import { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import PasswordInput from '../components/PasswordInput';
import AuthFrame from '../components/AuthFrame';
import Button from '../components/ui/Button';
import { Input } from '../components/ui/Field';
import { Alert } from '../components/ui/Feedback';
import { dashboardPathFor } from '../lib/site';

const Login = () => {
    const navigate = useNavigate();
    const location = useLocation();
    const { signIn, profile, user } = useAuth();
    const [email, setEmail] = useState('');
    const [password, setPassword] = useState('');
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState(null);

    // Once signed in, return to the page that required login, or the role's dashboard.
    useEffect(() => {
        if (!user || !profile) return;
        const from = location.state?.from?.pathname;
        navigate(from && from !== '/login' ? from : dashboardPathFor(profile), { replace: true });
    }, [user, profile, navigate, location.state]);

    const handleLogin = async (e) => {
        e.preventDefault();
        setLoading(true);
        setError(null);
        try {
            await signIn(email, password);
        } catch (err) {
            setError(err.message === 'Invalid login credentials' ? 'That email and password don’t match an account.' : (err.message || 'Could not sign you in.'));
            setLoading(false);
        }
    };

    return (
        <AuthFrame
            title="Log in"
            description="Welcome back. Log in to your customer, pharmacy or admin account."
            footer={<>New to OMAB? <Link to="/register/customer" className="link">Create an account</Link> or <Link to="/register/pharmacy" className="link">register a pharmacy</Link>.</>}
        >
            <form onSubmit={handleLogin} className="space-y-5">
                {error && <Alert tone="danger">{error}</Alert>}
                <Input label="Email" type="email" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
                <div>
                    <PasswordInput value={password} onChange={(e) => setPassword(e.target.value)} />
                    <div className="mt-2 text-right">
                        <Link to="/forgot-password" className="text-[13px] text-muted hover:text-ink">Forgot password?</Link>
                    </div>
                </div>
                <Button type="submit" size="lg" className="w-full" loading={loading}>Log in</Button>
            </form>
        </AuthFrame>
    );
};

export default Login;
