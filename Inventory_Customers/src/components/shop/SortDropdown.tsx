"use client";

import { useRouter, useSearchParams } from "next/navigation";

export function SortDropdown() {
  const router = useRouter();
  const searchParams = useSearchParams();

  const handleSort = (e: React.ChangeEvent<HTMLSelectElement>) => {
    const params = new URLSearchParams(searchParams.toString());
    params.set("sort", e.target.value);
    router.push(`/shop?${params.toString()}`);
  };

  return (
    <select 
      onChange={handleSort}
      value={searchParams.get("sort") || "featured"}
      className="border-0 bg-transparent text-sm font-medium text-zinc-600 focus:ring-0 cursor-pointer outline-none"
    >
      <option value="featured">Featured</option>
      <option value="newest">New Arrivals</option>
      <option value="price_asc">Price: Low to High</option>
      <option value="price_desc">Price: High to Low</option>
    </select>
  );
}
