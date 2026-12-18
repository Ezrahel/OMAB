import { forwardRef } from 'react';
import { Link } from 'react-router-dom';
import { Loader2 } from 'lucide-react';

const VARIANTS = {
    primary: 'bg-brand-600 text-white shadow-xs hover:bg-brand-700',
    dark: 'bg-ink text-white hover:bg-ink-soft',
    secondary: 'border border-line bg-white text-ink shadow-xs hover:bg-subtle',
    ghost: 'text-ink hover:bg-subtle',
    danger: 'bg-red-600 text-white hover:bg-red-700',
    'danger-ghost': 'text-red-600 hover:bg-red-50',
};

const SIZES = {
    sm: 'h-8 gap-1.5 px-3 text-[13px]',
    md: 'h-9 gap-2 px-4 text-sm',
    lg: 'h-11 gap-2 px-5 text-[15px]',
    icon: 'h-9 w-9',
    'icon-sm': 'h-8 w-8',
};

/**
 * Button. Pass `to` to render a router Link, `href` for an external anchor.
 */
const Button = forwardRef(({
    variant = 'primary',
    size = 'md',
    loading = false,
    className = '',
    to,
    href,
    children,
    disabled,
    type = 'button',
    ...props
}, ref) => {
    const classes = [
        'inline-flex shrink-0 select-none items-center justify-center whitespace-nowrap rounded-md font-medium',
        'transition-[background-color,border-color,color,transform] duration-100 ease-enter active:scale-[0.98]',
        'disabled:pointer-events-none disabled:opacity-50 [&_svg]:size-4 [&_svg]:shrink-0',
        VARIANTS[variant],
        SIZES[size],
        className,
    ].join(' ');

    const content = (
        <>
            {loading && <Loader2 className="animate-spin" aria-hidden="true" />}
            {children}
        </>
    );

    if (to) return <Link ref={ref} to={to} className={classes} {...props}>{content}</Link>;
    if (href) return <a ref={ref} href={href} className={classes} {...props}>{content}</a>;

    return (
        <button ref={ref} type={type} className={classes} disabled={disabled || loading} aria-busy={loading || undefined} {...props}>
            {content}
        </button>
    );
});

Button.displayName = 'Button';

export default Button;
