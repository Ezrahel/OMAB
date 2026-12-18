import { useCallback, useEffect, useMemo, useState } from 'react';
import { Package, Pencil, Plus, Search, Trash2 } from 'lucide-react';
import { supabase } from '../../lib/supabase';
import { useAuth } from '../../context/AuthContext';
import { formatNaira, PLACEHOLDER_PRODUCT_IMAGE } from '../../lib/format';
import { hasBulkTier } from '../../../shared/pricing';
import Button from '../../components/ui/Button';
import Modal from '../../components/ui/Modal';
import { Card } from '../../components/ui/Card';
import { Input, Select } from '../../components/ui/Field';
import { Alert, Badge, EmptyState, PageLoader } from '../../components/ui/Feedback';
import { PageHeader } from '../../components/ui/Layout';
import ProductImageField from '../../components/ProductImageField';

const CATEGORIES = ['Antimalarial', 'Antibiotics', 'Analgesics', 'Supplements', 'Pediatrics', 'Chronic Care', 'Diabetes', 'Hypertension', 'First Aid', 'Vitamins'];
const LOW_STOCK = 10;

const EMPTY_PRODUCT = {
    name: '', generic_name: '', category: '', dosage_form: '', strength: '', type: 'otc', target_age: 'All', indications: '', image_url: '',
    stock: '', price: '', is_available: true, is_bulk_available: false, bulk_price: '', bulk_min_quantity: '10',
};

/** Escapes LIKE wildcards so a product called "50%_gel" only matches itself. */
const escapeLike = (value) => value.replace(/[\\%_]/g, (ch) => `\\${ch}`);

/** Validates and normalises the stock/price/wholesale part of a form. */
const parseOfferFields = (form) => {
    const stock = Number.parseInt(form.stock, 10);
    const price = Number.parseFloat(form.price);
    if (!Number.isInteger(stock) || stock < 0) throw new Error('Stock must be a whole number of zero or more.');
    if (!Number.isFinite(price) || price < 0) throw new Error('Price must be zero or more.');

    let bulk = { bulk_price: null, bulk_min_quantity: null };
    if (form.is_bulk_available) {
        const bulkPrice = Number.parseFloat(form.bulk_price);
        const minQty = Number.parseInt(form.bulk_min_quantity, 10);
        if (!Number.isFinite(bulkPrice) || bulkPrice <= 0) throw new Error('Wholesale price must be greater than zero.');
        if (!Number.isInteger(minQty) || minQty < 2) throw new Error('Wholesale minimum quantity must be at least 2.');
        if (bulkPrice >= price) throw new Error('Wholesale price should be lower than the retail price.');
        bulk = { bulk_price: bulkPrice, bulk_min_quantity: minQty };
    }
    return { stock_level: stock, price, ...bulk };
};

const Checkbox = ({ label, hint, checked, onChange }) => (
    <label className="flex cursor-pointer gap-3">
        <input type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} className="mt-0.5 size-4 rounded border-line-strong text-ink focus:ring-brand-500" />
        <span>
            <span className="block text-sm font-medium">{label}</span>
            {hint && <span className="block text-[13px] text-muted">{hint}</span>}
        </span>
    </label>
);

/** Stock, price, visibility and wholesale tier — shared by the add and edit dialogs. */
const OfferFields = ({ form, set }) => (
    <div className="space-y-5">
        <div className="grid gap-5 sm:grid-cols-2">
            <Input label="Units in stock" type="number" min="0" required value={form.stock} onChange={(e) => set({ stock: e.target.value })} />
            <Input label="Retail price per unit (₦)" type="number" min="0" step="0.01" required value={form.price} onChange={(e) => set({ price: e.target.value })} />
        </div>
        <Checkbox label="Visible to customers" hint="Untick to hide this product without deleting it." checked={form.is_available} onChange={(v) => set({ is_available: v })} />
        <Checkbox label="Offer a wholesale price" hint="A lower unit price applies automatically when customers buy at least the minimum." checked={form.is_bulk_available} onChange={(v) => set({ is_bulk_available: v })} />
        {form.is_bulk_available && (
            <div className="grid gap-5 rounded-lg border border-line bg-surface p-4 sm:grid-cols-2">
                <Input label="Minimum quantity" type="number" min="2" required value={form.bulk_min_quantity} onChange={(e) => set({ bulk_min_quantity: e.target.value })} />
                <Input label="Wholesale price per unit (₦)" type="number" min="0" step="0.01" required value={form.bulk_price} onChange={(e) => set({ bulk_price: e.target.value })} />
            </div>
        )}
    </div>
);

const PharmacyInventory = () => {
    const { pharmacy } = useAuth();
    const isApproved = pharmacy?.status === 'approved';

    const [state, setState] = useState({ loading: true, error: null, items: [] });
    const [filter, setFilter] = useState('');
    const [dialog, setDialog] = useState(null); // { mode: 'add' | 'edit', form, id? }
    const [dialogError, setDialogError] = useState(null);
    const [saving, setSaving] = useState(false);

    const fetchInventory = useCallback(() => supabase
        .from('pharmacy_inventory')
        .select('*, product:products(*)')
        .eq('pharmacy_id', pharmacy?.id)
        .order('updated_at', { ascending: false }), [pharmacy?.id]);

    useEffect(() => {
        if (!pharmacy?.id || !isApproved) return undefined;
        let cancelled = false;
        fetchInventory().then(({ data, error }) => {
            if (!cancelled) setState({ loading: false, error: error ? 'We couldn’t load your inventory.' : null, items: data || [] });
        });
        return () => { cancelled = true; };
    }, [pharmacy?.id, isApproved, fetchInventory]);

    const reload = async () => {
        const { data, error } = await fetchInventory();
        setState({ loading: false, error: error ? 'We couldn’t load your inventory.' : null, items: data || [] });
    };

    const visible = useMemo(() => {
        const term = filter.trim().toLowerCase();
        if (!term) return state.items;
        return state.items.filter((i) => i.product?.name?.toLowerCase().includes(term) || i.product?.category?.toLowerCase().includes(term));
    }, [state.items, filter]);

    const setForm = (patch) => setDialog((d) => ({ ...d, form: { ...d.form, ...patch } }));
    const closeDialog = () => { setDialog(null); setDialogError(null); };

    const openEdit = (item) => setDialog({
        mode: 'edit',
        id: item.id,
        name: item.product?.name,
        productId: item.product?.id,
        // Pharmacies may add a photo to a catalogue product that has none; only admins replace one.
        canAddImage: !item.product?.image_url,
        form: {
            image_url: '',
            stock: String(item.stock_level ?? 0),
            price: String(item.price ?? ''),
            is_available: item.is_available !== false,
            is_bulk_available: hasBulkTier(item),
            bulk_price: item.bulk_price != null ? String(item.bulk_price) : '',
            bulk_min_quantity: item.bulk_min_quantity != null ? String(item.bulk_min_quantity) : '10',
        },
    });

    const addMissingImage = async (productId, imageUrl) => {
        const { error } = await supabase.rpc('set_missing_product_image', { p_product_id: productId, p_image_url: imageUrl });
        if (error) throw error;
    };

    /** Finds the product in the shared catalog, or creates it. Never overwrites another pharmacy's entry. */
    const resolveCatalogProduct = async (form) => {
        const details = {
            name: form.name.trim(),
            generic_name: form.generic_name.trim() || null,
            category: form.category.trim(),
            dosage_form: form.dosage_form.trim() || null,
            strength: form.strength.trim() || null,
            type: form.type,
        };

        const { data: existing, error } = await supabase.from('products').select('*').ilike('name', escapeLike(details.name)).maybeSingle();
        if (error) throw error;

        if (existing) {
            const mismatch = ['generic_name', 'category', 'dosage_form', 'strength'].some((k) => (existing[k] || null) !== details[k])
                || (existing.type || 'otc') !== details.type;
            if (mismatch) {
                throw new Error(`“${details.name}” is already in the shared catalog with different details (strength, form or classification). Use the existing details, or ask our team to review the catalog entry.`);
            }
            if (!existing.image_url && form.image_url) await addMissingImage(existing.id, form.image_url);
            return existing;
        }

        const { data: created, error: insertError } = await supabase.from('products').insert([{
            ...details,
            image_url: form.image_url || null,
            target_age: form.target_age,
            indications: form.indications.split(',').map((s) => s.trim()).filter(Boolean),
        }]).select().single();
        if (insertError) throw insertError;
        return created;
    };

    const save = async (e) => {
        e.preventDefault();
        setSaving(true);
        setDialogError(null);
        try {
            const offer = parseOfferFields(dialog.form);
            const now = new Date().toISOString();
            if (dialog.mode === 'add') {
                const product = await resolveCatalogProduct(dialog.form);
                const { error } = await supabase.from('pharmacy_inventory').upsert({
                    pharmacy_id: pharmacy.id, product_id: product.id, ...offer, is_available: dialog.form.is_available, updated_at: now,
                }, { onConflict: 'pharmacy_id,product_id' });
                if (error) throw error;
            } else {
                const { error } = await supabase.from('pharmacy_inventory')
                    .update({ ...offer, is_available: dialog.form.is_available, updated_at: now })
                    .eq('id', dialog.id);
                if (error) throw error;
                if (dialog.canAddImage && dialog.form.image_url) await addMissingImage(dialog.productId, dialog.form.image_url);
            }
            await reload();
            closeDialog();
        } catch (error) {
            setDialogError(error.message);
        } finally {
            setSaving(false);
        }
    };

    const remove = async (item) => {
        if (!window.confirm(`Remove ${item.product?.name} from your inventory? Customers will no longer see it.`)) return;
        const { error } = await supabase.from('pharmacy_inventory').delete().eq('id', item.id);
        if (error) {
            setState((s) => ({ ...s, error: error.message }));
            return;
        }
        setState((s) => ({ ...s, items: s.items.filter((i) => i.id !== item.id) }));
    };

    if (!isApproved) {
        return (
            <div>
                <PageHeader title="Inventory" />
                <Alert tone="info" title="Available once you’re approved">
                    You can add products as soon as our compliance team has verified your pharmacy. We’ll email you.
                </Alert>
            </div>
        );
    }

    if (state.loading) return <PageLoader />;

    const isAdd = dialog?.mode === 'add';

    return (
        <div>
            <PageHeader
                title="Inventory"
                description="Your products, stock levels and prices. Customers see changes immediately."
                actions={<Button onClick={() => setDialog({ mode: 'add', form: { ...EMPTY_PRODUCT } })}><Plus /> Add product</Button>}
            />

            {state.error && <Alert tone="danger" className="mb-4">{state.error}</Alert>}

            {state.items.length === 0 ? (
                <Card>
                    <EmptyState icon={Package} title="No products yet" action={<Button variant="secondary" onClick={() => setDialog({ mode: 'add', form: { ...EMPTY_PRODUCT } })}>Add your first product</Button>}>
                        Add the medicines you stock so customers can find and order them.
                    </EmptyState>
                </Card>
            ) : (
                <Card className="overflow-hidden">
                    <div className="border-b border-line p-3">
                        <div className="relative max-w-sm">
                            <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted" aria-hidden="true" />
                            <input type="search" value={filter} onChange={(e) => setFilter(e.target.value)} placeholder="Search products" aria-label="Search inventory" className="field-control pl-9" />
                        </div>
                    </div>
                    <div className="overflow-x-auto">
                        <table className="data-table">
                            <thead>
                                <tr>
                                    <th>Product</th>
                                    <th>Type</th>
                                    <th className="text-right">Stock</th>
                                    <th className="text-right">Price</th>
                                    <th>Wholesale</th>
                                    <th><span className="sr-only">Actions</span></th>
                                </tr>
                            </thead>
                            <tbody>
                                {visible.length === 0 && (
                                    <tr><td colSpan={6} className="py-10 text-center text-muted">No products match “{filter}”.</td></tr>
                                )}
                                {visible.map((item) => (
                                    <tr key={item.id}>
                                        <td>
                                            <div className="flex items-center gap-3">
                                                <img src={item.product?.image_url || PLACEHOLDER_PRODUCT_IMAGE} alt="" className="size-9 shrink-0 rounded border border-line bg-surface object-contain p-0.5" loading="lazy" />
                                                <div>
                                                    <p className="font-medium">{item.product?.name}</p>
                                                    <p className="text-[13px] text-muted">
                                                        {[item.product?.category, item.product?.strength, item.product?.dosage_form].filter(Boolean).join(' · ')}
                                                        {item.is_available === false && <span className="ml-2 text-amber-700">Hidden</span>}
                                                        {!item.product?.image_url && (
                                                            <button type="button" onClick={() => openEdit(item)} className="ml-2 text-brand-700 hover:underline">Add photo</button>
                                                        )}
                                                    </p>
                                                </div>
                                            </div>
                                        </td>
                                        <td>{item.product?.type === 'pom' ? <Badge tone="warning">POM</Badge> : <Badge>OTC</Badge>}</td>
                                        <td className={`text-right tabular ${item.stock_level === 0 ? 'text-red-600' : item.stock_level <= LOW_STOCK ? 'text-amber-700' : ''}`}>
                                            {item.stock_level}
                                        </td>
                                        <td className="text-right tabular">{formatNaira(item.price)}</td>
                                        <td className="text-[13px] text-muted">
                                            {hasBulkTier(item) ? `${formatNaira(item.bulk_price)} from ${item.bulk_min_quantity}` : '—'}
                                        </td>
                                        <td className="whitespace-nowrap text-right">
                                            <Button variant="ghost" size="icon-sm" onClick={() => openEdit(item)} aria-label={`Edit ${item.product?.name}`}><Pencil /></Button>
                                            <Button variant="ghost" size="icon-sm" className="hover:text-red-600" onClick={() => remove(item)} aria-label={`Remove ${item.product?.name}`}><Trash2 /></Button>
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                </Card>
            )}

            <Modal
                open={Boolean(dialog)}
                onClose={closeDialog}
                size="lg"
                title={isAdd ? 'Add a product' : `Update ${dialog?.name || 'product'}`}
                description={isAdd ? 'If the medicine is already in the shared catalog, we’ll link to it.' : 'Changes are visible to customers straight away.'}
                footer={<>
                    <Button variant="secondary" onClick={closeDialog}>Cancel</Button>
                    <Button type="submit" form="inventory-form" loading={saving}>{isAdd ? 'Add product' : 'Save changes'}</Button>
                </>}
            >
                {dialog && (
                    <form id="inventory-form" onSubmit={save} className="space-y-6">
                        {dialogError && <Alert tone="danger">{dialogError}</Alert>}
                        {isAdd && (
                            <div className="space-y-5">
                                <Input label="Product name" required value={dialog.form.name} onChange={(e) => setForm({ name: e.target.value })} placeholder="e.g. Panadol Extra" />
                                <div className="grid gap-5 sm:grid-cols-2">
                                    <Input label="Generic name" optional value={dialog.form.generic_name} onChange={(e) => setForm({ generic_name: e.target.value })} placeholder="e.g. Paracetamol + Caffeine" />
                                    <Select label="Category" required value={dialog.form.category} onChange={(e) => setForm({ category: e.target.value })}>
                                        <option value="">Choose a category</option>
                                        {CATEGORIES.map((c) => <option key={c}>{c}</option>)}
                                    </Select>
                                    <Input label="Strength" optional value={dialog.form.strength} onChange={(e) => setForm({ strength: e.target.value })} placeholder="e.g. 500mg" />
                                    <Input label="Dosage form" optional value={dialog.form.dosage_form} onChange={(e) => setForm({ dosage_form: e.target.value })} placeholder="e.g. Tablet" />
                                    <Select label="Classification" value={dialog.form.type} onChange={(e) => setForm({ type: e.target.value })}>
                                        <option value="otc">Over the counter (OTC)</option>
                                        <option value="pom">Prescription only (POM)</option>
                                    </Select>
                                    <Select label="Suitable for" value={dialog.form.target_age} onChange={(e) => setForm({ target_age: e.target.value })}>
                                        <option value="All">All ages</option>
                                        <option value="Children">Children</option>
                                        <option value="Adult">Adults</option>
                                        <option value="Senior">Seniors</option>
                                    </Select>
                                </div>
                                <Input label="Conditions it treats" optional value={dialog.form.indications} onChange={(e) => setForm({ indications: e.target.value })} hint="Separate with commas, e.g. Fever, Pain, Headache. Helps customers find it." />
                                <ProductImageField
                                    value={dialog.form.image_url}
                                    onChange={(url) => setForm({ image_url: url })}
                                    hint="If the medicine is already in the catalogue without a photo, yours is added. Existing photos are kept."
                                />
                            </div>
                        )}
                        {!isAdd && dialog.canAddImage && (
                            <ProductImageField
                                value={dialog.form.image_url}
                                onChange={(url) => setForm({ image_url: url })}
                                hint="This catalogue product has no photo yet. Yours will be shown to customers at every pharmacy."
                            />
                        )}
                        <div className={isAdd ? 'border-t border-line pt-6' : ''}>
                            {isAdd && <p className="mb-4 text-sm font-medium">Your stock and price</p>}
                            <OfferFields form={dialog.form} set={setForm} />
                        </div>
                    </form>
                )}
            </Modal>
        </div>
    );
};

export default PharmacyInventory;
