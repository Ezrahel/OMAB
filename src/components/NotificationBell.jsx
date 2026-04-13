import { useState, useEffect, useRef } from 'react';
import { Bell, Check, Trash2, ExternalLink } from 'lucide-react';
import { supabase } from '../lib/supabase';
import { useAuth } from '../context/AuthContext';
import { useNavigate } from 'react-router-dom';

const NotificationBell = () => {
    const { user } = useAuth();
    const navigate = useNavigate();
    const [notifications, setNotifications] = useState([]);
    const [unreadCount, setUnreadCount] = useState(0);
    const [isOpen, setIsOpen] = useState(false);
    const dropdownRef = useRef(null);

    useEffect(() => {
        if (!user) return;

        let mounted = true;

        const loadNotifications = async () => {
            const { data } = await supabase
                .from('notifications')
                .select('*')
                .eq('user_id', user.id)
                .order('created_at', { ascending: false })
                .limit(10);

            if (mounted && data) {
                setNotifications(data);
                setUnreadCount(data.filter(n => !n.read).length);
            }
        };

        loadNotifications();

        // Subscribe to real-time notifications
        const channel = supabase
            .channel('notifications_changes')
            .on(
                'postgres_changes',
                {
                    event: 'INSERT',
                    schema: 'public',
                    table: 'notifications',
                    filter: `user_id=eq.${user.id}`
                },
                (payload) => {
                    setNotifications(prev => [payload.new, ...prev]);
                    setUnreadCount(prev => prev + 1);
                    // Play a subtle sound if possible or show browser notification
                }
            )
            .subscribe();

        // Click outside to close
        const handleClickOutside = (e) => {
            if (dropdownRef.current && !dropdownRef.current.contains(e.target)) {
                setIsOpen(false);
            }
        };
        document.addEventListener('mousedown', handleClickOutside);

        return () => {
            mounted = false;
            channel.unsubscribe();
            document.removeEventListener('mousedown', handleClickOutside);
        };
    }, [user]);

    const markAsRead = async (id) => {
        const { error } = await supabase
            .from('notifications')
            .update({ read: true })
            .eq('id', id);
        
        if (!error) {
            setNotifications(prev => prev.map(n => n.id === id ? { ...n, read: true } : n));
            setUnreadCount(prev => Math.max(0, prev - 1));
        }
    };

    const markAllRead = async () => {
        const { error } = await supabase
            .from('notifications')
            .update({ read: true })
            .eq('user_id', user.id);
        
        if (!error) {
            setNotifications(prev => prev.map(n => ({ ...n, read: true })));
            setUnreadCount(0);
        }
    };

    const handleNotificationClick = (n) => {
        markAsRead(n.id);
        if (n.link) navigate(n.link);
        setIsOpen(false);
    };

    return (
        <div className="relative" ref={dropdownRef}>
            <button 
                onClick={() => setIsOpen(!isOpen)}
                className="relative p-2 text-gray-400 hover:text-primary hover:bg-blue-50 rounded-xl transition-all"
            >
                <Bell size={24} />
                {unreadCount > 0 && (
                    <span className="absolute top-1.5 right-1.5 w-5 h-5 bg-red-500 text-white text-[10px] font-bold rounded-full flex items-center justify-center border-2 border-white translate-x-1 -translate-y-1">
                        {unreadCount > 9 ? '9+' : unreadCount}
                    </span>
                )}
            </button>

            {isOpen && (
                <div className="absolute right-0 mt-3 w-80 sm:w-96 glass-panel p-4 z-50 shadow-2xl animate-in fade-in slide-in-from-top-2">
                    <div className="flex justify-between items-center mb-4 pb-2 border-b border-gray-100">
                        <h3 className="font-bold text-gray-800">Notifications</h3>
                        {unreadCount > 0 && (
                            <button 
                                onClick={markAllRead}
                                className="text-[10px] font-black text-primary hover:underline uppercase tracking-widest"
                            >
                                Mark all as read
                            </button>
                        )}
                    </div>

                    <div className="max-h-[400px] overflow-y-auto space-y-3 custom-scrollbar pr-1 text-left">
                        {notifications.length === 0 ? (
                            <div className="py-8 text-center text-gray-400 italic text-sm">
                                No notifications yet.
                            </div>
                        ) : (
                            notifications.map(n => (
                                <div 
                                    key={n.id}
                                    onClick={() => handleNotificationClick(n)}
                                    className={`p-4 rounded-2xl border transition-all cursor-pointer group ${
                                        n.read ? 'bg-white/50 border-gray-50 opacity-60' : 'bg-blue-50/50 border-blue-100 ring-1 ring-blue-50 shadow-sm'
                                    }`}
                                >
                                    <div className="flex justify-between items-start mb-1">
                                        <h4 className={`text-sm font-bold ${n.read ? 'text-gray-700' : 'text-blue-900'}`}>{n.title}</h4>
                                        <div className="flex gap-1">
                                            {!n.read && <div className="w-2 h-2 bg-primary rounded-full" />}
                                        </div>
                                    </div>
                                    <p className="text-xs text-gray-500 mb-2 leading-relaxed">{n.message}</p>
                                    <div className="flex justify-between items-center">
                                        <span className="text-[10px] text-gray-400 font-medium">
                                            {new Date(n.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                                        </span>
                                        {n.link && <ExternalLink size={12} className="text-primary opacity-0 group-hover:opacity-100 transition-opacity" />}
                                    </div>
                                </div>
                            ))
                        )}
                    </div>
                </div>
            )}
        </div>
    );
};

export default NotificationBell;
