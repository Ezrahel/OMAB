import { supabase } from './supabase';

/**
 * Read-only data access helpers. Anything that changes business state
 * (orders, payments, prescription reviews) goes through the server API — see apiClient.js.
 */
export const api = {
    orders: {
        /** Orders visible to the signed-in customer (RLS scopes the rows). */
        async getForCustomer(customerId) {
            const { data, error } = await supabase
                .from('orders')
                .select(`
                    *,
                    pharmacy:pharmacies(id, name, address, phone),
                    items:order_items(
                        *,
                        product:products(name, image_url)
                    )
                `)
                .eq('customer_id', customerId)
                .order('created_at', { ascending: false });
            if (error) throw error;
            return data;
        },
    },
};
