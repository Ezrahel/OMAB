import Logo from './Logo';

/** Centered, narrow column for sign-in / sign-up / password flows. */
const AuthFrame = ({ title, description, children, footer, wide = false }) => (
    <div className="page-container flex justify-center py-14 sm:py-20">
        <div className={`w-full ${wide ? 'max-w-xl' : 'max-w-sm'}`}>
            <Logo variant="full" className="mb-8 h-20" />
            <h1 className="text-[28px] font-semibold">{title}</h1>
            {description && <p className="mt-2 text-[15px] text-muted">{description}</p>}
            <div className="mt-8">{children}</div>
            {footer && <div className="mt-8 border-t border-line pt-6 text-sm text-muted">{footer}</div>}
        </div>
    </div>
);

export default AuthFrame;
