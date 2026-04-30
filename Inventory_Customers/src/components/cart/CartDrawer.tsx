"use client";

import { useCartStore } from "@/lib/store";
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Button } from "@/components/ui/button";
import { X, Minus, Plus, Trash2, ShoppingBag } from "lucide-react";
import Image from "next/image";
import { ScrollArea } from "@/components/ui/scroll-area";
import Link from "next/link";
import { Separator } from "@/components/ui/separator";
import { formatPrice } from "@/lib/utils";

export function CartDrawer() {
  const { isCartOpen, setIsCartOpen, items, updateQuantity, removeItem } = useCartStore();

  const subtotal = items.reduce((acc, item) => acc + item.price * item.quantity, 0);
  const totalItems = items.reduce((acc, item) => acc + item.quantity, 0);

  return (
    <Sheet open={isCartOpen} onOpenChange={setIsCartOpen}>
      <SheetContent side="right" className="w-full sm:max-w-md p-0 flex flex-col bg-white border-none shadow-2xl">
        <div className="flex items-center justify-between p-6 border-b border-zinc-50 bg-white sticky top-0 z-10">
          <div className="flex items-center gap-3">
            <ShoppingBag className="w-5 h-5 text-zinc-900" />
            <h2 className="font-serif text-xl tracking-[0.05em] uppercase font-bold">Your Bag</h2>
            {totalItems > 0 && <span className="bg-zinc-100 text-zinc-600 text-[10px] px-2 py-0.5 font-bold">{totalItems}</span>}
          </div>
          <button onClick={() => setIsCartOpen(false)} className="p-2 hover:bg-zinc-50 rounded-full transition-colors active:scale-90">
            <X className="w-5 h-5" />
          </button>
        </div>

        <ScrollArea className="flex-1">
          {items.length === 0 ? (
            <div className="flex flex-col items-center justify-center h-[60vh] px-8 text-center space-y-6">
              <div className="w-16 h-16 bg-zinc-50 rounded-full flex items-center justify-center">
                <ShoppingBag className="w-8 h-8 text-zinc-200" />
              </div>
              <div className="space-y-2">
                <p className="text-sm font-medium text-zinc-900 uppercase tracking-widest">Your bag is empty</p>
                <p className="text-xs text-zinc-400">Discover our latest collections and find something you love.</p>
              </div>
              <button 
                onClick={() => setIsCartOpen(false)}
                className="px-8 py-3 bg-zinc-900 text-white text-[10px] font-bold uppercase tracking-widest active:scale-95 transition-all"
              >
                Shop Now
              </button>
            </div>
          ) : (
            <div className="p-6">
              <div className="space-y-8">
                {items.map((item) => (
                  <div key={item.id} className="flex gap-6 animate-in slide-in-from-bottom-2 duration-300">
                    <div className="relative w-24 h-32 bg-zinc-50 overflow-hidden flex-shrink-0">
                      {item.imageUrl ? (
                        <img 
                          src={item.imageUrl} 
                          alt={item.name} 
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <div className="w-full h-full flex items-center justify-center text-[8px] text-zinc-300 uppercase tracking-widest">No Image</div>
                      )}
                    </div>
                    
                    <div className="flex-1 flex flex-col justify-between py-1">
                      <div className="space-y-1">
                        <div className="flex justify-between items-start">
                          <h3 className="text-[11px] font-bold uppercase tracking-widest text-zinc-900 leading-tight pr-4">
                            {item.name}
                          </h3>
                          <span className="text-xs font-medium text-zinc-900">{formatPrice(item.price * item.quantity, item.currency)}</span>
                        </div>
                        <div className="flex flex-wrap gap-x-3 gap-y-1">
                          {Object.entries(item.attributes || {})
                            .filter(([key, val]) => !['_visible_keys', 'show_to_customer', 'is_mandatory'].includes(key) && val !== null && val !== undefined && val !== "null" && String(val).trim() !== "")
                            .map(([key, val]) => (
                            <span key={key} className="text-[9px] text-zinc-400 uppercase tracking-wider">
                              {key}: <span className="text-zinc-600">{String(val)}</span>
                            </span>
                          ))}
                        </div>
                      </div>
                      
                      <div className="flex items-center justify-between mt-4">
                        <div className="flex items-center border border-zinc-100 bg-zinc-50/50">
                          <button 
                            onClick={() => item.quantity > 1 ? updateQuantity(item.id, item.quantity - 1) : removeItem(item.id)}
                            className="w-9 h-9 flex items-center justify-center text-zinc-400 hover:text-zinc-900 active:bg-zinc-100 transition-colors"
                          >
                            <Minus className="w-3.5 h-3.5" />
                          </button>
                          <span className="w-8 text-center text-xs font-bold text-zinc-900">{item.quantity}</span>
                          <button 
                            onClick={() => updateQuantity(item.id, item.quantity + 1)}
                            className="w-9 h-9 flex items-center justify-center text-zinc-400 hover:text-zinc-900 active:bg-zinc-100 transition-colors"
                          >
                            <Plus className="w-3.5 h-3.5" />
                          </button>
                        </div>
                        <button 
                          onClick={() => removeItem(item.id)}
                          className="text-[9px] font-bold uppercase tracking-widest text-zinc-300 hover:text-rose-500 transition-colors p-2 -mr-2"
                        >
                          Remove
                        </button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </ScrollArea>

        {items.length > 0 && (
          <div className="p-6 md:p-8 pb-12 md:pb-8 border-t border-zinc-100 bg-white space-y-6">
            <div className="flex flex-col space-y-2">
              <div className="flex justify-between items-baseline">
                <span className="text-[10px] font-bold uppercase tracking-[0.2em] text-zinc-400">Subtotal</span>
                <span className="text-lg font-light text-zinc-900">{formatPrice(subtotal, items[0]?.currency)}</span>
              </div>
              <p className="text-[9px] text-zinc-400 leading-relaxed">Shipping, taxes, and discounts are calculated at checkout.</p>
            </div>
            <Link href="/checkout" onClick={() => setIsCartOpen(false)} className="block">
              <button className="w-full h-16 bg-zinc-900 text-white text-[11px] font-black uppercase tracking-[0.3em] hover:bg-zinc-800 active:scale-95 transition-all shadow-xl">
                Check Out
              </button>
            </Link>
          </div>
        )}
      </SheetContent>
    </Sheet>
  );
}
