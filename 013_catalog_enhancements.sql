-- Migration: Advanced Catalog Filtering Fields
-- Adding specific columns to the products table to enable top-tier pharma filtering

ALTER TABLE products 
ADD COLUMN IF NOT EXISTS target_age TEXT CHECK (target_age IN ('Children', 'Adult', 'Senior', 'All')) DEFAULT 'All',
ADD COLUMN IF NOT EXISTS manufacturer TEXT,
ADD COLUMN IF NOT EXISTS indications TEXT[] DEFAULT '{}';

-- Seed some realistic data for the filters
UPDATE products SET target_age = 'Adult' WHERE name ILIKE '%Panadol%';
UPDATE products SET target_age = 'Children' WHERE name ILIKE '%Baby%' OR name ILIKE '%Infant%';
UPDATE products SET target_age = 'Senior' WHERE name ILIKE '%Arthritis%' OR name ILIKE '%Glucosamine%';
UPDATE products SET target_age = 'All' WHERE target_age IS NULL;

-- Add some indications/tags
UPDATE products SET indications = '{Pain, Fever, Headache}' WHERE name ILIKE '%Panadol%';
UPDATE products SET indications = '{Infection, Bacteria}' WHERE name ILIKE '%Augmentin%';
