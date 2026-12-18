import { useId, useMemo, useState } from 'react';
import { Check, Eye, EyeOff } from 'lucide-react';
import { PASSWORD_RULES, isPasswordValid as isSharedPasswordValid } from '../../shared/validation';

// eslint-disable-next-line react-refresh/only-export-components
export const isPasswordValid = isSharedPasswordValid;

/**
 * Password field with a visibility toggle. With `showStrength`, lists the rules that
 * still need meeting, so people see exactly what to fix rather than a vague meter.
 */
const PasswordInput = ({
    value = '',
    onChange,
    showStrength = false,
    required = true,
    name = 'password',
    label = 'Password',
    className = '',
    autoComplete,
}) => {
    const [visible, setVisible] = useState(false);
    const id = useId();
    const rules = useMemo(() => PASSWORD_RULES.map((rule) => ({ ...rule, passed: rule.test(value) })), [value]);

    return (
        <div className={`space-y-1.5 ${className}`}>
            {label && <label htmlFor={id} className="block text-sm font-medium text-ink">{label}</label>}
            <div className="relative">
                <input
                    id={id}
                    type={visible ? 'text' : 'password'}
                    name={name}
                    value={value}
                    onChange={onChange}
                    required={required}
                    autoComplete={autoComplete || (showStrength ? 'new-password' : 'current-password')}
                    aria-describedby={showStrength ? `${id}-rules` : undefined}
                    className="field-control pr-10"
                />
                <button
                    type="button"
                    onClick={() => setVisible((v) => !v)}
                    className="absolute inset-y-0 right-0 flex items-center px-3 text-muted hover:text-ink"
                    aria-label={visible ? 'Hide password' : 'Show password'}
                >
                    {visible ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
                </button>
            </div>

            {showStrength && (
                <ul id={`${id}-rules`} className="grid grid-cols-1 gap-x-4 gap-y-1 pt-1 sm:grid-cols-2">
                    {rules.map((rule) => (
                        <li key={rule.id} className={`flex items-center gap-1.5 text-[13px] ${rule.passed ? 'text-emerald-700' : 'text-muted'}`}>
                            <Check className={`size-3.5 ${rule.passed ? 'opacity-100' : 'opacity-30'}`} aria-hidden="true" />
                            {rule.label}
                            <span className="sr-only">{rule.passed ? '(met)' : '(not yet met)'}</span>
                        </li>
                    ))}
                </ul>
            )}
        </div>
    );
};

export default PasswordInput;
