export const Card = ({ as: Tag = 'div', className = '', children, ...props }) => (
    <Tag className={`rounded-lg border border-line bg-white ${className}`} {...props}>{children}</Tag>
);

export const CardHeader = ({ title, description, actions, className = '' }) => (
    <div className={`flex flex-wrap items-start justify-between gap-3 border-b border-line px-5 py-4 ${className}`}>
        <div className="min-w-0">
            <h3 className="text-[15px] font-semibold">{title}</h3>
            {description && <p className="mt-0.5 text-sm text-muted">{description}</p>}
        </div>
        {actions && <div className="flex shrink-0 items-center gap-2">{actions}</div>}
    </div>
);

export const CardBody = ({ className = '', children }) => <div className={`p-5 ${className}`}>{children}</div>;
