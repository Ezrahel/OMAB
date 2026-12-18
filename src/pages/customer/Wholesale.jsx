import { useEffect, useMemo, useState } from 'react';
import { Boxes, Check, Search } from 'lucide-react';
import { supabase } from '../../lib/supabase';
import { useCart } from '../../context/CartContext';
import { formatNaira, PLACEHOLDER_PRODUCT_IMAGE } from '../../lib/format';
import Button from '../../components/ui/Button';
import { Card } from '../../components/ui/Card';
import { Alert, Badge, EmptyState, PageLoader } from '../../components/ui/Feedback';
import { PageHeader } from '../../components/ui/Layout';

/**
 * Wholesale offers: pharmacy inventory rows that carry a bulk price tier.
 * Adding to the bag starts at the offer's minimum quantity so the wholesale price applies;
 * the server re-prices with the same rule at checkout.
 */
const Wholesale = () => {
    const { addToCart } = useCart();
    const [searchTerm, setSearchTerm] = useState('');
    const [offers, setOffers] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(null);
    const [justAdded, setJustAdded] = useState(null);
    const [notice, setNotice] = useState(null);

    useEffect(() => {
        let cancelled = false;

        supabase
            .from('pharmacy_inventory')
            .select(`
                id, pharmacy_id, product_id, price, stock_level, bulk_price, bulk_min_quantity,
                product:products!inner(id, name, generic_name, category, image_url, type),
                pharmacy:pharmacies!inner(id, name, status)
            `)
            .not('bulk_price', 'is', null)
            .eq('is_available', true)
            .eq('pharmacy.status', 'approved')
            .order('bulk_price', { ascending: true })
            .then(({ data, error: queryError }) => {
                if (cancelled) return;
                if (queryError) {
                    console.error('Error fetching wholesale offers:', queryError);
                    setError('Wholesale offers could not be loaded. Please try again.');
                } else {
                    setOffers((data || []).filter((offer) => offer.stock_level >= offer.bulk_min_quantity));
                }
                setLoading(false);
            });

        return () => { cancelled = true; };
    }, []);

    const visibleOffers = useMemo(() => {
        const term = searchTerm.trim().toLowerCase();
        if (!term) return offers;
        return offers.filter((offer) =>
            offer.product.name.toLowerCase().includes(term) ||
            offer.product.generic_name?.toLowerCase().includes(term) ||
            offer.pharmacy.name.toLowerCase().includes(term)
        );
    }, [offers, searchTerm]);

    const handleAdd = (offer) => {
        const result = addToCart({
            inventory_id: offer.id,
            product_id: offer.product_id,
            pharmacy_id: offer.pharmacy_id,
            name: offer.product.name,
            image: offer.product.image_url,
            category: offer.product.category,
            type: offer.product.type,
            price: offer.price,
            bulk_price: offer.bulk_price,
            bulk_min_quantity: offer.bulk_min_quantity,
            stock_level: offer.stock_level,
            quantity: offer.bulk_min_quantity,
        });

        if (!result.added) {
            setNotice(result.reason === 'mixed_pharmacy'
                ? 'Your bag already has items from another pharmacy. Each order comes from one pharmacy, so check out or empty your bag first.'
                : 'This offer couldn’t be added to your bag.');
            return;
        }
        setNotice(null);
        setJustAdded(offer.id);
        window.setTimeout(() => setJustAdded((current) => (current === offer.id ? null : current)), 2000);
    };

    return (
        <div>
            <PageHeader
                title="Wholesale"
                description="Lower unit prices from verified pharmacies when you buy at or above the minimum quantity."
            />

            <div className="mb-5 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div className="relative w-full sm:max-w-sm">
                    <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted" aria-hidden="true" />
                    <input
                        type="search"
                        className="field-control pl-9"
                        placeholder="Search medicines or pharmacies"
                        aria-label="Search wholesale offers"
                        value={searchTerm}
                        onChange={(e) => setSearchTerm(e.target.value)}
                    />
                </div>
                <p className="text-[13px] text-muted">Delivery is charged separately. Prescription-only items still need a verified prescription.</p>
            </div>

            {loading ? <PageLoader /> : error ? <Alert tone="danger">{error}</Alert> : visibleOffers.length === 0 ? (
                <EmptyState icon={Boxes} title={searchTerm ? 'No offers match your search' : 'No wholesale offers right now'}>
                    {searchTerm ? 'Try a different medicine or pharmacy name.' : 'Pharmacies add wholesale prices regularly. Check back soon.'}
                </EmptyState>
            ) : (
                <Card className="overflow-hidden">
                    <div className="overflow-x-auto">
                        <table className="data-table">
                            <thead>
                                <tr>
                                    <th>Product</th>
                                    <th>Pharmacy</th>
                                    <th className="text-right">Retail</th>
                                    <th className="text-right">Wholesale</th>
                                    <th className="text-right">Minimum</th>
                                    <th><span className="sr-only">Action</span></th>
                                </tr>
                            </thead>
                            <tbody>
                                {visibleOffers.map((offer) => {
                                    const savings = Math.round((1 - Number(offer.bulk_price) / Number(offer.price)) * 100);
                                    return (
                                        <tr key={offer.id}>
                                            <td>
                                                <div className="flex items-center gap-3">
                                                    <div className="size-10 shrink-0 overflow-hidden rounded-md border border-line bg-surface p-1">
                                                        <img src={offer.product.image_url || PLACEHOLDER_PRODUCT_IMAGE} alt="" className="size-full object-contain" />
                                                    </div>
                                                    <div className="min-w-0">
                                                        <p className="font-medium">{offer.product.name}</p>
                                                        <p className="flex items-center gap-2 text-[13px] text-muted">
                                                            {offer.product.category}
                                                            {offer.product.type === 'pom' && <Badge tone="warning">Prescription</Badge>}
                                                        </p>
                                                    </div>
                                                </div>
                                            </td>
                                            <td className="text-muted">{offer.pharmacy.name}</td>
                                            <td className="text-right text-muted tabular line-through decoration-line-strong">{formatNaira(offer.price)}</td>
                                            <td className="text-right tabular">
                                                <span className="font-medium">{formatNaira(offer.bulk_price)}</span>
                                                {savings > 0 && <span className="ml-2 text-[12px] text-emerald-700">−{savings}%</span>}
                                            </td>
                                            <td className="text-right text-muted tabular">{offer.bulk_min_quantity} units</td>
                                            <td className="text-right">
                                                <Button size="sm" variant={justAdded === offer.id ? 'secondary' : 'primary'} onClick={() => handleAdd(offer)}>
                                                    {justAdded === offer.id ? <><Check /> Added</> : `Add ${offer.bulk_min_quantity}`}
                                                </Button>
                                            </td>
                                        </tr>
                                    );
                                })}
                            </tbody>
                        </table>
                    </div>
                </Card>
            )}

            {notice && <Alert tone="warning" className="mt-4">{notice}</Alert>}
        </div>
    );
};

export default Wholesale;
