import { forwardRef, useId } from 'react';

/**
 * Label + control + hint/error wrapper. The child receives the generated id via render prop
 * or, for convenience, use the Input/Select/Textarea components below which wire it themselves.
 */
export const Field = ({ label, hint, error, htmlFor, optional, className = '', children }) => (
    <div className={`space-y-1.5 ${className}`}>
        {label && (
            <label htmlFor={htmlFor} className="flex items-baseline justify-between text-sm font-medium text-ink">
                <span>{label}</span>
                {optional && <span className="text-xs font-normal text-muted">Optional</span>}
            </label>
        )}
        {children}
        {error ? (
            <p className="text-[13px] text-red-600" role="alert">{error}</p>
        ) : hint ? (
            <p className="text-[13px] text-muted">{hint}</p>
        ) : null}
    </div>
);

const withField = (Control, displayName) => {
    const Wrapped = forwardRef(({ label, hint, error, optional, className = '', id, leading, ...props }, ref) => {
        const autoId = useId();
        const controlId = id || autoId;
        return (
            <Field label={label} hint={hint} error={error} optional={optional} htmlFor={controlId} className={className}>
                <div className="relative">
                    {leading && (
                        <span className="pointer-events-none absolute inset-y-0 left-3 flex items-center text-muted [&_svg]:size-4">
                            {leading}
                        </span>
                    )}
                    <Control
                        ref={ref}
                        id={controlId}
                        aria-invalid={error ? true : undefined}
                        className={`field-control ${leading ? 'pl-9' : ''} ${error ? 'border-red-400 focus:border-red-500 focus:ring-red-500/20' : ''}`}
                        {...props}
                    />
                </div>
            </Field>
        );
    });
    Wrapped.displayName = displayName;
    return Wrapped;
};

export const Input = withField(forwardRef((props, ref) => <input ref={ref} {...props} />), 'Input');
export const Textarea = withField(forwardRef((props, ref) => <textarea ref={ref} rows={3} {...props} />), 'Textarea');
export const Select = withField(forwardRef((props, ref) => <select ref={ref} {...props} />), 'Select');
