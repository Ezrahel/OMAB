import { Link } from 'react-router-dom';

// Generated from omab_logo.jpg by scripts/generate-brand-assets.py.
export const LOGO_SRC = '/brand/omab-logo.png';
export const LOGO_MARK_SRC = '/brand/omab-mark.png';

/** The round OMAB emblem on its own, for compact spaces. */
export const LogoMark = ({ className = 'size-9' }) => (
    <img src={LOGO_MARK_SRC} alt="" className={`${className} shrink-0 object-contain`} width="36" height="36" aria-hidden="true" />
);

/**
 * OMAB logo.
 *   variant="compact" (default): emblem + name, for headers and sidebars, where the full
 *                                logo's lettering would be too small to read.
 *   variant="full":              the complete logo, wherever there is room for it.
 */
const Logo = ({ to = '/', inverted = false, variant = 'compact', className = '' }) => {
    if (variant === 'full') {
        return (
            <Link to={to} className={`inline-block ${className}`} aria-label="OMAB Pharmaceuticals home">
                <img src={LOGO_SRC} alt="OMAB Pharmaceuticals" className="h-full w-auto object-contain" width="396" height="498" />
            </Link>
        );
    }

    return (
        <Link to={to} className={`flex items-center gap-2.5 ${className}`} aria-label="OMAB Pharma home">
            <LogoMark />
            <span className={`text-[17px] font-semibold tracking-tight ${inverted ? 'text-white' : 'text-ink'}`}>
                OMAB<span className={inverted ? 'text-white/60' : 'text-muted'}> Pharma</span>
            </span>
        </Link>
    );
};

export default Logo;
