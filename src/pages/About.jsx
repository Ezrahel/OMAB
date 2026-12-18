import Button from '../components/ui/Button';
import { PageIntro, Section, SectionHeading } from '../components/marketing/Sections';

const PRINCIPLES = [
    { title: 'Genuine or nothing', body: 'A pharmacy only goes live after we have reviewed its licence and registration documents. Unapproved pharmacies never appear to customers.' },
    { title: 'Pharmacists stay in charge', body: 'Prescription-only medicines are released only after a pharmacist has reviewed the prescription. The software supports their judgement; it does not replace it.' },
    { title: 'Prices you can see', body: 'Each pharmacy sets its own prices, and you see them before you check out. Delivery is shown as a separate line, never folded in.' },
    { title: 'Your data stays yours', body: 'Prescriptions and documents are stored privately and shared only with the pharmacist handling your order.' },
];

const About = () => (
    <>
        <PageIntro eyebrow="About OMAB" title="Making it simple to get the right medicine, from the right place.">
            OMAB Pharmaceuticals started from a familiar frustration: finding a genuine medicine in Lagos often meant traffic, stockouts and guesswork about what was real.
            We built a marketplace that connects patients with verified pharmacies and keeps pharmacists at the centre of every prescription.
        </PageIntro>

        <Section>
            <div className="grid gap-12 lg:grid-cols-[1fr_1.4fr]">
                <SectionHeading title="What we're building" />
                <div className="space-y-5 text-[17px] leading-relaxed text-ink-soft">
                    <p>
                        Patients should not have to choose between convenience and safety. With OMAB you can compare prices across verified pharmacies,
                        upload a prescription once, and have it reviewed by a qualified pharmacist before you pay.
                    </p>
                    <p>
                        For pharmacies we provide the parts that are hard to build alone: online ordering, secure payments, prescription records and stock
                        tracking. Their teams can spend less time on admin and more time with patients.
                    </p>
                </div>
            </div>
        </Section>

        <Section tone="muted">
            <SectionHeading title="How we work" className="mb-12" />
            <div className="grid gap-px overflow-hidden rounded-lg border border-line bg-line sm:grid-cols-2">
                {PRINCIPLES.map((p) => (
                    <div key={p.title} className="bg-white p-7">
                        <h3 className="text-lg font-semibold">{p.title}</h3>
                        <p className="mt-2 text-[15px] text-muted">{p.body}</p>
                    </div>
                ))}
            </div>
        </Section>

        <Section>
            <div className="flex flex-col items-start justify-between gap-6 rounded-xl border border-line p-8 sm:flex-row sm:items-center">
                <div>
                    <h2 className="text-2xl font-semibold tracking-tight">Run a pharmacy?</h2>
                    <p className="mt-1 text-muted">Join the network and start taking orders online.</p>
                </div>
                <Button to="/for-pharmacies">Sell on OMAB</Button>
            </div>
        </Section>
    </>
);

export default About;
