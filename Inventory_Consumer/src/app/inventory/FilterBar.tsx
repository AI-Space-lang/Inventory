"use client";
import React from "react";
import { X, Calendar } from "lucide-react";

interface FilterBarProps {
  departments: string[];
  subDepartments: string[];
  categories: string[];
  subCategories: string[];
  variantAttrMap: Record<string, Set<string>>;
  filters: { department: string; sub_department: string; category: string; sub_category: string };
  setFilters: React.Dispatch<React.SetStateAction<FilterBarProps["filters"]>>;
  variantAttrFilters: Record<string, string>;
  setVariantAttrFilters: React.Dispatch<React.SetStateAction<Record<string, string>>>;
  dateRange: { from: string; to: string };
  setDateRange: React.Dispatch<React.SetStateAction<{ from: string; to: string }>>;
}

export default function FilterBar(props: FilterBarProps) {
  const { departments, subDepartments, categories, subCategories, variantAttrMap, filters, setFilters, variantAttrFilters, setVariantAttrFilters, dateRange, setDateRange } = props;
  const variantKeys = Object.keys(variantAttrMap);

  const activeChips: { label: string; onRemove: () => void }[] = [];
  if (filters.department !== "all") activeChips.push({ label: `Dept: ${filters.department}`, onRemove: () => setFilters((p) => ({ ...p, department: "all" })) });
  if (filters.sub_department !== "all") activeChips.push({ label: `Sub-Dept: ${filters.sub_department}`, onRemove: () => setFilters((p) => ({ ...p, sub_department: "all" })) });
  if (filters.category !== "all") activeChips.push({ label: `Cat: ${filters.category}`, onRemove: () => setFilters((p) => ({ ...p, category: "all" })) });
  if (filters.sub_category !== "all") activeChips.push({ label: `Sub-Cat: ${filters.sub_category}`, onRemove: () => setFilters((p) => ({ ...p, sub_category: "all" })) });
  if (dateRange.from) activeChips.push({ label: `From: ${dateRange.from}`, onRemove: () => setDateRange((p) => ({ ...p, from: "" })) });
  if (dateRange.to) activeChips.push({ label: `To: ${dateRange.to}`, onRemove: () => setDateRange((p) => ({ ...p, to: "" })) });
  Object.entries(variantAttrFilters).forEach(([k, v]) => {
    if (v && v !== "all") activeChips.push({ label: `${k}: ${v}`, onRemove: () => setVariantAttrFilters((p) => ({ ...p, [k]: "all" })) });
  });

  const resetAll = () => {
    setFilters({ department: "all", sub_department: "all", category: "all", sub_category: "all" });
    setDateRange({ from: "", to: "" });
    setVariantAttrFilters({});
  };

  return (
    <div>
      <div className="inv-filter-bar">
        {/* Hierarchy */}
        <Sel label="Department" value={filters.department} options={departments} onChange={(v) => setFilters((p) => ({ ...p, department: v }))} />
        <Sel label="Sub-Department" value={filters.sub_department} options={subDepartments} onChange={(v) => setFilters((p) => ({ ...p, sub_department: v }))} />
        <Sel label="Category" value={filters.category} options={categories} onChange={(v) => setFilters((p) => ({ ...p, category: v }))} />
        <Sel label="Sub-Category" value={filters.sub_category} options={subCategories} onChange={(v) => setFilters((p) => ({ ...p, sub_category: v }))} />

        <div className="inv-filter-divider" />

        {/* Date Range */}
        <div className="inv-filter-group">
          <span className="inv-filter-label"><Calendar className="inline w-3 h-3 mr-0.5" />Upload From</span>
          <input type="date" className="inv-filter-date" value={dateRange.from} onChange={(e) => setDateRange((p) => ({ ...p, from: e.target.value }))} />
        </div>
        <div className="inv-filter-group">
          <span className="inv-filter-label">Upload To</span>
          <input type="date" className="inv-filter-date" value={dateRange.to} onChange={(e) => setDateRange((p) => ({ ...p, to: e.target.value }))} />
        </div>

        {variantKeys.length > 0 && <div className="inv-filter-divider" />}

        {/* Variant Attributes */}
        {variantKeys.map((key) => (
          <Sel key={key} label={key} value={variantAttrFilters[key] || "all"} options={Array.from(variantAttrMap[key]).sort()} onChange={(v) => setVariantAttrFilters((p) => ({ ...p, [key]: v }))} />
        ))}

        {activeChips.length > 0 && (
          <>
            <div className="inv-filter-divider" />
            <button className="inv-filter-reset" onClick={resetAll}>Reset All</button>
          </>
        )}
      </div>

      {activeChips.length > 0 && (
        <div className="inv-active-filters" style={{ marginTop: "0.5rem" }}>
          {activeChips.map((c, i) => (
            <span key={i} className="inv-active-chip">
              {c.label}
              <button onClick={c.onRemove}><X className="w-3 h-3" /></button>
            </span>
          ))}
        </div>
      )}
    </div>
  );
}

function Sel({ label, value, options, onChange }: { label: string; value: string; options: string[]; onChange: (v: string) => void }) {
  return (
    <div className="inv-filter-group w-full sm:w-auto">
      <span className="inv-filter-label">{label}</span>
      <select className="inv-filter-select w-full sm:w-auto" value={value} onChange={(e) => onChange(e.target.value)}>
        <option value="all">All</option>
        {options.map((o) => <option key={o} value={o}>{o}</option>)}
      </select>
    </div>
  );
}
