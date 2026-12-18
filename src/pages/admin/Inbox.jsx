import { useEffect, useMemo, useState } from 'react';
import { Inbox as InboxIcon, Mail, Phone } from 'lucide-react';
import { supabase } from '../../lib/supabase';
import { CONTACT_TOPICS } from '../../../shared/validation';
import Button from '../../components/ui/Button';
import { Card } from '../../components/ui/Card';
import { Alert, Badge, EmptyState, PageLoader } from '../../components/ui/Feedback';
import { PageHeader, Segmented } from '../../components/ui/Layout';
import { formatDate } from '../../lib/format';

const timeLabel = (iso) => new Date(iso).toLocaleString('en-NG', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });

const MessagePanel = ({ request, onChanged }) => {
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState(null);
    const reference = request.id.slice(0, 8).toUpperCase();

    const setStatus = async (status) => {
        setBusy(true);
        setError(null);
        const { data, error: rpcError } = await supabase.rpc('set_contact_request_status', { p_request_id: request.id, p_status: status });
        setBusy(false);
        if (rpcError) {
            setError(rpcError.message);
            return;
        }
        onChanged(data);
    };

    const replyHref = `mailto:${request.email}?subject=${encodeURIComponent(`Re: your message to OMAB (ref ${reference})`)}&body=${encodeURIComponent(`Hi ${request.name.split(' ')[0]},\n\n\n\n> ${request.message.replace(/\n/g, '\n> ')}`)}`;

    return (
        <Card className="lg:sticky lg:top-20">
            <div className="border-b border-line px-5 py-4">
                <div className="flex items-center justify-between gap-3">
                    <h2 className="font-semibold">{request.name}</h2>
                    {request.status === 'open' ? <Badge tone="warning" dot>Open</Badge> : <Badge tone="success" dot>Resolved</Badge>}
                </div>
                <p className="mt-0.5 text-[13px] text-muted">{CONTACT_TOPICS[request.topic]} · {timeLabel(request.created_at)} · ref {reference}</p>
            </div>
            <div className="space-y-5 p-5 text-sm">
                <p className="whitespace-pre-line leading-relaxed text-ink-soft">{request.message}</p>
                <div className="flex flex-wrap gap-2">
                    <Button size="sm" variant="secondary" href={replyHref}><Mail /> Reply by email</Button>
                    {request.phone && <Button size="sm" variant="secondary" href={`tel:${request.phone}`}><Phone /> {request.phone}</Button>}
                </div>
                <p className="text-[13px] text-muted">
                    {request.email}{request.user_id ? ' · has an OMAB account' : ' · not signed in when sending'}
                </p>
                {request.status === 'resolved' && request.resolved_at && (
                    <p className="text-[13px] text-muted">Resolved {timeLabel(request.resolved_at)}</p>
                )}
                {error && <Alert tone="danger">{error}</Alert>}
                {request.status === 'open'
                    ? <Button className="w-full" onClick={() => setStatus('resolved')} loading={busy}>Mark as resolved</Button>
                    : <Button className="w-full" variant="secondary" onClick={() => setStatus('open')} loading={busy}>Reopen</Button>}
            </div>
        </Card>
    );
};

const Inbox = () => {
    const [state, setState] = useState({ loading: true, error: null, items: [] });
    const [filter, setFilter] = useState('open');
    const [selectedId, setSelectedId] = useState(null);

    useEffect(() => {
        let cancelled = false;
        supabase.from('contact_requests').select('*').order('created_at', { ascending: false }).limit(500).then(({ data, error }) => {
            if (!cancelled) setState({ loading: false, error: error ? 'We couldn’t load messages. Check that migration 019 has been applied.' : null, items: data || [] });
        });
        return () => { cancelled = true; };
    }, []);

    const counts = useMemo(() => ({
        open: state.items.filter((r) => r.status === 'open').length,
        resolved: state.items.filter((r) => r.status === 'resolved').length,
        all: state.items.length,
    }), [state.items]);

    const visible = state.items.filter((r) => filter === 'all' || r.status === filter);
    const selected = visible.find((r) => r.id === selectedId) || null;

    const handleChanged = (updated) => {
        setState((s) => ({ ...s, items: s.items.map((r) => (r.id === updated.id ? updated : r)) }));
        setSelectedId(null);
    };

    if (state.loading) return <PageLoader />;

    return (
        <div>
            <PageHeader title="Inbox" description="Messages sent through the Contact page. We promise a reply within one working day." />
            <div className="mb-4">
                <Segmented
                    label="Filter messages"
                    value={filter}
                    onChange={(v) => { setFilter(v); setSelectedId(null); }}
                    options={[
                        { value: 'open', label: 'Open', count: counts.open },
                        { value: 'resolved', label: 'Resolved', count: counts.resolved },
                        { value: 'all', label: 'All', count: counts.all },
                    ]}
                />
            </div>
            {state.error && <Alert tone="danger" className="mb-4">{state.error}</Alert>}

            {visible.length === 0 ? (
                <Card>
                    <EmptyState icon={InboxIcon} title={filter === 'open' ? 'Inbox zero' : 'No messages here'}>
                        {filter === 'open' ? 'New messages from the Contact page will appear here, and you’ll get a notification.' : 'Try a different filter.'}
                    </EmptyState>
                </Card>
            ) : (
                <div className="grid items-start gap-6 lg:grid-cols-[1fr_400px]">
                    <Card as="ul" className="divide-y divide-line overflow-hidden">
                        {visible.map((r) => (
                            <li key={r.id}>
                                <button
                                    type="button"
                                    onClick={() => setSelectedId(r.id)}
                                    aria-current={r.id === selectedId || undefined}
                                    className={`flex w-full gap-3 px-5 py-3.5 text-left transition-colors ${r.id === selectedId ? 'bg-brand-50/60' : 'hover:bg-surface'}`}
                                >
                                    <span className={`mt-1.5 size-2 shrink-0 rounded-full ${r.status === 'open' ? 'bg-brand-600' : 'bg-transparent'}`} aria-hidden="true" />
                                    <span className="min-w-0 flex-1">
                                        <span className="flex items-baseline justify-between gap-3">
                                            <span className={`truncate text-sm ${r.status === 'open' ? 'font-medium' : ''}`}>{r.name}</span>
                                            <span className="shrink-0 text-xs text-muted">{formatDate(r.created_at)}</span>
                                        </span>
                                        <span className="block text-[13px] text-muted">{CONTACT_TOPICS[r.topic]}</span>
                                        <span className="mt-0.5 block truncate text-[13px] text-ink-soft">{r.message}</span>
                                    </span>
                                </button>
                            </li>
                        ))}
                    </Card>
                    {selected ? (
                        <MessagePanel key={selected.id} request={selected} onChanged={handleChanged} />
                    ) : (
                        <Card className="hidden lg:block">
                            <EmptyState icon={InboxIcon} title="Select a message">Choose a message to read it and reply.</EmptyState>
                        </Card>
                    )}
                </div>
            )}
        </div>
    );
};

export default Inbox;
