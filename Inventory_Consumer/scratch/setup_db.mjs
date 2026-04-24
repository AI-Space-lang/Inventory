import { createClient } from '@supabase/supabase-js';

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY!; // I hope I have this or can use anon if RLS is off

const supabase = createClient(supabaseUrl, supabaseKey);

async function setup() {
  console.log('Setting up customers tables...');
  
  const { error: customersError } = await supabase.rpc('execute_sql', {
    sql: `
      CREATE TABLE IF NOT EXISTS public.customers (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        email TEXT UNIQUE NOT NULL,
        first_name TEXT,
        last_name TEXT,
        phone TEXT,
        status TEXT DEFAULT 'guest',
        created_at TIMESTAMPTZ DEFAULT now()
      );

      CREATE TABLE IF NOT EXISTS public.customer_addresses (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        customer_id UUID REFERENCES public.customers(id) ON DELETE CASCADE,
        address TEXT NOT NULL,
        city TEXT,
        zip_code TEXT,
        is_default BOOLEAN DEFAULT false,
        created_at TIMESTAMPTZ DEFAULT now()
      );

      -- Add new columns to orders
      DO $$
      BEGIN
        IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name='orders' AND column_name='customer_id') THEN
          ALTER TABLE public.orders ADD COLUMN customer_id UUID REFERENCES public.customers(id);
        END IF;
        IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name='orders' AND column_name='order_source') THEN
          ALTER TABLE public.orders ADD COLUMN order_source TEXT DEFAULT 'storefront';
        END IF;
        IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name='orders' AND column_name='payment_method') THEN
          ALTER TABLE public.orders ADD COLUMN payment_method TEXT;
        END IF;
        IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name='orders' AND column_name='amount_received') THEN
          ALTER TABLE public.orders ADD COLUMN amount_received NUMERIC;
        END IF;
      END $$;
    `
  });

  if (customersError) {
    console.error('Error creating tables:', customersError);
  } else {
    console.log('Tables created successfully.');
  }
}

setup();
