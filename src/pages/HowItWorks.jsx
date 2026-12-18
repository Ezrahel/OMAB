import { ArrowRight } from 'lucide-react';
import Button from '../components/ui/Button';
import { CheckList, PageIntro, Section, SectionHeading, Steps } from '../components/marketing/Sections';

const BUYING_STEPS = [
    { title: 'Create an account', body: 'Sign up with your email. It takes under a minute and you only do it once.' },
    { title: 'Choose your medicines', body: 'Browse by category, condition or pharmacy. Items in one order come from a single pharmacy, so they arrive together.' },
    { title: 'Pay and track', body: 'Pay securely with Paystack. Your pharmacy is notified instantly and you can follow the order in your account.' },
];

const PRESCRIPTION_STEPS = [
    { title: 'Upload your prescription', body: 'Take a clear photo or scan of your doctor’s prescription and upload it from your account.' },
    { title: 'A pharmacist reviews it', body: 'A pharmacist checks the prescription. If anything is unclear they will tell you why in a note.' },
    { title: 'Order what was prescribed', body: 'Once verified, prescription-only medicines unlock at checkout.' },
];

const HowItWorks = () => (
    <>
        <PageIntro
            eyebrow="How it works"
            title="Ordering medicine online, without the uncertainty."
            actions={<Button to="/customer/browse">Start shopping <ArrowRight /></Button>}
        >
            Everything on OMAB is sold by a pharmacy we have verified. Here is what happens from the moment you search to the moment your order arrives.
        </PageIntro>

        <Section>
            <SectionHeading eyebrow="Buying medicines" title="Three steps for everyday orders." className="mb-12" />
            <Steps steps={BUYING_STEPS} />
        </Section>

        <Section tone="muted">
            <SectionHeading eyebrow="Prescriptions" title="For prescription-only medicines (POM)." className="mb-12">
                Some medicines are only safe with a doctor’s prescription. We make sure a pharmacist sees it before anything is dispensed.
            </SectionHeading>
            <Steps steps={PRESCRIPTION_STEPS} />
        </Section>

        <Section>
            <div className="grid gap-12 lg:grid-cols-2">
                <SectionHeading eyebrow="Payments and delivery" title="What to expect after you pay." />
                <CheckList items={[
                    'Choose delivery for a flat fee, or pick up from the pharmacy for free. We tell you when it’s ready to collect.',
                    'Ordering for a parent or friend? Add their name and phone number and they receive or collect it.',
                    'You pay the exact amount shown at checkout. Nothing is added afterwards.',
                    'Your order is confirmed only after the payment is verified with Paystack.',
                    'You get a notification and an email when the pharmacy processes, dispatches and delivers your order.',
                    'If a pharmacy cancels, you are notified straight away and we arrange a refund.',
                ]} />
            </div>
        </Section>
    </>
);

export default HowItWorks;
