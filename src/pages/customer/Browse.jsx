import { useEffect, useMemo, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { Check, Minus, Pill, Plus, Search, Store, X } from 'lucide-react';
import { supabase } from '../../lib/supabase';
import { useCart } from '../../context/CartContext';
import Button from '../../components/ui/Button';
import { Select } from '../../components/ui/Field';
import { Alert, Badge, EmptyState, PageLoader } from '../../components/ui/Feedback';
import { PageHeader, Segmented } from '../../components/ui/Layout';
import { formatNaira, PLACEHOLDER_PRODUCT_IMAGE } from '../../lib/format';

const CATEGORIES = ['All', 'Antimalarial', 'Antibiotics', 'Analgesics', 'Supplements', 'Pediatrics', 'Chronic Care', 'Diabetes', 'Hypertension', 'First Aid', 'Vitamins'];
const AGE_GROUPS = [
    { value: 'All', label: 'All ages' },
    { value: 'Children', label: 'Children' },
    { value: 'Adult', label: 'Adults' },
    { value: 'Senior', label: 'Seniors' },
];
const CONDITIONS = ['All', 'Fever', 'Pain', 'Infection', 'Cold & Flu', 'Digestion', 'Skin Care', 'Vitamins'];
const TYPES = [
    { value: 'all', label: 'All' },
    { value: 'otc', label: 'Over the counter' },
    { value: 'pom', label: 'Prescription' },
];

const toOffer = (item, quantity) => ({
    inventory_id: item.id,
    product_id: item.product.id,
    pharmacy_id: item.pharmacy_id,
    name: item.product.name,
    price: Number(item.price),
    bulk_price: item.bulk_price,
    bulk_min_quantity: item.bulk_min_quantity,
    image: item.product.image_url,
    category: item.product.category,
    type: item.product.type,
    stock_level: item.stock_level,
    quantity,
});

const ProductCard = ({ item, onAdd, onBuyNow, justAdded }) => {
    const [quantity, setQuantity] = useState(1);
    const { product } = item;
    const maxQty = item.stock_level || 1;

    return (
        <article className="flex flex-col rounded-lg border border-line bg-white transition-colors hover:border-line-strong">
            <div className="relative aspect-[4/3] border-b border-line bg-surface p-6">
                <img src={product.image_url || PLACEHOLDER_PRODUCT_IMAGE} alt="" className="size-full object-contain" loading="lazy" />
                <div className="absolute left-3 top-3">
                    {product.type === 'pom' ? <Badge tone="warning">Prescription</Badge> : <Badge>OTC</Badge>}
                </div>
            </div>
            <div className="flex flex-1 flex-col p-4">
                <p className="text-[13px] text-muted">{product.category}</p>
                <h3 className="mt-0.5 font-medium leading-snug">{product.name}</h3>
                {(product.generic_name || product.strength) && (
                    <p className="mt-0.5 text-[13px] text-muted">{[product.generic_name, product.strength].filter(Boolean).join(' · ')}</p>
                )}
                <p className="mt-2 flex items-center gap-1.5 text-[13px] text-muted"><Store className="size-3.5" aria-hidden="true" /> {item.pharmacy?.name}</p>

                <div className="mt-auto pt-4">
                    <div className="flex items-end justify-between gap-3">
                        <div>
                            <p className="text-lg font-semibold tabular">{formatNaira(item.price)}</p>
                            {item.bulk_price && item.bulk_min_quantity && (
                                <p className="text-[12px] text-muted">{formatNaira(item.bulk_price)} each for {item.bulk_min_quantity}+</p>
                            )}
                        </div>
                        <div className="inline-flex items-center rounded-md border border-line">
                            <button type="button" onClick={() => setQuantity((q) => Math.max(1, q - 1))} disabled={quantity <= 1} className="p-1.5 text-ink-soft hover:bg-subtle disabled:opacity-40" aria-label="Decrease quantity">
                                <Minus className="size-3.5" />
                            </button>
                            <span className="min-w-[2rem] text-center text-sm tabular" aria-live="polite">{quantity}</span>
                            <button type="button" onClick={() => setQuantity((q) => Math.min(maxQty, q + 1))} disabled={quantity >= maxQty} className="p-1.5 text-ink-soft hover:bg-subtle disabled:opacity-40" aria-label="Increase quantity">
                                <Plus className="size-3.5" />
                            </button>
                        </div>
                    </div>
                    <div className="mt-3 grid grid-cols-2 gap-2">
                        <Button variant="secondary" size="sm" onClick={() => onAdd(item, quantity)}>
                            {justAdded ? <><Check /> Added</> : 'Add to bag'}
                        </Button>
                        <Button size="sm" onClick={() => onBuyNow(item, quantity)}>Buy now</Button>
                    </div>
                </div>
            </div>
        </article>
    );
};

const BrowseProducts = () => {
    const [searchParams, setSearchParams] = useSearchParams();
    const pharmacyId = searchParams.get('pharmacy');
    const navigate = useNavigate();
    const { addToCart } = useCart();

    const [searchTerm, setSearchTerm] = useState(() => searchParams.get('q') || '');
    const [category, setCategory] = useState('All');
    const [drugType, setDrugType] = useState('all');
    const [ageGroup, setAgeGroup] = useState('All');
    const [condition, setCondition] = useState('All');
    const [result, setResult] = useState({ key: null, items: [], pharmacyName: null, error: null });
    const [justAddedId, setJustAddedId] = useState(null);
    const [notice, setNotice] = useState(null);

    // Typing settles for a moment before searching, so each keystroke doesn't hit the database.
    const [debouncedTerm, setDebouncedTerm] = useState(() => (searchParams.get('q') || '').trim());
    useEffect(() => {
        const timer = window.setTimeout(() => setDebouncedTerm(searchTerm.trim()), 250);
        return () => window.clearTimeout(timer);
    }, [searchTerm]);

    // Two or more characters: typo-tolerant search across every approved pharmacy, ranked by relevance.
    const fuzzyTerm = debouncedTerm.length >= 2 ? debouncedTerm : '';

    // Server-side filters: re-query only when these change.
    const queryKey = `${pharmacyId}|${category}|${drugType}|${fuzzyTerm}`;
    useEffect(() => {
        let cancelled = false;

        const load = async () => {
            let rank = null;
            if (fuzzyTerm) {
                const { data, error } = await supabase.rpc('search_inventory', {
                    p_query: fuzzyTerm,
                    p_pharmacy_id: pharmacyId || null,
                    p_category: category !== 'All' ? category : null,
                    p_type: drugType !== 'all' ? drugType : null,
                    p_limit: 100,
                });
                if (error) throw error;
                rank = new Map((data || []).map((row, index) => [row.inventory_id, index]));
                if (rank.size === 0) return [];
            }

            let query = supabase
                .from('pharmacy_inventory')
                .select('*, product:products!inner(*), pharmacy:pharmacies!inner(id, name, status)')
                .eq('is_available', true)
                .eq('pharmacy.status', 'approved')
                .gt('stock_level', 0);
            if (rank) query = query.in('id', [...rank.keys()]);
            if (pharmacyId) query = query.eq('pharmacy_id', pharmacyId);
            if (category !== 'All') query = query.eq('product.category', category);
            if (drugType !== 'all') query = query.eq('product.type', drugType);

            const { data, error } = await query;
            if (error) throw error;
            return rank ? [...(data || [])].sort((a, b) => rank.get(a.id) - rank.get(b.id)) : data || [];
        };

        load().then(
            (items) => {
                if (cancelled) return;
                setResult({ key: queryKey, items, pharmacyName: pharmacyId ? items[0]?.pharmacy?.name || null : null, error: null });
            },
            (error) => {
                if (cancelled) return;
                console.error('Browse: load failed', error);
                setResult({ key: queryKey, items: [], pharmacyName: null, error: 'We couldn’t load medicines. Please refresh the page.' });
            },
        );
        return () => { cancelled = true; };
    }, [pharmacyId, category, drugType, fuzzyTerm, queryKey]);

    // Client-side refinements: instant, no network.
    const products = useMemo(() => {
        const term = searchTerm.trim().toLowerCase();
        return result.items.filter(({ product }) => {
            // Longer terms were matched (typo-tolerantly) by the server.
            const matchesSearch = term.length !== 1
                || product.name.toLowerCase().startsWith(term)
                || product.generic_name?.toLowerCase().startsWith(term);
            const matchesAge = ageGroup === 'All' || product.target_age === ageGroup || product.target_age === 'All';
            const matchesCondition = condition === 'All'
                || product.indications?.some((i) => i.toLowerCase().includes(condition.toLowerCase()))
                || product.description?.toLowerCase().includes(condition.toLowerCase());
            return matchesSearch && matchesAge && matchesCondition;
        });
    }, [result.items, searchTerm, ageGroup, condition]);

    // When nothing contains the exact words, say the results are close matches.
    const closeMatchesOnly = Boolean(fuzzyTerm) && products.length > 0 && !products.some(({ product, pharmacy }) =>
        [product.name, product.generic_name, product.brand_name, product.category, pharmacy?.name]
            .some((value) => value?.toLowerCase().includes(fuzzyTerm.toLowerCase())));

    const handleAdd = (item, quantity) => {
        const outcome = addToCart(toOffer(item, quantity));
        if (!outcome.added) {
            setNotice(outcome.reason === 'mixed_pharmacy'
                ? 'Your bag already has items from another pharmacy. Each order comes from one pharmacy, so check out or empty your bag first.'
                : 'This product couldn’t be added to your bag.');
            return;
        }
        setNotice(null);
        setJustAddedId(item.id);
        window.setTimeout(() => setJustAddedId((id) => (id === item.id ? null : id)), 1800);
    };

    const handleBuyNow = (item, quantity) => {
        navigate('/checkout', { state: { instantBuy: true, product: toOffer(item, quantity) } });
    };

    const clearPharmacy = () => {
        const next = new URLSearchParams(searchParams);
        next.delete('pharmacy');
        setSearchParams(next);
    };

    const loading = result.key !== queryKey;
    const filtersActive = searchTerm || category !== 'All' || drugType !== 'all' || ageGroup !== 'All' || condition !== 'All';
    const resetFilters = () => {
        setSearchTerm('');
        setCategory('All');
        setDrugType('all');
        setAgeGroup('All');
        setCondition('All');
    };

    return (
        <div>
            <PageHeader title="Shop medicines" description="Everything here is sold by a verified pharmacy. Prices are set by each pharmacy." />

            {pharmacyId && (
                <div className="mb-5 inline-flex items-center gap-2 rounded-md border border-line bg-white py-1 pl-3 pr-1 text-sm">
                    <Store className="size-4 text-muted" aria-hidden="true" />
                    Showing products from <span className="font-medium">{result.pharmacyName || 'this pharmacy'}</span>
                    <button type="button" onClick={clearPharmacy} className="rounded p-1 text-muted hover:bg-subtle hover:text-ink" aria-label="Show all pharmacies">
                        <X className="size-4" />
                    </button>
                </div>
            )}

            <div className="space-y-3 rounded-lg border border-line bg-white p-4">
                <div className="relative">
                    <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted" aria-hidden="true" />
                    <input
                        type="search"
                        value={searchTerm}
                        onChange={(e) => setSearchTerm(e.target.value)}
                        placeholder="Search medicines, generic names or pharmacies"
                        aria-label="Search medicines"
                        className="field-control pl-9"
                    />
                </div>
                <div className="flex flex-wrap items-end gap-3">
                    <Segmented label="Medicine type" options={TYPES} value={drugType} onChange={setDrugType} />
                    <div className="grid flex-1 grid-cols-1 gap-3 sm:grid-cols-3">
                        <Select aria-label="Category" value={category} onChange={(e) => setCategory(e.target.value)}>
                            {CATEGORIES.map((c) => <option key={c} value={c}>{c === 'All' ? 'All categories' : c}</option>)}
                        </Select>
                        <Select aria-label="Age group" value={ageGroup} onChange={(e) => setAgeGroup(e.target.value)}>
                            {AGE_GROUPS.map((a) => <option key={a.value} value={a.value}>{a.label}</option>)}
                        </Select>
                        <Select aria-label="Condition" value={condition} onChange={(e) => setCondition(e.target.value)}>
                            {CONDITIONS.map((c) => <option key={c} value={c}>{c === 'All' ? 'Any condition' : c}</option>)}
                        </Select>
                    </div>
                </div>
            </div>

            {notice && <Alert tone="warning" className="mt-4">{notice}</Alert>}
            {closeMatchesOnly && !loading && (
                <p className="mt-4 text-sm text-muted">No exact matches for “{fuzzyTerm}”. Showing the closest matches.</p>
            )}

            <div className="mt-4 flex items-center justify-between text-sm text-muted">
                <span aria-live="polite">{loading ? 'Loading…' : `${products.length} product${products.length === 1 ? '' : 's'}`}</span>
                {filtersActive && <button type="button" onClick={resetFilters} className="hover:text-ink">Clear filters</button>}
            </div>

            {result.error ? (
                <Alert tone="danger" className="mt-4">{result.error}</Alert>
            ) : loading ? (
                <PageLoader />
            ) : products.length === 0 ? (
                <EmptyState icon={Pill} title="No medicines match your search" action={filtersActive && <Button variant="secondary" onClick={resetFilters}>Clear filters</Button>}>
                    Try a different name, or remove some filters.
                </EmptyState>
            ) : (
                <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
                    {products.map((item) => (
                        <ProductCard key={item.id} item={item} onAdd={handleAdd} onBuyNow={handleBuyNow} justAdded={justAddedId === item.id} />
                    ))}
                </div>
            )}
        </div>
    );
};

export default BrowseProducts;
