"use client";

import Link from "next/link";
import { useCartStore } from "@/lib/store";

export function ProductGrid({ products }: { products: any[] }) {
  const addItem = useCartStore(state => state.addItem);

  return (
    <div className="grid grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-x-4 gap-y-10 sm:gap-x-8 sm:gap-y-16">
      {products.map((product) => (
        <Link 
          href={`/product/${product.id}`} 
          key={product.id} 
          className="group flex flex-col no-underline focus:outline-none"
        >
          {/* Image Container */}
          <div className="relative w-full aspect-[2/3] sm:aspect-[3/4] bg-zinc-50 overflow-hidden mb-4">
            {product.image_url ? (
              <img
                src={product.image_url}
                alt={product.name}
                className="w-full h-full object-cover transition-transform duration-700 group-hover:scale-105"
                loading="lazy"
              />
            ) : (
              <div className="absolute inset-0 flex items-center justify-center bg-zinc-100">
                <span className="text-[10px] text-zinc-400 uppercase tracking-widest font-medium">No Image</span>
              </div>
            )}
            
            {/* New Badge */}
            {(new Date().getTime() - new Date(product.created_at).getTime() < 14 * 24 * 60 * 60 * 1000) && (
              <div className="absolute top-3 left-3 bg-white px-2 py-1 shadow-sm">
                <span className="text-[9px] font-bold uppercase tracking-wider text-zinc-900">New</span>
              </div>
            )}

            {/* Out of Stock Overlay */}
            {(() => {
              const inStock = product.variants.some((v: any) => (v.pieces - (v.hold || 0)) > 0);
              if (!inStock) {
                return (
                  <div className="absolute inset-0 bg-white/40 backdrop-blur-[2px] flex items-center justify-center">
                    <span className="bg-white px-3 py-1.5 text-[10px] font-bold uppercase tracking-[0.2em] text-zinc-900 shadow-sm border border-zinc-100">
                      Sold Out
                    </span>
                  </div>
                );
              }
              return null;
            })()}
          </div>

          {/* Details */}
          <div className="flex flex-col space-y-2 px-0.5">
            {/* Color Swatches */}
            {product.availableColors && product.availableColors.length > 0 && (
              <div className="flex gap-1.5 flex-wrap">
                {product.availableColors.slice(0, 5).map((c: string) => (
                  <div 
                    key={c} 
                    className="w-3.5 h-3.5 border border-zinc-200" 
                    style={{ backgroundColor: c.toLowerCase() }} 
                    title={c} 
                  />
                ))}
                {product.availableColors.length > 5 && (
                  <span className="text-[8px] text-zinc-400 font-medium">+{product.availableColors.length - 5}</span>
                )}
              </div>
            )}
            
            <div className="space-y-1">
              <h3 className="text-[11px] sm:text-xs font-medium text-zinc-900 tracking-wider uppercase leading-snug line-clamp-2">
                {product.name}
              </h3>
              <p className="text-[11px] sm:text-xs text-zinc-600 font-medium">
                {product.variants[0]?.currency || '$'}{product.lowestPrice.toFixed(2)}
              </p>
            </div>
          </div>
        </Link>
      ))}
    </div>
  );
}

