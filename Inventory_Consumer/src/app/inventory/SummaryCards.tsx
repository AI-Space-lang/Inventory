"use client";
import React from "react";
import { Package, TrendingUp, ShoppingCart, PauseCircle } from "lucide-react";

interface Props {
  totalRemaining: number;
  totalSold: number;
  totalRevenue: number;
  totalHeld: number;
  currency: string;
}

export default function SummaryCards({ totalRemaining, totalSold, totalRevenue, totalHeld, currency }: Props) {
  const cards = [
    { label: "Items Remaining", value: totalRemaining.toLocaleString(), accent: "indigo", icon: <Package className="w-4 h-4" /> },
    { label: "Items Sold", value: totalSold.toLocaleString(), accent: "emerald", icon: <ShoppingCart className="w-4 h-4" /> },
    { label: "Total Revenue", value: `${currency}${totalRevenue.toLocaleString(undefined, { minimumFractionDigits: 2 })}`, accent: "amber", icon: <TrendingUp className="w-4 h-4" /> },
    { label: "Items On Hold", value: totalHeld.toLocaleString(), accent: "rose", icon: <PauseCircle className="w-4 h-4" /> },
  ];

  return (
    <div className="inv-summary-grid">
      {cards.map((c) => (
        <div key={c.label} className="inv-summary-card" data-accent={c.accent}>
          <div className="inv-summary-icon" data-accent={c.accent}>{c.icon}</div>
          <div className="inv-summary-label">{c.label}</div>
          <div className="inv-summary-value">{c.value}</div>
        </div>
      ))}
    </div>
  );
}
