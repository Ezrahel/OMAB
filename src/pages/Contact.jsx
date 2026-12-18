import { useState } from 'react';
import { CheckCircle2, Send } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { apiPost } from '../lib/apiClient';
import { CONTACT_TOPICS, validateContactRequest } from '../../shared/validation';
import Button from '../components/ui/Button';
import { Input, Select, Textarea } from '../components/ui/Field';
import { Alert } from '../components/ui/Feedback';
import { ContactChannels, PageIntro, Section } from '../components/marketing/Sections';
import { Link } from 'react-router-dom';

const Contact = () => {
    const { user, profile } = useAuth();
    const [form, setForm] = useState({
        name: profile?.full_name || '',
        email: user?.email || '',
        phone: '',
        topic: 'order',
        message: '',
        website: '', // honeypot: hidden from people, filled in by bots
    });
    const [sending, setSending] = useState(false);
    const [error, setError] = useState(null);
    const [sent, setSent] = useState(false);
    const update = (key) => (e) => setForm((f) => ({ ...f, [key]: e.target.value }));

    const handleSubmit = async (e) => {
        e.preventDefault();
        const problem = validateContactRequest(form);
        if (problem) {
            setError(problem);
            return;
        }
        setSending(true);
        setError(null);
        try {
            await apiPost('/api/contact', { ...form, phone: form.phone.trim() || undefined }, { auth: Boolean(user) });
            setSent(true);
        } catch (err) {
            setError(err.message || 'We couldn’t send your message. Please try again or call us.');
        } finally {
            setSending(false);
        }
    };

    return (
        <>
            <PageIntro eyebrow="Contact" title="We’re here to help.">
                Questions about an order, a prescription or selling on OMAB? Send us a message and a person from our team will reply within one working day.
            </PageIntro>

            <Section>
                <div className="grid gap-12 lg:grid-cols-[1fr_1.5fr]">
                    <div>
                        <h2 className="text-2xl font-semibold tracking-tight">Send a message</h2>
                        <p className="mt-2 text-muted">
                            If it’s about an order, include the order number (for example <span className="font-mono">#7F3A21C0</span>) so we can help faster.
                        </p>
                        <p className="mt-4 text-sm text-muted">
                            We use your details only to reply. See our <Link to="/privacy" className="link">Privacy Policy</Link>.
                        </p>
                    </div>

                    {sent ? (
                        <div className="rounded-lg border border-line p-6">
                            <CheckCircle2 className="size-6 text-emerald-600" aria-hidden="true" />
                            <h3 className="mt-4 text-lg font-semibold">Message received</h3>
                            <p className="mt-1 text-muted">
                                Thanks, {form.name.split(' ')[0]}. We’ve emailed a confirmation to <span className="text-ink">{form.email}</span> and will reply within one working day.
                            </p>
                            <Button variant="secondary" className="mt-6" onClick={() => { setSent(false); setForm((f) => ({ ...f, message: '' })); }}>Send another message</Button>
                        </div>
                    ) : (
                        <form onSubmit={handleSubmit} className="space-y-5 rounded-lg border border-line p-6" noValidate>
                            {error && <Alert tone="danger">{error}</Alert>}
                            <div className="grid gap-5 sm:grid-cols-2">
                                <Input label="Your name" required value={form.name} onChange={update('name')} autoComplete="name" />
                                <Input label="Email" type="email" required value={form.email} onChange={update('email')} autoComplete="email" />
                            </div>
                            <div className="grid gap-5 sm:grid-cols-2">
                                <Input label="Phone" optional type="tel" value={form.phone} onChange={update('phone')} autoComplete="tel" placeholder="0803 123 4567" />
                                <Select label="What is it about?" value={form.topic} onChange={update('topic')}>
                                    {Object.entries(CONTACT_TOPICS).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
                                </Select>
                            </div>
                            <Textarea label="Message" required rows={5} value={form.message} onChange={update('message')} maxLength={5000} />
                            {/* Honeypot: invisible to people and assistive tech; bots tend to fill every field. */}
                            <div className="hidden" aria-hidden="true">
                                <label htmlFor="contact-website">Website</label>
                                <input id="contact-website" tabIndex={-1} autoComplete="off" value={form.website} onChange={update('website')} />
                            </div>
                            <Button type="submit" loading={sending}>Send message <Send /></Button>
                        </form>
                    )}
                </div>

                <div className="mt-16">
                    <h2 className="mb-6 text-lg font-semibold">Other ways to reach us</h2>
                    <ContactChannels />
                </div>
            </Section>
        </>
    );
};

export default Contact;
