# Supabase Database Architecture & Setup Guide

## The Industry Standard for "Flexible Attributes"
When you have items that can have wildly different attributes (e.g., a Saree has "Fabric", but a Necklace has "Weight"), traditional SQL forces you to either make hundreds of empty columns or use a complex EAV (Entity-Attribute-Value) structure which makes querying incredibly slow.

**The modern industry standard for this is `JSONB` in PostgreSQL.**
Since Supabase uses PostgreSQL under the hood, we can use `JSONB` columns to store `batch_attributes`, `image_attributes`, and variant `attributes`. This gives you the flexibility of a NoSQL database (like MongoDB) with the strict relational safety of SQL. You can even write SQL queries to filter products by a specific JSON attribute!

---

## The Database Schema

We only need **3 core tables** to store everything we built.

### 1. `upload_sessions` (Upload History)
Tracks the bulk uploads for your History feature.
*   `id`: UUID (Primary Key)
*   `created_at`: Timestamp
*   `global_tags`: JSONB (Stores the Dept, Cat, etc., used in the template)
*   `total_images`: Integer

### 2. `products` (The Items)
Stores the individual images and their specific properties.
*   `id`: UUID (Primary Key)
*   `upload_session_id`: UUID (Foreign Key linking to History)
*   `name`: Text
*   `brand`: Text (Brand name of the product)
*   `company_name`: Text (Supplier or manufacturing company)
*   `image_url`: Text (This will be the Supabase Storage public link)
*   `department`, `sub_department`, `category`, `sub_category`: Text
*   `custom_tags`: Text Array (Stores the multiple tags like ["Summer", "Sale"])
*   `batch_attributes`: JSONB (Stores Shared attributes)
*   `image_attributes`: JSONB (Stores Unique per-image attributes)
*   `created_at`: Timestamp

### 3. `variants` (The Options)
Stores the multiple pricing/size/piece rows linked to a product.
*   `id`: UUID (Primary Key)
*   `product_id`: UUID (Foreign Key linking to `products`)
*   `currency`: Text (e.g., "$" or "₹")
*   `price`: Numeric (For decimals)
*   `pieces`: Integer (Quantity)
*   `attributes`: JSONB (Stores the variant options, e.g., `{"Size": "M", "Color": "Red"}`)

---

## SQL Queries to Create the Tables

Copy and paste this exact code into the **SQL Editor** on your Supabase Dashboard:

```sql
-- 1. Create Upload Sessions Table
CREATE TABLE upload_sessions (
    id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    global_tags JSONB NOT NULL DEFAULT '{}'::jsonb,
    total_images INTEGER NOT NULL DEFAULT 0
);

-- 2. Create Products Table
CREATE TABLE products (
    id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
    upload_session_id UUID REFERENCES upload_sessions(id) ON DELETE CASCADE,
    name TEXT,
    brand TEXT,
    company_name TEXT,
    image_url TEXT NOT NULL,
    department TEXT,
    sub_department TEXT,
    category TEXT,
    sub_category TEXT,
    custom_tags TEXT[] DEFAULT '{}',
    batch_attributes JSONB DEFAULT '{}'::jsonb,
    image_attributes JSONB DEFAULT '{}'::jsonb,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- 3. Create Variants Table
CREATE TABLE variants (
    id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
    product_id UUID REFERENCES products(id) ON DELETE CASCADE,
    currency TEXT NOT NULL DEFAULT '$',
    price NUMERIC(10, 2),
    pieces INTEGER NOT NULL DEFAULT 0,
    attributes JSONB DEFAULT '{}'::jsonb
);

-- Enable Row Level Security (RLS) so we can securely access via the frontend later
ALTER TABLE upload_sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE products ENABLE ROW LEVEL SECURITY;
ALTER TABLE variants ENABLE ROW LEVEL SECURITY;

-- For development, allow full access to all tables (we will lock this down later)
CREATE POLICY "Allow all access" ON upload_sessions FOR ALL USING (true);
CREATE POLICY "Allow all access" ON products FOR ALL USING (true);
CREATE POLICY "Allow all access" ON variants FOR ALL USING (true);
```

---

## How to Handle Image Storage

Supabase has a built-in AWS S3-compatible service called **Supabase Storage**.
Here is how it links to the `products` table:

1.  In your Supabase Dashboard, go to **Storage**.
2.  Click **New Bucket** and name it exactly `product-images`.
3.  Make sure you toggle **"Public bucket"** to ON (so your web app can display the images).
4.  **The Flow in our Code:**
    *   When you click "Save to Database" in the UI, our Next.js code will first send the `File` object to the `product-images` bucket.
    *   Supabase returns a public URL (e.g., `https://[your-project].supabase.co/storage/v1/object/public/product-images/my_saree.jpg`).
    *   We then take that URL and save it into the `image_url` column of the `products` table.

---

## Steps to Connect Your Local App

When you are ready to connect the UI to this database, follow these steps:

1.  Create a `.env.local` file in your Next.js project root.
2.  In your Supabase Dashboard, go to **Project Settings > API**.
3.  Copy the URL and the `anon` public key into your `.env.local`:
    ```env
    NEXT_PUBLIC_SUPABASE_URL=your_project_url
    NEXT_PUBLIC_SUPABASE_ANON_KEY=your_anon_key
    ```
4.  Tell me you are ready, and I will install the `@supabase/supabase-js` client in our project and replace the `history.json` logic with real Supabase API calls!
