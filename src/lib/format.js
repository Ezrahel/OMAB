const nairaFormatter = new Intl.NumberFormat('en-NG', {
    style: 'currency',
    currency: 'NGN',
    maximumFractionDigits: 2,
});

const compactNairaFormatter = new Intl.NumberFormat('en-NG', {
    style: 'currency',
    currency: 'NGN',
    notation: 'compact',
    maximumFractionDigits: 1,
});

export const formatNaira = (amount) => nairaFormatter.format(Number(amount) || 0);

export const formatNairaCompact = (amount) => compactNairaFormatter.format(Number(amount) || 0);

export const formatDate = (value) =>
    value ? new Date(value).toLocaleDateString('en-NG', { day: 'numeric', month: 'short', year: 'numeric' }) : '—';

export const shortId = (id) => `#${String(id || '').slice(0, 8).toUpperCase()}`;

/** Percentage change between two periods, or null when there is no baseline. */
export const percentChange = (current, previous) => {
    const prev = Number(previous) || 0;
    if (prev === 0) return null;
    return ((Number(current) - prev) / prev) * 100;
};

export const PLACEHOLDER_PRODUCT_IMAGE = '/placeholder-med.svg';
