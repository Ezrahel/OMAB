import { supabase } from './supabase';

export const api = {
    // Products
    products: {
        async getAll() {
            const { data, error } = await supabase
                .from('products')
                .select('*')
                .order('name');
            if (error) throw error;
            return data;
        },
        async getByCategory(category) {
            const { data, error } = await supabase
                .from('products')
                .select('*')
                .eq('category', category)
                .order('name');
            if (error) throw error;
            return data;
        },
        async search(query) {
            const { data, error } = await supabase
                .from('products')
                .select('*')
                .ilike('name', `%${query}%`)
                .order('name');
            if (error) throw error;
            return data;
        }
    },

    // Inventory
    inventory: {
        async getByPharmacy(pharmacyId) {
            const { data, error } = await supabase
                .from('pharmacy_inventory')
                .select(`
                    *,
                    product:products(*)
                `)
                .eq('pharmacy_id', pharmacyId);
            if (error) throw error;
            return data;
        },
        async updateStock(inventoryId, stockLevel, price) {
            const { data, error } = await supabase
                .from('pharmacy_inventory')
                .update({ stock_level: stockLevel, price, updated_at: new Date() })
                .eq('id', inventoryId);
            if (error) throw error;
            return data;
        }
    },

    // Orders
    orders: {
        async create(orderData, items) {
            const { data: order, error: orderError } = await supabase
                .from('orders')
                .insert([orderData])
                .select()
                .single();

            if (orderError) throw orderError;

            const orderItems = items.map(item => ({
                order_id: order.id,
                product_id: item.product_id,
                quantity: item.quantity,
                unit_price: item.unit_price
            }));

            const { error: itemsError } = await supabase
                .from('order_items')
                .insert(orderItems);

            if (itemsError) throw itemsError;
            return order;
        },
        async getByUser(userId, role) {
            const query = supabase
                .from('orders')
                .select(`
                    *,
                    pharmacy:pharmacies(name),
                    items:order_items(
                        *,
                        product:products(name, image_url)
                    )
                `)
                .order('created_at', { ascending: false });

            if (role === 'customer') {
                query.eq('customer_id', userId);
            } else {
                // For pharmacies, we need their pharmacy ID
                const { data: pharmacy } = await supabase
                    .from('pharmacies')
                    .select('id')
                    .eq('user_id', userId)
                    .single();
                if (pharmacy) {
                    query.eq('pharmacy_id', pharmacy.id);
                }
            }

            const { data, error } = await query;
            if (error) throw error;
            return data;
        },
        async updateStatus(orderId, status) {
            const { data, error } = await supabase
                .from('orders')
                .update({ status })
                .eq('id', orderId);
            if (error) throw error;
            return data;
        }
    },

    // Prescriptions
    prescriptions: {
        async upload(customerId, file) {
            const fileExt = file.name.split('.').pop();
            const fileName = `${customerId}_${Date.now()}.${fileExt}`;

            const { error: uploadError } = await supabase.storage
                .from('prescriptions')
                .upload(fileName, file);

            if (uploadError) throw uploadError;

            const { data: { publicUrl } } = supabase.storage
                .from('prescriptions')
                .getPublicUrl(fileName);

            const { data, error: dbError } = await supabase
                .from('prescriptions')
                .insert([{ customer_id: customerId, image_url: publicUrl }]);

            if (dbError) throw dbError;
            return data;
        },
        async getByUser(userId) {
            const { data, error } = await supabase
                .from('prescriptions')
                .select('*')
                .eq('customer_id', userId)
                .order('created_at', { ascending: false });
            if (error) throw error;
            return data;
        }
    },

    // Notifications
    notifications: {
        async getByUser(userId) {
            const { data, error } = await supabase
                .from('notifications')
                .select('*')
                .eq('user_id', userId)
                .order('created_at', { ascending: false });
            if (error) throw error;
            return data;
        },
        async markAsRead(notificationId) {
            const { error } = await supabase
                .from('notifications')
                .update({ is_read: true })
                .eq('id', notificationId);
            if (error) throw error;
        }
    }
};
