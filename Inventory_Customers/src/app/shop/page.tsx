import { supabase } from "@/lib/supabase";
import { ProductGrid } from "@/components/shop/ProductGrid";
import { FilterSortDrawer } from "@/components/shop/FilterSortDrawer";

export const revalidate = 0; // Always fetch fresh data

export default async function ShopPage(props: {
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
}) {
  const searchParams = await props.searchParams;

  const department = searchParams.department as string | undefined;
  const subDepartment = searchParams.subDepartment as string | undefined;
  
  // Handle category as string or array
  const categoryParam = searchParams.category;
  const categories = categoryParam ? (Array.isArray(categoryParam) ? categoryParam : [categoryParam]) : undefined;
  
  const colors = typeof searchParams.colors === "string" ? [searchParams.colors] : searchParams.colors as string[] | undefined;
  const sort = searchParams.sort as string | undefined;
  const search = searchParams.search as string | undefined;

  // For dev: fallback seller ID if not in env
  const SELLER_ID = process.env.NEXT_PUBLIC_SELLER_ID || 'e82085ee-ec06-4b22-9025-38fca8be50db';

  // CRITICAL: We query 'products' but filter strictly by the 'seller_variants' view.
  // This ensures we ONLY see items linked to this seller with the CORRECT converted price.
  let query = supabase.from("products").select(`
    *,
    variants:seller_variants!inner(*)
  `);

  if (department) query = query.eq("department", department);
  if (subDepartment) query = query.eq("sub_department", subDepartment);
  if (categories && categories.length > 0) query = query.in("category", categories);
  if (search) query = query.ilike("name", `%${search}%`);
  
  // Filter by the current reseller's storefront ID
  query = query.eq("variants.seller_id", SELLER_ID);

  const { data: products, error } = await query;

  if (error) {
    console.error("Failed to fetch products", error);
  }

  // Filtering and Formatting
  let formattedProducts = (products || [])
    .map(p => {
      // 'variants' here is actually the data from the 'seller_variants' view
      const variantsFromView = (p as any).variants || [];
      
      const mappedVariants = variantsFromView.map((v: any) => {
        // Correctly identify currency symbol based on target currency
        const curr = v.seller_currency === 'INR' ? '₹' : '$';
        return {
          ...v,
          id: v.variant_id, 
          price: Number(v.calculated_seller_price) || 0,
          currency: curr,
          pieces: Number(v.available_stock) || 0,
          hold: 0
        };
      });
      
      // Calculate the lowest price using the NEW converted numbers
      const lowestPrice = mappedVariants.length > 0 
        ? Math.min(...mappedVariants.map((v: any) => v.price))
        : 0;
      
      const colorsSet = new Set<string>();
      mappedVariants.forEach((v: any) => {
        const color = v.attributes?.Color;
        if (color && color !== "null" && String(color).trim() !== "") colorsSet.add(color);
      });

      return {
        ...p,
        variants: mappedVariants,
        lowestPrice,
        availableColors: Array.from(colorsSet)
      };
    });

  // Filter out any products that somehow have no valid variants for this seller
  formattedProducts = formattedProducts.filter(p => p.variants.length > 0);

  const priceParams = searchParams.price;
  const prices = priceParams ? (Array.isArray(priceParams) ? priceParams : [priceParams]) : undefined;

  if (colors && colors.length > 0) {
    formattedProducts = formattedProducts.filter(p => 
      p.availableColors.some((c: string) => colors.includes(c))
    );
  }

  if (prices && prices.length > 0) {
    formattedProducts = formattedProducts.filter(p => {
      return prices.some(range => {
        if (range === "Under $25") return p.lowestPrice < 25;
        if (range === "$25 - $50") return p.lowestPrice >= 25 && p.lowestPrice <= 50;
        if (range === "$50 - $100") return p.lowestPrice >= 50 && p.lowestPrice <= 100;
        if (range === "Over $100") return p.lowestPrice > 100;
        return false;
      });
    });
  }

  // Sorting
  if (sort === "price_asc") {
    formattedProducts.sort((a, b) => a.lowestPrice - b.lowestPrice);
  } else if (sort === "price_desc") {
    formattedProducts.sort((a, b) => b.lowestPrice - a.lowestPrice);
  } else if (sort === "newest") {
    formattedProducts.sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());
  }

  // Derive unique categories for the sidebar if in a department
  const uniqueCategories = Array.from(new Set(products?.map(p => p.category).filter(Boolean) as string[]));
  const uniqueColors = Array.from(new Set(formattedProducts.flatMap(p => p.availableColors)));

  return (
    <div className="max-w-[1600px] mx-auto px-4 sm:px-6 py-6 sm:py-12">
      <div className="flex flex-col md:flex-row items-baseline justify-between mb-8 sm:mb-12 gap-4">
        <div>
          <h1 className="font-serif text-2xl sm:text-4xl text-zinc-900 tracking-wide uppercase">
            {search ? `Search results for "${search}"` : (categories ? categories.join(", ") : (subDepartment || department || "All Products"))}
          </h1>
          <p className="text-[10px] sm:text-sm text-zinc-500 mt-1 sm:mt-2">{formattedProducts.length} Results</p>
        </div>
        
        <div className="w-full md:w-auto">
          <FilterSortDrawer categories={uniqueCategories} colors={uniqueColors} />
        </div>
      </div>

      <ProductGrid products={formattedProducts} />
    </div>
  );
}
