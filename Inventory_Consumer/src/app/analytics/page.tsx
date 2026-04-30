"use client";

import { useState, useEffect, useMemo } from "react";
import { supabase } from "@/lib/supabase";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { format, subDays, startOfDay, parseISO, isAfter } from "date-fns";
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, AreaChart, Area, CartesianGrid } from "recharts";
import { TrendingUp, Package, Users, DollarSign, Activity, PieChart, Zap, Filter } from "lucide-react";

export default function AnalyticsPage() {
  const [loading, setLoading] = useState(true);
  const [companyId, setCompanyId] = useState<string>("");
  const [rawOrders, setRawOrders] = useState<any[]>([]);
  const [activeCurrencyTab, setActiveCurrencyTab] = useState<"USD" | "INR" | "">("");
  const [dateRange, setDateRange] = useState<"7" | "30" | "90" | "ALL">("30");
  const [sourceFilter, setSourceFilter] = useState<"ALL" | "DIRECT" | "PARTNER">("ALL");
  const [exchangeRates, setExchangeRates] = useState<any[]>([]);

  const fetchData = async () => {
    setLoading(true);
    try {
      const { data: { user } } = await supabase.auth.getUser();
      const DEV_COMPANY_ID = 'e82085ee-ec06-4b22-9025-38fca8be50db';
      let cId = DEV_COMPANY_ID;
      
      if (user) {
        const { data: comp } = await supabase.from('company').select('id').eq('auth_user_id', user.id).single();
        if (comp) cId = comp.id;
      }
      setCompanyId(cId);

      const { data: rates } = await supabase.from('exchange_rates').select('*');
      setExchangeRates(rates || []);

      const { data: ordersData, error: ordersError } = await supabase
        .from('orders')
        .select('*')
        .or(`seller_id.eq.${cId},items.cs.[{"supplierId": "${cId}"}]`)
        .order('created_at', { ascending: true });

      if (ordersError) throw ordersError;
      setRawOrders(ordersData || []);
    } catch (error) {
      console.error(error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  // Unpack all orders into discrete transaction lines mapped to the current company's perspective
  const transactionLines = useMemo(() => {
    if (!companyId) return [];
    const lines: any[] = [];

    const convert = (amount: number, fromCode: string, toCode: string) => {
      const normalize = (c: string) => {
         const code = (c || 'INR').trim().toUpperCase();
         if (['INR', 'RS', '₹'].includes(code)) return 'INR';
         if (['USD', '$'].includes(code)) return 'USD';
         return code;
      };
      const f = normalize(fromCode);
      const t = normalize(toCode);
      if (f === t) return amount;
      
      const fRate = exchangeRates.find(r => r.currency_code === f)?.rate_to_usd || (f === 'INR' ? 0.012 : 1);
      const tRate = exchangeRates.find(r => r.currency_code === t)?.rate_to_usd || (t === 'INR' ? 0.012 : 1);
      
      return (amount * fRate) / tRate;
    };

    rawOrders.forEach(order => {
      const items = order.items || [];
      items.forEach((item: any) => {
        const isSupplierForThisItem = item.supplierId === companyId;
        const isSellerForThisOrder = order.seller_id === companyId;

        // If the company is neither the supplier nor the seller for this specific line item, skip
        if (!isSupplierForThisItem && !isSellerForThisOrder) return;

        // Priority logic: If seller, use sold price/currency. If ONLY supplier, use base price/currency.
        const price = isSellerForThisOrder ? item.price : item.supplierBasePrice;
        const rawCurrency = isSellerForThisOrder ? item.currency : item.supplierCurrency;
        const currency = (rawCurrency === 'INR' || rawCurrency === '₹') ? 'INR' : 'USD';
        const source = isSellerForThisOrder ? 'direct' : 'partner';

        // Calculate Cost Price and Profit based on the viewer's currency context
        const rawCostPrice = Number(item.attributes?.['Cost Price']) || 0;
        
        let cost = 0;
        if (isSellerForThisOrder && !isSupplierForThisItem) {
           // Reselling partner stock: Seller's cost is the supplier's base price
           cost = convert(item.supplierBasePrice, item.supplierCurrency, currency);
        } else {
           // Direct or Supplier payout: Cost is the actual manufacturing/acquisition Cost Price
           cost = convert(rawCostPrice, item.supplierCurrency, currency);
        }

        const profit = (price - cost) * item.quantity;

        lines.push({
          orderId: order.id,
          date: new Date(order.created_at),
          productName: item.name,
          quantity: item.quantity,
          price: price,
          revenue: price * item.quantity,
          profit,
          currency,
          source,
        });
      });
    });
    return lines;
  }, [rawOrders, companyId, exchangeRates]);

  // Determine available currencies
  const hasUSD = useMemo(() => transactionLines.some(t => t.currency === 'USD'), [transactionLines]);
  const hasINR = useMemo(() => transactionLines.some(t => t.currency === 'INR'), [transactionLines]);

  useEffect(() => {
    if (!activeCurrencyTab) {
      if (hasUSD) setActiveCurrencyTab("USD");
      else if (hasINR) setActiveCurrencyTab("INR");
    } else if (activeCurrencyTab === "USD" && !hasUSD && hasINR) {
      setActiveCurrencyTab("INR");
    } else if (activeCurrencyTab === "INR" && !hasINR && hasUSD) {
      setActiveCurrencyTab("USD");
    }
  }, [hasUSD, hasINR, activeCurrencyTab]);

  // Filter lines by active currency, date range, and source
  const filteredLines = useMemo(() => {
    let lines = transactionLines.filter(t => t.currency === activeCurrencyTab);

    if (sourceFilter === 'DIRECT') lines = lines.filter(t => t.source === 'direct');
    if (sourceFilter === 'PARTNER') lines = lines.filter(t => t.source === 'partner');

    if (dateRange !== 'ALL') {
      const days = parseInt(dateRange, 10);
      const cutoff = startOfDay(subDays(new Date(), days));
      lines = lines.filter(t => isAfter(t.date, cutoff));
    }

    return lines;
  }, [transactionLines, activeCurrencyTab, sourceFilter, dateRange]);

  // Calculate KPIs
  const kpis = useMemo(() => {
    let totalRevenue = 0;
    let totalProfit = 0;
    let unitsSold = 0;
    const uniqueOrders = new Set();
    let directRevenue = 0;
    let partnerRevenue = 0;

    filteredLines.forEach(line => {
      totalRevenue += line.revenue;
      totalProfit += line.profit;
      unitsSold += line.quantity;
      uniqueOrders.add(line.orderId);
      if (line.source === 'direct') directRevenue += line.revenue;
      else partnerRevenue += line.revenue;
    });

    return {
      totalRevenue,
      totalProfit,
      unitsSold,
      totalOrders: uniqueOrders.size,
      aov: uniqueOrders.size > 0 ? totalRevenue / uniqueOrders.size : 0,
      directRevenue,
      partnerRevenue,
    };
  }, [filteredLines]);

  // Daily Chart Data
  const chartData = useMemo(() => {
    if (filteredLines.length === 0) return [];
    
    const days: Record<string, { date: string, direct: number, partner: number, total: number }> = {};
    
    const daysToGenerate = dateRange === 'ALL' ? 90 : parseInt(dateRange, 10);
    
    for (let i = daysToGenerate - 1; i >= 0; i--) {
      const d = format(subDays(new Date(), i), 'MMM dd');
      days[d] = { date: d, direct: 0, partner: 0, total: 0 };
    }

    const cutoff = startOfDay(subDays(new Date(), daysToGenerate));

    filteredLines.forEach(line => {
      if (isAfter(line.date, cutoff)) {
        const d = format(line.date, 'MMM dd');
        if (days[d]) {
          if (line.source === 'direct') days[d].direct += line.revenue;
          else days[d].partner += line.revenue;
          days[d].total += line.revenue;
        }
      }
    });

    return Object.values(days);
  }, [filteredLines, dateRange]);

  // Top Products Data
  const topProducts = useMemo(() => {
    const products: Record<string, { name: string, quantity: number, revenue: number }> = {};
    filteredLines.forEach(line => {
      if (!products[line.productName]) {
        products[line.productName] = { name: line.productName, quantity: 0, revenue: 0 };
      }
      products[line.productName].quantity += line.quantity;
      products[line.productName].revenue += line.revenue;
    });

    return Object.values(products).sort((a, b) => b.revenue - a.revenue).slice(0, 5);
  }, [filteredLines]);

  const currencySymbol = activeCurrencyTab === 'INR' ? '₹' : '$';

  if (loading) {
    return <div className="p-20 text-center uppercase tracking-widest text-xs text-zinc-500 animate-pulse">Computing Analytics...</div>;
  }

  return (
    <div className="p-4 md:p-8 space-y-8 max-w-[1600px] mx-auto min-h-screen bg-zinc-950 text-white">
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
        <div className="space-y-1">
          <h1 className="text-2xl md:text-3xl font-black tracking-tight uppercase flex items-center gap-3">
            <Activity className="w-8 h-8 text-indigo-500" />
            Business Intelligence
          </h1>
          <p className="text-xs md:text-sm text-zinc-500">Real-time performance metrics and network insights.</p>
        </div>

        <div className="flex flex-wrap items-center gap-3 w-full md:w-auto">
          <div className="flex items-center bg-zinc-900 border border-zinc-800 rounded-lg p-1 h-10">
            <Filter className="w-4 h-4 text-zinc-500 mx-2 shrink-0" />
            <Select value={dateRange} onValueChange={(v: any) => setDateRange(v)}>
              <SelectTrigger className="bg-transparent border-none text-xs font-bold uppercase tracking-wider text-white h-7 focus:ring-0 shadow-none w-32">
                <SelectValue />
              </SelectTrigger>
              <SelectContent className="bg-zinc-900 border-zinc-800 text-white">
                <SelectItem value="7">Last 7 Days</SelectItem>
                <SelectItem value="30">Last 30 Days</SelectItem>
                <SelectItem value="90">Last 90 Days</SelectItem>
                <SelectItem value="ALL">All Time</SelectItem>
              </SelectContent>
            </Select>

            <div className="w-px h-4 bg-zinc-800 mx-1"></div>

            <Select value={sourceFilter} onValueChange={(v: "ALL" | "DIRECT" | "PARTNER") => setSourceFilter(v)}>
              <SelectTrigger className="bg-transparent border-none text-xs font-bold uppercase tracking-wider text-white h-7 focus:ring-0 shadow-none w-36">
                <SelectValue />
              </SelectTrigger>
              <SelectContent className="bg-zinc-900 border-zinc-800 text-white">
                <SelectItem value="ALL">All Channels</SelectItem>
                <SelectItem value="DIRECT">Direct Only</SelectItem>
                <SelectItem value="PARTNER">Partners Only</SelectItem>
              </SelectContent>
            </Select>
          </div>

          {(hasUSD || hasINR) && (
            <div className="flex bg-zinc-900 p-1 rounded-xl border border-zinc-800 h-10 items-center">
              {hasUSD && (
                <button 
                  onClick={() => setActiveCurrencyTab("USD")} 
                  className={`px-4 py-1.5 text-[10px] font-bold uppercase tracking-widest rounded-lg transition-all ${activeCurrencyTab === "USD" ? "bg-zinc-800 text-white shadow-sm" : "text-zinc-500 hover:text-zinc-300"}`}
                >
                  USD
                </button>
              )}
              {hasINR && (
                <button 
                  onClick={() => setActiveCurrencyTab("INR")} 
                  className={`px-4 py-1.5 text-[10px] font-bold uppercase tracking-widest rounded-lg transition-all ${activeCurrencyTab === "INR" ? "bg-zinc-800 text-white shadow-sm" : "text-zinc-500 hover:text-zinc-300"}`}
                >
                  INR
                </button>
              )}
            </div>
          )}
        </div>
      </div>

      {filteredLines.length === 0 ? (
        <div className="p-20 border-2 border-dashed border-zinc-900 rounded-3xl text-center">
          <PieChart className="w-12 h-12 text-zinc-800 mx-auto mb-4" />
          <p className="text-xs text-zinc-500 font-bold uppercase tracking-widest">No transaction data available for this criteria</p>
        </div>
      ) : (
        <div className="space-y-8 animate-in fade-in duration-500">
          
          {/* KPI Grid */}
          <div className="grid grid-cols-2 md:grid-cols-5 gap-4 md:gap-6">
            <Card className="bg-zinc-900/50 border-zinc-800/60 shadow-xl relative overflow-hidden group">
              <div className="absolute top-0 right-0 p-4 opacity-5 group-hover:opacity-10 transition-opacity"><DollarSign className="w-20 h-20" /></div>
              <CardContent className="p-6">
                <p className="text-[10px] text-zinc-500 font-black uppercase tracking-widest mb-2">Total Value</p>
                <p className="text-3xl md:text-4xl font-black italic tracking-tighter text-white">{currencySymbol}{kpis.totalRevenue.toLocaleString(undefined, {minimumFractionDigits: 2, maximumFractionDigits: 2})}</p>
              </CardContent>
            </Card>

            <Card className="bg-emerald-900/10 border-emerald-500/20 shadow-xl relative overflow-hidden group">
              <div className="absolute top-0 right-0 p-4 opacity-5 group-hover:opacity-10 transition-opacity"><DollarSign className="w-20 h-20 text-emerald-500" /></div>
              <CardContent className="p-6">
                <p className="text-[10px] text-emerald-500/70 font-black uppercase tracking-widest mb-2">Total Profit</p>
                <p className="text-3xl md:text-4xl font-black italic tracking-tighter text-emerald-400">{currencySymbol}{kpis.totalProfit.toLocaleString(undefined, {minimumFractionDigits: 2, maximumFractionDigits: 2})}</p>
              </CardContent>
            </Card>

            <Card className="bg-zinc-900/50 border-zinc-800/60 shadow-xl relative overflow-hidden group">
              <div className="absolute top-0 right-0 p-4 opacity-5 group-hover:opacity-10 transition-opacity"><Package className="w-20 h-20" /></div>
              <CardContent className="p-6">
                <p className="text-[10px] text-zinc-500 font-black uppercase tracking-widest mb-2">Units Moved</p>
                <p className="text-3xl md:text-4xl font-black italic tracking-tighter text-white">{kpis.unitsSold.toLocaleString()}</p>
              </CardContent>
            </Card>

            <Card className="bg-zinc-900/50 border-zinc-800/60 shadow-xl relative overflow-hidden group">
              <div className="absolute top-0 right-0 p-4 opacity-5 group-hover:opacity-10 transition-opacity"><Users className="w-20 h-20" /></div>
              <CardContent className="p-6">
                <p className="text-[10px] text-zinc-500 font-black uppercase tracking-widest mb-2">Unique Orders</p>
                <p className="text-3xl md:text-4xl font-black italic tracking-tighter text-white">{kpis.totalOrders.toLocaleString()}</p>
              </CardContent>
            </Card>

            <Card className="bg-zinc-900/50 border-zinc-800/60 shadow-xl relative overflow-hidden group">
              <div className="absolute top-0 right-0 p-4 opacity-5 group-hover:opacity-10 transition-opacity"><TrendingUp className="w-20 h-20" /></div>
              <CardContent className="p-6">
                <p className="text-[10px] text-zinc-500 font-black uppercase tracking-widest mb-2">Avg. Order Value</p>
                <p className="text-3xl md:text-4xl font-black italic tracking-tighter text-white">{currencySymbol}{kpis.aov.toLocaleString(undefined, {minimumFractionDigits: 2, maximumFractionDigits: 2})}</p>
              </CardContent>
            </Card>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 md:gap-8">
            
            {/* Revenue Trend Chart */}
            <Card className="lg:col-span-2 bg-zinc-900/30 border-zinc-800/50 shadow-xl">
              <CardHeader className="border-b border-zinc-800/50 pb-6">
                <CardTitle className="text-sm uppercase tracking-widest font-black text-zinc-300">Revenue Velocity ({dateRange === 'ALL' ? '90 Days' : `${dateRange} Days`})</CardTitle>
                <CardDescription className="text-[10px] uppercase font-bold text-zinc-600">Daily performance split by channel</CardDescription>
              </CardHeader>
              <CardContent className="p-6 pt-8 h-[350px]">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={chartData} margin={{ top: 0, right: 0, left: -20, bottom: 0 }}>
                    <defs>
                      <linearGradient id="colorDirect" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#6366f1" stopOpacity={0.3}/>
                        <stop offset="95%" stopColor="#6366f1" stopOpacity={0}/>
                      </linearGradient>
                      <linearGradient id="colorPartner" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#10b981" stopOpacity={0.3}/>
                        <stop offset="95%" stopColor="#10b981" stopOpacity={0}/>
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" stroke="#27272a" vertical={false} />
                    <XAxis 
                      dataKey="date" 
                      stroke="#52525b" 
                      fontSize={10} 
                      tickLine={false} 
                      axisLine={false} 
                      dy={10}
                    />
                    <YAxis 
                      stroke="#52525b" 
                      fontSize={10} 
                      tickLine={false} 
                      axisLine={false}
                      tickFormatter={(value) => `${currencySymbol}${value}`}
                    />
                    <Tooltip 
                      contentStyle={{ backgroundColor: '#18181b', borderColor: '#27272a', borderRadius: '12px', fontSize: '12px', fontWeight: 'bold' }}
                      itemStyle={{ color: '#e4e4e7' }}
                      formatter={(value: number) => [`${currencySymbol}${value.toFixed(2)}`, 'Revenue']}
                    />
                    <Area type="monotone" dataKey="direct" name="Direct Storefront" stroke="#6366f1" strokeWidth={3} fillOpacity={1} fill="url(#colorDirect)" />
                    <Area type="monotone" dataKey="partner" name="Partner Resellers" stroke="#10b981" strokeWidth={3} fillOpacity={1} fill="url(#colorPartner)" />
                  </AreaChart>
                </ResponsiveContainer>
              </CardContent>
            </Card>

            {/* Network Split & Top Products */}
            <div className="space-y-6 md:space-y-8">
              
              <Card className="bg-zinc-900/30 border-zinc-800/50 shadow-xl">
                 <CardHeader className="border-b border-zinc-800/50 pb-4">
                  <CardTitle className="text-xs uppercase tracking-widest font-black text-zinc-300">Network Split</CardTitle>
                </CardHeader>
                <CardContent className="p-6 space-y-6">
                  <div className="space-y-2">
                    <div className="flex justify-between items-baseline">
                      <span className="text-[10px] font-bold uppercase tracking-widest text-indigo-400">Direct Storefront</span>
                      <span className="text-sm font-black">{currencySymbol}{kpis.directRevenue.toLocaleString(undefined, {minimumFractionDigits: 2})}</span>
                    </div>
                    <div className="w-full bg-zinc-800 h-2 rounded-full overflow-hidden">
                      <div className="bg-indigo-500 h-full rounded-full" style={{ width: `${kpis.totalRevenue > 0 ? (kpis.directRevenue / kpis.totalRevenue) * 100 : 0}%` }} />
                    </div>
                  </div>
                  <div className="space-y-2">
                    <div className="flex justify-between items-baseline">
                      <span className="text-[10px] font-bold uppercase tracking-widest text-emerald-400">Partner Resellers</span>
                      <span className="text-sm font-black">{currencySymbol}{kpis.partnerRevenue.toLocaleString(undefined, {minimumFractionDigits: 2})}</span>
                    </div>
                    <div className="w-full bg-zinc-800 h-2 rounded-full overflow-hidden">
                      <div className="bg-emerald-500 h-full rounded-full" style={{ width: `${kpis.totalRevenue > 0 ? (kpis.partnerRevenue / kpis.totalRevenue) * 100 : 0}%` }} />
                    </div>
                  </div>
                </CardContent>
              </Card>

              <Card className="bg-zinc-900/30 border-zinc-800/50 shadow-xl">
                 <CardHeader className="border-b border-zinc-800/50 pb-4">
                  <CardTitle className="text-xs uppercase tracking-widest font-black text-zinc-300">Top Movers</CardTitle>
                </CardHeader>
                <CardContent className="p-0">
                  {topProducts.length === 0 ? (
                    <div className="p-6 text-center text-xs text-zinc-500">No product data</div>
                  ) : (
                    <div className="divide-y divide-zinc-800/50">
                      {topProducts.map((p, idx) => (
                        <div key={idx} className="p-4 flex items-center justify-between hover:bg-zinc-800/20 transition-colors">
                          <div className="flex items-center gap-3">
                            <div className="w-6 h-6 rounded bg-zinc-800 flex items-center justify-center text-[10px] font-black text-zinc-500">
                              {idx + 1}
                            </div>
                            <div className="flex flex-col">
                              <span className="text-xs font-bold text-zinc-200 line-clamp-1">{p.name}</span>
                              <span className="text-[9px] font-bold uppercase tracking-widest text-zinc-500">{p.quantity} units sold</span>
                            </div>
                          </div>
                          <span className="text-xs font-black text-white">{currencySymbol}{p.revenue.toLocaleString(undefined, {minimumFractionDigits: 2})}</span>
                        </div>
                      ))}
                    </div>
                  )}
                </CardContent>
              </Card>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
