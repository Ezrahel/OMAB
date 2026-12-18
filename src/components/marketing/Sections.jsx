import { useId, useState } from 'react';
import { Check, ChevronDown, Mail, MapPin, Phone } from 'lucide-react';
import { SITE } from '../../lib/site';

export const Section = ({ id, className = '', children, tone = 'default' }) => (
    <section id={id} className={`${tone === 'muted' ? 'bg-brand-50 border-y border-brand-100' : ''} ${className}`}>
        <div className="page-container py-20 sm:py-24">{children}</div>
    </section>
);

export const SectionHeading = ({ eyebrow, title, children, align = 'left', className = '' }) => (
    <div className={`max-w-2xl ${align === 'center' ? 'mx-auto text-center' : ''} ${className}`}>
        {eyebrow && <p className="eyebrow">{eyebrow}</p>}
        <h2 className="mt-2 text-3xl font-semibold tracking-tighter sm:text-4xl">{title}</h2>
        {children && <p className="mt-4 text-[17px] leading-relaxed text-muted">{children}</p>}
    </div>
);

export const CheckList = ({ items, className = '' }) => (
    <ul className={`space-y-3 ${className}`}>
        {items.map((item) => (
            <li key={item} className="flex gap-3 text-[15px] text-ink-soft">
                <Check className="mt-1 size-4 shrink-0 text-brand-600" aria-hidden="true" />
                <span>{item}</span>
            </li>
        ))}
    </ul>
);

/** Numbered steps, e.g. "How it works". */
export const Steps = ({ steps }) => (
    <ol className="grid gap-px overflow-hidden rounded-lg border border-line bg-line md:grid-cols-3">
        {steps.map((step, index) => (
            <li key={step.title} className="bg-white p-6 sm:p-8">
                <span className="font-mono text-sm text-brand-600">{String(index + 1).padStart(2, '0')}</span>
                <h3 className="mt-4 text-lg font-semibold">{step.title}</h3>
                <p className="mt-2 text-[15px] text-muted">{step.body}</p>
            </li>
        ))}
    </ol>
);

const FaqItem = ({ question, answer }) => {
    const [open, setOpen] = useState(false);
    const panelId = useId();
    return (
        <div className="border-b border-line">
            <h3>
                <button
                    type="button"
                    onClick={() => setOpen((v) => !v)}
                    aria-expanded={open}
                    aria-controls={panelId}
                    className="flex w-full items-center justify-between gap-6 py-5 text-left text-[16px] font-medium text-ink"
                >
                    {question}
                    <ChevronDown className={`size-4 shrink-0 text-muted transition-transform duration-200 ${open ? 'rotate-180' : ''}`} aria-hidden="true" />
                </button>
            </h3>
            <div id={panelId} hidden={!open} className="pb-5 pr-10 text-[15px] leading-relaxed text-muted">{answer}</div>
        </div>
    );
};

export const Faq = ({ items }) => (
    <div className="border-t border-line">
        {items.map((item) => <FaqItem key={item.q} question={item.q} answer={item.a} />)}
    </div>
);

export const ContactChannels = () => {
    const channels = [
        { icon: Phone, title: 'Call us', detail: SITE.phone.display, href: SITE.phone.href, note: SITE.hours },
        { icon: Mail, title: 'Email us', detail: SITE.email, href: `mailto:${SITE.email}`, note: 'We reply within one working day' },
        { icon: MapPin, title: 'Visit', detail: SITE.address.join(', '), note: 'By appointment' },
    ];
    return (
        <div className="grid gap-px overflow-hidden rounded-lg border border-line bg-line sm:grid-cols-3">
            {channels.map(({ icon: Icon, title, detail, href, note }) => (
                <div key={title} className="bg-white p-6">
                    <Icon className="size-5 text-brand-600" aria-hidden="true" />
                    <p className="mt-4 text-sm text-muted">{title}</p>
                    {href
                        ? <a href={href} className="mt-1 block font-medium text-ink hover:underline">{detail}</a>
                        : <p className="mt-1 font-medium text-ink">{detail}</p>}
                    <p className="mt-1 text-[13px] text-muted">{note}</p>
                </div>
            ))}
        </div>
    );
};

/** Inner-page hero used by About, How it works, For pharmacies, Contact. */
export const PageIntro = ({ eyebrow, title, children, actions }) => (
    <div className="border-b border-line">
        <div className="page-container py-16 sm:py-20">
            <div className="max-w-3xl">
                {eyebrow && <p className="eyebrow">{eyebrow}</p>}
                <h1 className="mt-3 text-4xl font-semibold sm:text-5xl">{title}</h1>
                {children && <p className="mt-5 text-lg leading-relaxed text-muted">{children}</p>}
                {actions && <div className="mt-8 flex flex-wrap gap-3">{actions}</div>}
            </div>
        </div>
    </div>
);
