import { useEffect, useMemo, useState } from 'react';
import { ArrowRight, MapPin, Phone, Search, Store } from 'lucide-react';
import { supabase } from '../../lib/supabase';
import Button from '../../components/ui/Button';
import { Alert, EmptyState, PageLoader } from '../../components/ui/Feedback';
import { PageHeader } from '../../components/ui/Layout';

const Pharmacies = () => {
    const [state, setState] = useState({ loading: true, error: null, pharmacies: [] });
    const [searchTerm, setSearchTerm] = useState('');
    const [debouncedTerm, setDebouncedTerm] = useState('');
    const [matches, setMatches] = useState({ term: '', pharmacies: [], error: null });

    useEffect(() => {
        let cancelled = false;
        supabase
            .from('pharmacies')
            .select('id, name, address, phone')
            .eq('status', 'approved')
            .order('name')
            .then(({ data, error }) => {
                if (cancelled) return;
                setState({ loading: false, error: error ? 'We couldn’t load pharmacies.' : null, pharmacies: data || [] });
            });
        return () => { cancelled = true; };
    }, []);

    useEffect(() => {
        const timer = window.setTimeout(() => setDebouncedTerm(searchTerm.trim()), 250);
        return () => window.clearTimeout(timer);
    }, [searchTerm]);

    // Two or more characters: typo-tolerant search on name and area ("medpluss", "ikja"), closest first.
    const fuzzyTerm = debouncedTerm.length >= 2 ? debouncedTerm : '';
    useEffect(() => {
        if (!fuzzyTerm) return undefined;
        let cancelled = false;
        supabase.rpc('search_pharmacies', { p_query: fuzzyTerm, p_limit: 100 }).then(({ data, error }) => {
            if (cancelled) return;
            setMatches({ term: fuzzyTerm, pharmacies: data || [], error: error ? 'Search isn’t available right now. Please try again.' : null });
        });
        return () => { cancelled = true; };
    }, [fuzzyTerm]);

    const searching = Boolean(fuzzyTerm) && matches.term !== fuzzyTerm;
    const visible = useMemo(() => {
        const term = searchTerm.trim().toLowerCase();
        if (fuzzyTerm) return matches.term === fuzzyTerm ? matches.pharmacies : [];
        if (term.length === 1) return state.pharmacies.filter((p) => p.name.toLowerCase().startsWith(term));
        return state.pharmacies;
    }, [state.pharmacies, searchTerm, fuzzyTerm, matches]);

    const closeMatchesOnly = Boolean(fuzzyTerm) && !searching && visible.length > 0
        && !visible.some((p) => `${p.name} ${p.address || ''}`.toLowerCase().includes(fuzzyTerm.toLowerCase()));

    return (
        <div>
            <PageHeader title="Pharmacies" description="Every pharmacy listed here has been verified by our compliance team." />

            <div className="relative mb-5 max-w-md">
                <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted" aria-hidden="true" />
                <input
                    type="search"
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                    placeholder="Search by name or area"
                    aria-label="Search pharmacies"
                    className="field-control pl-9"
                />
            </div>

            {closeMatchesOnly && (
                <p className="mb-4 text-sm text-muted">No exact matches for “{fuzzyTerm}”. Showing the closest matches.</p>
            )}

            {state.loading || searching ? <PageLoader /> : (state.error || matches.error) && (fuzzyTerm ? matches.error : state.error) ? (
                <Alert tone="danger">{fuzzyTerm ? matches.error : state.error}</Alert>
            ) : visible.length === 0 ? (
                <EmptyState icon={Store} title={searchTerm ? 'No pharmacies match your search' : 'No pharmacies yet'}>
                    {searchTerm ? 'Try another name or area.' : 'Verified pharmacies will appear here as they join.'}
                </EmptyState>
            ) : (
                <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                    {visible.map((pharmacy) => (
                        <li key={pharmacy.id} className="flex flex-col rounded-lg border border-line bg-white p-5">
                            <div className="flex size-9 items-center justify-center rounded-md border border-line bg-surface text-sm font-semibold text-ink-soft">
                                {pharmacy.name.slice(0, 1).toUpperCase()}
                            </div>
                            <h2 className="mt-4 font-semibold">{pharmacy.name}</h2>
                            <div className="mt-2 flex-1 space-y-1.5 text-sm text-muted">
                                <p className="flex gap-2"><MapPin className="mt-0.5 size-4 shrink-0" aria-hidden="true" /> {pharmacy.address}</p>
                                {pharmacy.phone && (
                                    <p className="flex gap-2"><Phone className="mt-0.5 size-4 shrink-0" aria-hidden="true" /> <a href={`tel:${pharmacy.phone}`} className="hover:text-ink">{pharmacy.phone}</a></p>
                                )}
                            </div>
                            <Button variant="secondary" size="sm" className="mt-5 self-start" to={`/customer/browse?pharmacy=${pharmacy.id}`}>
                                View products <ArrowRight />
                            </Button>
                        </li>
                    ))}
                </ul>
            )}
        </div>
    );
};

export default Pharmacies;
