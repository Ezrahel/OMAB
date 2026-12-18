import { useEffect, useRef, useState } from 'react';
import { ExternalLink, FileText, Upload, X } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import Button from '../../components/ui/Button';
import Modal from '../../components/ui/Modal';
import StatusBadge from '../../components/StatusBadge';
import { Input, Textarea } from '../../components/ui/Field';
import { Alert, EmptyState, PageLoader } from '../../components/ui/Feedback';
import { PageHeader } from '../../components/ui/Layout';
import { formatDate } from '../../lib/format';
import { lagosToday, prescriptionDisplayStatus } from '../../../shared/prescriptions';

const ACCEPTED = 'image/jpeg,image/png,image/webp,image/heic,application/pdf';
const MAX_BYTES = 10 * 1024 * 1024;

const UploadDialog = ({ open, onClose, onUploaded }) => {
    const { uploadPrescriptions } = useAuth();
    const inputRef = useRef(null);
    const [files, setFiles] = useState([]);
    const [notes, setNotes] = useState('');
    const [prescriberName, setPrescriberName] = useState('');
    const [issuedOn, setIssuedOn] = useState('');
    const [error, setError] = useState(null);
    const [uploading, setUploading] = useState(false);

    const reset = () => { setFiles([]); setNotes(''); setPrescriberName(''); setIssuedOn(''); setError(null); };
    const close = () => { reset(); onClose(); };

    const addFiles = (incoming) => {
        const ok = incoming.filter((f) => f.size <= MAX_BYTES);
        setError(ok.length !== incoming.length ? 'Some files are over 10 MB and were skipped.' : null);
        setFiles((prev) => [...prev, ...ok].slice(0, 5));
    };

    const submit = async () => {
        if (files.length === 0) {
            setError('Choose at least one photo or scan of your prescription.');
            return;
        }
        setUploading(true);
        setError(null);
        try {
            await uploadPrescriptions(files, notes.trim(), { prescriberName, issuedOn });
            reset();
            onUploaded();
        } catch (err) {
            setError(err.message || 'Upload failed. Please try again.');
        } finally {
            setUploading(false);
        }
    };

    return (
        <Modal
            open={open}
            onClose={close}
            title="Upload a prescription"
            description="A pharmacist will review it, usually within a few hours."
            footer={<>
                <Button variant="secondary" onClick={close}>Cancel</Button>
                <Button onClick={submit} loading={uploading}>Upload</Button>
            </>}
        >
            <div className="space-y-5">
                {error && <Alert tone="danger">{error}</Alert>}
                <button
                    type="button"
                    onClick={() => inputRef.current?.click()}
                    className="flex w-full flex-col items-center rounded-lg border border-dashed border-line-strong bg-surface px-6 py-8 text-center transition-colors hover:bg-subtle"
                >
                    <Upload className="size-5 text-muted" aria-hidden="true" />
                    <span className="mt-3 text-sm font-medium">Choose files</span>
                    <span className="mt-0.5 text-[13px] text-muted">Photos or PDF, up to 10 MB each</span>
                </button>
                <input ref={inputRef} type="file" multiple accept={ACCEPTED} className="sr-only" onChange={(e) => { addFiles(Array.from(e.target.files || [])); e.target.value = ''; }} />

                {files.length > 0 && (
                    <ul className="divide-y divide-line rounded-lg border border-line">
                        {files.map((file, i) => (
                            <li key={`${file.name}-${i}`} className="flex items-center gap-3 px-3 py-2 text-sm">
                                <FileText className="size-4 shrink-0 text-muted" aria-hidden="true" />
                                <span className="min-w-0 flex-1 truncate">{file.name}</span>
                                <button type="button" onClick={() => setFiles((f) => f.filter((_, j) => j !== i))} className="rounded p-1 text-muted hover:bg-subtle" aria-label={`Remove ${file.name}`}>
                                    <X className="size-4" />
                                </button>
                            </li>
                        ))}
                    </ul>
                )}

                <div className="grid gap-5 sm:grid-cols-2">
                    <Input label="Doctor’s name" optional value={prescriberName} onChange={(e) => setPrescriberName(e.target.value)} maxLength={120} placeholder="As written on the prescription" />
                    <Input label="Date on the prescription" optional type="date" value={issuedOn} max={lagosToday()} onChange={(e) => setIssuedOn(e.target.value)} />
                </div>

                <Textarea label="Note for the pharmacist" optional value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="e.g. This is a refill of my usual blood pressure medicine." />
            </div>
        </Modal>
    );
};

const Prescriptions = () => {
    const { fetchPrescriptions } = useAuth();
    const [state, setState] = useState({ loading: true, items: [] });
    const [dialogOpen, setDialogOpen] = useState(false);
    const [justUploaded, setJustUploaded] = useState(false);

    useEffect(() => {
        let cancelled = false;
        fetchPrescriptions().then((items) => { if (!cancelled) setState({ loading: false, items }); });
        return () => { cancelled = true; };
    }, [fetchPrescriptions]);

    const handleUploaded = async () => {
        setDialogOpen(false);
        setJustUploaded(true);
        setState({ loading: false, items: await fetchPrescriptions() });
    };

    return (
        <div>
            <PageHeader
                title="Prescriptions"
                description="A pharmacist records which medicines each prescription covers, how many, and until when. Each order uses up part of it."
                actions={<Button onClick={() => setDialogOpen(true)}><Upload /> Upload prescription</Button>}
            />

            {justUploaded && <Alert tone="success" className="mb-5">Uploaded. We’ll notify you as soon as a pharmacist has reviewed it.</Alert>}

            {state.loading ? <PageLoader /> : state.items.length === 0 ? (
                <EmptyState icon={FileText} title="No prescriptions yet" action={<Button variant="secondary" onClick={() => setDialogOpen(true)}>Upload your first prescription</Button>}>
                    Upload a clear photo or scan of a prescription from your doctor.
                </EmptyState>
            ) : (
                <ul className="divide-y divide-line rounded-lg border border-line bg-white">
                    {state.items.map((rx) => {
                        const files = (rx.image_urls || '').split(',').filter(Boolean);
                        const displayStatus = prescriptionDisplayStatus(rx);
                        return (
                            <li key={rx.id} className="space-y-3 px-5 py-4">
                                <div className="flex flex-wrap items-center justify-between gap-3">
                                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                                        <StatusBadge status={displayStatus} />
                                        <span className="text-sm text-muted">Uploaded {formatDate(rx.created_at)}</span>
                                        {rx.status === 'verified' && rx.valid_until && (
                                            <span className="text-sm text-muted">
                                                {displayStatus === 'expired' ? 'Expired' : 'Valid until'} {formatDate(`${rx.valid_until}T12:00:00`)}
                                            </span>
                                        )}
                                    </div>
                                    <div className="flex flex-wrap gap-2">
                                        {files.map((url, i) => (
                                            <a key={url} href={url} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1.5 rounded-md border border-line px-2.5 py-1 text-[13px] text-ink-soft hover:bg-subtle">
                                                Document {i + 1} <ExternalLink className="size-3.5" aria-hidden="true" />
                                            </a>
                                        ))}
                                    </div>
                                </div>
                                {rx.status === 'verified' && (rx.items || []).length > 0 && (
                                    <div className="rounded-md border border-line">
                                        <p className="border-b border-line px-3 py-2 text-[13px] text-muted">
                                            Covers{rx.prescriber_name ? ` · prescribed by ${rx.prescriber_name}` : ''}
                                        </p>
                                        <ul className="divide-y divide-line text-sm">
                                            {rx.items.map((item) => {
                                                const left = Math.max(0, item.quantity_approved - item.quantity_dispensed);
                                                return (
                                                    <li key={item.id} className="flex items-center justify-between gap-3 px-3 py-2">
                                                        <span>{item.product?.name}{item.product?.strength ? ` · ${item.product.strength}` : ''}</span>
                                                        <span className="tabular text-muted">{left} of {item.quantity_approved} left</span>
                                                    </li>
                                                );
                                            })}
                                        </ul>
                                    </div>
                                )}
                                {displayStatus === 'expired' && (
                                    <p className="text-sm text-muted">This prescription has expired. Upload a current one to buy these medicines again.</p>
                                )}
                                {rx.notes && <p className="text-sm text-ink-soft"><span className="text-muted">Your note:</span> {rx.notes}</p>}
                                {rx.pharmacist_notes && (
                                    <p className={`rounded-md px-3 py-2 text-sm ${rx.status === 'rejected' ? 'bg-red-50 text-red-900' : 'bg-surface text-ink-soft'}`}>
                                        <span className="font-medium">Pharmacist:</span> {rx.pharmacist_notes}
                                    </p>
                                )}
                            </li>
                        );
                    })}
                </ul>
            )}

            <UploadDialog open={dialogOpen} onClose={() => setDialogOpen(false)} onUploaded={handleUploaded} />
        </div>
    );
};

export default Prescriptions;
