-- Migration: Add pricing_breakdown to orders
ALTER TABLE public.orders 
ADD COLUMN IF NOT EXISTS pricing_breakdown JSONB DEFAULT '{}'::jsonb;