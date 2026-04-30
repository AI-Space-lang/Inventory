"use client";

import React, { useState, useEffect, useMemo } from "react";
import { supabase } from "@/lib/supabase";
import { Search, ChevronRight, ArrowUpDown, Package, PauseCircle } from "lucide-react";
import { format, differenceInDays } from "date-fns";
import "./inventory.css";
import SummaryCards from "./SummaryCards";
import FilterBar from "./FilterBar";
import HoldModal from "./HoldModal";

interface Variant {
  id: string;
  price: number;
  pieces: number;
  sold: number;
  hold: number;
  attributes: Record<string, string> | null;
  currency: string;
}

interface Product {
  id: string;
  name: string;
  image_url: string;
  department: string;
  sub_department: string;
  category: string;
  sub_category: string;
  created_at: string;
  variants: Variant[];
  batch_attributes: Record<string, string> | null;
  image_attributes: Record<string, string> | null;
}

type SortKey = "name" | "totalAvailable" | "totalSold" | "totalRevenue" | "daysInMarket" | "created_at" | "department";
type SortDir = "asc" | "desc";

const VARIANTS_PREVIEW = 3;

export default function InventoryPage() {
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [expanded, setExpanded] = useState<Set<string>>(new Set());
  const [showAllVariants, setShowAllVariants] = useState<Set<string>>(new Set());
  const [sortKey, setSortKey] = useState<SortKey>("created_at");
  const [sortDir, setSortDir] = useState<SortDir>("desc");
  const [holdModal, setHoldModal] = useState<Variant | null>(null);

  const [dateRange, setDateRange] = useState({ from: "", to: "" });
  const [filters, setFilters] = useState({ department: "all", sub_department: "all", category: "all", sub_category: "all" });
  const [variantAttrFilters, setVariantAttrFilters] = useState<Record<string, string>>({});
  const [companyCurrency, setCompanyCurrency] = useState("$");

  useEffect(() => { 
    fetchInventory();
    fetchCompanyCurrency();
  }, []);

  const fetchCompanyCurrency = async () => {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      const DEV_COMPANY_ID = 'e82085ee-ec06-4b22-9025-38fca8be50db';
      let cId = DEV_COMPANY_ID;
      if (user) {
        const { data: company } = await supabase.from('company').select('id, base_currency').eq('auth_user_id', user.id).single();
        if (company) {
          setCompanyCurrency(company.base_currency === 'INR' ? '₹' : '$');
        }
      } else {
        const { data: company } = await supabase.from('company').select('base_currency').eq('id', DEV_COMPANY_ID).single();
        if (company) {
          setCompanyCurrency(company.base_currency === 'INR' ? '₹' : '$');
        }
      }
    } catch (e) {
      console.error("Error fetching company currency:", e);
    }
  };

  const fetchInventory = async () => {
    setLoading(true);
    try {
      const { data, error } = await supabase.from("products").select("*, variants(*)");
      if (error) {
        console.error("Supabase Error:", error);
        return;
      }
      if (data) setProducts(data);
    } catch (err) {
      console.error("Unexpected Error:", err);
    } finally {
      setLoading(false);
    }
  };

  const toggleExpand = (id: string) => {
    const next = new Set(expanded);
    next.has(id) ? next.delete(id) : next.add(id);
    setExpanded(next);
  };

  const toggleShowAll = (id: string) => {
    const next = new Set(showAllVariants);
    next.has(id) ? next.delete(id) : next.add(id);
    setShowAllVariants(next);
  };

  // Dynamic Filter Derivation (Cascading)
  const filteredForDepartments = useMemo(() => {
    // Only search and date range affect department list to allow switching depts
    return products.filter(p => {
      if (search && !(p.name || "").toLowerCase().includes(search.toLowerCase())) return false;
      if (dateRange.from && new Date(p.created_at) < new Date(dateRange.from)) return false;
      if (dateRange.to && new Date(p.created_at) > new Date(dateRange.to + "T23:59:59")) return false;
      return true;
    });
  }, [products, search, dateRange]);

  const departments = useMemo(() => [...new Set(filteredForDepartments.map((p) => p.department).filter(Boolean))].sort(), [filteredForDepartments]);

  const filteredForSubDepts = useMemo(() => {
    return filteredForDepartments.filter(p => filters.department === "all" || p.department === filters.department);
  }, [filteredForDepartments, filters.department]);

  const subDepartments = useMemo(() => [...new Set(filteredForSubDepts.map((p) => p.sub_department).filter(Boolean))].sort(), [filteredForSubDepts]);

  const filteredForCategories = useMemo(() => {
    return filteredForSubDepts.filter(p => filters.sub_department === "all" || p.sub_department === filters.sub_department);
  }, [filteredForSubDepts, filters.sub_department]);

  const categories = useMemo(() => [...new Set(filteredForCategories.map((p) => p.category).filter(Boolean))].sort(), [filteredForCategories]);

  const filteredForSubCategories = useMemo(() => {
    return filteredForCategories.filter(p => filters.category === "all" || p.category === filters.category);
  }, [filteredForCategories, filters.category]);

  const subCategories = useMemo(() => [...new Set(filteredForSubCategories.map((p) => p.sub_category).filter(Boolean))].sort(), [filteredForSubCategories]);

  const variantAttrMap = useMemo(() => {
    const map: Record<string, Set<string>> = {};
    const add = (k: string, v: unknown) => { const s = String(v ?? "").trim(); if (s && s !== "undefined" && s !== "null") { if (!map[k]) map[k] = new Set(); map[k].add(s); } };
    
    // Variant attributes should only show values available in the currently filtered set (cascading)
    filteredForSubCategories.forEach((p) => {
      (p.variants || []).forEach((v: any) => {
        const a = v.attributes || v.variant_attributes || {};
        if (a && typeof a === "object") {
          Object.entries(a).forEach(([k, val]) => {
            if (['show_to_customer', 'is_mandatory'].includes(k)) return;
            add(k, val);
          });
        }
      });
      if (p.batch_attributes) Object.entries(p.batch_attributes).forEach(([k, v]) => add(k, v));
      if (p.image_attributes) Object.entries(p.image_attributes).forEach(([k, v]) => add(k, v));
    });
    return map;
  }, [filteredForSubCategories]);

  // Main Filtered Products List
  const filteredProducts = useMemo(() => {
    return filteredForSubCategories.filter((p) => {
      if (filters.sub_category !== "all" && p.sub_category !== filters.sub_category) return false;
      
      const matchAttrs = Object.entries(variantAttrFilters).every(([k, v]) => {
        if (!v || v === "all") return true;
        return (p.variants || []).some((vr) => {
          const a = vr.attributes || {};
          return String(a[k] ?? "") === v;
        });
      });
      return matchAttrs;
    });
  }, [filteredForSubCategories, filters.sub_category, variantAttrFilters]);

  // Stats helpers
  const getStats = (p: Product) => {
    const variants = p.variants || [];
    const totalAvailable = variants.reduce((a, v) => a + ((v.pieces || 0) - (v.hold || 0)), 0);
    const totalSold = variants.reduce((a, v) => a + (v.sold || 0), 0);
    const totalHold = variants.reduce((a, v) => a + (v.hold || 0), 0);
    const totalRevenue = variants.reduce((a, v) => a + v.price * (v.sold || 0), 0);
    const daysInMarket = differenceInDays(new Date(), new Date(p.created_at));
    return { totalAvailable, totalSold, totalHold, totalRevenue, daysInMarket };
  };

  // Sort
  const sortedProducts = useMemo(() => {
    const arr = [...filteredProducts];
    arr.sort((a, b) => {
      const sa = getStats(a), sb = getStats(b);
      let va: number | string, vb: number | string;
      switch (sortKey) {
        case "name": va = a.name.toLowerCase(); vb = b.name.toLowerCase(); break;
        case "totalAvailable": va = sa.totalAvailable; vb = sb.totalAvailable; break;
        case "totalSold": va = sa.totalSold; vb = sb.totalSold; break;
        case "totalRevenue": va = sa.totalRevenue; vb = sb.totalRevenue; break;
        case "daysInMarket": va = sa.daysInMarket; vb = sb.daysInMarket; break;
        case "created_at": va = new Date(a.created_at).getTime(); vb = new Date(b.created_at).getTime(); break;
        case "department": va = (a.department || "").toLowerCase(); vb = (b.department || "").toLowerCase(); break;
        default: va = 0; vb = 0;
      }
      if (va < vb) return sortDir === "asc" ? -1 : 1;
      if (va > vb) return sortDir === "asc" ? 1 : -1;
      return 0;
    });
    return arr;
  }, [filteredProducts, sortKey, sortDir]);

  // Aggregated summary for filtered products
  const summary = useMemo(() => {
    let remaining = 0, sold = 0, revenue = 0, profit = 0, held = 0;
    filteredProducts.forEach((p) => {
      (p.variants || []).forEach((v) => {
        remaining += (v.pieces || 0) - (v.hold || 0);
        const qtySold = v.sold || 0;
        sold += qtySold;
        revenue += v.price * qtySold;
        const costPrice = Number(v.attributes?.['Cost Price']) || 0;
        profit += (v.price - costPrice) * qtySold;
        held += v.hold || 0;
      });
    });
    return { remaining, sold, revenue, profit, held, currency: companyCurrency };
  }, [filteredProducts, companyCurrency]);

  const toggleSort = (key: SortKey) => {
    if (sortKey === key) setSortDir((d) => (d === "asc" ? "desc" : "asc"));
    else { setSortKey(key); setSortDir("asc"); }
  };

  const handleHoldConfirm = async (variantId: string, holdCount: number) => {
    const res = await fetch("/api/variants/hold", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ variantId, holdCount }),
    });
    if (!res.ok) throw new Error("Failed");
    setProducts((prev) =>
      prev.map((p) => ({
        ...p,
        variants: p.variants.map((v) => (v.id === variantId ? { ...v, hold: holdCount } : v)),
      }))
    );
  };

  const SortHeader = ({ label, sk, align }: { label: string; sk: SortKey; align?: string }) => (
    <th
      className={`px-3 py-3 text-xs font-semibold uppercase tracking-wider text-zinc-500 ${align || "text-left"}`}
      style={{ cursor: "pointer", userSelect: "none" }}
      onClick={() => toggleSort(sk)}
    >
      <span className={`inv-sort-header ${sortKey === sk ? "active" : ""}`}>
        {label}
        <ArrowUpDown className={`inv-sort-icon ${sortKey === sk && sortDir === "desc" ? "desc" : ""}`} />
      </span>
    </th>
  );

  return (
    <div className="inv-container">
      {/* Header */}
      <div className="inv-header-section">
        <div>
          <h1 className="inv-title">Inventory Management</h1>
          <p className="inv-subtitle">
            Track products, variants, holds, and sales performance
          </p>
        </div>
        <div className="inv-search-wrapper">
          <Search />
          <input className="inv-search-input" placeholder="Search products..." value={search} onChange={(e) => setSearch(e.target.value)} />
        </div>
      </div>

      {/* Summary */}
      <SummaryCards totalRemaining={summary.remaining} totalSold={summary.sold} totalRevenue={summary.revenue} totalProfit={summary.profit} totalHeld={summary.held} currency={summary.currency} />

      {/* Filters */}
      <FilterBar
        departments={departments} subDepartments={subDepartments} categories={categories} subCategories={subCategories}
        variantAttrMap={variantAttrMap} filters={filters} setFilters={setFilters}
        variantAttrFilters={variantAttrFilters} setVariantAttrFilters={setVariantAttrFilters}
        dateRange={dateRange} setDateRange={setDateRange}
      />

      {/* Table */}
      <div className="inv-table-card w-full max-w-full overflow-hidden">
        <div className="inv-table-wrapper w-full overflow-x-auto">
          <table className="w-full border-collapse">
            <thead className="inv-thead">
              <tr className="inv-header-row">
                <th className="w-10 p-2 md:p-3" />
                <th className="w-14 p-2 md:p-3 inv-header-text">Img</th>
                <SortHeader label="Product" sk="name" />
                <SortHeader label="Hierarchy" sk="department" align="text-center" />
                <SortHeader label="Available" sk="totalAvailable" align="text-center" />
                <SortHeader label="Sold" sk="totalSold" align="text-center" />
                <SortHeader label="Revenue" sk="totalRevenue" align="text-center" />
                <SortHeader label="Days" sk="daysInMarket" align="text-center" />
                <SortHeader label="Uploaded" sk="created_at" align="text-right" />
              </tr>
            </thead>
            <tbody>
              {loading ? (
                Array.from({ length: 5 }).map((_, i) => (
                  <tr key={i} className="border-b border-zinc-800/20">
                    {Array.from({ length: 9 }).map((_, j) => (
                      <td key={j} className="p-3 md:p-4"><div className="inv-skeleton h-4" style={{ width: j === 0 ? 20 : "80%" }} /></td>
                    ))}
                  </tr>
                ))
              ) : sortedProducts.length === 0 ? (
                <tr><td colSpan={9}><div className="inv-empty-state"><Package /><p>No products match your filters</p></div></td></tr>
              ) : (
                sortedProducts.map((product) => {
                  const isOpen = expanded.has(product.id);
                  const stats = getStats(product);
                  const showAll = showAllVariants.has(product.id);
                  const visibleVariants = showAll ? product.variants : product.variants.slice(0, VARIANTS_PREVIEW);
                  const hasMore = product.variants.length > VARIANTS_PREVIEW;
                  const currency = companyCurrency;

                  return (
                    <React.Fragment key={product.id}>
                      <tr className="inv-product-row border-b border-zinc-800/20" onClick={() => toggleExpand(product.id)}>
                        <td className="p-2 md:p-3">
                          <button className={`inv-expand-btn ${isOpen ? "open" : ""}`}>
                            <ChevronRight className="w-3.5 h-3.5" />
                          </button>
                        </td>
                        <td className="p-2 md:p-3">
                          <img className="inv-product-img" src={product.image_url} alt={product.name} />
                        </td>
                        <td className="p-2 md:p-3">
                          <div className="inv-product-name">{product.name || "Unnamed Product"}</div>
                          <div className="inv-product-id">{(product.id || "").slice(0, 12)}...</div>
                        </td>
                        <td className="inv-cell-center p-2 md:p-3">
                          <div className="inv-badge-container">
                            {product.department && <span className="inv-hierarchy-badge inv-hierarchy-dept">{product.department}</span>}
                            {product.category && <span className="inv-hierarchy-badge inv-hierarchy-cat">{product.category}</span>}
                          </div>
                        </td>
                        <td className="text-center p-2 md:p-3">
                          <span className={`inv-stock-badge ${stats.totalAvailable > 5 ? "in-stock" : stats.totalAvailable > 0 ? "low-stock" : "out-of-stock"}`}>
                            {stats.totalAvailable}
                          </span>
                          {stats.totalHold > 0 && (
                            <span className="inv-hold-badge ml-1 text-[0.65rem]">
                              <PauseCircle className="w-3 h-3" />{stats.totalHold}
                            </span>
                          )}
                        </td>
                        <td className="text-center text-emerald-400 font-semibold p-2 md:p-3">
                          {stats.totalSold}
                        </td>
                        <td className="text-center p-2 md:p-3">
                          <span className="inv-total-revenue">{currency}{stats.totalRevenue.toFixed(2)}</span>
                        </td>
                        <td className="text-center text-zinc-400 text-xs p-2 md:p-3">
                          {stats.daysInMarket}d
                        </td>
                        <td className="text-right text-zinc-500 text-xs p-2 md:p-3">
                          {format(new Date(product.created_at), "MMM d, yyyy")}
                        </td>
                      </tr>

                      {isOpen && (
                        <tr><td colSpan={9} className="inv-variants-panel p-0">
                          <div className="inv-variants-inner">
                            <div className="inv-variants-header">
                              <span className="inv-variants-title">Variants ({product.variants.length})</span>
                            </div>

                            <div className="inv-variant-row inv-variant-row-header">
                              <span>Details</span><span className="text-center">Price</span>
                              <span className="text-center">Available</span><span className="text-center">Hold</span>
                              <span className="text-center">Sold</span><span className="text-right">Revenue</span><span className="text-right text-emerald-500">Profit</span>
                              <span className="text-center">Actions</span>
                            </div>

                            {visibleVariants.map((v) => (
                              <div key={v.id} className="inv-variant-row">
                                <div className="flex gap-1.5 flex-wrap">
                                  {v.attributes && Object.entries(v.attributes)
                                    .filter(([k, val]) => {
                                      if (['_visible_keys', 'show_to_customer', 'is_mandatory'].includes(k)) return false;
                                      return val !== null && val !== undefined && String(val).trim() !== "";
                                    })
                                    .map(([k, val]) => (
                                     <span key={k} className="inv-attr-chip"><span className="inv-attr-key">{k}:</span><span className="inv-attr-val">{val}</span></span>
                                   ))}
                                 </div>
                                <span className="text-center text-zinc-300">{currency}{v.price.toFixed(2)}</span>
                                <span className="text-center">
                                  <span className={`inv-stock-badge ${(v.pieces - (v.hold || 0)) > 5 ? "in-stock" : (v.pieces - (v.hold || 0)) > 0 ? "low-stock" : "out-of-stock"}`}>
                                    {v.pieces - (v.hold || 0)}
                                  </span>
                                </span>
                                <span className="text-center">
                                  {(v.hold || 0) > 0 ? <span className="inv-hold-badge"><PauseCircle className="w-3 h-3" />{v.hold}</span> : <span className="text-zinc-600">0</span>}
                                </span>
                                <span className="text-center text-emerald-400 font-semibold">{v.sold || 0}</span>
                                <span className="text-right font-bold text-white">{currency}{(v.price * (v.sold || 0)).toFixed(2)}</span>
                                <span className="text-right font-bold text-emerald-500">{currency}{((v.price - (Number(v.attributes?.['Cost Price']) || 0)) * (v.sold || 0)).toFixed(2)}</span>
                                  <div className="inv-hold-actions flex justify-center w-full mt-2 md:mt-0">
                                    <button className="inv-hold-btn hold" onClick={(e) => { e.stopPropagation(); setHoldModal(v); }} disabled={v.pieces === 0}>
                                      <PauseCircle className="w-3 h-3" />Hold
                                    </button>
                                    {(v.hold || 0) > 0 && (
                                      <button className="inv-hold-btn release" onClick={(e) => { e.stopPropagation(); handleHoldConfirm(v.id, 0); }}>
                                        Release
                                      </button>
                                    )}
                                  </div>
                              </div>
                            ))}

                            {hasMore && (
                              <button className="inv-see-more-btn" onClick={() => toggleShowAll(product.id)}>
                                {showAll ? "Show Less" : `See ${product.variants.length - VARIANTS_PREVIEW} More Variants`}
                                <ChevronRight className={`w-3 h-3 ${showAll ? "rotate-90" : ""}`} style={{ transition: "transform 0.2s" }} />
                              </button>
                            )}
                          </div>
                        </td></tr>
                      )}
                    </React.Fragment>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Hold Modal */}
      {holdModal && <HoldModal variant={holdModal} onClose={() => setHoldModal(null)} onConfirm={handleHoldConfirm} />}
    </div>
  );
}
