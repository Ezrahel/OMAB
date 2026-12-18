import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { MailCheck } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import PasswordInput, { isPasswordValid } from '../../components/PasswordInput';
import AuthFrame from '../../components/AuthFrame';
import ConsentCheckbox from '../../components/ConsentCheckbox';
import Button from '../../components/ui/Button';
import { Input } from '../../components/ui/Field';
import { Alert } from '../../components/ui/Feedback';
import { dashboardPathFor } from '../../lib/site';

const CustomerRegister = () => {
    const navigate = useNavigate();
    const { signUpCustomer, user, profile } = useAuth();
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState(null);
    const [submittedEmail, setSubmittedEmail] = useState(null);
    const [form, setForm] = useState({ fullName: '', email: '', password: '' });
    const [accepted, setAccepted] = useState(false);

    useEffect(() => {
        if (user && profile) navigate(dashboardPathFor(profile), { replace: true });
    }, [user, profile, navigate]);

    const update = (key) => (e) => setForm((f) => ({ ...f, [key]: e.target.value }));

    const handleSignup = async (e) => {
        e.preventDefault();
        if (!accepted) {
            setError('Please accept the Terms of Use and Privacy Policy to continue.');
            return;
        }
        if (!isPasswordValid(form.password)) {
            setError('Your password doesn’t meet all the requirements yet.');
            return;
        }
        setLoading(true);
        setError(null);
        try {
            await signUpCustomer(form.email, form.password, form.fullName, accepted);
            setSubmittedEmail(form.email);
        } catch (err) {
            setError(err.message || 'We couldn’t create your account.');
        } finally {
            setLoading(false);
        }
    };

    if (submittedEmail) {
        return (
            <AuthFrame title="Check your email" footer={<>Wrong address? <button type="button" className="link" onClick={() => setSubmittedEmail(null)}>Start again</button>.</>}>
                <div className="flex gap-3 rounded-lg border border-line bg-surface p-4 text-sm">
                    <MailCheck className="mt-0.5 size-5 shrink-0 text-brand-600" />
                    <p className="text-ink-soft">
                        We sent a confirmation link to <span className="font-medium text-ink">{submittedEmail}</span>. Open it to activate your account, then log in.
                        If it hasn’t arrived in a few minutes, check your spam folder.
                    </p>
                </div>
                <Button to="/login" variant="secondary" className="mt-6 w-full">Go to log in</Button>
            </AuthFrame>
        );
    }

    return (
        <AuthFrame
            title="Create your account"
            description="Order medicines, upload prescriptions and track deliveries."
            footer={<>Already have an account? <Link to="/login" className="link">Log in</Link>. Running a pharmacy? <Link to="/register/pharmacy" className="link">Register it here</Link>.</>}
        >
            <form onSubmit={handleSignup} className="space-y-5">
                {error && <Alert tone="danger">{error}</Alert>}
                <Input label="Full name" required autoComplete="name" value={form.fullName} onChange={update('fullName')} />
                <Input label="Email" type="email" required autoComplete="email" value={form.email} onChange={update('email')} />
                <PasswordInput value={form.password} onChange={update('password')} showStrength />
                <ConsentCheckbox checked={accepted} onChange={setAccepted} />
                <Button type="submit" size="lg" className="w-full" loading={loading}>Create account</Button>
            </form>
        </AuthFrame>
    );
};

export default CustomerRegister;
