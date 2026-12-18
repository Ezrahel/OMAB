import { Badge } from './ui/Feedback';

const TONES = {
    pending: 'warning',
    processing: 'brand',
    dispatched: 'info',
    ready_for_pickup: 'info',
    delivered: 'success',
    cancelled: 'danger',
    verified: 'success',
    approved: 'success',
    rejected: 'danger',
    expired: 'neutral',
    used: 'neutral',
};

const LABELS = { ready_for_pickup: 'Ready for pickup', used: 'Used up' };

/** For pickup orders, the terminal "delivered" state reads as "Collected". */
const StatusBadge = ({ status, method }) => {
    const label = status === 'delivered' && method === 'pickup' ? 'Collected' : (LABELS[status] || status || 'unknown');
    return (
        <Badge tone={TONES[status] || 'neutral'} dot>
            <span className="first-letter:uppercase">{label}</span>
        </Badge>
    );
};

export default StatusBadge;
