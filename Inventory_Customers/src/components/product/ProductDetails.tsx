"use client";

import { useState, useMemo } from "react";
import { useCartStore } from "@/lib/store";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { supabase } from "@/lib/supabase";
import { ArrowLeft, ChevronDown, X } from "lucide-react";
import { useRouter } from "next/navigation";

export function ProductDetails({ product, variants }: { product: any, variants: any[] }) {
  const addItem = useCartStore(state => state.addItem);
  const router = useRouter();

  // 1. Format variants for the dropdown
  const formattedVariants = useMemo(() => {
    return variants
      .filter(v => (v.attributes?.show_to_customer ?? "true") === "true")
      .map(v => {
        const attributes = v.attributes || {};
        const visibleKeysRaw = attributes._visible_keys;
        let visibleKeys: string[] = [];
        try { if (visibleKeysRaw) visibleKeys = JSON.parse(visibleKeysRaw); } catch(e) {}

        const label = Object.entries(attributes)
          .filter(([key, val]) => {
            // Skip internal metadata and null/empty values
            if (['_visible_keys', 'show_to_customer', 'is_mandatory'].includes(key)) return false;
            if (val === null || val === undefined || val === "null" || String(val).trim() === "") return false;

            // If visibleKeys is provided, only show if it's in the list            if (visibleKeys.length > 0) return visibleKeys.includes(key);
            
            return true;
          })
          .map(([key, val]) => `${key}: ${val}`)
          .join(" / ");
        
        const available = (v.pieces || 0) - (v.hold || 0);
        return {
          ...v,
          label: label || null, // null if no meaningful attributes
          availableStock: available,
          inStock: available > 0
        };
      });
  }, [variants]);

  // Check if we have any variants with meaningful attribute labels
  const hasMultipleMeaningfulVariants = useMemo(() => {
    const variantsWithLabels = formattedVariants.filter(v => v.label !== null);
    return variantsWithLabels.length > 0 && variants.length > 1;
  }, [formattedVariants, variants]);

  const [selectedVariantId, setSelectedVariantId] = useState<string>(() => {
    // Default to first in-stock variant, or just the first one
    const firstInStock = formattedVariants.find(v => v.inStock);
    return firstInStock?.id || formattedVariants[0]?.id || "";
  });

  const selectedVariant = useMemo(() => {
    return formattedVariants.find(v => v.id === selectedVariantId);
  }, [formattedVariants, selectedVariantId]);

  const [showWaitlistForm, setShowWaitlistForm] = useState(false);
  const [contactInfo, setContactInfo] = useState("");
  const [isWaitlistSubmitted, setIsWaitlistSubmitted] = useState(false);
  const [isSubmittingWaitlist, setIsSubmittingWaitlist] = useState(false);

  // Overall stock status for the image badge
  const overallInStock = formattedVariants.some(v => v.inStock);
  
  const price = selectedVariant?.price || variants[0]?.price || 0;
  const currencySymbol = selectedVariant?.currency || variants[0]?.currency || '$';
  const inStock = selectedVariant?.inStock || false;

  const handleAddToCart = () => {
    if (!selectedVariant) return;

    addItem({
      id: `${product.id}-${selectedVariant.id}`,
      productId: product.id,
      variantId: selectedVariant.id,
      name: product.name,
      price: selectedVariant.price,
      currency: selectedVariant.currency || '$',
      supplierId: selectedVariant.supplier_id,
      supplierBasePrice: selectedVariant.supplier_base_price,
      supplierCurrency: selectedVariant.supplier_currency,
      imageUrl: product.image_url,
      quantity: 1,
      attributes: selectedVariant.attributes || {},
    });
  };

  const handleWaitlistSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!contactInfo || !selectedVariant) return;

    setIsSubmittingWaitlist(true);
    try {
      const { error } = await supabase
        .from('waitlist')
        .insert([{
          product_id: product.id,
          variant_id: selectedVariant.id,
          contact_info: contactInfo
        }]);

      if (error) throw error;
      setIsWaitlistSubmitted(true);
    } catch (err) {
      console.error("Waitlist error:", err);
    } finally {
      setIsSubmittingWaitlist(false);
    }
  };

  return (
    <div className="flex flex-col lg:flex-row min-h-screen bg-white">
      {/* Back Button (Floating on desktop, top bar on mobile) */}
      <div className="fixed top-0 left-0 w-full z-[100] p-4 flex items-center lg:p-8 pointer-events-none">
        <button 
          onClick={() => router.back()}
          className="pointer-events-auto w-10 h-10 sm:w-12 sm:h-12 bg-white/90 backdrop-blur-md border border-zinc-200 flex items-center justify-center rounded-full shadow-lg hover:bg-white active:scale-90 transition-all duration-200 group"
        >
          <X className="w-5 h-5 text-zinc-900" />
        </button>
      </div>

      {/* Product Image Section */}
      <div className="w-full lg:w-3/5 lg:h-screen lg:sticky lg:top-0 bg-zinc-50">
        <div className="relative w-full aspect-[4/5] lg:h-full lg:aspect-auto">
          {product.image_url ? (
            <img
              src={product.image_url}
              alt={product.name}
              className="w-full h-full object-cover"
              loading="eager"
            />
          ) : (
            <div className="w-full h-full flex items-center justify-center bg-zinc-100 text-zinc-400 uppercase tracking-widest text-xs font-medium">
              No image available
            </div>
          )}

          {/* Stock Badge */}
          <div className={cn(
            "absolute bottom-6 right-6 px-4 py-2 backdrop-blur-xl border text-[10px] font-black uppercase tracking-[0.2em] shadow-xl z-10",
            overallInStock 
              ? "bg-emerald-500/10 border-emerald-500/20 text-emerald-600" 
              : "bg-rose-500/10 border-rose-500/20 text-rose-600"
          )}>
            {overallInStock ? "Available" : "Sold Out"}
          </div>
        </div>
      </div>

      {/* Product Info Section */}
      <div className="w-full lg:w-2/5 p-6 sm:p-12 lg:p-16 xl:p-20 flex flex-col justify-center">
        <div className="max-w-md w-full mx-auto lg:mx-0 space-y-10 sm:space-y-16">
          
          <header className="space-y-4">
            <h1 className="font-serif text-3xl sm:text-5xl tracking-tight text-zinc-900 leading-[1.1]">
              {product.name}
            </h1>
            <div className="text-xl sm:text-2xl font-light text-zinc-500">
              {currencySymbol}{price.toFixed(2)}
            </div>
          </header>

          <section className="space-y-8">
            {/* Variant Picker */}
            {hasMultipleMeaningfulVariants ? (
              <div className="space-y-3">
                <label className="text-[10px] uppercase tracking-widest text-zinc-400 font-bold">Select Style</label>
                <div className="grid grid-cols-1 gap-2">
                  {formattedVariants.map(v => (
                    <button
                      key={v.id}
                      onClick={() => {
                        setSelectedVariantId(v.id);
                        setShowWaitlistForm(false);
                        setIsWaitlistSubmitted(false);
                      }}
                      disabled={!v.inStock && !showWaitlistForm}
                      className={cn(
                        "w-full h-14 px-5 flex items-center justify-between text-xs border transition-all duration-200",
                        selectedVariantId === v.id
                          ? "border-zinc-900 bg-zinc-900 text-white shadow-md"
                          : "border-zinc-200 bg-white text-zinc-600 hover:border-zinc-400 active:bg-zinc-50"
                      )}
                    >
                      <span className="font-medium tracking-wide uppercase">{v.label || "Standard"}</span>
                      {!v.inStock && <span className="text-[9px] opacity-60">Sold Out</span>}
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              <div className="py-4 border-y border-zinc-100">
                <p className="text-[10px] uppercase tracking-widest text-zinc-400 font-bold mb-2">Availability</p>
                <p className="text-sm text-zinc-900 font-medium">
                  {selectedVariant?.availableStock || 0} pieces currently in stock
                </p>
              </div>
            )}

            {/* Action Buttons */}
            <div className="pt-4">
              {isWaitlistSubmitted ? (
                <div className="p-8 bg-zinc-50 text-center border border-zinc-100">
                  <p className="text-zinc-900 font-bold text-sm uppercase tracking-widest mb-1">Success</p>
                  <p className="text-xs text-zinc-500">We will notify you when restocked.</p>
                </div>
              ) : showWaitlistForm ? (
                <form onSubmit={handleWaitlistSubmit} className="space-y-4">
                  <div className="space-y-2">
                    <label className="text-[10px] uppercase tracking-widest text-zinc-400 font-bold">Your Email / Phone</label>
                    <input
                      type="text"
                      required
                      className="w-full h-14 border border-zinc-200 px-5 text-sm focus:outline-none focus:border-zinc-900 bg-zinc-50/50"
                      value={contactInfo}
                      onChange={(e) => setContactInfo(e.target.value)}
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-4">
                    <button
                      type="button"
                      onClick={() => setShowWaitlistForm(false)}
                      className="h-14 border border-zinc-200 text-[10px] font-bold uppercase tracking-widest text-zinc-500 hover:bg-zinc-50 active:scale-95 transition-all"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      disabled={isSubmittingWaitlist}
                      className="h-14 bg-zinc-900 text-white text-[10px] font-bold uppercase tracking-widest hover:bg-zinc-800 active:scale-95 transition-all disabled:opacity-50"
                    >
                      {isSubmittingWaitlist ? "Wait..." : "Notify Me"}
                    </button>
                  </div>
                </form>
              ) : (
                <button
                  onClick={inStock ? handleAddToCart : () => setShowWaitlistForm(true)}
                  className={cn(
                    "w-full h-16 sm:h-20 text-[11px] font-black uppercase tracking-[0.3em] transition-all duration-300 active:scale-95 shadow-xl",
                    inStock
                      ? "bg-zinc-900 text-white hover:bg-zinc-800"
                      : "bg-white text-zinc-900 border-2 border-zinc-900 hover:bg-zinc-50"
                  )}
                >
                  {inStock ? "Add to Bag" : "Notify When Available"}
                </button>
              )}
            </div>
          </section>

          {/* Details & Care */}
          <footer className="pt-16 border-t border-zinc-100 grid grid-cols-1 sm:grid-cols-2 gap-10">
            <div className="space-y-4">
              <h4 className="text-[10px] font-bold uppercase tracking-widest text-zinc-900">Information</h4>
              <p className="text-xs text-zinc-500 leading-relaxed">
                Handcrafted with precision using sustainable materials. Designed for longevity and timeless appeal.
              </p>
            </div>
            <div className="space-y-4">
              <h4 className="text-[10px] font-bold uppercase tracking-widest text-zinc-900">Care</h4>
              <ul className="text-xs text-zinc-500 space-y-2 font-medium">
                <li>• Professional dry clean only</li>
                <li>• Store in dust bag</li>
                <li>• Handle with care</li>
              </ul>
            </div>
          </footer>
        </div>
      </div>
    </div>
  );
}
