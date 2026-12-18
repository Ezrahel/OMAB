import { AlertCircle, CheckCircle2, Info, Loader2, TriangleAlert } from 'lucide-react';

const BADGE_TONES = {
    neutral: 'bg-subtle text-ink-soft',
    brand: 'bg-brand-50 text-brand-700',
    success: 'bg-emerald-50 text-emerald-700',
    warning: 'bg-amber-50 text-amber-800',
    danger: 'bg-red-50 text-red-700',
    info: 'bg-violet-50 text-violet-700',
};

export const Badge = ({ tone = 'neutral', dot = false, className = '', children }) => (
    <span className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-2 py-0.5 text-xs font-medium ${BADGE_TONES[tone]} ${className}`}>
        {dot && <span className="size-1.5 rounded-full bg-current opacity-70" aria-hidden="true" />}
        {children}
    </span>
);

const ALERT_STYLES = {
    info: { cls: 'border-brand-200 bg-brand-50 text-brand-900', Icon: Info },
    success: { cls: 'border-emerald-200 bg-emerald-50 text-emerald-900', Icon: CheckCircle2 },
    warning: { cls: 'border-amber-200 bg-amber-50 text-amber-900', Icon: TriangleAlert },
    danger: { cls: 'border-red-200 bg-red-50 text-red-900', Icon: AlertCircle },
};

export const Alert = ({ tone = 'info', title, children, action, className = '' }) => {
    const { cls, Icon } = ALERT_STYLES[tone];
    return (
        <div role={tone === 'danger' ? 'alert' : 'status'} className={`flex gap-3 rounded-lg border px-4 py-3 text-sm ${cls} ${className}`}>
            <Icon className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
            <div className="min-w-0 flex-1">
                {title && <p className="font-medium">{title}</p>}
                {children && <div className={title ? 'mt-0.5 opacity-90' : ''}>{children}</div>}
            </div>
            {action && <div className="shrink-0">{action}</div>}
        </div>
    );
};

export const Spinner = ({ className = '', label = 'Loading' }) => (
    <Loader2 className={`size-5 animate-spin text-muted ${className}`} aria-label={label} />
);

export const PageLoader = ({ label = 'Loading' }) => (
    <div className="flex min-h-[40vh] items-center justify-center">
        <Spinner label={label} />
    </div>
);

export const EmptyState = ({ icon: Icon, title, children, action, className = '' }) => (
    <div className={`flex flex-col items-center px-6 py-14 text-center ${className}`}>
        {Icon && (
            <div className="mb-4 flex size-10 items-center justify-center rounded-lg border border-line bg-surface text-muted">
                <Icon className="size-5" aria-hidden="true" />
            </div>
        )}
        <p className="font-medium text-ink">{title}</p>
        {children && <p className="mt-1 max-w-sm text-sm text-muted">{children}</p>}
        {action && <div className="mt-5">{action}</div>}
    </div>
);
