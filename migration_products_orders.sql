-- Migration: Setup Products and Inventory Seed Data
-- Run this in your Supabase SQL Editor

-- 1. Insert Initial Products
INSERT INTO products (name, generic_name, category, description, strength, dosage_form, requires_prescription)
VALUES 
('Panadol Extra', 'Paracetamol + Caffeine', 'Analgesics', 'Fast relief for tough pain', '500mg/65mg', 'Tablet', false),
('Amoxil', 'Amoxicillin', 'Antibiotics', 'Broad-spectrum penicillin antibiotic', '250mg', 'Capsule', true),
('Artemether-Lumefantrine', 'Artemether + Lumefantrine', 'Antimalarial', 'First-line treatment for uncomplicated malaria', '20mg/120mg', 'Tablet', false),
('Cataflam', 'Diclofenac Potassium', 'Analgesics', 'Effective for inflammation and acute pain', '500mg', 'Tablet', false),
('Vitamin C 1000mg', 'Ascorbic Acid', 'Supplements', 'Daily immune support', '1000mg', 'Effervescent Tablet', false)
ON CONFLICT (name) DO NOTHING;

-- 2. Map Inventory to a Pharmacy (Replace YOUR_PHARMACY_ID with an actual ID from your pharmacies table)
-- If you haven't registered a pharmacy yet, you can run this AFTER registering or use the subquery below:

DO $$
DECLARE
    pharm_id UUID;
    panadol_id UUID;
    amoxil_id UUID;
    malaria_id UUID;
BEGIN
    -- Get the first registered pharmacy (if any)
    SELECT id INTO pharm_id FROM pharmacies LIMIT 1;
    
    -- Get product IDs
    SELECT id INTO panadol_id FROM products WHERE name = 'Panadol Extra';
    SELECT id INTO amoxil_id FROM products WHERE name = 'Amoxil';
    SELECT id INTO malaria_id FROM products WHERE name = 'Artemether-Lumefantrine';

    IF pharm_id IS NOT NULL THEN
        -- Insert Inventory
        INSERT INTO pharmacy_inventory (pharmacy_id, product_id, stock_level, price, is_available)
        VALUES 
        (pharm_id, panadol_id, 500, 1200.00, true),
        (pharm_id, amoxil_id, 100, 3500.00, true),
        (pharm_id, malaria_id, 250, 2800.00, true)
        ON CONFLICT (pharmacy_id, product_id) DO UPDATE 
        SET stock_level = EXCLUDED.stock_level, price = EXCLUDED.price;
    END IF;
END $$;
