import { useEffect, useMemo, useState } from 'react';
import { Package, Pencil, Plus, Search, Trash2 } from 'lucide-react';
import { supabase } from '../../lib/supabase';
import Button from '../../components/ui/Button';
import Modal from '../../components/ui/Modal';
import { Card } from '../../components/ui/Card';
import { Input, Select } from '../../components/ui/Field';
import { Alert, Badge, EmptyState, PageLoader } from '../../components/ui/Feedback';
import { PageHeader, Segmented } from '../../components/ui/Layout';
import ProductImageField from '../../components/ProductImageField';
import { PLACEHOLDER_PRODUCT_IMAGE } from '../../lib/format';

const CATEGORIES = ['Antimalarial', 'Antibiotics', 'Analgesics', 'Supplements', 'Pediatrics', 'Chronic Care', 'Diabetes', 'Hypertension', 'First Aid', 'Vitamins'];
const EMPTY = { name: '', generic_name: '', brand_name: '', category: '', dosage_form: '', strength: '', type: 'otc', image_url: '', target_age: 'All', indications: '' };

const toForm = (p) => ({
    name: p.name || '',
    generic_name: p.generic_name || '',
    brand_name: p.brand_name || '',
    category: p.category || '',
    dosage_form: p.dosage_form || '',
    strength: p.strength || '',
    type: p.type === 'pom' ? 'pom' : 'otc',
    image_url: p.image_url || '',
    target_age: p.target_age || 'All',
    indications: (p.indications || []).join(', '),
});

const ProductDialog = ({ product, onClose, onSaved }) => {
    const [form, setForm] = useState(product ? toForm(product) : EMPTY);
    const [saving, setSaving] = useState(false);
    const [error, setError] = useState(null);
    const set = (key) => (e) => setForm((f) => ({ ...f, [key]: e.target.value }));

    const submit = async (e) => {
        e.preventDefault();
        setSaving(true);
        setError(null);
        // requires_prescription is derived from `type` by a database trigger.
        const payload = {
            ...form,
            name: form.name.trim(),
            image_url: form.image_url.trim() || null,
            indications: form.indications.split(',').map((s) => s.trim()).filter(Boolean),
        };
        const { error: saveError } = product
            ? await supabase.from('products').update(payload).eq('id', product.id)
            : await supabase.from('products').insert([payload]);
        setSaving(false);
        if (saveError) {
            setError(saveError.code === '23505' ? 'A product with this name already exists.' : saveError.message);
            return;
        }
        onSaved(product ? 'Product updated.' : 'Product added to the catalog.');
    };

    return (
        <Modal
            open
            onClose={onClose}
            size="lg"
            title={product ? `Edit ${product.name}` : 'Add a catalog product'}
            description="Catalog entries are shared by every pharmacy. Each pharmacy sets its own price and stock."
            footer={<>
                <Button variant="secondary" onClick={onClose}>Cancel</Button>
                <Button type="submit" form="product-form" loading={saving}>{product ? 'Save changes' : 'Add product'}</Button>
            </>}
        >
            <form id="product-form" onSubmit={submit} className="space-y-5">
                {error && <Alert tone="danger">{error}</Alert>}
                <Input label="Product name" required value={form.name} onChange={set('name')} placeholder="e.g. Panadol Extra" />
                <div className="grid gap-5 sm:grid-cols-2">
                    <Input label="Generic name" optional value={form.generic_name} onChange={set('generic_name')} />
                    <Input label="Brand" optional value={form.brand_name} onChange={set('brand_name')} />
                    <Select label="Category" required value={form.category} onChange={set('category')}>
                        <option value="">Choose a category</option>
                        {CATEGORIES.map((c) => <option key={c}>{c}</option>)}
                    </Select>
                    <Select label="Classification" value={form.type} onChange={set('type')} hint={form.type === 'pom' ? 'Customers need a verified prescription to buy this.' : undefined}>
                        <option value="otc">Over the counter (OTC)</option>
                        <option value="pom">Prescription only (POM)</option>
                    </Select>
                    <Input label="Strength" optional value={form.strength} onChange={set('strength')} placeholder="e.g. 500mg" />
                    <Input label="Dosage form" optional value={form.dosage_form} onChange={set('dosage_form')} placeholder="e.g. Tablet" />
                    <Select label="Suitable for" value={form.target_age} onChange={set('target_age')}>
                        <option value="All">All ages</option>
                        <option value="Children">Children</option>
                        <option value="Adult">Adults</option>
                        <option value="Senior">Seniors</option>
                    </Select>
                </div>
                <Input label="Conditions it treats" optional value={form.indications} onChange={set('indications')} hint="Separate with commas, e.g. Fever, Pain, Headache." />
                <ProductImageField value={form.image_url} onChange={(url) => setForm((f) => ({ ...f, image_url: url }))} allowUrl />
            </form>
        </Modal>
    );
};

const Products = () => {
    const [state, setState] = useState({ loading: true, error: null, products: [] });
    const [search, setSearch] = useState('');
    const [photoFilter, setPhotoFilter] = useState('all');
    const [dialog, setDialog] = useState(null); // null | { product?: object }
    const [notice, setNotice] = useState(null);
    const [reloadKey, setReloadKey] = useState(0);

    useEffect(() => {
        let cancelled = false;
        supabase.from('products').select('*').order('name').then(({ data, error }) => {
            if (!cancelled) setState({ loading: false, error: error ? 'We couldn’t load the catalog.' : null, products: data || [] });
        });
        return () => { cancelled = true; };
    }, [reloadKey]);

    const missingPhotos = useMemo(() => state.products.filter((p) => !p.image_url).length, [state.products]);

    const visible = useMemo(() => {
        const term = search.trim().toLowerCase();
        return state.products.filter((p) => (photoFilter === 'all' || !p.image_url)
            && (!term || [p.name, p.generic_name, p.category, p.brand_name].some((v) => v?.toLowerCase().includes(term))));
    }, [state.products, search, photoFilter]);

    const remove = async (product) => {
        if (!window.confirm(`Delete ${product.name} from the catalog? This also removes it from every pharmacy’s inventory.`)) return;
        const { error } = await supabase.from('products').delete().eq('id', product.id);
        if (error) {
            setNotice({ tone: 'danger', text: `Couldn’t delete ${product.name}. It may be part of existing orders.` });
            return;
        }
        setNotice({ tone: 'success', text: `${product.name} deleted.` });
        setState((s) => ({ ...s, products: s.products.filter((p) => p.id !== product.id) }));
    };

    if (state.loading) return <PageLoader />;

    return (
        <div>
            <PageHeader
                title="Product catalog"
                description="The shared list of medicines pharmacies can stock."
                actions={<Button onClick={() => setDialog({})}><Plus /> Add product</Button>}
            />
            {notice && <Alert tone={notice.tone} className="mb-4">{notice.text}</Alert>}
            {state.error && <Alert tone="danger" className="mb-4">{state.error}</Alert>}

            <Card className="overflow-hidden">
                <div className="flex items-center justify-between gap-3 border-b border-line p-3">
                    <div className="relative w-full max-w-sm">
                        <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted" aria-hidden="true" />
                        <input type="search" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search the catalog" aria-label="Search products" className="field-control pl-9" />
                    </div>
                    <div className="flex items-center gap-3">
                        <Segmented
                            label="Filter by photo"
                            value={photoFilter}
                            onChange={setPhotoFilter}
                            options={[{ value: 'all', label: 'All' }, { value: 'missing', label: 'No photo', count: missingPhotos }]}
                        />
                        <span className="hidden text-[13px] text-muted sm:block tabular">{visible.length} of {state.products.length}</span>
                    </div>
                </div>
                {visible.length === 0 ? (
                    <EmptyState icon={Package} title={search ? 'No products match' : 'The catalog is empty'}>
                        {search ? 'Try a different name or category.' : 'Add products for pharmacies to stock.'}
                    </EmptyState>
                ) : (
                    <div className="overflow-x-auto">
                        <table className="data-table">
                            <thead><tr><th>Product</th><th>Category</th><th>Type</th><th>Strength / form</th><th><span className="sr-only">Actions</span></th></tr></thead>
                            <tbody>
                                {visible.map((p) => (
                                    <tr key={p.id}>
                                        <td>
                                            <div className="flex items-center gap-3">
                                                <img src={p.image_url || PLACEHOLDER_PRODUCT_IMAGE} alt="" className="size-9 shrink-0 rounded border border-line bg-surface object-contain p-0.5" loading="lazy" />
                                                <div>
                                                    <p className="font-medium">{p.name}</p>
                                                    {(p.generic_name || p.brand_name) && <p className="text-[13px] text-muted">{[p.generic_name, p.brand_name].filter(Boolean).join(' · ')}</p>}
                                                </div>
                                            </div>
                                        </td>
                                        <td className="text-muted">{p.category || '—'}</td>
                                        <td>{p.type === 'pom' ? <Badge tone="warning">POM</Badge> : <Badge>OTC</Badge>}</td>
                                        <td className="text-muted">{[p.strength, p.dosage_form].filter(Boolean).join(' · ') || '—'}</td>
                                        <td className="whitespace-nowrap text-right">
                                            <Button variant="ghost" size="icon-sm" onClick={() => setDialog({ product: p })} aria-label={`Edit ${p.name}`}><Pencil /></Button>
                                            <Button variant="ghost" size="icon-sm" className="hover:text-red-600" onClick={() => remove(p)} aria-label={`Delete ${p.name}`}><Trash2 /></Button>
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                )}
            </Card>

            {dialog && (
                <ProductDialog
                    product={dialog.product}
                    onClose={() => setDialog(null)}
                    onSaved={(text) => { setDialog(null); setNotice({ tone: 'success', text }); setReloadKey((k) => k + 1); }}
                />
            )}
        </div>
    );
};

export default Products;
