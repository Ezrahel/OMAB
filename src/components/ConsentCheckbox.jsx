import { Link } from 'react-router-dom';

/** Required agreement to the Terms of Use and Privacy Policy, shown on every sign-up form. */
const ConsentCheckbox = ({ checked, onChange, error }) => (
    <div>
        <label className="flex cursor-pointer gap-3 text-sm text-ink-soft">
            <input
                type="checkbox"
                required
                checked={checked}
                onChange={(e) => onChange(e.target.checked)}
                aria-invalid={error ? true : undefined}
                className="mt-0.5 size-4 shrink-0 rounded border-line-strong text-brand-600 focus:ring-brand-500"
            />
            <span>
                I agree to the{' '}
                <Link to="/terms" target="_blank" className="link">Terms of Use</Link> and have read the{' '}
                <Link to="/privacy" target="_blank" className="link">Privacy Policy</Link>, including how my health information is handled.
            </span>
        </label>
        {error && <p className="mt-1.5 text-[13px] text-red-600" role="alert">{error}</p>}
    </div>
);

export default ConsentCheckbox;
