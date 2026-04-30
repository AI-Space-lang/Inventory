"use client";

import { useState, useEffect } from "react";
import { supabase } from "@/lib/supabase";
import { Share2, Plus, Check, X, Clock, ArrowRight, DollarSign, Percent, TrendingUp, Search, Trash2, Pencil } from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { toast } from "sonner";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger, DialogFooter } from "@/components/ui/dialog";

export default function ConnectionsPage() {
  const [loading, setLoading] = useState(true);
  const [companyId, setCompanyId] = useState<string>("");
  const [outgoing, setOutgoing] = useState<any[]>([]);
  const [incoming, setIncoming] = useState<any[]>([]);
  
  // New Request Form
  const [inviteCode, setInviteCode] = useState("");
  const [markupType, setMarkupType] = useState<"percentage" | "fixed">("percentage");
  const [markupValue, setMarkupValue] = useState("");
  const [targetCurrency, setTargetCurrency] = useState("USD");
  const [isRequesting, setIsRequesting] = useState(false);
  const [isModalOpen, setIsOrderModalOpen] = useState(false);

  // Edit Link State
  const [editingLink, setEditingLink] = useState<any>(null);
  const [editMarkupType, setEditMarkupType] = useState<"percentage" | "fixed">("percentage");
  const [editMarkupValue, setEditMarkupValue] = useState("");

  useEffect(() => {
    init();
  }, []);

  const init = async () => {
    const { data: { user } } = await supabase.auth.getUser();
    const DEV_COMPANY_ID = 'e82085ee-ec06-4b22-9025-38fca8be50db';
    
    let cId = DEV_COMPANY_ID;
    if (user) {
      const { data: comp } = await supabase.from('company').select('id').eq('auth_user_id', user.id).single();
      if (comp) cId = comp.id;
    }
    setCompanyId(cId);
    fetchConnections(cId);
  };

  const fetchConnections = async (cId: string) => {
    setLoading(true);
    try {
      // Outgoing: current company is seller
      const { data: out } = await supabase
        .from('inventory_links')
        .select(`
          *,
          supplier:supplier_id (company_name, invite_code, base_currency)
        `)
        .eq('seller_id', cId)
        .eq('is_active', true);
      
      // Incoming: current company is supplier
      const { data: inc } = await supabase
        .from('inventory_links')
        .select(`
          *,
          seller:seller_id (company_name, base_currency)
        `)
        .eq('supplier_id', cId)
        .eq('is_active', true)
        .eq('status', 'pending');

      setOutgoing(out || []);
      setIncoming(inc || []);
    } catch (error) {
      console.error(error);
    } finally {
      setLoading(false);
    }
  };

  const handleSendRequest = async () => {
    if (!inviteCode.trim()) return toast.error("Enter an invite code");
    setIsRequesting(true);
    
    try {
      // 1. Find supplier by code
      const { data: supplier, error: sError } = await supabase
        .from('company')
        .select('id, company_name')
        .eq('invite_code', inviteCode.trim())
        .single();
      
      if (sError || !supplier) throw new Error("Invalid invite code");
      
      const isSelfLink = supplier.id === companyId;

      // 2. Create link
      const { error: lError } = await supabase
        .from('inventory_links')
        .insert({
          supplier_id: supplier.id,
          seller_id: companyId,
          markup_type: markupType,
          markup_value: parseFloat(markupValue) || 0,
          target_currency: targetCurrency,
          status: isSelfLink ? 'accepted' : 'pending',
          is_active: true
        });

      if (lError) {
        if (lError.code === '23505') throw new Error("A connection with this supplier already exists.");
        throw lError;
      }

      if (isSelfLink) {
        toast.success(`Internal storefront linked successfully!`);
      } else {
        toast.success(`Request sent to ${supplier.company_name}`);
      }
      
      setIsOrderModalOpen(false);
      setInviteCode("");
      fetchConnections(companyId);
    } catch (error: any) {
      toast.error(error.message);
    } finally {
      setIsRequesting(false);
    }
  };

  const handleUpdateStatus = async (linkId: string, status: 'accepted' | 'rejected') => {
    try {
      const { error } = await supabase
        .from('inventory_links')
        .update({ status })
        .eq('id', linkId);
      
      if (error) throw error;
      toast.success(`Connection ${status}`);
      fetchConnections(companyId);
    } catch (error: any) {
      toast.error(error.message);
    }
  };

  const handleRemoveLink = async (linkId: string) => {
    if (!window.confirm("Are you sure you want to remove this connection? You will no longer see products from this supplier, but past orders remain unaffected.")) return;
    try {
      const { error } = await supabase
        .from('inventory_links')
        .update({ is_active: false })
        .eq('id', linkId);
      
      if (error) throw error;
      toast.success(`Connection removed`);
      fetchConnections(companyId);
    } catch (error: any) {
      toast.error(error.message);
    }
  };

  const handleUpdateMarkup = async () => {
    if (!editingLink) return;
    try {
      const { error } = await supabase
        .from('inventory_links')
        .update({ 
          markup_type: editMarkupType, 
          markup_value: parseFloat(editMarkupValue) || 0 
        })
        .eq('id', editingLink.id);
      
      if (error) throw error;
      toast.success(`Markup updated successfully`);
      setEditingLink(null);
      fetchConnections(companyId);
    } catch (error: any) {
      toast.error(error.message);
    }
  };

  return (
    <div className="max-w-6xl mx-auto p-4 md:p-10 space-y-10 min-h-screen bg-zinc-950">
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-6">
        <div className="space-y-1 text-left">
          <h1 className="text-3xl font-black tracking-tight text-white uppercase flex items-center gap-3">
            <Share2 className="w-8 h-8 text-indigo-500" />
            Network Links
          </h1>
          <p className="text-sm text-zinc-500 font-medium">Manage cross-company inventory sharing and markup logic.</p>
        </div>

        <Dialog open={isModalOpen} onOpenChange={setIsOrderModalOpen}>
          <DialogTrigger 
            render={
              <Button className="bg-indigo-600 hover:bg-indigo-700 text-white font-bold uppercase tracking-widest text-[11px] h-12 px-8 shadow-xl shadow-indigo-500/20 rounded-xl transition-all active:scale-95">
                <Plus className="w-4 h-4 mr-2" />
                New Connection
              </Button>
            }
          />
          <DialogContent className="bg-zinc-900 border-zinc-800 text-white max-w-md rounded-2xl p-8 shadow-2xl">
            <DialogHeader className="mb-6">
              <DialogTitle className="text-xl font-bold tracking-tight uppercase">Link to Supplier</DialogTitle>
              <DialogDescription className="text-xs text-zinc-500 uppercase tracking-wider font-semibold">Enter a supplier's unique code to request access to their stock.</DialogDescription>
            </DialogHeader>
            
            <div className="space-y-6">
              <div className="space-y-2">
                <label className="text-[10px] font-bold uppercase text-zinc-500 tracking-wider">Invite Code</label>
                <div className="relative">
                  <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-zinc-600" />
                  <Input 
                    placeholder="INV-XXXXXX" 
                    value={inviteCode} 
                    onChange={e => setInviteCode(e.target.value)}
                    className="bg-zinc-950 border-zinc-800 h-14 pl-12 text-lg font-mono tracking-widest uppercase focus:ring-indigo-500/20"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4 border-t border-zinc-800 pt-6">
                <div className="space-y-2">
                  <label className="text-[10px] font-bold uppercase text-zinc-500 tracking-wider">Markup Type</label>
                  <Select value={markupType} onValueChange={(val: any) => setMarkupType(val)}>
                    <SelectTrigger className="bg-zinc-950 border-zinc-800 h-12">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent className="bg-zinc-900 border-zinc-800 text-white">
                      <SelectItem value="percentage">Percentage (%)</SelectItem>
                      <SelectItem value="fixed">Fixed Amount</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-2">
                  <label className="text-[10px] font-bold uppercase text-zinc-500 tracking-wider">Value</label>
                  <Input 
                    type="number" 
                    value={markupValue} 
                    onChange={e => setMarkupValue(e.target.value)}
                    placeholder="0.00"
                    className="bg-zinc-950 border-zinc-800 h-12 text-center font-bold"
                  />
                </div>
              </div>

              <div className="space-y-2">
                <label className="text-[10px] font-bold uppercase text-zinc-500 tracking-wider">Your Selling Currency</label>
                <Select value={targetCurrency} onValueChange={setTargetCurrency}>
                  <SelectTrigger className="bg-zinc-950 border-zinc-800 h-12">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent className="bg-zinc-900 border-zinc-800 text-white">
                    <SelectItem value="USD">US Dollar ($)</SelectItem>
                    <SelectItem value="INR">Indian Rupee (₹)</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>

            <DialogFooter className="mt-8">
              <Button 
                onClick={handleSendRequest} 
                disabled={isRequesting}
                className="w-full bg-indigo-600 hover:bg-indigo-700 text-white font-bold uppercase tracking-widest text-[11px] h-14 rounded-xl shadow-lg"
              >
                {isRequesting ? "Sending..." : "Send Request"}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-10">
        {/* Incoming Requests */}
        <div className="space-y-6">
          <div className="flex items-center justify-between px-2">
            <h2 className="text-xs font-black uppercase tracking-[0.2em] text-zinc-500">Incoming Requests</h2>
            <Badge variant="outline" className="border-zinc-800 text-zinc-500 text-[10px]">{incoming.length}</Badge>
          </div>
          <div className="space-y-4">
            {incoming.length === 0 ? (
              <div className="p-10 border-2 border-dashed border-zinc-900 rounded-3xl text-center">
                <p className="text-[10px] text-zinc-600 font-bold uppercase tracking-widest">No pending requests from resellers</p>
              </div>
            ) : (
              incoming.map(link => {
                const isSelfLink = link.supplier_id === link.seller_id;
                return (
                <Card key={link.id} className="bg-zinc-900 border-zinc-800 hover:border-zinc-700 transition-all overflow-hidden">
                  <CardContent className="p-6">
                    <div className="flex justify-between items-start mb-6">
                      <div className="space-y-1">
                        <p className="text-lg font-bold text-white leading-none">{link.seller?.company_name}</p>
                        <p className="text-[10px] text-zinc-500 uppercase font-black tracking-widest">Requesting Reseller</p>
                      </div>
                      <Badge className={
                        link.status === 'accepted' ? "bg-emerald-500/10 text-emerald-500 border-emerald-500/20" :
                        link.status === 'pending' ? "bg-amber-500/10 text-amber-500 border-amber-500/20" :
                        "bg-rose-500/10 text-rose-500 border-rose-500/20"
                      }>
                        {link.status.toUpperCase()}
                      </Badge>
                    </div>
                    
                    {isSelfLink && (
                      <div className="grid grid-cols-2 gap-4 mb-6">
                        <div className="bg-zinc-950 p-3 rounded-xl border border-zinc-800/50">
                          <p className="text-[8px] text-zinc-600 uppercase font-black mb-1">Markup</p>
                          <p className="text-xs font-bold text-zinc-300">
                            {link.markup_type === 'percentage' ? `${link.markup_value}%` : `${link.markup_value} Fixed`}
                          </p>
                        </div>
                        <div className="bg-zinc-950 p-3 rounded-xl border border-zinc-800/50">
                          <p className="text-[8px] text-zinc-600 uppercase font-black mb-1">Target Currency</p>
                          <p className="text-xs font-bold text-zinc-300">{link.target_currency}</p>
                        </div>
                      </div>
                    )}
                    {!isSelfLink && (
                      <div className="bg-zinc-950 p-3 rounded-xl border border-zinc-800/50 mb-6">
                        <p className="text-[8px] text-zinc-600 uppercase font-black mb-1">Target Currency</p>
                        <p className="text-xs font-bold text-zinc-300">{link.target_currency}</p>
                      </div>
                    )}

                    {link.status === 'pending' && (
                      <div className="flex gap-2 pt-4 border-t border-zinc-800/50">
                        <Button 
                          size="sm" 
                          onClick={() => handleUpdateStatus(link.id, 'accepted')}
                          className="flex-1 bg-emerald-600 hover:bg-emerald-700 text-white font-bold uppercase text-[10px] tracking-widest h-10"
                        >
                          Accept
                        </Button>
                        <Button 
                          variant="ghost" 
                          size="sm" 
                          onClick={() => handleUpdateStatus(link.id, 'rejected')}
                          className="flex-1 text-rose-500 hover:bg-rose-500/10 font-bold uppercase text-[10px] tracking-widest h-10"
                        >
                          Decline
                        </Button>
                      </div>
                    )}
                  </CardContent>
                </Card>
              )
             })
            )}
          </div>
        </div>

        {/* Outgoing Requests */}
        <div className="space-y-6">
          <div className="flex items-center justify-between px-2">
            <h2 className="text-xs font-black uppercase tracking-[0.2em] text-zinc-500">Linked Suppliers</h2>
            <Badge variant="outline" className="border-zinc-800 text-zinc-500 text-[10px]">{outgoing.length}</Badge>
          </div>
          <div className="space-y-4">
            {outgoing.length === 0 ? (
              <div className="p-10 border-2 border-dashed border-zinc-900 rounded-3xl text-center">
                <p className="text-[10px] text-zinc-600 font-bold uppercase tracking-widest">You haven't requested any links yet</p>
              </div>
            ) : (
              outgoing.map(link => (
                <Card key={link.id} className="bg-zinc-900 border-zinc-800 border-l-4 border-l-indigo-500 shadow-xl relative group">
                  <div className="absolute top-2 right-2 flex gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                    <Button variant="ghost" size="icon" className="h-8 w-8 text-zinc-400 hover:text-white" onClick={() => {
                        setEditingLink(link);
                        setEditMarkupType(link.markup_type);
                        setEditMarkupValue(link.markup_value.toString());
                    }}>
                        <Pencil className="h-4 w-4" />
                    </Button>
                    <Button variant="ghost" size="icon" className="h-8 w-8 text-rose-500 hover:bg-rose-500/10 hover:text-rose-400" onClick={() => handleRemoveLink(link.id)}>
                        <Trash2 className="h-4 w-4" />
                    </Button>
                  </div>
                  <CardContent className="p-6">
                    <div className="flex justify-between items-start mb-6 pr-16">
                      <div className="space-y-1">
                        <p className="text-lg font-bold text-white leading-none">{link.supplier?.company_name}</p>
                        <div className="flex items-center gap-2">
                          <p className="text-[10px] text-zinc-500 uppercase font-black tracking-widest">Supplier</p>
                          <span className="size-1 bg-zinc-700 rounded-full" />
                          <p className="text-[10px] text-zinc-600 font-mono font-bold tracking-tight">{link.supplier?.invite_code}</p>
                        </div>
                      </div>
                      <div className="flex flex-col items-end gap-2">
                         <Badge className={
                            link.status === 'accepted' ? "bg-emerald-500/10 text-emerald-500" :
                            link.status === 'pending' ? "bg-amber-500/10 text-amber-500" :
                            "bg-rose-500/10 text-rose-500"
                          }>
                            {link.status.toUpperCase()}
                          </Badge>
                          <span className="text-[8px] text-zinc-600 font-bold uppercase">Linked {new Date(link.created_at).toLocaleDateString()}</span>
                      </div>
                    </div>

                    <div className="flex items-center justify-between p-4 bg-zinc-950 rounded-2xl border border-zinc-800/50">
                      <div className="flex flex-col">
                        <p className="text-[8px] text-zinc-600 uppercase font-black">Markup</p>
                        <div className="flex items-center gap-2">
                          <TrendingUp className="w-3 h-3 text-indigo-400" />
                          <span className="text-xs font-black text-white">
                            {link.markup_type === 'percentage' ? `+${link.markup_value}%` : `+$${link.markup_value}`}
                          </span>
                        </div>
                      </div>
                      <div className="h-8 w-px bg-zinc-900" />
                      <div className="flex flex-col text-right">
                        <p className="text-[8px] text-zinc-600 uppercase font-black">Store Currency</p>
                        <span className="text-xs font-black text-white">{link.target_currency}</span>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              ))
            )}
          </div>
        </div>
      </div>

      {/* Edit Markup Dialog */}
      <Dialog open={!!editingLink} onOpenChange={(open) => !open && setEditingLink(null)}>
        <DialogContent className="bg-zinc-900 border-zinc-800 text-white max-w-sm rounded-2xl p-8 shadow-2xl">
          <DialogHeader className="mb-6">
            <DialogTitle className="text-xl font-bold tracking-tight uppercase">Edit Markup</DialogTitle>
            <DialogDescription className="text-xs text-zinc-500 uppercase tracking-wider font-semibold">Change the pricing rules for {editingLink?.supplier?.company_name}</DialogDescription>
          </DialogHeader>
          <div className="space-y-6">
            <div className="space-y-2">
                <label className="text-[10px] font-bold uppercase text-zinc-500 tracking-wider">Markup Type</label>
                <Select value={editMarkupType} onValueChange={(val: any) => setEditMarkupType(val)}>
                <SelectTrigger className="bg-zinc-950 border-zinc-800 h-12">
                    <SelectValue />
                </SelectTrigger>
                <SelectContent className="bg-zinc-900 border-zinc-800 text-white">
                    <SelectItem value="percentage">Percentage (%)</SelectItem>
                    <SelectItem value="fixed">Fixed Amount</SelectItem>
                </SelectContent>
                </Select>
            </div>
            <div className="space-y-2">
                <label className="text-[10px] font-bold uppercase text-zinc-500 tracking-wider">Value</label>
                <Input 
                type="number" 
                value={editMarkupValue} 
                onChange={e => setEditMarkupValue(e.target.value)}
                placeholder="0.00"
                className="bg-zinc-950 border-zinc-800 h-12 text-center font-bold"
                />
            </div>
          </div>
          <DialogFooter className="mt-8">
            <Button 
                onClick={handleUpdateMarkup} 
                className="w-full bg-indigo-600 hover:bg-indigo-700 text-white font-bold uppercase tracking-widest text-[11px] h-14 rounded-xl shadow-lg"
            >
                Save Changes
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
