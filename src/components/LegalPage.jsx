import { Link } from 'react-router-dom';

/**
 * Layout for long-form legal documents: title, effective date, a table of contents
 * and numbered sections. `sections` = [{ id, title, body: ReactNode }].
 */
const LegalPage = ({ title, updated, intro, sections, related }) => (
    <div className="page-container py-14 sm:py-20">
        <div className="grid gap-12 lg:grid-cols-[220px_1fr]">
            <aside className="hidden lg:block">
                <nav className="sticky top-24 text-sm" aria-label="On this page">
                    <p className="mb-3 font-medium">On this page</p>
                    <ol className="space-y-2">
                        {sections.map((section, i) => (
                            <li key={section.id}>
                                <a href={`#${section.id}`} className="text-muted hover:text-ink">{i + 1}. {section.title}</a>
                            </li>
                        ))}
                    </ol>
                    {related && <p className="mt-6 border-t border-line pt-4 text-muted">See also <Link to={related.to} className="link">{related.label}</Link></p>}
                </nav>
            </aside>

            <article className="max-w-3xl">
                <h1 className="text-4xl font-semibold">{title}</h1>
                <p className="mt-3 text-sm text-muted">Last updated {updated}</p>
                <div className="mt-6 text-[16px] leading-relaxed text-ink-soft">{intro}</div>

                <div className="mt-10 space-y-10">
                    {sections.map((section, i) => (
                        <section key={section.id} id={section.id} className="scroll-mt-24">
                            <h2 className="text-xl font-semibold">{i + 1}. {section.title}</h2>
                            <div className="mt-3 space-y-3 text-[15px] leading-relaxed text-ink-soft [&_li]:ml-5 [&_li]:list-disc [&_li]:pl-1 [&_ul]:space-y-1.5">
                                {section.body}
                            </div>
                        </section>
                    ))}
                </div>
            </article>
        </div>
    </div>
);

export default LegalPage;
