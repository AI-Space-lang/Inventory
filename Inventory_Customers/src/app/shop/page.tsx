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

  let query = supabase.from("products").select(`
    *,
    variants (*)
  `);

  if (department) query = query.eq("department", department);
  if (subDepartment) query = query.eq("sub_department", subDepartment);
  if (categories && categories.length > 0) query = query.in("category", categories);
  if (search) query = query.ilike("name", `%${search}%`);

  const { data: products, error } = await query;

  if (error) {
    console.error("Failed to fetch products", error);
  }

  // Filtering and Formatting
  let formattedProducts = (products || [])
    .map(p => {
      // Filter variants by visibility
      const visibleVariants = (p.variants || []).filter((v: any) => (v.attributes?.show_to_customer ?? "true") === "true");
      
      // If no variants are visible to customers, we still show the product but use all variants for price fallback
      const priceSource = visibleVariants.length > 0 ? visibleVariants : (p.variants || []);
      const lowestPrice = priceSource.reduce((min: number, v: any) => v.price < min ? v.price : min, priceSource[0]?.price || 0);
      
      // Find colors from visible variants
      const colorsSet = new Set<string>();
      visibleVariants.forEach((v: any) => {
        const color = v.attributes?.Color;
        if (color && color !== "null" && String(color).trim() !== "") colorsSet.add(color);
      });

      return {
        ...p,
        variants: visibleVariants,
        lowestPrice,
        availableColors: Array.from(colorsSet)
      };
    });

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
