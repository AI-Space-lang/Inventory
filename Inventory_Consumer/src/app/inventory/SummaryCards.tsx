"use client";
import React from "react";
import { Package, TrendingUp, ShoppingCart, PauseCircle, DollarSign } from "lucide-react";

interface Props {
  totalRemaining: number;
  totalSold: number;
  totalRevenue: number;
  totalProfit: number;
  totalHeld: number;
  currency: string;
}

export default function SummaryCards({ totalRemaining, totalSold, totalRevenue, totalProfit, totalHeld, currency }: Props) {
  const cards = [
    { label: "Items Remaining", value: totalRemaining.toLocaleString(), accent: "indigo", icon: <Package className="w-4 h-4" /> },
    { label: "Items Sold", value: totalSold.toLocaleString(), accent: "emerald", icon: <ShoppingCart className="w-4 h-4" /> },
    { label: "Total Revenue", value: `${currency}${totalRevenue.toLocaleString(undefined, { minimumFractionDigits: 2 })}`, accent: "amber", icon: <TrendingUp className="w-4 h-4" /> },
    { label: "Total Profit", value: `${currency}${totalProfit.toLocaleString(undefined, { minimumFractionDigits: 2 })}`, accent: "emerald", icon: <DollarSign className="w-4 h-4" /> },
    { label: "Items On Hold", value: totalHeld.toLocaleString(), accent: "rose", icon: <PauseCircle className="w-4 h-4" /> },
  ];

  return (
    <div className="grid grid-cols-2 md:grid-cols-5 gap-3 md:gap-4 mb-6 md:mb-8">
      {cards.map((c, i) => (
        <div key={i} className="inv-summary-card">
          <div className="inv-summary-icon" data-accent={c.accent}>{c.icon}</div>
          <div className="inv-summary-label">{c.label}</div>
          <div className="inv-summary-value">{c.value}</div>
        </div>
      ))}
    </div>
  );
}
