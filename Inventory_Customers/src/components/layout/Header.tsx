"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import { Search, ShoppingBag, Menu, X, ChevronRight } from "lucide-react";
import { NavTree } from "@/lib/inventory";
import { cn } from "@/lib/utils";
import { useCartStore } from "@/lib/store";
import { Sheet, SheetContent, SheetTrigger } from "@/components/ui/sheet";
import { ScrollArea } from "@/components/ui/scroll-area";

export function Header({ navTree }: { navTree: NavTree }) {
  const [activeDept, setActiveDept] = useState<string | null>(null);
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const setIsCartOpen = useCartStore(state => state.setIsCartOpen);
  const totalItems = useCartStore(state => state.items.reduce((sum, item) => sum + item.quantity, 0));
  const [isMounted, setIsMounted] = useState(false);

  useEffect(() => {
    setIsMounted(true);
  }, []);

  const departments = Object.keys(navTree);

  return (
    <header className="sticky top-0 z-[80] w-full bg-white/80 backdrop-blur-xl border-b border-zinc-100" onMouseLeave={() => setActiveDept(null)}>
      <div className="max-w-[1800px] mx-auto h-16 sm:h-20 px-4 sm:px-8 flex items-center justify-between gap-4">
        
        {/* Mobile Menu Trigger */}
        <div className="flex md:hidden flex-1">
          <Sheet open={isMobileMenuOpen} onOpenChange={setIsMobileMenuOpen}>
            <SheetTrigger className="p-2 -ml-2 text-zinc-900 active:scale-90 transition-transform">
              <Menu className="w-5 h-5" />
            </SheetTrigger>
            <SheetContent side="left" className="w-full p-0 border-none bg-white">
              <div className="flex flex-col h-full">
                <div className="flex items-center justify-between p-6 border-b border-zinc-50">
                  <span className="font-serif text-xl tracking-[0.1em] uppercase font-bold">Collections</span>
                  <button onClick={() => setIsMobileMenuOpen(false)} className="p-2">
                    <X className="w-5 h-5" />
                  </button>
                </div>
                
                <ScrollArea className="flex-1">
                  <div className="p-6 space-y-10">
                    {departments.map(dept => (
                      <div key={dept} className="space-y-6">
                        <Link 
                          href={`/shop?department=${encodeURIComponent(dept)}`}
                          className="block text-[11px] font-black tracking-[0.2em] uppercase text-zinc-900 border-l-2 border-zinc-900 pl-4"
                          onClick={() => setIsMobileMenuOpen(false)}
                        >
                          {dept}
                        </Link>
                        <div className="grid grid-cols-1 gap-6 pl-4">
                          {Object.keys(navTree[dept]).map(subDept => (
                            <div key={subDept} className="space-y-4">
                              <h4 className="text-[9px] font-bold tracking-[0.15em] uppercase text-zinc-400">{subDept}</h4>
                              <div className="flex flex-col space-y-4">
                                {navTree[dept][subDept].map(cat => (
                                  <Link 
                                    key={cat} 
                                    href={`/shop?department=${encodeURIComponent(dept)}&subDepartment=${encodeURIComponent(subDept)}&category=${encodeURIComponent(cat)}`}
                                    className="text-sm text-zinc-600 hover:text-zinc-900"
                                    onClick={() => setIsMobileMenuOpen(false)}
                                  >
                                    {cat}
                                  </Link>
                                ))}
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>
                    ))}
                  </div>
                </ScrollArea>

                <div className="p-6 bg-zinc-50">
                  <form 
                    onSubmit={(e) => {
                      e.preventDefault();
                      const formData = new FormData(e.currentTarget);
                      const q = formData.get("search");
                      if (q) {
                        window.location.href = `/shop?search=${encodeURIComponent(q.toString())}`;
                        setIsMobileMenuOpen(false);
                      }
                    }}
                    className="relative flex items-center bg-white border border-zinc-200 px-4 h-12"
                  >
                    <Search className="w-4 h-4 text-zinc-400 mr-3" />
                    <input 
                      name="search"
                      type="text" 
                      placeholder="Search items..." 
                      className="flex-1 bg-transparent text-sm outline-none placeholder:text-zinc-400"
                    />
                    <button type="submit" className="text-[10px] font-bold uppercase tracking-widest">Go</button>
                  </form>
                </div>
              </div>
            </SheetContent>
          </Sheet>
        </div>

        {/* Logo */}
        <Link href="/" className="flex flex-col items-center justify-center md:items-start group">
          <span className="font-serif font-black text-lg sm:text-2xl tracking-[0.2em] text-zinc-900 leading-none">INVENTORY</span>
          <span className="text-[8px] sm:text-[10px] tracking-[0.4em] text-zinc-400 font-bold uppercase mt-0.5 group-hover:text-zinc-600 transition-colors">Factory</span>
        </Link>

        {/* Desktop Nav */}
        <nav className="hidden md:flex items-center justify-center space-x-10 flex-1">
          {departments.map(dept => (
            <div 
              key={dept}
              className="h-20 flex items-center group relative"
              onMouseEnter={() => setActiveDept(dept)}
            >
              <Link 
                href={`/shop?department=${encodeURIComponent(dept)}`}
                className={cn(
                  "text-[10px] font-bold tracking-[0.2em] uppercase transition-all duration-300 py-2 border-b-2",
                  activeDept === dept ? "border-zinc-900 text-zinc-900" : "border-transparent text-zinc-400 hover:text-zinc-600"
                )}
              >
                {dept}
              </Link>
            </div>
          ))}
        </nav>

        {/* Right Utils */}
        <div className="flex-1 md:flex-none flex items-center justify-end space-x-2 sm:space-x-4">
          <form 
            onSubmit={(e) => {
              e.preventDefault();
              const formData = new FormData(e.currentTarget);
              const q = formData.get("search");
              if (q) window.location.href = `/shop?search=${encodeURIComponent(q.toString())}`;
            }}
            className="hidden md:flex items-center bg-zinc-50 border border-zinc-100 rounded-full px-4 h-10 w-48 focus-within:w-64 focus-within:bg-white focus-within:border-zinc-200 transition-all"
          >
            <Search className="w-4 h-4 text-zinc-400 mr-2" />
            <input 
              name="search"
              type="text" 
              placeholder="Search" 
              className="bg-transparent text-xs outline-none w-full"
            />
          </form>

          <button 
            onClick={() => setIsCartOpen(true)}
            className="relative p-2.5 bg-zinc-900 text-white rounded-full hover:bg-zinc-800 active:scale-90 transition-all shadow-lg"
          >
            <ShoppingBag className="w-4 h-4" />
            {isMounted && totalItems > 0 && (
              <span className="absolute -top-1 -right-1 bg-white text-zinc-900 text-[9px] font-black w-4.5 h-4.5 flex items-center justify-center rounded-full shadow-sm">
                {totalItems}
              </span>
            )}
          </button>
        </div>
      </div>

      {/* Mega Menu Dropdown (Desktop) */}
      <div 
        className={cn(
          "absolute top-20 left-0 w-full bg-white border-b border-zinc-200 transition-all duration-300 overflow-hidden shadow-lg shadow-zinc-200/20 hidden md:block",
          activeDept ? "max-h-[600px] opacity-100 py-12" : "max-h-0 opacity-0 py-0 border-transparent"
        )}
      >
        {activeDept && navTree[activeDept] && (
          <div className="max-w-[1200px] mx-auto flex gap-16 px-6">
            {Object.keys(navTree[activeDept]).map(subDept => (
              <div key={subDept} className="flex flex-col space-y-4">
                <Link href={`/shop?department=${encodeURIComponent(activeDept)}&subDepartment=${encodeURIComponent(subDept)}`} className="text-[11px] font-bold tracking-widest uppercase text-zinc-900 hover:underline underline-offset-4">
                  {subDept}
                </Link>
                <div className="flex flex-col space-y-3">
                  {navTree[activeDept][subDept].map(cat => (
                    <Link 
                      key={cat} 
                      href={`/shop?department=${encodeURIComponent(activeDept)}&subDepartment=${encodeURIComponent(subDept)}&category=${encodeURIComponent(cat)}`}
                      className="text-[13px] text-zinc-600 hover:text-zinc-900 transition-colors"
                    >
                      {cat}
                    </Link>
                  ))}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </header>
  );
}
