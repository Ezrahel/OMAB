import { Link } from 'react-router-dom';
import { ArrowRight, BadgeCheck, CreditCard, FileCheck2, Package, Pill, Store } from 'lucide-react';
import Button from '../components/ui/Button';
import { CheckList, ContactChannels, Faq, Section, SectionHeading, Steps } from '../components/marketing/Sections';
import Hero from '../components/marketing/Hero';

const ASSURANCES = [
    { icon: BadgeCheck, title: 'Licence-checked pharmacies', body: 'Every pharmacy is reviewed by our team before it can list a single product.' },
    { icon: FileCheck2, title: 'Prescriptions reviewed by pharmacists', body: 'Prescription-only medicines are released only against a verified prescription.' },
    { icon: CreditCard, title: 'Secure payments', body: 'Card and transfer payments run through Paystack. We never see your card details.' },
];

const AUDIENCES = [
    { icon: Pill, title: 'I need medicines', body: 'Buy everyday and prescription medicines from a pharmacy you can trust.', to: '/customer/browse', cta: 'Shop medicines' },
    { icon: Package, title: 'I buy in bulk', body: 'Wholesale unit prices for clinics, pharmacies and institutions.', to: '/customer/wholesale', cta: 'See wholesale offers' },
    { icon: Store, title: 'I run a pharmacy', body: 'List your inventory, take orders online and review prescriptions in one place.', to: '/for-pharmacies', cta: 'Sell on OMAB' },
];

const STEPS = [
    { title: 'Find what you need', body: 'Search by medicine, condition or pharmacy. Prices and stock come straight from each pharmacy.' },
    { title: 'Add your prescription', body: 'For prescription-only medicines, upload a photo of your prescription. A pharmacist reviews it before you pay.' },
    { title: 'Pay and track delivery', body: 'Pay securely, then follow your order from confirmation to your door in your account.' },
];

const FAQS = [
    { q: 'Do I need a prescription for every medicine?', a: 'No. Over-the-counter (OTC) products can be bought straight away. Prescription-only medicines (POM) need a prescription that a pharmacist has verified on your account.' },
    { q: 'How do you check the pharmacies?', a: 'Before a pharmacy can sell, our team reviews its licence number and the registration documents it uploads. Pharmacies that are not approved never appear in search.' },
    { q: 'How long does delivery take?', a: 'It depends on the pharmacy and where you are. You will see your order move from processing to dispatched to delivered in your account, and we notify you at each step.' },
    { q: 'Can I pick up instead of paying for delivery?', a: 'Yes. Choose pickup at checkout and there is no delivery fee. We notify you when your order is ready to collect from the pharmacy.' },
    { q: 'Can I order for a family member?', a: 'Yes. At checkout, tick “This order is for someone else” and add their name and phone number. You pay and get the updates; they receive or collect the order.' },
    { q: 'Can I return medicines?', a: 'For safety reasons medicines cannot be returned once delivered, unless they arrive damaged or are not what you ordered. Contact us and we will sort it out.' },
    { q: 'What if a pharmacy cancels my order?', a: 'You are notified straight away and any stock is released. If you have already paid, we arrange your refund.' },
];

const Home = () => {
    return (
        <>
            <Hero />

            {/* Assurances */}
            <section className="border-b border-line">
                <div className="page-container grid divide-y divide-line md:grid-cols-3 md:divide-x md:divide-y-0">
                    {ASSURANCES.map(({ icon: Icon, title, body }) => (
                        <div key={title} className="flex gap-4 py-8 md:px-8 md:first:pl-0 md:last:pr-0">
                            <Icon className="mt-0.5 size-5 shrink-0 text-brand-600" aria-hidden="true" />
                            <div>
                                <h2 className="text-[15px] font-semibold">{title}</h2>
                                <p className="mt-1 text-sm text-muted">{body}</p>
                            </div>
                        </div>
                    ))}
                </div>
            </section>

            {/* Audience picker */}
            <Section>
                <SectionHeading title="What brings you to OMAB?" />
                <div className="mt-10 grid gap-4 md:grid-cols-3">
                    {AUDIENCES.map(({ icon: Icon, title, body, to, cta }) => (
                        <Link
                            key={title}
                            to={to}
                            className="group flex flex-col rounded-lg border border-line bg-white p-6 transition-colors hover:border-line-strong hover:bg-surface"
                        >
                            <Icon className="size-5 text-ink-soft" aria-hidden="true" />
                            <h3 className="mt-5 text-lg font-semibold">{title}</h3>
                            <p className="mt-1.5 flex-1 text-[15px] text-muted">{body}</p>
                            <span className="mt-6 inline-flex items-center gap-1.5 text-sm font-medium text-brand-600">
                                {cta} <ArrowRight className="size-4 transition-transform group-hover:translate-x-0.5" />
                            </span>
                        </Link>
                    ))}
                </div>
            </Section>

            {/* How it works */}
            <Section tone="muted">
                <SectionHeading eyebrow="How it works" title="From search to doorstep in three steps.">
                    No queues and no guessing whether a medicine is genuine.
                </SectionHeading>
                <div className="mt-12"><Steps steps={STEPS} /></div>
            </Section>

            {/* Pharmacy segment */}
            <Section>
                <div className="grid items-center gap-14 lg:grid-cols-2">
                    <div>
                        <SectionHeading eyebrow="For pharmacies" title="More patients, less paperwork.">
                            List your stock once and take orders from customers across your area. We handle payments and prescription records so your team can focus on care.
                        </SectionHeading>
                        <CheckList className="mt-8" items={[
                            'Your own prices, stock levels and wholesale tiers',
                            'Orders arrive already paid for',
                            'Review and approve prescriptions in one queue',
                            'Sales and low-stock alerts on your dashboard',
                        ]} />
                        <div className="mt-9 flex flex-wrap gap-3">
                            <Button to="/register/pharmacy">Register your pharmacy</Button>
                            <Button variant="ghost" to="/for-pharmacies">Learn more <ArrowRight /></Button>
                        </div>
                    </div>
                    <div className="overflow-hidden rounded-xl border border-line bg-white shadow-sm">
                        <div className="flex items-center justify-between border-b border-line px-5 py-3.5">
                            <p className="text-sm font-medium">Inventory</p>
                            <p className="text-[13px] text-muted">4 products</p>
                        </div>
                        <table className="data-table">
                            <thead><tr><th>Product</th><th>Stock</th><th className="text-right">Price</th></tr></thead>
                            <tbody>
                                {[
                                    ['Artemether/Lumefantrine', '42', '₦2,800'],
                                    ['Amoxicillin 500mg', '18', '₦3,500'],
                                    ['Metformin 500mg', '6', '₦1,900'],
                                    ['Vitamin C 1000mg', '120', '₦2,800'],
                                ].map(([name, stock, price]) => (
                                    <tr key={name}>
                                        <td className="font-medium">{name}</td>
                                        <td className={`tabular ${Number(stock) < 10 ? 'text-red-600' : 'text-muted'}`}>{stock}</td>
                                        <td className="text-right tabular">{price}</td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                </div>
            </Section>

            {/* Wholesale segment */}
            <Section tone="muted">
                <div className="grid items-center gap-14 lg:grid-cols-2">
                    <div className="order-last rounded-xl border border-line bg-white p-6 lg:order-first">
                        <p className="text-sm text-muted">Wholesale offer</p>
                        <p className="mt-1 text-lg font-semibold">Paracetamol 500mg, pack of 100</p>
                        <div className="mt-6 grid grid-cols-2 gap-px overflow-hidden rounded-lg border border-line bg-line text-sm">
                            <div className="bg-white p-4">
                                <p className="text-muted">1 – 49 packs</p>
                                <p className="mt-1 text-lg font-semibold tabular">₦1,200</p>
                            </div>
                            <div className="bg-white p-4">
                                <p className="text-muted">50+ packs</p>
                                <p className="mt-1 text-lg font-semibold tabular text-brand-700">₦950</p>
                            </div>
                        </div>
                        <p className="mt-4 text-[13px] text-muted">The wholesale price applies automatically once your quantity reaches the minimum.</p>
                    </div>
                    <div>
                        <SectionHeading eyebrow="Wholesale" title="Bulk pricing for clinics and pharmacies.">
                            Buy larger quantities at a lower unit price, straight from verified pharmacies. There are no separate accounts or quotes to chase.
                        </SectionHeading>
                        <div className="mt-9"><Button to="/customer/wholesale">Browse wholesale offers <ArrowRight /></Button></div>
                    </div>
                </div>
            </Section>

            {/* FAQ */}
            <Section>
                <div className="grid gap-12 lg:grid-cols-[1fr_1.6fr]">
                    <SectionHeading title="Questions, answered.">
                        Can't find what you're looking for? <Link to="/contact" className="link">Get in touch</Link>.
                    </SectionHeading>
                    <Faq items={FAQS} />
                </div>
            </Section>

            {/* Contact */}
            <Section tone="muted">
                <SectionHeading title="Talk to a person." className="mb-10">
                    Our support team can help with orders, prescriptions and pharmacy onboarding.
                </SectionHeading>
                <ContactChannels />
            </Section>

            {/* Closing CTA */}
            <section className="bg-brand-400">
                <div className="page-container flex flex-col items-start justify-between gap-8 py-16 sm:flex-row sm:items-center">
                    <div>
                        <h2 className="text-3xl font-semibold tracking-tighter text-ink">Ready when you are.</h2>
                        <p className="mt-2 text-ink/80">Create a free account in under a minute.</p>
                    </div>
                    <div className="flex flex-wrap gap-3">
                        <Button size="lg" variant="secondary" className="border-white" to="/register/customer">Create an account</Button>
                        <Button size="lg" variant="ghost" className="text-ink hover:bg-white/30" to="/register/pharmacy">Register a pharmacy</Button>
                    </div>
                </div>
            </section>
        </>
    );
};

export default Home;
