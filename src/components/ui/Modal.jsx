import { useEffect, useId, useRef } from 'react';
import { createPortal } from 'react-dom';
import { X } from 'lucide-react';

/**
 * Accessible dialog: closes on Escape and backdrop click, locks page scroll,
 * moves focus into the dialog and restores it on close.
 */
const Modal = ({ open, onClose, title, description, children, footer, size = 'md' }) => {
    const titleId = useId();
    const panelRef = useRef(null);

    useEffect(() => {
        if (!open) return undefined;
        const previouslyFocused = document.activeElement;
        const { overflow } = document.body.style;
        document.body.style.overflow = 'hidden';

        const focusable = panelRef.current?.querySelector('input, select, textarea, button:not([data-close])');
        (focusable || panelRef.current)?.focus();

        const onKey = (e) => { if (e.key === 'Escape') onClose(); };
        document.addEventListener('keydown', onKey);
        return () => {
            document.removeEventListener('keydown', onKey);
            document.body.style.overflow = overflow;
            previouslyFocused?.focus?.();
        };
    }, [open, onClose]);

    if (!open) return null;

    const width = { sm: 'max-w-sm', md: 'max-w-lg', lg: 'max-w-2xl' }[size];

    return createPortal(
        <div className="fixed inset-0 z-50 flex items-end justify-center sm:items-center sm:p-4">
            <div className="absolute inset-0 bg-ink/40" onClick={onClose} aria-hidden="true" />
            <div
                ref={panelRef}
                role="dialog"
                aria-modal="true"
                aria-labelledby={titleId}
                tabIndex={-1}
                className={`relative flex max-h-[92vh] w-full ${width} flex-col rounded-t-xl bg-white shadow-pop sm:rounded-xl`}
            >
                <div className="flex items-start justify-between gap-4 border-b border-line px-5 py-4">
                    <div>
                        <h2 id={titleId} className="text-base font-semibold">{title}</h2>
                        {description && <p className="mt-0.5 text-sm text-muted">{description}</p>}
                    </div>
                    <button data-close type="button" onClick={onClose} className="-mr-1 rounded-md p-1 text-muted hover:bg-subtle hover:text-ink" aria-label="Close">
                        <X className="size-4" />
                    </button>
                </div>
                <div className="overflow-y-auto px-5 py-5">{children}</div>
                {footer && <div className="flex justify-end gap-2 border-t border-line bg-surface px-5 py-3 rounded-b-xl">{footer}</div>}
            </div>
        </div>,
        document.body
    );
};

export default Modal;
