import { supabase } from '../lib/supabase';

export const sendNotification = async ({ userId, title, message, type = 'system', link = '' }) => {
    try {
        const { error } = await supabase
            .from('notifications')
            .insert([{
                user_id: userId,
                title,
                message,
                type,
                link,
                read: false
            }]);
        
        if (error) console.error('Error sending notification:', error);
    } catch (err) {
        console.error('Notification utility error:', err);
    }
};
