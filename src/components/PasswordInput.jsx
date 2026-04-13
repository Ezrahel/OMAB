import { useState, useMemo } from 'react';
import { Lock, Eye, EyeOff, Check, X } from 'lucide-react';

const PASSWORD_RULES = [
    { id: 'length', label: 'At least 8 characters', test: (pw) => pw.length >= 8 },
    { id: 'uppercase', label: 'One uppercase letter', test: (pw) => /[A-Z]/.test(pw) },
    { id: 'lowercase', label: 'One lowercase letter', test: (pw) => /[a-z]/.test(pw) },
    { id: 'number', label: 'One number', test: (pw) => /[0-9]/.test(pw) },
    { id: 'special', label: 'One special character (!@#$...)', test: (pw) => /[^A-Za-z0-9]/.test(pw) },
];

// eslint-disable-next-line react-refresh/only-export-components
export const getPasswordStrength = (password) => {
    if (!password) return { score: 0, label: '', color: '' };
    const passed = PASSWORD_RULES.filter(r => r.test(password)).length;
    if (passed <= 1) return { score: 1, label: 'Very Weak', color: 'bg-red-500' };
    if (passed === 2) return { score: 2, label: 'Weak', color: 'bg-orange-500' };
    if (passed === 3) return { score: 3, label: 'Fair', color: 'bg-yellow-500' };
    if (passed === 4) return { score: 4, label: 'Strong', color: 'bg-blue-500' };
    return { score: 5, label: 'Very Strong', color: 'bg-green-500' };
};

// eslint-disable-next-line react-refresh/only-export-components
export const isPasswordValid = (password) => {
    return PASSWORD_RULES.every(r => r.test(password));
};

/**
 * PasswordInput — A styled password field with visibility toggle and optional strength meter.
 *
 * Props:
 *  - value: string
 *  - onChange: (e) => void
 *  - placeholder: string
 *  - showStrength: boolean — show the strength meter + rules below the field
 *  - required: boolean
 *  - name: string
 *  - label: string — optional label text
 *  - className: string — override input container class
 */
const PasswordInput = ({
    value = '',
    onChange,
    placeholder = '••••••••',
    showStrength = false,
    required = true,
    name = 'password',
    label,
    className = '',
    inputClassName = 'w-full bg-white/50 border border-white/60 focus:border-primary/50 focus:ring-4 focus:ring-blue-100 rounded-2xl py-3 pl-12 pr-12 outline-none backdrop-blur-sm transition-all shadow-sm group-hover:bg-white/70',
}) => {
    const [visible, setVisible] = useState(false);

    const strength = useMemo(() => getPasswordStrength(value), [value]);
    const ruleResults = useMemo(() =>
        PASSWORD_RULES.map(r => ({ ...r, passed: r.test(value) })),
        [value]
    );

    return (
        <div className={`space-y-2 ${className}`}>
            {label && (
                <label className="text-sm font-semibold text-gray-700 ml-1">{label}</label>
            )}
            <div className="relative group">
                <Lock className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400 group-focus-within:text-primary transition-colors" size={20} />
                <input
                    type={visible ? 'text' : 'password'}
                    name={name}
                    value={value}
                    onChange={onChange}
                    required={required}
                    className={inputClassName}
                    placeholder={placeholder}
                    autoComplete={showStrength ? 'new-password' : 'current-password'}
                />
                <button
                    type="button"
                    onClick={() => setVisible(!visible)}
                    className="absolute right-4 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600 focus:outline-none transition-colors"
                    tabIndex={-1}
                    aria-label={visible ? 'Hide password' : 'Show password'}
                >
                    {visible ? <EyeOff size={20} /> : <Eye size={20} />}
                </button>
            </div>

            {showStrength && value.length > 0 && (
                <div className="space-y-3 pt-1 animate-in fade-in slide-in-from-top-2 duration-300">
                    {/* Strength Bar */}
                    <div className="space-y-1.5">
                        <div className="flex items-center justify-between">
                            <span className="text-xs font-semibold text-gray-500">Password Strength</span>
                            <span className={`text-xs font-bold ${strength.score <= 2 ? 'text-red-500' :
                                    strength.score === 3 ? 'text-yellow-600' :
                                        strength.score === 4 ? 'text-blue-600' :
                                            'text-green-600'
                                }`}>
                                {strength.label}
                            </span>
                        </div>
                        <div className="h-1.5 bg-gray-200 rounded-full overflow-hidden">
                            <div
                                className={`h-full rounded-full transition-all duration-500 ease-out ${strength.color}`}
                                style={{ width: `${(strength.score / 5) * 100}%` }}
                            />
                        </div>
                    </div>

                    {/* Rules Checklist */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-1">
                        {ruleResults.map(rule => (
                            <div
                                key={rule.id}
                                className={`flex items-center gap-1.5 text-xs transition-colors duration-200 ${rule.passed ? 'text-green-600' : 'text-gray-400'
                                    }`}
                            >
                                {rule.passed ? (
                                    <Check size={12} className="flex-shrink-0" />
                                ) : (
                                    <X size={12} className="flex-shrink-0" />
                                )}
                                <span className="font-medium">{rule.label}</span>
                            </div>
                        ))}
                    </div>
                </div>
            )}
        </div>
    );
};

export default PasswordInput;
