export const PageHeader = ({ title, description, actions, children }) => (
    <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div className="min-w-0">
            <h1 className="text-2xl font-semibold">{title}</h1>
            {description && <p className="mt-1 text-sm text-muted">{description}</p>}
            {children}
        </div>
        {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
);

/** A row of mutually exclusive filters (e.g. order status). */
export const Segmented = ({ options, value, onChange, label }) => (
    <div role="tablist" aria-label={label} className="inline-flex max-w-full overflow-x-auto rounded-md border border-line bg-surface p-0.5">
        {options.map((option) => {
            const opt = typeof option === 'string' ? { value: option, label: option } : option;
            const active = opt.value === value;
            return (
                <button
                    key={opt.value}
                    role="tab"
                    type="button"
                    aria-selected={active}
                    onClick={() => onChange(opt.value)}
                    className={`whitespace-nowrap rounded-[5px] px-3 py-1.5 text-[13px] font-medium capitalize transition-colors ${active ? 'bg-white text-ink shadow-xs' : 'text-muted hover:text-ink'}`}
                >
                    {opt.label}
                    {opt.count !== undefined && <span className="ml-1.5 text-muted tabular">{opt.count}</span>}
                </button>
            );
        })}
    </div>
);

export const Stat = ({ label, value, meta, icon: Icon, className = '' }) => (
    <div className={`rounded-lg border border-line bg-white p-5 ${className}`}>
        <div className="flex items-center justify-between text-sm text-muted">
            <span>{label}</span>
            {Icon && <Icon className="size-4" aria-hidden="true" />}
        </div>
        <p className="mt-2 text-2xl font-semibold tracking-tight tabular">{value}</p>
        {meta && <div className="mt-1 text-[13px] text-muted">{meta}</div>}
    </div>
);

export const DescriptionList = ({ items, className = '' }) => (
    <dl className={`divide-y divide-line text-sm ${className}`}>
        {items.filter(Boolean).map(({ term, detail }) => (
            <div key={term} className="flex justify-between gap-4 py-2.5">
                <dt className="text-muted">{term}</dt>
                <dd className="text-right font-medium text-ink">{detail}</dd>
            </div>
        ))}
    </dl>
);
