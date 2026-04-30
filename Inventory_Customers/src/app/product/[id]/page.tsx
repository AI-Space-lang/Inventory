import { supabase } from "@/lib/supabase";
import { ProductDetails } from "@/components/product/ProductDetails";
import { notFound } from "next/navigation";

export const revalidate = 0; // Always fetch fresh data

export default async function ProductPage(props: { params: Promise<{ id: string }> }) {
  const params = await props.params;
  const { id } = params;

  // For dev: fallback seller ID if not in env
  const SELLER_ID = process.env.NEXT_PUBLIC_SELLER_ID || 'e82085ee-ec06-4b22-9025-38fca8be50db';

  const { data: product, error } = await supabase
    .from("products")
    .select(`
      *,
      seller_variants!inner(*)
    `)
    .eq("id", id)
    .eq("seller_variants.seller_id", SELLER_ID)
    .single();

  if (error || !product) {
    console.error("Error fetching product:", error);
    notFound();
  }

  // Use seller_variants instead of raw variants
  const variants = (product as any).seller_variants || [];
  
  const mappedVariants = variants.map((v: any) => {
    const curr = v.seller_currency === 'USD' ? '$' : (v.seller_currency === 'INR' ? '₹' : '$');
    return {
      ...v,
      id: v.variant_id,
      price: Number(v.calculated_seller_price) || 0,
      currency: curr,
      pieces: Number(v.available_stock) || 0,
      hold: 0
    };
  });
  
  product.variants = mappedVariants;

  // Pre-process product to attach available colors based on variants
  const colorsSet = new Set<string>();
  product.variants.forEach((v: any) => {
    const color = v.attributes?.Color;
    if (color && color !== "null" && String(color).trim() !== "") colorsSet.add(color);
  });
  product.availableColors = Array.from(colorsSet);

  return (
    <div className="max-w-[1800px] mx-auto bg-white">
      <ProductDetails product={product} variants={product.variants || []} />
    </div>
  );
}
