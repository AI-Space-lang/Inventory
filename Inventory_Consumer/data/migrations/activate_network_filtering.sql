-- 1. Add the column to track active/removed links (if it doesn't exist)
ALTER TABLE public.inventory_links ADD COLUMN IF NOT EXISTS is_active BOOLEAN NOT NULL DEFAULT true;

-- 2. Force any existing NULL values to true (just in case)
UPDATE public.inventory_links SET is_active = true WHERE is_active IS NULL;

-- 3. Drop the old view
DROP VIEW IF EXISTS public.seller_variants;

-- 4. Update the view to ONLY show products for ACTIVE links
CREATE OR REPLACE VIEW public.seller_variants 
WITH (security_invoker = true) AS
WITH calculated_prices AS (
    SELECT 
        v.id AS variant_id,
        v.product_id,
        l.seller_id,
        p.company_id AS supplier_id,
        v.pieces AS available_stock,
        v.price AS supplier_base_price,
        v.attributes,
        COALESCE(c_supplier.base_currency, 'INR') AS supplier_currency,
        COALESCE(l.target_currency, 'USD') AS seller_currency,
        
        CASE 
            WHEN l.markup_type = 'percentage' THEN 
                public.convert_currency(v.price, COALESCE(c_supplier.base_currency, 'INR'), COALESCE(l.target_currency, 'USD')) * (1 + (l.markup_value / 100))
            ELSE 
                public.convert_currency(v.price, COALESCE(c_supplier.base_currency, 'INR'), COALESCE(l.target_currency, 'USD')) + l.markup_value
        END AS raw_seller_price
    FROM variants v
    JOIN products p ON v.product_id = p.id
    JOIN company c_supplier ON p.company_id = c_supplier.id
    JOIN inventory_links l ON c_supplier.id = l.supplier_id
    WHERE l.status = 'accepted' AND l.is_active = true -- CRITICAL: This hides items when a link is removed
)
SELECT 
    variant_id,
    product_id,
    seller_id,
    supplier_id,
    available_stock,
    supplier_base_price,
    supplier_currency,
    seller_currency,
    attributes,
    public.apply_psychological_pricing(raw_seller_price, seller_currency) AS calculated_seller_price
FROM calculated_prices;
