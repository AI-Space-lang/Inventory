"use client";

import { useState, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { History, Calendar as CalendarIcon, Clock, Package, Loader2, ArrowLeft } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { ProductTile } from "./product-tile";
import { supabase } from "@/lib/supabase";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Calendar } from "@/components/ui/calendar";
import { format } from "date-fns";

interface HistoryViewProps {
  onClose: () => void;
}

interface DBUploadSession {
  id: string;
  created_at: string;
  global_tags: any;
  total_images: number;
}

export function HistoryView({ onClose }: HistoryViewProps) {
  const [history, setHistory] = useState<DBUploadSession[]>([]);
  const [filter, setFilter] = useState("all");
  const [dateRange, setDateRange] = useState<{ from: Date | undefined; to: Date | undefined }>({ from: undefined, to: undefined });
  const [selectedSession, setSelectedSession] = useState<DBUploadSession | null>(null);
  const [sessionProducts, setSessionProducts] = useState<any[]>([]);
  const [loadingDetails, setLoadingDetails] = useState(false);

  useEffect(() => {
    fetchHistory();
  }, []);

  const fetchHistory = async () => {
    try {
      const { data, error } = await supabase
        .from('upload_sessions')
        .select('*')
        .order('created_at', { ascending: false });
        
      if (error) throw error;
      setHistory(data || []);
    } catch (e) {
      console.error("Failed to fetch history", e);
    }
  };

  const handleSelectSession = async (session: DBUploadSession) => {
    setSelectedSession(session);
    setLoadingDetails(true);
    try {
      const { data, error } = await supabase
        .from('products')
        .select(`
          *,
          variants (*)
        `)
        .eq('upload_session_id', session.id);
        
      if (error) throw error;
      setSessionProducts(data || []);
    } catch (e) {
      console.error("Failed to fetch session details", e);
    } finally {
      setLoadingDetails(false);
    }
  };

  const filteredHistory = history.filter(session => {
    const sessionDate = new Date(session.created_at);
    
    if (filter === "custom") {
      if (dateRange.from && sessionDate < dateRange.from) return false;
      if (dateRange.to) {
        const toEndOfDay = new Date(dateRange.to);
        toEndOfDay.setHours(23, 59, 59, 999);
        if (sessionDate > toEndOfDay) return false;
      }
      return true;
    }

    if (filter === "all") return true;
    
    const days = parseInt(filter);
    const cutoffDate = new Date();
    cutoffDate.setDate(cutoffDate.getDate() - days);
    return sessionDate >= cutoffDate;
  });

  return (
    <div className="flex flex-col h-full bg-zinc-950 border border-zinc-800 rounded-xl overflow-hidden shadow-lg animate-in fade-in zoom-in-95 duration-200">
      <div className="p-6 pb-4 border-b border-zinc-800 flex justify-between items-center bg-zinc-900/50">
        <h2 className="text-2xl font-bold flex items-center">
          <Button variant="ghost" size="icon" onClick={onClose} className="mr-4 text-zinc-400 hover:text-white">
            <ArrowLeft className="w-5 h-5" />
          </Button>
          <History className="w-6 h-6 mr-3 text-indigo-400" /> 
          {selectedSession ? "Upload Details" : "Upload History"}
        </h2>
        
        {!selectedSession && (
          <div className="flex items-center gap-3">
            <Select value={filter} onValueChange={(val) => setFilter(val || "all")}>
              <SelectTrigger className="w-[180px] h-10 bg-zinc-900 border-zinc-700">
                <SelectValue placeholder="Filter by date" />
              </SelectTrigger>
              <SelectContent className="bg-zinc-900 border-zinc-700">
                <SelectItem value="all">All Time</SelectItem>
                <SelectItem value="7">Last 7 Days</SelectItem>
                <SelectItem value="30">Last 30 Days</SelectItem>
                <SelectItem value="60">Last 60 Days</SelectItem>
                <SelectItem value="custom">Custom Range</SelectItem>
              </SelectContent>
            </Select>

            {filter === "custom" && (
              <Popover>
                <PopoverTrigger>
                  <Button variant="outline" className="h-10 bg-zinc-900 border-zinc-700 text-left font-normal w-[240px] justify-start text-zinc-300">
                    <CalendarIcon className="mr-2 h-4 w-4 text-zinc-500" />
                    {dateRange.from ? (
                      dateRange.to ? (
                        <>
                          {format(dateRange.from, "LLL dd, y")} -{" "}
                          {format(dateRange.to, "LLL dd, y")}
                        </>
                      ) : (
                        format(dateRange.from, "LLL dd, y")
                      )
                    ) : (
                      <span>Pick a date range</span>
                    )}
                  </Button>
                </PopoverTrigger>
                <PopoverContent className="w-auto p-0 bg-zinc-950 border-zinc-800" align="end">
                  <Calendar
                    initialFocus
                    mode="range"
                    defaultMonth={dateRange.from}
                    selected={dateRange}
                    onSelect={(range: any) => setDateRange(range)}
                    numberOfMonths={2}
                    className="bg-zinc-950 text-zinc-100"
                  />
                </PopoverContent>
              </Popover>
            )}
          </div>
        )}
        
        {selectedSession && (
          <Button variant="outline" onClick={() => setSelectedSession(null)}>
            Back to List
          </Button>
        )}
      </div>

      <div className="flex-1 p-6 bg-zinc-950/50 overflow-y-auto">
        {!selectedSession ? (
          <div className="space-y-4 max-w-5xl mx-auto">
            {filteredHistory.length === 0 ? (
              <div className="text-center text-zinc-500 py-12 bg-zinc-900/30 rounded-lg border border-zinc-800/50">
                No upload history found for this period.
              </div>
            ) : (
              filteredHistory.map(session => (
                <div 
                  key={session.id} 
                  className="p-5 bg-zinc-900/80 border border-zinc-800 rounded-xl hover:border-zinc-600 hover:bg-zinc-900 cursor-pointer transition-all shadow-sm"
                  onClick={() => handleSelectSession(session)}
                >
                  <div className="flex justify-between items-start mb-4">
                    <div className="flex items-center text-zinc-300 font-medium">
                      <CalendarIcon className="w-4 h-4 mr-2 text-indigo-400" />
                      {new Date(session.created_at).toLocaleDateString()}
                      <Clock className="w-4 h-4 ml-6 mr-2 text-indigo-400" />
                      {new Date(session.created_at).toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'})}
                    </div>
                    <Badge variant="secondary" className="bg-indigo-900 text-indigo-200 px-3 py-1 text-sm">
                      <Package className="w-4 h-4 mr-2" /> {session.total_images} Items
                    </Badge>
                  </div>
                  
                  <div className="flex flex-wrap gap-2 mt-2">
                    <Badge variant="outline" className="text-zinc-400 border-zinc-700 bg-zinc-950 px-2 py-1">Dept: <span className="text-zinc-200 ml-1">{session.global_tags?.department || "None"}</span></Badge>
                    <Badge variant="outline" className="text-zinc-400 border-zinc-700 bg-zinc-950 px-2 py-1">Sub-Dept: <span className="text-zinc-200 ml-1">{session.global_tags?.subDepartment || "None"}</span></Badge>
                    <Badge variant="outline" className="text-zinc-400 border-zinc-700 bg-zinc-950 px-2 py-1">Cat: <span className="text-zinc-200 ml-1">{session.global_tags?.category || "None"}</span></Badge>
                    <Badge variant="outline" className="text-zinc-400 border-zinc-700 bg-zinc-950 px-2 py-1">Sub-Cat: <span className="text-zinc-200 ml-1">{session.global_tags?.subCategory || "None"}</span></Badge>
                  </div>
                </div>
              ))
            )}
          </div>
        ) : (
          <div className="space-y-6 opacity-80 pointer-events-none max-w-6xl mx-auto">
            <div className="text-sm text-zinc-300 mb-6 bg-zinc-900 p-4 rounded-lg border border-zinc-700 shadow-inner flex items-center justify-between">
              <div>
                <span className="font-bold text-white mr-2">Read-Only Archive:</span> 
                Viewing {selectedSession.total_images} items uploaded on {new Date(selectedSession.created_at).toLocaleString()} (Loaded: {sessionProducts.length})
              </div>
            </div>
            
            {loadingDetails ? (
              <div className="flex justify-center py-20">
                 <Loader2 className="w-10 h-10 animate-spin text-indigo-500" />
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-6">
                {sessionProducts.map(product => {
                  const mappedVariants = (product.variants || []).map((v: any) => ({
                    ...v,
                    attributes: {
                      "Currency": v.currency || "$",
                      "Price": v.price?.toString() || "",
                      "Pieces": v.pieces?.toString() || "0",
                      ...(v.attributes || {})
                    }
                  }));

                  const mockProduct: any = {
                    ...product,
                    originalFile: { name: product.name || "Uploaded Image" },
                    previewUrl: product.image_url,
                    subDepartment: product.sub_department,
                    subCategory: product.sub_category,
                    tags: product.custom_tags || [],
                    batchAttributes: product.batch_attributes || {},
                    imageAttributes: product.image_attributes || {},
                    variants: mappedVariants
                  };
                  
                  const inferredAttrs: any[] = [];
                  Object.keys(mockProduct.batchAttributes).forEach(k => inferredAttrs.push({ name: k, scope: "Batch" }));
                  Object.keys(mockProduct.imageAttributes).forEach(k => inferredAttrs.push({ name: k, scope: "Image" }));
                  if (mappedVariants.length > 0) {
                     Object.keys(mappedVariants[0].attributes).forEach(k => inferredAttrs.push({ name: k, scope: "Variant" }));
                  }
                  
                  return (
                    <ProductTile 
                      key={product.id}
                      product={mockProduct}
                      onUpdate={() => {}}
                      tagData={{ hierarchy: {}, customTags: [] }}
                      onCreateTag={() => {}}
                      itemAttributes={inferredAttrs} 
                    />
                  )
                })}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
