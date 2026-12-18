import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Bell } from 'lucide-react';
import { supabase } from '../lib/supabase';
import { useAuth } from '../context/AuthContext';

const timeAgo = (iso) => {
    const seconds = Math.max(0, (Date.now() - new Date(iso).getTime()) / 1000);
    if (seconds < 60) return 'just now';
    const minutes = Math.floor(seconds / 60);
    if (minutes < 60) return `${minutes}m ago`;
    const hours = Math.floor(minutes / 60);
    if (hours < 24) return `${hours}h ago`;
    const days = Math.floor(hours / 24);
    if (days < 7) return `${days}d ago`;
    return new Date(iso).toLocaleDateString('en-NG', { day: 'numeric', month: 'short' });
};

const NotificationBell = () => {
    const { user } = useAuth();
    const navigate = useNavigate();
    const [notifications, setNotifications] = useState([]);
    const [open, setOpen] = useState(false);
    const ref = useRef(null);

    const unreadCount = notifications.filter((n) => !n.read).length;

    useEffect(() => {
        if (!user) return undefined;
        let mounted = true;

        supabase
            .from('notifications')
            .select('*')
            .eq('user_id', user.id)
            .order('created_at', { ascending: false })
            .limit(20)
            .then(({ data }) => { if (mounted && data) setNotifications(data); });

        const channel = supabase
            .channel(`notifications:${user.id}`)
            .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'notifications', filter: `user_id=eq.${user.id}` },
                (payload) => setNotifications((prev) => [payload.new, ...prev].slice(0, 20)))
            .subscribe();

        return () => {
            mounted = false;
            supabase.removeChannel(channel);
        };
    }, [user]);

    useEffect(() => {
        if (!open) return undefined;
        const onClick = (e) => { if (!ref.current?.contains(e.target)) setOpen(false); };
        const onKey = (e) => { if (e.key === 'Escape') setOpen(false); };
        document.addEventListener('mousedown', onClick);
        document.addEventListener('keydown', onKey);
        return () => {
            document.removeEventListener('mousedown', onClick);
            document.removeEventListener('keydown', onKey);
        };
    }, [open]);

    const markRead = async (ids) => {
        if (!ids.length) return;
        const { error } = await supabase.from('notifications').update({ read: true }).in('id', ids);
        if (!error) setNotifications((prev) => prev.map((n) => (ids.includes(n.id) ? { ...n, read: true } : n)));
    };

    const openNotification = (n) => {
        if (!n.read) markRead([n.id]);
        setOpen(false);
        if (n.link) navigate(n.link);
    };

    return (
        <div className="relative" ref={ref}>
            <button
                type="button"
                onClick={() => setOpen((v) => !v)}
                aria-expanded={open}
                aria-label={`Notifications${unreadCount ? `, ${unreadCount} unread` : ''}`}
                className="relative rounded-md p-2 text-ink-soft transition-colors hover:bg-subtle hover:text-ink"
            >
                <Bell className="size-5" />
                {unreadCount > 0 && <span className="absolute right-2 top-2 size-2 rounded-full bg-brand-600 ring-2 ring-white" />}
            </button>

            {open && (
                <div className="absolute right-0 z-50 mt-2 w-[min(22rem,calc(100vw-2rem))] rounded-lg bg-white shadow-pop">
                    <div className="flex items-center justify-between border-b border-line px-4 py-3">
                        <p className="text-sm font-medium">Notifications</p>
                        {unreadCount > 0 && (
                            <button
                                type="button"
                                onClick={() => markRead(notifications.filter((n) => !n.read).map((n) => n.id))}
                                className="text-[13px] text-brand-600 hover:underline"
                            >
                                Mark all as read
                            </button>
                        )}
                    </div>
                    <ul className="max-h-[24rem] overflow-y-auto">
                        {notifications.length === 0 ? (
                            <li className="px-4 py-10 text-center text-sm text-muted">You’re all caught up.</li>
                        ) : notifications.map((n) => (
                            <li key={n.id} className="border-b border-line last:border-0">
                                <button type="button" onClick={() => openNotification(n)} className="flex w-full gap-3 px-4 py-3 text-left hover:bg-surface">
                                    <span className={`mt-1.5 size-2 shrink-0 rounded-full ${n.read ? 'bg-transparent' : 'bg-brand-600'}`} aria-hidden="true" />
                                    <span className="min-w-0 flex-1">
                                        <span className={`block text-sm ${n.read ? 'text-ink-soft' : 'font-medium text-ink'}`}>{n.title}</span>
                                        <span className="mt-0.5 block text-[13px] text-muted">{n.message}</span>
                                        <span className="mt-1 block text-xs text-muted">{timeAgo(n.created_at)}</span>
                                    </span>
                                </button>
                            </li>
                        ))}
                    </ul>
                </div>
            )}
        </div>
    );
};

export default NotificationBell;
