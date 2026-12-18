import { useEffect, useState } from 'react';
import { Check } from 'lucide-react';
import { supabase } from '../../lib/supabase';
import { useAuth } from '../../context/AuthContext';
import { ROLE_DEFINITIONS } from '../../lib/roles';
import { normalizeEmail } from '../../../shared/validation';
import { Avatar } from '../../components/AppShell';
import Button from '../../components/ui/Button';
import { Card, CardHeader } from '../../components/ui/Card';
import { Input } from '../../components/ui/Field';
import { Alert, Badge, PageLoader } from '../../components/ui/Feedback';
import { PageHeader } from '../../components/ui/Layout';

const Roles = () => {
    const { profile, setUserRole } = useAuth();
    const isSuperadmin = Boolean(profile?.is_superadmin);

    const [state, setState] = useState({ loading: true, counts: {}, team: [] });
    const [reloadKey, setReloadKey] = useState(0);
    const [busyId, setBusyId] = useState(null);
    const [promoteEmail, setPromoteEmail] = useState('');
    const [message, setMessage] = useState(null);

    useEffect(() => {
        let cancelled = false;
        Promise.all([
            supabase.rpc('admin_dashboard_metrics', { p_days: 1 }),
            supabase
                .from('profiles')
                .select('id, full_name, email, role, is_superadmin, avatar_url, created_at')
                .or('role.eq.admin,is_superadmin.eq.true')
                .order('created_at', { ascending: true }),
        ]).then(([metricsRes, teamRes]) => {
            if (!cancelled) setState({ loading: false, counts: metricsRes.data?.totals || {}, team: teamRes.data || [] });
        });
        return () => { cancelled = true; };
    }, [reloadKey]);

    const changeRole = async (userId, role, successText) => {
        setBusyId(userId);
        setMessage(null);
        try {
            await setUserRole(userId, role);
            setMessage({ tone: 'success', text: successText });
            setReloadKey((k) => k + 1);
        } catch (error) {
            setMessage({ tone: 'danger', text: error.message });
        } finally {
            setBusyId(null);
        }
    };

    const handlePromote = async (e) => {
        e.preventDefault();
        setMessage(null);
        const email = normalizeEmail(promoteEmail);
        const { data: target, error } = await supabase.from('profiles').select('id, full_name, role').eq('email', email).maybeSingle();

        if (error || !target) {
            setMessage({ tone: 'danger', text: 'No account found with that email.' });
            return;
        }
        if (target.role !== 'customer') {
            setMessage({ tone: 'danger', text: `That account belongs to a ${target.role}. Only customer accounts can be made admins.` });
            return;
        }
        if (!window.confirm(`Give ${target.full_name || email} admin access?`)) return;

        await changeRole(target.id, 'admin', `${target.full_name || email} is now an admin.`);
        setPromoteEmail('');
    };

    if (state.loading) return <PageLoader />;

    return (
        <div className="space-y-6">
            <PageHeader title="Roles & access" description="Roles are fixed and enforced by the database. Super admins can grant or revoke admin access." />

            <Card className="overflow-hidden">
                <div className="grid gap-px bg-line md:grid-cols-2 xl:grid-cols-4">
                    {ROLE_DEFINITIONS.map((role) => (
                        <div key={role.id} className="bg-white p-5">
                            <div className="flex items-baseline justify-between">
                                <h2 className="font-semibold">{role.name}</h2>
                                <span className="text-lg font-semibold tabular">{state.counts[role.countKey] ?? '—'}</span>
                            </div>
                            <p className="mt-1 text-[13px] text-muted">{role.description}</p>
                            <ul className="mt-4 space-y-1.5">
                                {role.capabilities.map((capability) => (
                                    <li key={capability} className="flex gap-2 text-[13px] text-ink-soft">
                                        <Check className="mt-0.5 size-3.5 shrink-0 text-brand-600" aria-hidden="true" /> {capability}
                                    </li>
                                ))}
                            </ul>
                        </div>
                    ))}
                </div>
            </Card>

            {message && <Alert tone={message.tone}>{message.text}</Alert>}

            <Card className="overflow-hidden">
                <CardHeader title="Admin team" description="New admin accounts can also be created from Users." />
                {isSuperadmin && (
                    <form onSubmit={handlePromote} className="flex flex-col gap-3 border-b border-line bg-surface p-4 sm:flex-row sm:items-end">
                        <Input
                            className="flex-1"
                            label="Make an existing customer an admin"
                            type="email"
                            required
                            value={promoteEmail}
                            onChange={(e) => setPromoteEmail(e.target.value)}
                            placeholder="name@example.com"
                        />
                        <Button type="submit" variant="secondary" disabled={Boolean(busyId)}>Grant admin</Button>
                    </form>
                )}
                <div className="overflow-x-auto">
                    <table className="data-table">
                        <thead><tr><th>Name</th><th>Email</th><th>Role</th>{isSuperadmin && <th><span className="sr-only">Action</span></th>}</tr></thead>
                        <tbody>
                            {state.team.map((member) => {
                                const isSelf = member.id === profile?.id;
                                return (
                                    <tr key={member.id}>
                                        <td>
                                            <div className="flex items-center gap-3">
                                                <Avatar src={member.avatar_url} name={member.full_name || member.email} />
                                                <span className="font-medium">{member.full_name || '—'}</span>
                                                {isSelf && <Badge>You</Badge>}
                                            </div>
                                        </td>
                                        <td className="text-muted">{member.email}</td>
                                        <td>{member.is_superadmin ? <Badge tone="brand">Super admin</Badge> : <Badge>Admin</Badge>}</td>
                                        {isSuperadmin && (
                                            <td className="text-right">
                                                {!member.is_superadmin && !isSelf && (
                                                    <Button
                                                        size="sm"
                                                        variant="danger-ghost"
                                                        loading={busyId === member.id}
                                                        onClick={() => window.confirm(`Remove admin access for ${member.full_name || member.email}?`)
                                                            && changeRole(member.id, 'customer', `${member.full_name || member.email} is no longer an admin.`)}
                                                    >
                                                        Revoke
                                                    </Button>
                                                )}
                                            </td>
                                        )}
                                    </tr>
                                );
                            })}
                        </tbody>
                    </table>
                </div>
            </Card>
        </div>
    );
};

export default Roles;
