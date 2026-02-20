-- Migration: Add Referral, OTC/POM, and Bulk Pricing Features
-- Run this in your Supabase SQL Editor

-- 1. Update Profiles Table
ALTER TABLE profiles 
ADD COLUMN IF NOT EXISTS referral_code TEXT UNIQUE,
ADD COLUMN IF NOT EXISTS referred_by UUID REFERENCES profiles(id);

-- 2. Update Products Table
ALTER TABLE products
ADD COLUMN IF NOT EXISTS type TEXT DEFAULT 'otc' CHECK (type IN ('otc', 'pom')),
ADD COLUMN IF NOT EXISTS is_bulk_available BOOLEAN DEFAULT false,
ADD COLUMN IF NOT EXISTS bulk_price DECIMAL(12,2),
ADD COLUMN IF NOT EXISTS bulk_min_quantity INT DEFAULT 10;

-- 3. Update the handle_new_user trigger function
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER AS $$
BEGIN
  INSERT INTO public.profiles (id, full_name, role, referral_code)
  VALUES (
    new.id, 
    new.raw_user_meta_data->>'full_name', 
    COALESCE(new.raw_user_meta_data->>'role', 'customer'),
    UPPER(SUBSTRING(MD5(RANDOM()::TEXT) FROM 1 FOR 8))
  );
  RETURN new;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- 4. Seed some bulk and POM products for testing
-- (Only if they don't exist yet)
INSERT INTO products (name, generic_name, category, description, strength, dosage_form, requires_prescription, type, is_bulk_available, bulk_price, bulk_min_quantity)
VALUES 
('Bulk Panadol Extra', 'Paracetamol + Caffeine', 'Analgesics', 'Wholesale pack of Panadol Extra', '500mg/65mg', 'Tablet pack', false, 'otc', true, 10000.00, 10),
('Augmentin', 'Amoxicillin + Clavulanic Acid', 'Antibiotics', 'Strong antibiotic for infections', '625mg', 'Tablet', true, 'pom', false, NULL, NULL)
ON CONFLICT (name) DO NOTHING;
