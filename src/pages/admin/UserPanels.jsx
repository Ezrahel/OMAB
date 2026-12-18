import { useEffect, useMemo, useState } from 'react';
import { Search, UserPlus, Users } from 'lucide-react';
import { supabase } from '../../lib/supabase';
import { useAuth } from '../../context/AuthContext';
import PasswordInput, { isPasswordValid } from '../../components/PasswordInput';
import { Avatar } from '../../components/AppShell';
import Button from '../../components/ui/Button';
import Modal from '../../components/ui/Modal';
import StatusBadge from '../../components/StatusBadge';
import { Card } from '../../components/ui/Card';
import { Input } from '../../components/ui/Field';
import { Alert, Badge, EmptyState, PageLoader } from '../../components/ui/Feedback';
import { PageHeader, Segmented } from '../../components/ui/Layout';
import { formatDate } from '../../lib/format';

const EMPTY_ADMIN = { fullName: '', email: '', password: '' };

const CreateAdminDialog = ({ onClose, onCreated }) => {
    const { createAdminAccount } = useAuth();
    const [form, setForm] = useState(EMPTY_ADMIN);
    const [saving, setSaving] = useState(false);
    const [error, setError] = useState(null);

    const submit = async (e) => {
        e.preventDefault();
        if (!isPasswordValid(form.password)) {
            setError('The password doesn’t meet all the requirements yet.');
            return;
        }
        setSaving(true);
        setError(null);
        try {
            await createAdminAccount(form.email, form.password, form.fullName);
            onCreated();
        } catch (err) {
            setError(err.message);
            setSaving(false);
        }
    };

    return (
        <Modal
            open
            onClose={onClose}
            title="Create an admin account"
            description="The account is active immediately. Share the password with them securely and ask them to change it."
            footer={<>
                <Button variant="secondary" onClick={onClose}>Cancel</Button>
                <Button type="submit" form="create-admin" loading={saving}>Create admin</Button>
            </>}
        >
            <form id="create-admin" onSubmit={submit} className="space-y-5">
                {error && <Alert tone="danger">{error}</Alert>}
                <Input label="Full name" required value={form.fullName} onChange={(e) => setForm({ ...form, fullName: e.target.value })} />
                <Input label="Email" type="email" required value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
                <PasswordInput label="Temporary password" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} showStrength autoComplete="new-password" />
            </form>
        </Modal>
    );
};

const UserPanels = () => {
    const { profile } = useAuth();
    const [state, setState] = useState({ loading: true, error: null, profiles: [], pharmacies: [] });
    const [view, setView] = useState('customer');
    const [search, setSearch] = useState('');
    const [creating, setCreating] = useState(false);
    const [notice, setNotice] = useState(null);
    const [reloadKey, setReloadKey] = useState(0);

    useEffect(() => {
        let cancelled = false;
        Promise.all([
            supabase.from('profiles').select('id, full_name, email, username, role, is_superadmin, avatar_url, created_at').order('created_at', { ascending: false }),
            supabase.from('pharmacies').select('id, user_id, name, status, created_at'),
        ]).then(([profilesRes, pharmaciesRes]) => {
            if (cancelled) return;
            setState({
                loading: false,
                error: profilesRes.error || pharmaciesRes.error ? 'We couldn’t load users.' : null,
                profiles: profilesRes.data || [],
                pharmacies: pharmaciesRes.data || [],
            });
        });
        return () => { cancelled = true; };
    }, [reloadKey]);

    const pharmacyByUser = useMemo(() => new Map(state.pharmacies.map((p) => [p.user_id, p])), [state.pharmacies]);

    const groups = useMemo(() => ({
        customer: state.profiles.filter((p) => p.role === 'customer' && !p.is_superadmin),
        pharmacy: state.profiles.filter((p) => p.role === 'pharmacy'),
        admin: state.profiles.filter((p) => p.role === 'admin' || p.is_superadmin),
    }), [state.profiles]);

    const visible = useMemo(() => {
        const term = search.trim().toLowerCase();
        const rows = groups[view];
        if (!term) return rows;
        return rows.filter((p) => p.full_name?.toLowerCase().includes(term) || p.email?.toLowerCase().includes(term)
            || pharmacyByUser.get(p.id)?.name?.toLowerCase().includes(term));
    }, [groups, view, search, pharmacyByUser]);

    if (state.loading) return <PageLoader />;

    return (
        <div>
            <PageHeader
                title="Users"
                description="Everyone with an account on OMAB."
                actions={profile?.is_superadmin && <Button onClick={() => setCreating(true)}><UserPlus /> New admin</Button>}
            />

            {notice && <Alert tone="success" className="mb-4">{notice}</Alert>}
            {state.error && <Alert tone="danger" className="mb-4">{state.error}</Alert>}

            <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <Segmented
                    label="User type"
                    value={view}
                    onChange={(v) => { setView(v); setSearch(''); }}
                    options={[
                        { value: 'customer', label: 'Customers', count: groups.customer.length },
                        { value: 'pharmacy', label: 'Pharmacies', count: groups.pharmacy.length },
                        { value: 'admin', label: 'Admins', count: groups.admin.length },
                    ]}
                />
                <div className="relative w-full sm:w-72">
                    <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted" aria-hidden="true" />
                    <input type="search" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Name or email" aria-label="Search users" className="field-control pl-9" />
                </div>
            </div>

            <Card className="overflow-hidden">
                {visible.length === 0 ? (
                    <EmptyState icon={Users} title="No users found">{search ? 'Try a different name or email.' : 'Users of this type will appear here.'}</EmptyState>
                ) : (
                    <div className="overflow-x-auto">
                        <table className="data-table">
                            <thead>
                                <tr>
                                    <th>Name</th>
                                    <th>Email</th>
                                    {view === 'pharmacy' && <th>Pharmacy</th>}
                                    {view === 'admin' && <th>Role</th>}
                                    <th className="text-right">Joined</th>
                                </tr>
                            </thead>
                            <tbody>
                                {visible.map((p) => {
                                    const pharmacy = pharmacyByUser.get(p.id);
                                    return (
                                        <tr key={p.id}>
                                            <td>
                                                <div className="flex items-center gap-3">
                                                    <Avatar src={p.avatar_url} name={p.full_name || p.email} />
                                                    <span className="font-medium">{p.full_name || 'Unnamed'}</span>
                                                    {p.id === profile?.id && <Badge>You</Badge>}
                                                </div>
                                            </td>
                                            <td className="text-muted">{p.email}</td>
                                            {view === 'pharmacy' && (
                                                <td>{pharmacy ? <span className="flex items-center gap-2">{pharmacy.name} <StatusBadge status={pharmacy.status} /></span> : <span className="text-muted">No application</span>}</td>
                                            )}
                                            {view === 'admin' && <td>{p.is_superadmin ? <Badge tone="brand">Super admin</Badge> : <Badge>Admin</Badge>}</td>}
                                            <td className="whitespace-nowrap text-right text-muted">{formatDate(p.created_at)}</td>
                                        </tr>
                                    );
                                })}
                            </tbody>
                        </table>
                    </div>
                )}
            </Card>

            {creating && (
                <CreateAdminDialog
                    onClose={() => setCreating(false)}
                    onCreated={() => {
                        setCreating(false);
                        setNotice('Admin account created.');
                        setView('admin');
                        setReloadKey((k) => k + 1);
                    }}
                />
            )}
        </div>
    );
};

export default UserPanels;
