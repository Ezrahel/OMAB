import { useRef, useState } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { FileText, Upload, X } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import Button from '../../components/ui/Button';
import { Card } from '../../components/ui/Card';
import { Input, Textarea } from '../../components/ui/Field';
import { Alert } from '../../components/ui/Feedback';
import { PageHeader } from '../../components/ui/Layout';
import {
    PHARMACY_DOCUMENT_RULES,
    canPharmacyReapply,
    formatLagosDateTime,
    pharmacyReapplyAvailableAt,
} from '../../../shared/validation';

const formatSize = (bytes) => (bytes < 1024 * 1024 ? `${Math.round(bytes / 1024)} KB` : `${(bytes / (1024 * 1024)).toFixed(1)} MB`);

/** A rejected pharmacy corrects its details, uploads current documents and goes back in the review queue. */
const PharmacyReapply = () => {
    const navigate = useNavigate();
    const { pharmacy, resubmitPharmacyApplication } = useAuth();
    const fileInputRef = useRef(null);
    const [form, setForm] = useState(() => ({
        pharmacyName: pharmacy?.name || '',
        licenseNumber: pharmacy?.license_number || '',
        address: pharmacy?.address || '',
        phone: pharmacy?.phone || '',
    }));
    const [files, setFiles] = useState([]);
    const [fileError, setFileError] = useState(null);
    const [error, setError] = useState(null);
    const [loading, setLoading] = useState(false);

    if (!pharmacy || pharmacy.status !== 'rejected') return <Navigate to="/pharmacy" replace />;

    const allowed = canPharmacyReapply(pharmacy);
    const update = (key) => (e) => setForm((f) => ({ ...f, [key]: e.target.value }));

    const addFiles = (incoming) => {
        const { mimeTypes, maxBytes, maxFiles } = PHARMACY_DOCUMENT_RULES;
        const valid = incoming.filter((f) => mimeTypes.includes(f.type) && f.size > 0 && f.size <= maxBytes);
        if (valid.length !== incoming.length) {
            setFileError(`Some files were skipped. Use PDF, Word, JPEG or PNG files up to ${maxBytes / (1024 * 1024)} MB each.`);
        } else if (files.length + valid.length > maxFiles) {
            setFileError(`You can upload up to ${maxFiles} documents.`);
        } else {
            setFileError(null);
        }
        setFiles((current) => [...current, ...valid].slice(0, maxFiles));
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        if (files.length === 0) {
            setFileError('Upload your current pharmacy licence, plus anything the reason asked for.');
            return;
        }
        setLoading(true);
        setError(null);
        try {
            await resubmitPharmacyApplication(form, files);
            navigate('/pharmacy', { replace: true });
        } catch (err) {
            setError(err.message || 'We couldn’t resubmit your application.');
        } finally {
            setLoading(false);
        }
    };

    return (
        <div className="max-w-2xl space-y-6">
            <PageHeader title="Apply again" description="Correct your details, upload current documents, and we’ll review your pharmacy again." />

            {pharmacy.rejection_reason && (
                <Alert tone="warning" title="Why it wasn’t approved">
                    <span className="whitespace-pre-line">{pharmacy.rejection_reason}</span>
                </Alert>
            )}

            {!allowed ? (
                <Card className="p-6 text-sm text-muted">
                    You can apply again from <span className="font-medium text-ink">{formatLagosDateTime(pharmacyReapplyAvailableAt(pharmacy.rejected_at))}</span>.{' '}
                    <Link to="/pharmacy" className="link">Back to dashboard</Link>
                </Card>
            ) : (
                <Card className="p-6">
                    <form onSubmit={handleSubmit} className="space-y-6">
                        {error && <Alert tone="danger">{error}</Alert>}
                        <div className="grid gap-5 sm:grid-cols-2">
                            <Input label="Pharmacy name" required value={form.pharmacyName} onChange={update('pharmacyName')} autoComplete="organization" />
                            <Input label="PCN licence number" required value={form.licenseNumber} onChange={update('licenseNumber')} />
                        </div>
                        <Textarea label="Address" required rows={2} value={form.address} onChange={update('address')} autoComplete="street-address" />
                        <Input label="Phone number" type="tel" required value={form.phone} onChange={update('phone')} autoComplete="tel" />

                        <div className="space-y-3">
                            <div>
                                <p className="text-sm font-medium">Documents</p>
                                <p className="text-sm text-muted">Your current licence and CAC certificate. PDF, Word, JPEG or PNG, up to 10 MB each. These replace the documents we reviewed before.</p>
                            </div>
                            <button
                                type="button"
                                onClick={() => fileInputRef.current?.click()}
                                className="flex w-full flex-col items-center rounded-lg border border-dashed border-line-strong bg-surface px-6 py-6 text-sm text-ink-soft hover:border-brand-500"
                            >
                                <Upload className="size-5 text-muted" aria-hidden="true" />
                                <span className="mt-2">Choose files</span>
                            </button>
                            <input
                                ref={fileInputRef}
                                type="file"
                                multiple
                                accept={PHARMACY_DOCUMENT_RULES.mimeTypes.join(',')}
                                className="sr-only"
                                onChange={(e) => { addFiles(Array.from(e.target.files || [])); e.target.value = ''; }}
                            />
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
                        </div>

                        <div className="flex gap-3">
                            <Button type="submit" loading={loading}>Resubmit application</Button>
                            <Button to="/pharmacy" variant="secondary">Cancel</Button>
                        </div>
                    </form>
                </Card>
            )}
        </div>
    );
};

export default PharmacyReapply;
