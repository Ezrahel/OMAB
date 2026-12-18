import { useEffect, useMemo, useState } from 'react';
import { ExternalLink, FileText, Store } from 'lucide-react';
import { supabase } from '../../lib/supabase';
import { apiPost } from '../../lib/apiClient';
import Button from '../../components/ui/Button';
import Modal from '../../components/ui/Modal';
import StatusBadge from '../../components/StatusBadge';
import { Card } from '../../components/ui/Card';
import { Textarea } from '../../components/ui/Field';
import { Alert, EmptyState, PageLoader, Spinner } from '../../components/ui/Feedback';
import { DescriptionList, PageHeader, Segmented } from '../../components/ui/Layout';
import { formatDate } from '../../lib/format';

const FILTERS = ['pending', 'approved', 'rejected', 'all'];

const signDocuments = async (documentsUrl) => {
    const entries = String(documentsUrl || '').split(',').map((e) => e.trim()).filter(Boolean);
    return Promise.all(entries.map(async (entry, index) => {
        const name = entry.split('/').pop()?.replace(/^\d+_\d+_[0-9a-f]{8}_/, '') || `Document ${index + 1}`;
        if (/^https?:\/\//.test(entry)) return { name, url: entry };
        const { data, error } = await supabase.storage.from('pharmacy-docs').createSignedUrl(entry, 60 * 30);
        return { name, url: error ? null : data?.signedUrl };
    }));
};

const EVENT_LABEL = {
    submitted: () => 'Application submitted',
    resubmitted: () => 'Application resubmitted',
    decision: (status) => ({ approved: 'Approved', rejected: 'Rejected', pending: 'Moved back to review' }[status] || status),
};

const MIN_REASON = 10;

const ReviewDialog = ({ pharmacy, onClose, onDecided }) => {
    const [documents, setDocuments] = useState(null);
    const [history, setHistory] = useState(null);
    const [busy, setBusy] = useState(null);
    const [error, setError] = useState(null);
    // Rejecting or revoking is two steps: pick the action, then write the reason the pharmacy will read.
    const [rejecting, setRejecting] = useState(false);
    const [reason, setReason] = useState('');

    useEffect(() => {
        let cancelled = false;
        signDocuments(pharmacy.documents_url).then((docs) => { if (!cancelled) setDocuments(docs); });
        supabase.from('pharmacy_status_history').select('id, status, reason, event, created_at')
            .eq('pharmacy_id', pharmacy.id).order('created_at', { ascending: false })
            .then(({ data }) => { if (!cancelled) setHistory(data || []); });
        return () => { cancelled = true; };
    }, [pharmacy.id, pharmacy.documents_url]);

    const decide = async (status) => {
        if (status === 'rejected' && reason.trim().length < MIN_REASON) {
            setError(`Write a reason of at least ${MIN_REASON} characters. The pharmacy sees it in their email and dashboard.`);
            return;
        }
        setBusy(status);
        setError(null);
        try {
            const result = await apiPost(`/api/admin/pharmacies/${pharmacy.id}/status`, {
                status,
                reason: status === 'rejected' ? reason.trim() : undefined,
            });
            onDecided(result.pharmacy, result.emailed);
        } catch (err) {
            setError(err.message || 'That decision didn’t save.');
            setBusy(null);
        }
    };

    const rejectLabel = pharmacy.status === 'approved' ? 'Revoke approval' : 'Reject';
    const actions = {
        pending: [['rejected', 'Reject', 'secondary'], ['approved', 'Approve', 'primary']],
        approved: [['rejected', 'Revoke approval', 'danger-ghost']],
        rejected: [['pending', 'Move back to review', 'secondary'], ['approved', 'Approve', 'primary']],
    }[pharmacy.status] || [];

    const footer = rejecting ? <>
        <Button variant="ghost" onClick={() => { setRejecting(false); setError(null); }} disabled={Boolean(busy)}>Back</Button>
        <Button variant="danger" onClick={() => decide('rejected')} loading={busy === 'rejected'} disabled={reason.trim().length < MIN_REASON}>
            {rejectLabel} and email pharmacy
        </Button>
    </> : <>
        <Button variant="ghost" onClick={onClose}>Close</Button>
        {actions.map(([status, label, variant]) => (
            <Button
                key={status}
                variant={variant}
                onClick={() => (status === 'rejected' ? setRejecting(true) : decide(status))}
                loading={busy === status}
                disabled={Boolean(busy)}
            >{label}</Button>
        ))}
    </>;

    return (
        <Modal
            open
            onClose={onClose}
            size="lg"
            title={pharmacy.name}
            description={`Applied ${formatDate(pharmacy.created_at)}${(pharmacy.submission_count || 1) > 1 ? ` · resubmitted ${formatDate(pharmacy.submitted_at)} (application ${pharmacy.submission_count})` : ''}`}
            footer={footer}
        >
            <div className="space-y-6">
                {error && <Alert tone="danger">{error}</Alert>}

                {rejecting ? (
                    <div className="space-y-3">
                        <Textarea
                            label="Reason the pharmacy will see"
                            required
                            rows={5}
                            maxLength={2000}
                            value={reason}
                            onChange={(e) => setReason(e.target.value)}
                            hint={`At least ${MIN_REASON} characters. Say what was wrong and what to send instead. It goes in their email and on their dashboard.`}
                            autoFocus
                        />
                        <p className="text-[13px] text-muted">
                            {pharmacy.status === 'approved'
                                ? 'Their products stop being sold straight away.'
                                : 'They can correct their details and apply again 48 hours after this decision.'}
                        </p>
                    </div>
                ) : <>
                    <DescriptionList items={[
                        { term: 'Status', detail: <StatusBadge status={pharmacy.status} /> },
                        ...(pharmacy.status === 'rejected' && pharmacy.rejection_reason
                            ? [{ term: 'Reason given', detail: <span className="whitespace-pre-line">{pharmacy.rejection_reason}</span> }]
                            : []),
                        { term: 'Licence number', detail: <span className="font-mono">{pharmacy.license_number}</span> },
                        { term: 'Email', detail: pharmacy.email },
                        { term: 'Phone', detail: pharmacy.phone || '—' },
                        { term: 'Address', detail: pharmacy.address },
                    ]} />
                    <div>
                        <p className="mb-2 text-sm font-medium">Documents</p>
                        {documents === null ? <Spinner /> : documents.length === 0 ? (
                            <Alert tone="warning">No documents were uploaded with this application.</Alert>
                        ) : (
                            <ul className="divide-y divide-line rounded-lg border border-line">
                                {documents.map((doc, i) => (
                                    <li key={`${doc.name}-${i}`} className="flex items-center gap-3 px-4 py-2.5 text-sm">
                                        <FileText className="size-4 shrink-0 text-muted" aria-hidden="true" />
                                        <span className="min-w-0 flex-1 truncate">{doc.name}</span>
                                        {doc.url ? (
                                            <a href={doc.url} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-brand-600 hover:underline">Open <ExternalLink className="size-3.5" /></a>
                                        ) : <span className="text-red-600">Missing</span>}
                                    </li>
                                ))}
                            </ul>
                        )}
                        <p className="mt-2 text-[13px] text-muted">Check the licence number against the PCN register before approving.</p>
                    </div>
                    <div>
                        <p className="mb-2 text-sm font-medium">History</p>
                        {history === null ? <Spinner /> : history.length === 0 ? (
                            <p className="text-sm text-muted">No history recorded.</p>
                        ) : (
                            <ol className="space-y-2 text-sm">
                                {history.map((h) => (
                                    <li key={h.id} className="flex gap-3">
                                        <span className="w-28 shrink-0 text-muted tabular">{formatDate(h.created_at)}</span>
                                        <span>
                                            {(EVENT_LABEL[h.event] || (() => h.event))(h.status)}
                                            {h.reason && <span className="block whitespace-pre-line text-[13px] text-muted">{h.reason}</span>}
                                        </span>
                                    </li>
                                ))}
                            </ol>
                        )}
                    </div>
                </>}
            </div>
        </Modal>
    );
};

const Pharmacies = () => {
    const [state, setState] = useState({ loading: true, error: null, items: [] });
    const [filter, setFilter] = useState('pending');
    const [reviewing, setReviewing] = useState(null);
    const [notice, setNotice] = useState(null);

    useEffect(() => {
        let cancelled = false;
        supabase.from('pharmacies').select('*').order('created_at', { ascending: false }).then(({ data, error }) => {
            if (!cancelled) setState({ loading: false, error: error ? 'We couldn’t load pharmacies.' : null, items: data || [] });
        });
        return () => { cancelled = true; };
    }, []);

    const counts = useMemo(() => Object.fromEntries(FILTERS.map((f) => [f, f === 'all' ? state.items.length : state.items.filter((p) => p.status === f).length])), [state.items]);
    const visible = state.items.filter((p) => filter === 'all' || p.status === filter);

    const handleDecided = (updated, emailed) => {
        setState((s) => ({ ...s, items: s.items.map((p) => (p.id === updated.id ? { ...p, ...updated } : p)) }));
        setReviewing(null);
        setNotice(emailed
            ? { tone: 'success', text: `${updated.name} is now ${updated.status}. We emailed ${updated.email} and notified them in the app.` }
            : { tone: 'warning', text: `${updated.name} is now ${updated.status} and was notified in the app, but the email didn’t send. Check the email settings or contact them directly.` });
    };

    if (state.loading) return <PageLoader />;

    return (
        <div>
            <PageHeader title="Pharmacy approvals" description="Review applications before a pharmacy can list products. The owner is emailed every decision, with your reason when you reject." />
            <div className="mb-4">
                <Segmented
                    label="Filter pharmacies"
                    value={filter}
                    onChange={setFilter}
                    options={FILTERS.map((f) => ({ value: f, label: f === 'pending' ? 'To review' : f, count: counts[f] }))}
                />
            </div>
            {state.error && <Alert tone="danger" className="mb-4">{state.error}</Alert>}
            {notice && <Alert tone={notice.tone} className="mb-4">{notice.text}</Alert>}

            <Card className="overflow-hidden">
                {visible.length === 0 ? (
                    <EmptyState icon={Store} title={filter === 'pending' ? 'No applications waiting' : 'No pharmacies here'}>
                        {filter === 'pending' ? 'New applications will appear here.' : 'Try a different filter.'}
                    </EmptyState>
                ) : (
                    <div className="overflow-x-auto">
                        <table className="data-table">
                            <thead><tr><th>Pharmacy</th><th>Licence</th><th>Contact</th><th>Applied</th><th>Status</th><th><span className="sr-only">Action</span></th></tr></thead>
                            <tbody>
                                {visible.map((p) => (
                                    <tr key={p.id}>
                                        <td>
                                            <p className="font-medium">{p.name}</p>
                                            <p className="max-w-[16rem] truncate text-[13px] text-muted">{p.address}</p>
                                        </td>
                                        <td className="font-mono text-[13px]">{p.license_number}</td>
                                        <td>
                                            <p className="text-[13px]">{p.email}</p>
                                            <p className="text-[13px] text-muted">{p.phone}</p>
                                        </td>
                                        <td className="whitespace-nowrap text-muted">{formatDate(p.created_at)}</td>
                                        <td><StatusBadge status={p.status} /></td>
                                        <td className="text-right">
                                            <Button size="sm" variant={p.status === 'pending' ? 'primary' : 'secondary'} onClick={() => setReviewing(p)}>
                                                {p.status === 'pending' ? 'Review' : 'View'}
                                            </Button>
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                )}
            </Card>

            {reviewing && <ReviewDialog pharmacy={reviewing} onClose={() => setReviewing(null)} onDecided={handleDecided} />}
        </div>
    );
};

export default Pharmacies;
