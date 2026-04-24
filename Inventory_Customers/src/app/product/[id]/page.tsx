import { supabase } from "@/lib/supabase";
import { ProductDetails } from "@/components/product/ProductDetails";
import { notFound } from "next/navigation";

export const revalidate = 0; // Always fetch fresh data

export default async function ProductPage(props: { params: Promise<{ id: string }> }) {
  const params = await props.params;
  const { id } = params;

  const { data: product, error } = await supabase
    .from("products")
    .select(`
      *,
      variants (*)
    `)
    .eq("id", id)
    .single();

  if (error || !product) {
    console.error("Error fetching product:", error);
    notFound();
  }

  // Filter variants marked as show_to_customer in attributes JSONB
  const visibleVariants = (product.variants || []).filter((v: any) => {
    // Check for show_to_customer flag inside attributes JSONB
    const showFlag = v.attributes?.show_to_customer;
    
    // If show_to_customer is explicitly false, hide it.
    // If it's not found (undefined) or true, show it.
    return showFlag !== false;
  });
  product.variants = visibleVariants;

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
