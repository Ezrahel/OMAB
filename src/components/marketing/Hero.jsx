import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowRight, BadgeCheck, FileCheck2, Search } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import Button from '../ui/Button';
import { dashboardPathFor } from '../../lib/site';

const QUICK_SEARCHES = ['Paracetamol', 'Amoxicillin', 'Vitamin C', 'Artemether', 'Metformin'];

/** Staggered entrance: each child fades up a little after the previous one. */
const reveal = (step) => ({ className: 'animate-fade-up', style: { animationDelay: `${120 + step * 90}ms` } });

/** Small "+" marks where the hero frame lines cross. */
const Crosshair = ({ className }) => (
    <span className={`pointer-events-none absolute hidden size-3 lg:block ${className}`} aria-hidden="true">
        <span className="absolute inset-x-0 top-1/2 h-px -translate-y-1/2 bg-brand-500/60" />
        <span className="absolute inset-y-0 left-1/2 w-px -translate-x-1/2 bg-brand-500/60" />
    </span>
);

const Backdrop = () => (
    <div className="pointer-events-none absolute inset-0 -z-10 overflow-hidden" aria-hidden="true">
        {/* Sky wash: white at the top easing into OMAB sky blue */}
        <div className="absolute inset-0 bg-[linear-gradient(180deg,#ffffff_0%,#f4fafe_45%,#e8f5fc_100%)]" />
        {/* Soft light source behind the product visual */}
        <div className="absolute -right-40 top-[-10%] h-[680px] w-[680px] rounded-full bg-[radial-gradient(circle,rgba(69,176,224,0.28)_0%,rgba(69,176,224,0.08)_45%,transparent_70%)]" />
        <div className="absolute -left-40 bottom-[-30%] h-[520px] w-[520px] rounded-full bg-[radial-gradient(circle,rgba(69,176,224,0.14)_0%,transparent_65%)]" />
        {/* Dot grid, faded out towards the edges */}
        <div className="absolute inset-0 bg-[radial-gradient(circle,rgba(10,119,180,0.16)_1px,transparent_1px)] [background-size:22px_22px] [mask-image:radial-gradient(ellipse_70%_60%_at_60%_40%,#000_30%,transparent_80%)]" />
    </div>
);

/** Layered, slightly rotated cards that show what using OMAB looks like. Illustrative content. */
const ProductStack = () => (
    <div className="relative mx-auto aspect-[5/4] w-full max-w-[520px]" aria-hidden="true">
        {/* Concentric rings anchor the composition */}
        <div className="absolute left-1/2 top-1/2 flex size-[560px] -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border border-brand-200/60">
            <div className="flex size-[420px] items-center justify-center rounded-full border border-dashed border-brand-300/60">
                <div className="size-[280px] rounded-full border border-brand-200/70 bg-white/40" />
            </div>
        </div>

        {/* Back card: the prescription */}
        <div {...reveal(3)} className="animate-fade-up absolute left-[2%] top-[6%] w-[58%]">
            <div className="-rotate-6 rounded-xl border border-line bg-white p-5 shadow-pop">
                <div className="flex items-center justify-between">
                    <span className="font-mono text-xs text-muted">Rx · 24 Nov</span>
                    <span className="text-lg font-semibold italic text-brand-600">℞</span>
                </div>
                <div className="mt-4 space-y-2.5">
                    <div className="h-2 w-4/5 rounded-full bg-subtle" />
                    <div className="h-2 w-3/5 rounded-full bg-subtle" />
                    <div className="h-2 w-2/3 rounded-full bg-subtle" />
                </div>
                <div className="mt-5 flex items-end justify-between border-t border-dashed border-line pt-3">
                    <div className="h-2 w-1/3 rounded-full bg-subtle" />
                    <svg viewBox="0 0 80 24" className="h-6 w-20 text-ink-soft/70"><path d="M2 18c8-14 14-14 16-4s6 8 12-2 10-8 12 0 8 6 14-6 10-4 20 2" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" /></svg>
                </div>
            </div>
        </div>

        {/* Front card: the order */}
        <div {...reveal(4)} className="animate-fade-up absolute bottom-[4%] right-[2%] w-[68%]">
            <div className="rounded-xl border border-line bg-white shadow-pop">
                <div className="flex items-center justify-between border-b border-line px-5 py-3.5">
                    <div>
                        <p className="text-xs text-muted">Order</p>
                        <p className="font-mono text-sm">#7F3A21C0</p>
                    </div>
                    <span className="rounded-full bg-brand-50 px-2 py-0.5 text-xs font-medium text-brand-700">On the way</span>
                </div>
                <ul className="divide-y divide-line px-5 text-sm">
                    {[['Amoxicillin 500mg', '₦3,500'], ['Paracetamol 500mg', '₦1,200'], ['Vitamin C 1000mg', '₦2,800']].map(([name, price]) => (
                        <li key={name} className="flex justify-between py-2.5"><span>{name}</span><span className="tabular text-muted">{price}</span></li>
                    ))}
                </ul>
                <div className="border-t border-line px-5 py-3.5">
                    <div className="grid grid-cols-4 gap-1.5">
                        {[0, 1, 2, 3].map((i) => <span key={i} className={`h-1 rounded-full ${i < 3 ? 'bg-brand-500' : 'bg-line'}`} />)}
                    </div>
                    <div className="mt-2 flex justify-between text-[11px] text-muted"><span>Paid</span><span>Delivered</span></div>
                </div>
            </div>
        </div>

        {/* Floating chips */}
        <div {...reveal(5)} className="animate-fade-up absolute right-[-2%] top-[-6%] hidden sm:block">
            <div className="animate-float rounded-lg border border-line bg-white px-3.5 py-2.5 shadow-pop">
                <p className="flex items-center gap-2 text-[13px] font-medium"><BadgeCheck className="size-4 text-brand-600" /> Licence-checked pharmacy</p>
            </div>
        </div>
        <div {...reveal(6)} className="animate-fade-up absolute bottom-[-10%] left-[-4%] hidden sm:block">
            <div className="animate-float rounded-lg border border-line bg-white px-3.5 py-2.5 shadow-pop [animation-delay:1.5s]">
                <p className="flex items-center gap-2 text-[13px] font-medium"><FileCheck2 className="size-4 text-emerald-600" /> Prescription verified</p>
                <p className="mt-0.5 pl-6 text-[12px] text-muted">Reviewed by a pharmacist</p>
            </div>
        </div>
    </div>
);

const Hero = () => {
    const { user, profile } = useAuth();
    const navigate = useNavigate();
    const [query, setQuery] = useState('');

    const search = (term) => {
        const q = term.trim();
        navigate(q ? `/customer/browse?q=${encodeURIComponent(q)}` : '/customer/browse');
    };

    return (
        <section className="relative isolate overflow-hidden border-b border-line">
            <Backdrop />

            {/* Frame lines aligned to the content column, with crosshairs where they meet */}
            <div className="pointer-events-none absolute inset-x-0 top-10 hidden h-px bg-brand-200/70 lg:block" aria-hidden="true" />
            <div className="pointer-events-none absolute inset-x-0 bottom-10 hidden h-px bg-brand-200/70 lg:block" aria-hidden="true" />
            <div className="pointer-events-none absolute inset-y-0 left-1/2 hidden w-full max-w-page -translate-x-1/2 border-x border-brand-200/70 lg:block" aria-hidden="true">
                <Crosshair className="-left-1.5 top-10 -translate-y-1/2" />
                <Crosshair className="-right-1.5 top-10 -translate-y-1/2" />
                <Crosshair className="-left-1.5 bottom-10 translate-y-1/2" />
                <Crosshair className="-right-1.5 bottom-10 translate-y-1/2" />
            </div>

            <div className="page-container grid items-center gap-16 pb-24 pt-16 sm:pt-20 lg:grid-cols-[1.05fr_1fr] lg:py-28">
                <div>
                    <div {...reveal(0)}>
                        <Link
                            to="/customer/wholesale"
                            className="group inline-flex items-center gap-2 rounded-full border border-brand-200 bg-white/80 py-1 pl-1 pr-3 text-[13px] text-ink-soft shadow-xs backdrop-blur transition-colors hover:border-brand-300"
                        >
                            <span className="rounded-full bg-brand-600 px-2 py-0.5 text-[11px] font-medium text-white">New</span>
                            Wholesale prices for clinics and pharmacies
                            <ArrowRight className="size-3.5 text-muted transition-transform group-hover:translate-x-0.5" />
                        </Link>
                    </div>

                    <h1 {...reveal(1)} className="animate-fade-up mt-7 text-[2.6rem] font-semibold leading-[1.04] sm:text-6xl">
                        Genuine medicines from pharmacies you can{' '}
                        <span className="relative whitespace-nowrap">
                            <span className="absolute inset-x-[-4px] bottom-[0.08em] -z-10 h-[0.38em] rounded-sm bg-brand-200/80" aria-hidden="true" />
                            <span className="text-brand-700">trust</span>
                        </span>
                        .
                    </h1>

                    <p {...reveal(2)} className="animate-fade-up mt-6 max-w-xl text-lg leading-relaxed text-muted">
                        Order from licence-checked pharmacies, get prescriptions reviewed by a pharmacist, and pay securely, all in one place.
                    </p>

                    {user ? (
                        <div {...reveal(3)} className="animate-fade-up mt-9 flex flex-wrap gap-3">
                            <Button size="lg" to={dashboardPathFor(profile)}>Go to your dashboard <ArrowRight /></Button>
                            <Button size="lg" variant="secondary" to="/customer/browse">Shop medicines</Button>
                        </div>
                    ) : null}

                    <form
                        {...reveal(user ? 4 : 3)}
                        onSubmit={(e) => { e.preventDefault(); search(query); }}
                        className="animate-fade-up mt-9 flex max-w-xl items-center gap-2 rounded-xl border border-line bg-white p-1.5 shadow-sm focus-within:border-brand-400 focus-within:ring-4 focus-within:ring-brand-500/10"
                        role="search"
                    >
                        <Search className="ml-2.5 size-5 shrink-0 text-muted" aria-hidden="true" />
                        <input
                            type="search"
                            value={query}
                            onChange={(e) => setQuery(e.target.value)}
                            placeholder="Search for a medicine"
                            aria-label="Search for a medicine"
                            className="min-w-0 flex-1 bg-transparent py-2 text-[15px] outline-none placeholder:text-muted/70"
                        />
                        <Button type="submit" size="lg" className="h-10">Search</Button>
                    </form>

                    <div {...reveal(user ? 5 : 4)} className="animate-fade-up mt-4 flex flex-wrap items-center gap-2 text-[13px]">
                        <span className="text-muted">Popular:</span>
                        {QUICK_SEARCHES.map((term) => (
                            <button
                                key={term}
                                type="button"
                                onClick={() => search(term)}
                                className="rounded-full border border-line bg-white/80 px-2.5 py-1 text-ink-soft transition-colors hover:border-brand-300 hover:text-brand-700"
                            >
                                {term}
                            </button>
                        ))}
                    </div>

                    {!user && (
                        <p {...reveal(5)} className="animate-fade-up mt-8 text-sm text-muted">
                            Run a pharmacy? <Link to="/for-pharmacies" className="link">Start selling on OMAB</Link>
                        </p>
                    )}
                </div>

                <ProductStack />
            </div>
        </section>
    );
};

export default Hero;
