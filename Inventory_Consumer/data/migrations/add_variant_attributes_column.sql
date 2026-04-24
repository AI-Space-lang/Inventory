-- Add variant_attributes column to products table to store a snapshot of original variants
ALTER TABLE products ADD COLUMN variant_attributes JSONB DEFAULT '[]'::jsonb;
