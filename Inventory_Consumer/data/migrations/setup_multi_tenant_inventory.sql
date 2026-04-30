-- Final Consolidated Migration: Multi-Tenant Supplier/Seller Architecture
-- Includes Real-Time Currency Conversion, Markup Logic, and Psychological Pricing

-- 1. Supported Currencies & Static Exchange Rates
CREATE TABLE IF NOT EXISTS exchange_rates (
    currency_code TEXT PRIMARY KEY,
    rate_to_usd NUMERIC(19, 9) NOT NULL,
    last_updated TIMESTAMPTZ DEFAULT NOW()
);

-- Insert standard platform rates
INSERT INTO exchange_rates (currency_code, rate_to_usd) VALUES 
('USD', 1.000000000),
('INR', 0.012000000)
ON CONFLICT (currency_code) DO UPDATE SET rate_to_usd = EXCLUDED.rate_to_usd;

-- Make exchange rates public for the storefront to access during conversion
ALTER TABLE public.exchange_rates ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Public can read exchange rates" ON public.exchange_rates;
CREATE POLICY "Public can read exchange rates" ON public.exchange_rates FOR SELECT USING (true);

-- 2. Companies (Suppliers and Sellers) - Alter existing 'company' table
DO $$ 
BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'company_type') THEN
        CREATE TYPE company_type AS ENUM ('supplier', 'seller', 'both');
    END IF;
END $$;

ALTER TABLE company 
ADD COLUMN IF NOT EXISTS type company_type NOT NULL DEFAULT 'both',
ADD COLUMN IF NOT EXISTS base_currency TEXT REFERENCES exchange_rates(currency_code) DEFAULT 'USD',
ADD COLUMN IF NOT EXISTS invite_code VARCHAR(10) UNIQUE;

-- 3. Products - Ensure products are linked to a company (the supplier)
ALTER TABLE products ADD COLUMN IF NOT EXISTS company_id UUID REFERENCES company(id);

-- 4. Orders - Add seller tracking
ALTER TABLE public.orders ADD COLUMN IF NOT EXISTS seller_id UUID REFERENCES public.company(id);
DROP POLICY IF EXISTS "Allow public order insertion" ON public.orders;
CREATE POLICY "Allow public order insertion" ON public.orders FOR INSERT WITH CHECK (true);

-- 5. Inventory Links (The Request/Accept Workflow & Markup Rules)
DO $$ 
BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'link_status') THEN
        CREATE TYPE link_status AS ENUM ('pending', 'accepted', 'rejected');
    END IF;
    IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'markup_type') THEN
        CREATE TYPE markup_type AS ENUM ('percentage', 'fixed');
    END IF;
END $$;

CREATE TABLE IF NOT EXISTS inventory_links (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    supplier_id UUID REFERENCES company(id) ON DELETE CASCADE,
    seller_id UUID REFERENCES company(id) ON DELETE CASCADE,
    status link_status NOT NULL DEFAULT 'pending',
    
    -- Markup Configuration
    markup_type markup_type NOT NULL DEFAULT 'percentage',
    markup_value NUMERIC(10, 2) NOT NULL DEFAULT 0.00,
    
    -- Currency the seller wants to sell in
    target_currency TEXT REFERENCES exchange_rates(currency_code) DEFAULT 'USD',
    
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW(),
    
    UNIQUE(supplier_id, seller_id)
);

-- Basic RLS for inventory links
ALTER TABLE public.inventory_links ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Allow all access" ON public.inventory_links;
CREATE POLICY "Allow all access" ON public.inventory_links FOR ALL USING (true); -- Replace with strict RLS for production

-- 6. Function: Convert Currency (Resilient, Symbol-Aware Version)
CREATE OR REPLACE FUNCTION public.convert_currency(
    amount NUMERIC,
    from_curr TEXT,
    to_curr TEXT
) RETURNS NUMERIC AS $$
DECLARE
    f_code TEXT;
    t_code TEXT;
    f_rate NUMERIC;
    t_rate NUMERIC;
BEGIN
    IF amount IS NULL OR amount = 0 THEN RETURN 0; END IF;

    -- Normalize Input (Handle ₹, $, INR, USD safely)
    f_code := CASE 
        WHEN UPPER(TRIM(COALESCE(from_curr, 'INR'))) IN ('INR', 'RS', '₹') THEN 'INR'
        WHEN UPPER(TRIM(COALESCE(from_curr, 'INR'))) IN ('USD', '$') THEN 'USD'
        ELSE UPPER(TRIM(from_curr))
    END;

    t_code := CASE 
        WHEN UPPER(TRIM(COALESCE(to_curr, 'USD'))) IN ('INR', 'RS', '₹') THEN 'INR'
        WHEN UPPER(TRIM(COALESCE(to_curr, 'USD'))) IN ('USD', '$') THEN 'USD'
        ELSE UPPER(TRIM(to_curr))
    END;

    IF f_code = t_code THEN RETURN amount; END IF;

    SELECT rate_to_usd INTO f_rate FROM public.exchange_rates WHERE UPPER(TRIM(currency_code)) = f_code;
    SELECT rate_to_usd INTO t_rate FROM public.exchange_rates WHERE UPPER(TRIM(currency_code)) = t_code;
    
    -- Safety Fallbacks
    IF f_rate IS NULL AND f_code = 'INR' THEN f_rate := 0.012; END IF;
    IF t_rate IS NULL AND t_code = 'USD' THEN t_rate := 1.0; END IF;
    IF f_rate IS NULL AND f_code = 'USD' THEN f_rate := 1.0; END IF;
    IF t_rate IS NULL AND t_code = 'INR' THEN t_rate := 0.012; END IF;

    IF f_rate IS NULL OR t_rate IS NULL THEN RETURN amount; END IF;

    RETURN (amount * f_rate) / t_rate;
END;
$$ LANGUAGE plpgsql STABLE;

-- 7. Function: Psychological Pricing Rounding
CREATE OR REPLACE FUNCTION apply_psychological_pricing(
    price NUMERIC,
    currency TEXT
) RETURNS NUMERIC AS $$
DECLARE
    int_val INT;
    rounded_val NUMERIC;
BEGIN
    IF TRIM(currency) = 'USD' THEN
        -- Round up to end in 4.99 or 9.99
        int_val := FLOOR(price);
        rounded_val := int_val + (4 - (int_val % 5)) + 0.99;
        IF rounded_val < price THEN rounded_val := rounded_val + 5; END IF;
        RETURN rounded_val;
    ELSIF TRIM(currency) = 'INR' THEN
        -- Round up to end in 9
        rounded_val := CEIL(price / 10) * 10 - 1;
        IF rounded_val < price THEN rounded_val := rounded_val + 10; END IF;
        RETURN rounded_val;
    ELSE
        RETURN ROUND(price, 2);
    END IF;
END;
$$ LANGUAGE plpgsql STABLE;

-- 8. View: Seller Variants (Secure, Virtual Inventory & Pricing)
-- Added 'security_invoker = true' to enforce database security rules
DROP VIEW IF EXISTS public.seller_variants;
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
    WHERE l.status = 'accepted'
)
SELECT 
    variant_id,
    product_id,
    seller_id,
    supplier_id,
    available_stock,
    supplier_currency,
    seller_currency,
    attributes,
    -- supplier_base_price is hidden from public view for security
    public.apply_psychological_pricing(raw_seller_price, seller_currency) AS calculated_seller_price
FROM calculated_prices;