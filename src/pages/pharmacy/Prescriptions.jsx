import { useEffect, useMemo, useState } from 'react';
import { ClipboardCheck, FileText, Lock, Plus, Search, X } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { apiPost } from '../../lib/apiClient';
import { supabase } from '../../lib/supabase';
import Button from '../../components/ui/Button';
import StatusBadge from '../../components/StatusBadge';
import { Card } from '../../components/ui/Card';
import { Input, Textarea } from '../../components/ui/Field';
import { Alert, EmptyState, PageLoader } from '../../components/ui/Feedback';
import PrescriptionFiles from '../../components/PrescriptionFiles';
import { PageHeader, Segmented } from '../../components/ui/Layout';
import { formatDate } from '../../lib/format';
import { addDays, DEFAULT_VALIDITY_DAYS, lagosToday, MAX_VALIDITY_DAYS, prescriptionDisplayStatus } from '../../../shared/prescriptions';

const calendarDate = (isoDate) => formatDate(`${isoDate}T12:00:00`);
const productLabel = (p) => [p?.name, p?.strength, p?.dosage_form].filter(Boolean).join(' · ');

/** Finds prescription-only medicines in the catalogue, tolerating typos. */
const MedicinePicker = ({ excludeIds, onPick }) => {
    const [query, setQuery] = useState('');
    const [results, setResults] = useState({ query: '', items: [] });

    useEffect(() => {
        const term = query.trim();
        if (term.length < 2) return undefined;
        const timer = window.setTimeout(async () => {
            const { data, error } = await supabase.rpc('search_products', { p_query: term, p_type: 'pom', p_limit: 8 });
            setResults({ query: term, items: error ? [] : data || [] });
        }, 200);
        return () => window.clearTimeout(timer);
    }, [query]);

    const term = query.trim();
    const visible = term.length >= 2 && results.query === term ? results.items.filter((p) => !excludeIds.includes(p.id)) : [];
    const searching = term.length >= 2 && results.query !== term;

    return (
        <div className="relative">
            <Input
                aria-label="Add a medicine"
                leading={<Search />}
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Add a medicine, e.g. amoxicillin"
                autoComplete="off"
            />
            {term.length >= 2 && (
                <div className="absolute inset-x-0 top-full z-10 mt-1 overflow-hidden rounded-md border border-line bg-white shadow-pop">
                    {searching ? (
                        <p className="px-3 py-2 text-sm text-muted">Searching…</p>
                    ) : visible.length === 0 ? (
                        <p className="px-3 py-2 text-sm text-muted">No prescription-only medicine matches “{term}”. Ask our team to add it to the catalogue.</p>
                    ) : (
                        <ul>
                            {visible.map((product) => (
                                <li key={product.id}>
                                    <button
                                        type="button"
                                        onClick={() => { onPick(product); setQuery(''); }}
                                        className="flex w-full items-center gap-2 px-3 py-2 text-left text-sm hover:bg-subtle"
                                    >
                                        <Plus className="size-3.5 text-muted" aria-hidden="true" />
                                        <span>{productLabel(product)}</span>
                                        {product.generic_name && product.generic_name !== product.name && (
                                            <span className="text-[13px] text-muted">({product.generic_name})</span>
                                        )}
                                    </button>
                                </li>
                            ))}
                        </ul>
                    )}
                </div>
            )}
        </div>
    );
};

const initialForm = (rx) => {
    const today = lagosToday();
    const issued = rx.issued_on && rx.issued_on <= today ? rx.issued_on : today;
    const defaultValid = addDays(issued, DEFAULT_VALIDITY_DAYS);
    return {
        prescriber_name: rx.prescriber_name || '',
        prescriber_license: rx.prescriber_license || '',
        prescriber_facility: rx.prescriber_facility || '',
        issued_on: issued,
        valid_until: rx.valid_until || (defaultValid < today ? today : defaultValid),
        items: (rx.items || []).map((item) => ({ product: item.product, quantity: String(item.quantity_approved) })),
    };
};

const ReviewPanel = ({ rx, onReviewed }) => {
    const [notes, setNotes] = useState('');
    const [form, setForm] = useState(() => initialForm(rx));
    const [busy, setBusy] = useState(null);
    const [error, setError] = useState(null);
    const today = lagosToday();
    const dispensed = (rx.items || []).some((item) => item.quantity_dispensed > 0);
    const displayStatus = prescriptionDisplayStatus(rx);
    const set = (patch) => setForm((f) => ({ ...f, ...patch }));

    const validate = () => {
        if (form.prescriber_name.trim().length < 2) return 'Record the prescriber’s name as written on the prescription.';
        if (!form.issued_on || form.issued_on > today) return 'Enter the date the prescription was written.';
        if (!form.valid_until || form.valid_until < today) return 'Choose a “valid until” date from today onwards.';
        if (form.valid_until > addDays(form.issued_on, MAX_VALIDITY_DAYS)) return 'A prescription can be valid for at most 12 months from the date it was written.';
        if (form.items.length === 0) return 'Add the prescription-only medicines this prescription covers.';
        const badQty = form.items.find((item) => !(Number.parseInt(item.quantity, 10) >= 1));
        if (badQty) return `Enter a quantity for ${badQty.product?.name}.`;
        return null;
    };

    const review = async (status) => {
        if (status === 'rejected' && !notes.trim()) {
            setError('Add a note telling the customer why, so they can fix it.');
            return;
        }
        if (status === 'verified') {
            const problem = validate();
            if (problem) {
                setError(problem);
                return;
            }
        }
        setBusy(status);
        setError(null);
        try {
            await apiPost(`/api/prescriptions/${rx.id}/review`, {
                status,
                notes: notes.trim(),
                details: status === 'verified' ? {
                    prescriber_name: form.prescriber_name,
                    prescriber_license: form.prescriber_license,
                    prescriber_facility: form.prescriber_facility,
                    issued_on: form.issued_on,
                    valid_until: form.valid_until,
                    items: form.items.map((item) => ({ product_id: item.product.id, quantity: Number.parseInt(item.quantity, 10) })),
                } : undefined,
            });
            onReviewed();
        } catch (err) {
            setError(err.message || 'Couldn’t save your review.');
        } finally {
            setBusy(null);
        }
    };

    return (
        <Card className="lg:sticky lg:top-20">
            <div className="border-b border-line px-5 py-4">
                <div className="flex items-center justify-between gap-3">
                    <h2 className="font-semibold">{rx.customer?.full_name || 'Customer'}</h2>
                    <StatusBadge status={displayStatus} />
                </div>
                <p className="mt-0.5 text-[13px] text-muted">{rx.customer?.email} · Uploaded {formatDate(rx.created_at)}</p>
            </div>

            <div className="space-y-5 p-5">
                <div>
                    <p className="mb-2 text-sm font-medium">Documents</p>
                    <PrescriptionFiles prescriptionId={rx.id} />
                </div>

                <div className="text-sm">
                    <p className="font-medium">Customer’s note</p>
                    <p className="mt-1 text-muted">{rx.notes || 'No note.'}</p>
                </div>

                {rx.status !== 'pending' && rx.pharmacist_notes && (
                    <div className="text-sm">
                        <p className="font-medium">Previous review note</p>
                        <p className="mt-1 text-muted">{rx.pharmacist_notes}</p>
                    </div>
                )}

                {dispensed ? (
                    <div className="space-y-3 text-sm">
                        <Alert tone="info" title="Already dispensed">
                            <span className="inline-flex items-center gap-1.5"><Lock className="size-3.5" aria-hidden="true" /> This prescription has been used for an order, so it can no longer be changed.</span>
                        </Alert>
                        <p className="text-muted">Prescribed by {rx.prescriber_name}{rx.prescriber_license ? ` (${rx.prescriber_license})` : ''} on {calendarDate(rx.issued_on)} · valid until {calendarDate(rx.valid_until)}</p>
                        <ul className="divide-y divide-line rounded-md border border-line">
                            {rx.items.map((item) => (
                                <li key={item.id} className="flex justify-between gap-3 px-3 py-2">
                                    <span>{productLabel(item.product)}</span>
                                    <span className="tabular text-muted">{item.quantity_dispensed} of {item.quantity_approved} dispensed</span>
                                </li>
                            ))}
                        </ul>
                    </div>
                ) : (
                    <>
                        <fieldset className="space-y-4">
                            <legend className="mb-2 text-sm font-medium">To verify, record what the prescription says</legend>
                            <Input label="Prescriber" required value={form.prescriber_name} onChange={(e) => set({ prescriber_name: e.target.value })} maxLength={120} placeholder="e.g. Dr Adaeze Okafor" />
                            <div className="grid gap-4 sm:grid-cols-2">
                                <Input label="MDCN / licence no." optional value={form.prescriber_license} onChange={(e) => set({ prescriber_license: e.target.value })} maxLength={60} />
                                <Input label="Hospital or clinic" optional value={form.prescriber_facility} onChange={(e) => set({ prescriber_facility: e.target.value })} maxLength={160} />
                                <Input label="Date written" type="date" required max={today} value={form.issued_on} onChange={(e) => set({ issued_on: e.target.value })} />
                                <Input
                                    label="Valid until"
                                    type="date"
                                    required
                                    min={today}
                                    max={form.issued_on ? addDays(form.issued_on, MAX_VALIDITY_DAYS) : undefined}
                                    value={form.valid_until}
                                    onChange={(e) => set({ valid_until: e.target.value })}
                                    hint="At most 12 months after it was written."
                                />
                            </div>

                            <div className="space-y-2">
                                <p className="text-sm font-medium">Medicines and quantities covered</p>
                                {form.items.length > 0 && (
                                    <ul className="divide-y divide-line rounded-md border border-line">
                                        {form.items.map((item, index) => (
                                            <li key={item.product.id} className="flex items-center gap-2 px-3 py-2 text-sm">
                                                <span className="min-w-0 flex-1 truncate">{productLabel(item.product)}</span>
                                                <input
                                                    type="number"
                                                    min="1"
                                                    max="10000"
                                                    value={item.quantity}
                                                    onChange={(e) => set({ items: form.items.map((it, j) => (j === index ? { ...it, quantity: e.target.value } : it)) })}
                                                    aria-label={`Quantity of ${item.product.name}`}
                                                    className="field-control h-8 w-20 tabular"
                                                />
                                                <button type="button" onClick={() => set({ items: form.items.filter((_, j) => j !== index) })} className="rounded p-1 text-muted hover:bg-subtle" aria-label={`Remove ${item.product.name}`}>
                                                    <X className="size-4" />
                                                </button>
                                            </li>
                                        ))}
                                    </ul>
                                )}
                                <MedicinePicker
                                    excludeIds={form.items.map((item) => item.product.id)}
                                    onPick={(product) => set({ items: [...form.items, { product, quantity: '1' }] })}
                                />
                                <p className="text-[13px] text-muted">Quantities are units the customer can buy in total. Each order uses some up.</p>
                            </div>
                        </fieldset>

                        {error && <Alert tone="danger">{error}</Alert>}
                        <Textarea
                            label={rx.status === 'pending' ? 'Note to customer' : 'Update review note'}
                            hint="Required when rejecting. The customer sees this note."
                            value={notes}
                            onChange={(e) => setNotes(e.target.value)}
                        />
                        <div className="grid grid-cols-2 gap-2">
                            <Button variant="secondary" onClick={() => review('rejected')} loading={busy === 'rejected'} disabled={Boolean(busy)}>Reject</Button>
                            <Button onClick={() => review('verified')} loading={busy === 'verified'} disabled={Boolean(busy)}>Verify</Button>
                        </div>
                    </>
                )}
            </div>
        </Card>
    );
};

const PharmacyPrescriptions = () => {
    const { fetchAllPrescriptions } = useAuth();
    const [state, setState] = useState({ loading: true, items: [] });
    const [filter, setFilter] = useState('pending');
    const [selectedId, setSelectedId] = useState(null);

    useEffect(() => {
        let cancelled = false;
        fetchAllPrescriptions().then((items) => { if (!cancelled) setState({ loading: false, items }); });
        return () => { cancelled = true; };
    }, [fetchAllPrescriptions]);

    const reload = async () => setState({ loading: false, items: await fetchAllPrescriptions() });

    const counts = useMemo(() => ({
        pending: state.items.filter((r) => r.status === 'pending').length,
        verified: state.items.filter((r) => r.status === 'verified').length,
        rejected: state.items.filter((r) => r.status === 'rejected').length,
        all: state.items.length,
    }), [state.items]);

    const visible = state.items.filter((rx) => filter === 'all' || rx.status === filter);
    const selected = visible.find((rx) => rx.id === selectedId) || null;

    if (state.loading) return <PageLoader />;

    return (
        <div>
            <PageHeader
                title="Prescriptions"
                description="Verify prescriptions by recording the prescriber, dates and the medicines they cover. You see the review queue, your own reviews, and prescriptions behind your orders."
            />
            <div className="mb-4">
                <Segmented
                    label="Filter prescriptions"
                    value={filter}
                    onChange={(v) => { setFilter(v); setSelectedId(null); }}
                    options={['pending', 'verified', 'rejected', 'all'].map((v) => ({ value: v, label: v === 'pending' ? 'To review' : v, count: counts[v] }))}
                />
            </div>

            {visible.length === 0 ? (
                <Card>
                    <EmptyState icon={ClipboardCheck} title={filter === 'pending' ? 'Nothing to review' : 'No prescriptions here'}>
                        {filter === 'pending' ? 'New uploads from customers will appear here.' : 'Try a different filter.'}
                    </EmptyState>
                </Card>
            ) : (
                <div className="grid items-start gap-6 lg:grid-cols-[1fr_420px]">
                    <Card as="ul" className="divide-y divide-line overflow-hidden">
                        {visible.map((rx) => {
                            const fileCount = (rx.image_urls || '').split(',').filter(Boolean).length;
                            const active = rx.id === selectedId;
                            const itemCount = (rx.items || []).length;
                            return (
                                <li key={rx.id}>
                                    <button
                                        type="button"
                                        onClick={() => setSelectedId(rx.id)}
                                        aria-current={active || undefined}
                                        className={`flex w-full items-center gap-4 px-5 py-3.5 text-left transition-colors ${active ? 'bg-brand-50/60' : 'hover:bg-surface'}`}
                                    >
                                        <div className="min-w-0 flex-1">
                                            <p className="truncate text-sm font-medium">{rx.customer?.full_name || 'Customer'}</p>
                                            <p className="text-[13px] text-muted">
                                                {formatDate(rx.created_at)} · {fileCount} file{fileCount === 1 ? '' : 's'}
                                                {itemCount > 0 && ` · ${itemCount} medicine${itemCount === 1 ? '' : 's'}`}
                                                {rx.status === 'verified' && rx.valid_until && ` · until ${calendarDate(rx.valid_until)}`}
                                            </p>
                                        </div>
                                        <StatusBadge status={prescriptionDisplayStatus(rx)} />
                                    </button>
                                </li>
                            );
                        })}
                    </Card>

                    {selected ? (
                        <ReviewPanel key={selected.id} rx={selected} onReviewed={() => { setSelectedId(null); reload(); }} />
                    ) : (
                        <Card className="hidden lg:block">
                            <EmptyState icon={FileText} title="Select a prescription">Choose one from the list to view the documents and review it.</EmptyState>
                        </Card>
                    )}
                </div>
            )}
        </div>
    );
};

export default PharmacyPrescriptions;
