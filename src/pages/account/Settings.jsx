import { useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Camera, Download, Trash2 } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { SITE } from '../../lib/site';
import { supabase } from '../../lib/supabase';
import PasswordInput, { isPasswordValid } from '../../components/PasswordInput';
import { Avatar } from '../../components/AppShell';
import Button from '../../components/ui/Button';
import Modal from '../../components/ui/Modal';
import { Card, CardHeader } from '../../components/ui/Card';
import { Input, Textarea } from '../../components/ui/Field';
import { Alert, Badge } from '../../components/ui/Feedback';
import { PageHeader } from '../../components/ui/Layout';
import StatusBadge from '../../components/StatusBadge';

const roleLabel = (profile) => {
    if (profile?.is_superadmin) return 'Super admin';
    if (profile?.role === 'admin') return 'Admin';
    if (profile?.role === 'pharmacy') return 'Pharmacy';
    return 'Customer';
};

/** A settings section: description on the left, form on the right (stacks on mobile). */
const SettingsSection = ({ title, description, children }) => (
    <section className="grid gap-6 border-t border-line py-8 first:border-0 first:pt-0 md:grid-cols-[240px_1fr]">
        <div>
            <h2 className="text-[15px] font-semibold">{title}</h2>
            {description && <p className="mt-1 text-sm text-muted">{description}</p>}
        </div>
        <div>{children}</div>
    </section>
);

const useNotice = () => {
    const [notice, setNotice] = useState(null);
    return [notice, (tone, text) => setNotice(text ? { tone, text } : null)];
};

const ProfileForm = () => {
    const { profile, user, updateProfile, uploadAvatar } = useAuth();
    const fileRef = useRef(null);
    const [form, setForm] = useState({ full_name: profile?.full_name || '', username: profile?.username || '' });
    const [saving, setSaving] = useState(false);
    const [uploading, setUploading] = useState(false);
    const [notice, setNotice] = useNotice();

    const save = async (e) => {
        e.preventDefault();
        setSaving(true);
        setNotice();
        try {
            await updateProfile({ full_name: form.full_name.trim(), username: form.username.trim() || null });
            setNotice('success', 'Profile saved.');
        } catch (error) {
            setNotice('danger', error.code === '23505' ? 'That username is taken. Try another.' : error.message);
        } finally {
            setSaving(false);
        }
    };

    const changeAvatar = async (e) => {
        const file = e.target.files?.[0];
        e.target.value = '';
        if (!file) return;
        setUploading(true);
        setNotice();
        try {
            await uploadAvatar(file);
            setNotice('success', 'Photo updated.');
        } catch (error) {
            setNotice('danger', `Couldn’t upload that photo: ${error.message}`);
        } finally {
            setUploading(false);
        }
    };

    return (
        <form onSubmit={save} className="space-y-5">
            {notice && <Alert tone={notice.tone}>{notice.text}</Alert>}
            <div className="flex items-center gap-4">
                <Avatar src={profile?.avatar_url} name={profile?.full_name || user?.email} size="size-14" />
                <Button variant="secondary" size="sm" onClick={() => fileRef.current?.click()} loading={uploading}>
                    <Camera /> Change photo
                </Button>
                <input ref={fileRef} type="file" accept="image/jpeg,image/png,image/webp" className="sr-only" onChange={changeAvatar} />
            </div>
            <div className="grid gap-5 sm:grid-cols-2">
                <Input label="Full name" required value={form.full_name} onChange={(e) => setForm({ ...form, full_name: e.target.value })} autoComplete="name" />
                <Input label="Username" optional value={form.username} onChange={(e) => setForm({ ...form, username: e.target.value })} hint="At least 3 characters." minLength={3} />
            </div>
            <Input label="Email" value={user?.email || ''} disabled hint="Contact support to change the email on your account." />
            <Button type="submit" loading={saving}>Save profile</Button>
        </form>
    );
};

const PharmacyForm = () => {
    const { pharmacy, refreshProfile } = useAuth();
    const [form, setForm] = useState({ name: pharmacy.name || '', address: pharmacy.address || '', phone: pharmacy.phone || '' });
    const [saving, setSaving] = useState(false);
    const [notice, setNotice] = useNotice();

    const save = async (e) => {
        e.preventDefault();
        setSaving(true);
        setNotice();
        const { error } = await supabase
            .from('pharmacies')
            .update({ name: form.name.trim(), address: form.address.trim(), phone: form.phone.trim() })
            .eq('id', pharmacy.id);
        setSaving(false);
        if (error) {
            setNotice('danger', error.message);
            return;
        }
        await refreshProfile();
        setNotice('success', 'Pharmacy details saved.');
    };

    return (
        <form onSubmit={save} className="space-y-5">
            {notice && <Alert tone={notice.tone}>{notice.text}</Alert>}
            <div className="flex flex-wrap items-center gap-3 text-sm">
                <span className="text-muted">Status</span> <StatusBadge status={pharmacy.status} />
                <span className="text-muted">Licence</span> <span className="font-mono">{pharmacy.license_number}</span>
            </div>
            <Input label="Pharmacy name" required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
            <Textarea label="Address" required rows={2} value={form.address} onChange={(e) => setForm({ ...form, address: e.target.value })} />
            <Input label="Phone" type="tel" required value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} />
            <p className="text-[13px] text-muted">Your licence number and documents can only be changed by our compliance team.</p>
            <Button type="submit" loading={saving}>Save pharmacy details</Button>
        </form>
    );
};

const PasswordForm = () => {
    const { updatePassword } = useAuth();
    const [password, setPassword] = useState('');
    const [confirm, setConfirm] = useState('');
    const [saving, setSaving] = useState(false);
    const [notice, setNotice] = useNotice();

    const save = async (e) => {
        e.preventDefault();
        setNotice();
        if (!isPasswordValid(password)) return setNotice('danger', 'Your new password doesn’t meet all the requirements yet.');
        if (password !== confirm) return setNotice('danger', 'The two passwords don’t match.');
        setSaving(true);
        try {
            await updatePassword(password);
            setPassword('');
            setConfirm('');
            setNotice('success', 'Password changed.');
        } catch (error) {
            setNotice('danger', error.message);
        } finally {
            setSaving(false);
        }
        return undefined;
    };

    return (
        <form onSubmit={save} className="space-y-5">
            {notice && <Alert tone={notice.tone}>{notice.text}</Alert>}
            <PasswordInput label="New password" name="new-password" value={password} onChange={(e) => setPassword(e.target.value)} showStrength />
            <PasswordInput label="Confirm new password" name="confirm-password" autoComplete="new-password" value={confirm} onChange={(e) => setConfirm(e.target.value)} />
            <Button type="submit" variant="secondary" loading={saving}>Update password</Button>
        </form>
    );
};

const DataExport = () => {
    const { exportMyData } = useAuth();
    const [busy, setBusy] = useState(false);
    const [notice, setNotice] = useNotice();

    const download = async () => {
        setBusy(true);
        setNotice();
        try {
            const data = await exportMyData();
            const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
            const url = URL.createObjectURL(blob);
            const link = document.createElement('a');
            link.href = url;
            link.download = `omab-data-${new Date().toISOString().slice(0, 10)}.json`;
            document.body.appendChild(link);
            link.click();
            link.remove();
            URL.revokeObjectURL(url);
            setNotice('success', 'Your data has been downloaded.');
        } catch (error) {
            setNotice('danger', error.message || 'Couldn’t prepare your data. Please try again.');
        } finally {
            setBusy(false);
        }
    };

    return (
        <div className="space-y-4">
            {notice && <Alert tone={notice.tone}>{notice.text}</Alert>}
            <p className="text-sm text-muted">
                A JSON file with your profile, orders, prescriptions (including who reviewed or opened them), payments, notifications and messages to us.
            </p>
            <Button variant="secondary" onClick={download} loading={busy}><Download /> Download my data</Button>
        </div>
    );
};

const DeleteAccount = () => {
    const { profile, deleteMyAccount } = useAuth();
    const navigate = useNavigate();
    const [open, setOpen] = useState(false);
    const [password, setPassword] = useState('');
    const [confirmation, setConfirmation] = useState('');
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState(null);

    if (profile?.role !== 'customer' || profile?.is_superadmin) {
        return (
            <p className="text-sm text-muted">
                Pharmacy and admin accounts hold records we must hand over or keep, so our team closes them. Email{' '}
                <a href={`mailto:${SITE.email}`} className="link">{SITE.email}</a> to close yours.
            </p>
        );
    }

    const close = () => { setOpen(false); setPassword(''); setConfirmation(''); setError(null); };

    const submit = async (e) => {
        e.preventDefault();
        setBusy(true);
        setError(null);
        try {
            await deleteMyAccount(password, confirmation.trim());
            navigate('/', { replace: true });
        } catch (err) {
            setError(err.message || 'Couldn’t delete your account.');
            setBusy(false);
        }
    };

    return (
        <div className="space-y-4">
            <div className="space-y-2 text-sm text-muted">
                <p>This permanently removes your profile, prescriptions that were never dispensed, notifications and messages, and signs you out.</p>
                <p>
                    Pharmacy, tax and payment rules require us to keep completed orders, payment records and prescriptions that were
                    dispensed against an order. We keep those without your name, contact details or addresses.
                </p>
            </div>
            <Button variant="danger-ghost" onClick={() => setOpen(true)}><Trash2 /> Delete my account</Button>

            <Modal
                open={open}
                onClose={close}
                size="sm"
                title="Delete your account?"
                description="This can’t be undone. Orders in progress must be delivered, collected or cancelled first."
                footer={<>
                    <Button variant="secondary" onClick={close}>Cancel</Button>
                    <Button type="submit" form="delete-account-form" variant="danger" loading={busy} disabled={confirmation.trim() !== 'DELETE' || !password}>
                        Delete account
                    </Button>
                </>}
            >
                <form id="delete-account-form" onSubmit={submit} className="space-y-4">
                    {error && <Alert tone="danger">{error}</Alert>}
                    <PasswordInput label="Your password" name="current-password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} />
                    <Input label="Type DELETE to confirm" value={confirmation} onChange={(e) => setConfirmation(e.target.value)} autoComplete="off" />
                </form>
            </Modal>
        </div>
    );
};

const AccountSettings = () => {
    const { profile, pharmacy } = useAuth();

    return (
        <div>
            <PageHeader title="Settings" description="Manage your profile, sign-in details and account." />
            <Card>
                <CardHeader title="Account" actions={<Badge>{roleLabel(profile)}</Badge>} />
                <div className="px-5 py-8 sm:px-8">
                    <SettingsSection title="Profile" description="How you appear to pharmacies and our support team.">
                        {profile && <ProfileForm key={profile.id} />}
                    </SettingsSection>
                    {pharmacy && (
                        <SettingsSection title="Pharmacy" description="Shown to customers on your pharmacy listing.">
                            <PharmacyForm key={pharmacy.id} />
                        </SettingsSection>
                    )}
                    <SettingsSection title="Password" description="Use at least 8 characters with a mix of letters, numbers and symbols.">
                        <PasswordForm />
                    </SettingsSection>
                    <SettingsSection title="Your data" description="Get a copy of what we hold about you.">
                        <DataExport />
                    </SettingsSection>
                    <SettingsSection title="Delete account" description="Close your account and erase your personal data.">
                        <DeleteAccount />
                    </SettingsSection>
                </div>
            </Card>
        </div>
    );
};

export default AccountSettings;
