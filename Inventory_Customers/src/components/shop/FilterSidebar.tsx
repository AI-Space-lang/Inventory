"use client";

import { useState, useEffect } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { cn } from "@/lib/utils";
import { X } from "lucide-react";

export function FilterSidebar({ 
  categories, 
  colors,
  onApply,
  onClose
}: { 
  categories: string[], 
  colors: string[],
  onApply?: () => void,
  onClose?: () => void
}) {
  const router = useRouter();
  const searchParams = useSearchParams();

  // Local state for filters to apply all at once
  const [tempFilters, setTempFilters] = useState({
    department: searchParams.get("department") || "",
    category: searchParams.get("category") || "",
    sort: searchParams.get("sort") || "newest"
  });

  // Departments list (usually fixed or derived from navTree, but here we can derive from categories if needed or keep it simple)
  const departments = ["Women", "Men", "Home", "Accessories"];

  const handleApply = () => {
    const params = new URLSearchParams(searchParams.toString());
    
    if (tempFilters.department) params.set("department", tempFilters.department);
    else params.delete("department");

    if (tempFilters.category) params.set("category", tempFilters.category);
    else params.delete("category");

    if (tempFilters.sort) params.set("sort", tempFilters.sort);
    
    // Clear subDepartment if department changed and it doesn't match
    if (tempFilters.department !== searchParams.get("department")) {
      params.delete("subDepartment");
    }

    router.push(`/shop?${params.toString()}`);
    onApply?.();
  };

  const handleClear = () => {
    setTempFilters({
      department: "",
      category: "",
      sort: "newest"
    });
  };

  return (
    <div className="flex flex-col h-full bg-white">
      {/* Header */}
      <div className="flex items-center justify-between px-6 py-4 border-b border-zinc-100 sticky top-0 bg-white z-10">
        <h2 className="text-xs font-black uppercase tracking-[0.2em] text-zinc-900">Filter & Sort</h2>
        {onClose && (
          <button 
            onClick={onClose} 
            className="p-2 hover:bg-zinc-50 rounded-full transition-colors active:scale-90"
          >
            <X className="w-5 h-5 text-zinc-400" />
          </button>
        )}
      </div>

      {/* Scrollable Content */}
      <div className="flex-1 overflow-y-auto px-6 py-8 space-y-12">
        {/* Department */}
        <section className="space-y-5">
          <h3 className="text-[10px] font-bold uppercase tracking-[0.2em] text-zinc-400">Department</h3>
          <div className="flex flex-wrap gap-2">
            {departments.map((dept) => (
              <button
                key={dept}
                onClick={() => setTempFilters(prev => ({ ...prev, department: prev.department === dept ? "" : dept }))}
                className={cn(
                  "px-4 py-2.5 min-h-[44px] text-[10px] font-bold uppercase tracking-widest border transition-all duration-200",
                  tempFilters.department === dept
                    ? "bg-zinc-900 border-zinc-900 text-white shadow-lg"
                    : "bg-white border-zinc-200 text-zinc-500 hover:border-zinc-400 active:bg-zinc-50"
                )}
              >
                {dept}
              </button>
            ))}
          </div>
        </section>

        {/* Categories */}
        {categories.length > 0 && (
          <section className="space-y-5">
            <h3 className="text-[10px] font-bold uppercase tracking-[0.2em] text-zinc-400">Category</h3>
            <div className="flex flex-wrap gap-2">
              {categories.map((cat) => (
                <button
                  key={cat}
                  onClick={() => setTempFilters(prev => ({ ...prev, category: prev.category === cat ? "" : cat }))}
                  className={cn(
                    "px-4 py-2.5 min-h-[44px] text-[10px] font-bold uppercase tracking-widest border transition-all duration-200",
                    tempFilters.category === cat
                      ? "bg-zinc-900 border-zinc-900 text-white shadow-lg"
                      : "bg-white border-zinc-200 text-zinc-500 hover:border-zinc-400 active:bg-zinc-50"
                  )}
                >
                  {cat}
                </button>
              ))}
            </div>
          </section>
        )}

        {/* Sorting */}
        <section className="space-y-5">
          <h3 className="text-[10px] font-bold uppercase tracking-[0.2em] text-zinc-400">Sort By</h3>
          <div className="grid grid-cols-1 gap-2">
            {[
              { label: 'Newest Arrivals', value: 'newest' },
              { label: 'Price: Low to High', value: 'price_asc' },
              { label: 'Price: High to Low', value: 'price_desc' },
              { label: 'Name: A-Z', value: 'name-asc' }
            ].map((sort) => (
              <button
                key={sort.value}
                onClick={() => setTempFilters(prev => ({ ...prev, sort: sort.value }))}
                className={cn(
                  "w-full h-14 px-5 flex items-center justify-between text-[10px] font-bold uppercase tracking-widest border transition-all",
                  tempFilters.sort === sort.value
                    ? "bg-zinc-50 border-zinc-900 text-zinc-900"
                    : "bg-white border-zinc-100 text-zinc-400 hover:border-zinc-200 active:bg-zinc-50"
                )}
              >
                {sort.label}
                {tempFilters.sort === sort.value && <div className="w-1.5 h-1.5 bg-zinc-900 rounded-full" />}
              </button>
            ))}
          </div>
        </section>
      </div>

      {/* Footer Actions */}
      <div className="p-6 sm:p-8 border-t border-zinc-100 bg-white grid grid-cols-2 gap-4 sticky bottom-0">
        <button
          onClick={handleClear}
          className="h-14 text-[10px] font-bold uppercase tracking-widest text-zinc-400 hover:text-zinc-900 transition-colors active:scale-95"
        >
          Clear All
        </button>
        <button
          onClick={handleApply}
          className="h-14 bg-zinc-900 text-white text-[10px] font-black uppercase tracking-[0.2em] hover:bg-zinc-800 active:scale-95 transition-all shadow-xl"
        >
          Apply
        </button>
      </div>
    </div>
  );
}
