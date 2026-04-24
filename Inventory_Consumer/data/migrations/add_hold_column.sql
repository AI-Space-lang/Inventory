-- Add 'hold' column to variants table with default value 0
-- Run this migration in your Supabase SQL editor

ALTER TABLE variants
ADD COLUMN IF NOT EXISTS hold INTEGER NOT NULL DEFAULT 0;

-- Add a check constraint to ensure hold never exceeds pieces
ALTER TABLE variants
ADD CONSTRAINT hold_not_exceeding_pieces CHECK (hold >= 0 AND hold <= pieces);
