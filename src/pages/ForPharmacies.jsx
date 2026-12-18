import { ArrowRight, BarChart3, ClipboardCheck, Package, Store, Users, Wallet } from 'lucide-react';
import Button from '../components/ui/Button';
import { CheckList, Faq, PageIntro, Section, SectionHeading, Steps } from '../components/marketing/Sections';

const FEATURES = [
    { icon: Package, title: 'Inventory and pricing', body: 'Set your own retail prices and optional wholesale tiers. Hide items in a click when you run out.' },
    { icon: Wallet, title: 'Paid orders only', body: 'Orders reach you only after the customer’s payment has been verified, so you never prepare an unpaid order.' },
    { icon: ClipboardCheck, title: 'Prescription queue', body: 'Review uploaded prescriptions, approve or reject with a note, and keep a record of every decision.' },
    { icon: BarChart3, title: 'Sales at a glance', body: 'See this month’s sales, orders awaiting processing, top sellers and low-stock items on one screen.' },
    { icon: Users, title: 'Know your customers', body: 'See everyone who orders from you, flag chronic-care patients, keep private notes and spot who is due a refill.' },
    { icon: Store, title: 'Pickup orders', body: 'Customers can collect from your counter for free. Mark the order ready and they’re notified instantly.' },
];

const ONBOARDING = [
    { title: 'Apply online', body: 'Tell us about your pharmacy and upload your licence and CAC documents. It takes about five minutes.' },
    { title: 'We verify you', body: 'Our compliance team checks your documents, usually within 24 to 48 hours. We email you with the outcome.' },
    { title: 'Go live', body: 'Add your products and prices. Customers can order from you as soon as you are approved.' },
];

const FAQS = [
    { q: 'What documents do I need?', a: 'Your pharmacy licence and your CAC registration certificate. PDF, Word, JPEG and PNG files up to 10 MB each are accepted.' },
    { q: 'How do I get paid?', a: 'Customers pay online through Paystack when they place the order. Contact us to set up your settlement details.' },
    { q: 'Can I sell prescription-only medicines?', a: 'Yes. Customers can only buy them once a pharmacist has verified their prescription, and you can review prescriptions from your dashboard.' },
    { q: 'Can I offer wholesale prices?', a: 'Yes. For any product you can set a minimum quantity and a lower unit price. It applies automatically at checkout.' },
];

const ForPharmacies = () => (
    <>
        <PageIntro
            eyebrow="For pharmacies"
            title="Take your pharmacy online without the extra admin."
            actions={(
                <>
                    <Button size="lg" to="/register/pharmacy">Register your pharmacy <ArrowRight /></Button>
                    <Button size="lg" variant="secondary" to="/login">Pharmacy log in</Button>
                </>
            )}
        >
            List your stock, receive paid orders and manage prescriptions from one dashboard. Only verified pharmacies sell on OMAB, which is why customers trust what they buy.
        </PageIntro>

        <Section>
            <SectionHeading title="Everything you need to sell online." className="mb-12" />
            <div className="grid gap-px overflow-hidden rounded-lg border border-line bg-line sm:grid-cols-2">
                {FEATURES.map(({ icon: Icon, title, body }) => (
                    <div key={title} className="bg-white p-7">
                        <Icon className="size-5 text-brand-600" aria-hidden="true" />
                        <h3 className="mt-5 text-lg font-semibold">{title}</h3>
                        <p className="mt-2 text-[15px] text-muted">{body}</p>
                    </div>
                ))}
            </div>
        </Section>

        <Section tone="muted" id="verification">
            <SectionHeading eyebrow="Getting started" title="Approved and selling within days." className="mb-12" />
            <Steps steps={ONBOARDING} />
        </Section>

        <Section>
            <div className="grid gap-12 lg:grid-cols-2">
                <SectionHeading title="Built around how pharmacies work.">
                    We worked through the everyday realities: stock that changes hourly, prescriptions that need a professional eye, and customers who want certainty.
                </SectionHeading>
                <CheckList items={[
                    'One order comes from one pharmacy, so you never split a delivery',
                    'Stock is reserved the moment an order is paid',
                    'Cancelled orders return stock to your inventory automatically',
                    'Customers are notified each time you update an order',
                ]} />
            </div>
        </Section>

        <Section tone="muted">
            <div className="grid gap-12 lg:grid-cols-[1fr_1.6fr]">
                <SectionHeading title="Pharmacy FAQs" />
                <Faq items={FAQS} />
            </div>
        </Section>
    </>
);

export default ForPharmacies;
