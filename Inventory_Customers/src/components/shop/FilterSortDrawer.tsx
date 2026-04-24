"use client";

import { useState } from "react";
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { Button } from "@/components/ui/button";
import { SlidersHorizontal } from "lucide-react";
import { FilterSidebar } from "./FilterSidebar";
import { SortDropdown } from "./SortDropdown";
import { ScrollArea } from "@/components/ui/scroll-area";

export function FilterSortDrawer({
  categories,
  colors,
}: {
  categories: string[];
  colors: string[];
}) {
  const [isOpen, setIsOpen] = useState(false);

  return (
    <Sheet open={isOpen} onOpenChange={setIsOpen}>
      <SheetTrigger
        className="w-full md:w-auto h-12 px-6 flex items-center justify-center gap-3 border border-zinc-900 bg-white text-zinc-900 text-[10px] uppercase tracking-[0.2em] font-black active:scale-95 transition-all"
      >
        <SlidersHorizontal className="w-3.5 h-3.5" />
        Filter & Sort
      </SheetTrigger>
      <SheetContent side="right" showCloseButton={false} className="w-full p-0 sm:max-w-md border-none">
        <FilterSidebar 
          categories={categories} 
          colors={colors} 
          onApply={() => setIsOpen(false)}
          onClose={() => setIsOpen(false)}
        />
      </SheetContent>
    </Sheet>
  );
}
