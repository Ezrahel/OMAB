import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { FileText, MailCheck, Upload, X } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import PasswordInput, { isPasswordValid } from '../../components/PasswordInput';
import AuthFrame from '../../components/AuthFrame';
import ConsentCheckbox from '../../components/ConsentCheckbox';
import Button from '../../components/ui/Button';
import { Input, Textarea } from '../../components/ui/Field';
import { Alert } from '../../components/ui/Feedback';
import { PHARMACY_DOCUMENT_RULES } from '../../../shared/validation';
import { dashboardPathFor } from '../../lib/site';

const formatSize = (bytes) => (bytes < 1024 * 1024 ? `${Math.round(bytes / 1024)} KB` : `${(bytes / (1024 * 1024)).toFixed(1)} MB`);

const FormSection = ({ title, description, children }) => (
    <fieldset className="space-y-5 border-t border-line pt-8 first:border-0 first:pt-0">
        <legend className="sr-only">{title}</legend>
        <div>
            <h2 className="text-base font-semibold">{title}</h2>
            {description && <p className="mt-0.5 text-sm text-muted">{description}</p>}
        </div>
        {children}
    </fieldset>
);

const PharmacyRegister = () => {
    const navigate = useNavigate();
    const { signUpPharmacy, user, profile } = useAuth();
    const fileInputRef = useRef(null);
    const [files, setFiles] = useState([]);
    const [isDragging, setIsDragging] = useState(false);
    const [loading, setLoading] = useState(false);
    const [submittedEmail, setSubmittedEmail] = useState(null);
    const [error, setError] = useState(null);
    const [fileError, setFileError] = useState(null);
    const [form, setForm] = useState({ pharmacyName: '', licenseNumber: '', address: '', email: '', phone: '', password: '' });
    const [accepted, setAccepted] = useState(false);

    useEffect(() => {
        if (user && profile) navigate(dashboardPathFor(profile), { replace: true });
    }, [user, profile, navigate]);

    const update = (key) => (e) => setForm((f) => ({ ...f, [key]: e.target.value }));

    const addFiles = (incoming) => {
        const { mimeTypes, maxBytes, maxFiles } = PHARMACY_DOCUMENT_RULES;
        const accepted = incoming.filter((f) => mimeTypes.includes(f.type) && f.size > 0 && f.size <= maxBytes);
        const combined = [...files, ...accepted].slice(0, maxFiles);

        if (accepted.length !== incoming.length) {
            setFileError(`Some files were skipped. Use PDF, Word, JPEG or PNG files up to ${maxBytes / (1024 * 1024)} MB each.`);
        } else if (files.length + accepted.length > maxFiles) {
            setFileError(`You can upload up to ${maxFiles} documents.`);
        } else {
            setFileError(null);
        }
        setFiles(combined);
    };

    const onDrop = (e) => {
        e.preventDefault();
        setIsDragging(false);
        addFiles(Array.from(e.dataTransfer.files || []));
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        if (files.length === 0) {
            setFileError('Upload at least your pharmacy licence.');
            return;
        }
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
            await signUpPharmacy(form.email, form.password, form, files, accepted);
            setSubmittedEmail(form.email);
            window.scrollTo({ top: 0 });
        } catch (err) {
            setError(err.message || 'We couldn’t submit your application.');
        } finally {
            setLoading(false);
        }
    };

    if (submittedEmail) {
        return (
            <AuthFrame title="Application received" wide>
                <div className="space-y-4 text-[15px] text-ink-soft">
                    <div className="flex gap-3 rounded-lg border border-line bg-surface p-4">
                        <MailCheck className="mt-0.5 size-5 shrink-0 text-brand-600" />
                        <p>We sent a confirmation link to <span className="font-medium text-ink">{submittedEmail}</span>. Confirm your email so you can log in.</p>
                    </div>
                    <p>
                        Our compliance team will review your licence and documents, usually within 24 to 48 hours. You can log in while you wait,
                        and we will email you our decision. We’ve also emailed you a copy of what you submitted.
                    </p>
                </div>
                <Button to="/login" variant="secondary" className="mt-8">Go to log in</Button>
            </AuthFrame>
        );
    }

    return (
        <AuthFrame
            wide
            title="Register your pharmacy"
            description="Tell us about your pharmacy and upload your documents. We review every application before a pharmacy can sell."
            footer={<>Already registered? <Link to="/login" className="link">Log in</Link>. Want to know more first? <Link to="/for-pharmacies" className="link">See how it works</Link>.</>}
        >
            <form onSubmit={handleSubmit} className="space-y-8">
                {error && <Alert tone="danger">{error}</Alert>}

                <FormSection title="Pharmacy details">
                    <div className="grid gap-5 sm:grid-cols-2">
                        <Input label="Pharmacy name" required value={form.pharmacyName} onChange={update('pharmacyName')} autoComplete="organization" />
                        <Input label="PCN licence number" required value={form.licenseNumber} onChange={update('licenseNumber')} />
                    </div>
                    <Textarea label="Address" required rows={2} value={form.address} onChange={update('address')} autoComplete="street-address" hint="Street, area and city, as it appears on your licence." />
                    <Input label="Phone number" type="tel" required value={form.phone} onChange={update('phone')} autoComplete="tel" />
                </FormSection>

                <FormSection title="Account" description="You’ll use these to log in to your pharmacy dashboard.">
                    <Input label="Email" type="email" required value={form.email} onChange={update('email')} autoComplete="email" />
                    <PasswordInput value={form.password} onChange={update('password')} showStrength />
                </FormSection>

                <FormSection title="Documents" description="Your pharmacy licence and CAC certificate. PDF, Word, JPEG or PNG, up to 10 MB each.">
                    <div
                        onDragOver={(e) => { e.preventDefault(); setIsDragging(true); }}
                        onDragLeave={() => setIsDragging(false)}
                        onDrop={onDrop}
                        className={`rounded-lg border border-dashed px-6 py-8 text-center transition-colors ${isDragging ? 'border-brand-500 bg-brand-50' : 'border-line-strong bg-surface'}`}
                    >
                        <Upload className="mx-auto size-5 text-muted" aria-hidden="true" />
                        <p className="mt-3 text-sm text-ink-soft">
                            Drag files here, or{' '}
                            <button type="button" onClick={() => fileInputRef.current?.click()} className="link">choose files</button>
                        </p>
                        <input
                            ref={fileInputRef}
                            type="file"
                            multiple
                            accept={PHARMACY_DOCUMENT_RULES.mimeTypes.join(',')}
                            className="sr-only"
                            onChange={(e) => { addFiles(Array.from(e.target.files || [])); e.target.value = ''; }}
                        />
                    </div>
                    {fileError && <p className="text-[13px] text-red-600" role="alert">{fileError}</p>}
                    {files.length > 0 && (
                        <ul className="divide-y divide-line rounded-lg border border-line">
                            {files.map((file, index) => (
                                <li key={`${file.name}-${index}`} className="flex items-center gap-3 px-4 py-2.5 text-sm">
                                    <FileText className="size-4 shrink-0 text-muted" aria-hidden="true" />
                                    <span className="min-w-0 flex-1 truncate">{file.name}</span>
                                    <span className="text-[13px] text-muted tabular">{formatSize(file.size)}</span>
                                    <button type="button" onClick={() => setFiles((f) => f.filter((_, i) => i !== index))} className="rounded p-1 text-muted hover:bg-subtle hover:text-ink" aria-label={`Remove ${file.name}`}>
                                        <X className="size-4" />
                                    </button>
                                </li>
                            ))}
                        </ul>
                    )}
                </FormSection>

                <ConsentCheckbox checked={accepted} onChange={setAccepted} />
                <Button type="submit" size="lg" className="w-full sm:w-auto" loading={loading}>Submit application</Button>
            </form>
        </AuthFrame>
    );
};

export default PharmacyRegister;
