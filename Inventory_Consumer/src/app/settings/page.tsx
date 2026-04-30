"use client";

import { useState, useEffect } from "react";
import { supabase } from "@/lib/supabase";
import { Building2, Save, RefreshCw, Copy, Check, Globe, CreditCard } from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { toast } from "sonner";

export default function SettingsPage() {
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [company, setCompany] = useState<any>(null);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    fetchCompany();
  }, []);

  const fetchCompany = async () => {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      // For dev, if no user, we'll try to find a company with the dev ID
      const DEV_COMPANY_ID = 'e82085ee-ec06-4b22-9025-38fca8be50db';
      
      let query = supabase.from('company').select('*');
      
      if (user) {
        query = query.eq('auth_user_id', user.id);
      } else {
        query = query.eq('id', DEV_COMPANY_ID);
      }

      const { data, error } = await query.single();
      if (error) throw error;
      setCompany(data);
    } catch (error: any) {
      console.error('Error fetching company:', error);
      toast.error("Failed to load company profile");
    } finally {
      setLoading(false);
    }
  };

  const handleSave = async () => {
    setSaving(true);
    try {
      const { error } = await supabase
        .from('company')
        .update({
          company_name: company.company_name,
          type: company.type,
          base_currency: company.base_currency,
        })
        .eq('id', company.id);

      if (error) throw error;
      toast.success("Profile updated successfully");
    } catch (error: any) {
      toast.error(error.message);
    } finally {
      setSaving(false);
    }
  };

  const generateInviteCode = async () => {
    const newCode = `INV-${Math.floor(100000 + Math.random() * 900000)}`;
    try {
      const { error } = await supabase
        .from('company')
        .update({ invite_code: newCode })
        .eq('id', company.id);
      
      if (error) throw error;
      setCompany({ ...company, invite_code: newCode });
      toast.success("New invite code generated!");
    } catch (error: any) {
      toast.error("Failed to generate code");
    }
  };

  const copyToClipboard = () => {
    navigator.clipboard.writeText(company.invite_code);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
    toast.success("Code copied to clipboard");
  };

  if (loading) return <div className="p-8 text-zinc-500 animate-pulse text-xs uppercase tracking-widest">Loading Profile...</div>;
  if (!company) return <div className="p-8 text-red-500">Company profile not found.</div>;

  return (
    <div className="max-w-4xl mx-auto p-4 md:p-10 space-y-8 min-h-screen bg-zinc-950">
      <div className="space-y-1">
        <h1 className="text-2xl font-bold tracking-tight text-white uppercase">Company Profile</h1>
        <p className="text-sm text-zinc-500">Manage your business identity and network configuration.</p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
        <div className="md:col-span-2 space-y-6">
          <Card className="bg-zinc-900 border-zinc-800 shadow-2xl overflow-hidden">
            <CardHeader className="border-b border-zinc-800 bg-zinc-900/50">
              <CardTitle className="text-sm font-bold uppercase tracking-widest flex items-center gap-2">
                <Building2 className="w-4 h-4 text-indigo-400" />
                General Information
              </CardTitle>
              <CardDescription className="text-xs text-zinc-500">How your business appears to others in the network.</CardDescription>
            </CardHeader>
            <CardContent className="p-6 space-y-6">
              <div className="space-y-2">
                <label className="text-[10px] font-bold uppercase text-zinc-500 tracking-wider">Business Name</label>
                <Input 
                  value={company.company_name} 
                  onChange={e => setCompany({...company, company_name: e.target.value})}
                  className="bg-zinc-950 border-zinc-800 text-white h-12 focus:ring-indigo-500/20"
                />
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div className="space-y-2">
                  <label className="text-[10px] font-bold uppercase text-zinc-500 tracking-wider">Business Role</label>
                  <Select 
                    value={company.type} 
                    onValueChange={val => setCompany({...company, type: val})}
                  >
                    <SelectTrigger className="bg-zinc-950 border-zinc-800 text-white h-12">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent className="bg-zinc-900 border-zinc-800 text-white">
                      <SelectItem value="supplier">Supplier (Source of stock)</SelectItem>
                      <SelectItem value="seller">Seller (Reselling items)</SelectItem>
                      <SelectItem value="both">Both (Stock source & Storefront)</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                <div className="space-y-2">
                  <label className="text-[10px] font-bold uppercase text-zinc-500 tracking-wider">Default Currency</label>
                  <Select 
                    value={company.base_currency} 
                    onValueChange={val => setCompany({...company, base_currency: val})}
                  >
                    <SelectTrigger className="bg-zinc-950 border-zinc-800 text-white h-12">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent className="bg-zinc-900 border-zinc-800 text-white">
                      <SelectItem value="INR">Indian Rupee (₹)</SelectItem>
                      <SelectItem value="USD">US Dollar ($)</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>

              <Button 
                onClick={handleSave} 
                disabled={saving}
                className="w-full bg-indigo-600 hover:bg-indigo-700 text-white font-bold uppercase tracking-widest text-[11px] h-12 transition-all shadow-lg shadow-indigo-500/10"
              >
                {saving ? <RefreshCw className="w-4 h-4 animate-spin mr-2" /> : <Save className="w-4 h-4 mr-2" />}
                Save Changes
              </Button>
            </CardContent>
          </Card>
        </div>

        <div className="space-y-6">
          <Card className="bg-zinc-900 border-zinc-800 shadow-2xl relative overflow-hidden group">
            <div className="absolute top-0 right-0 p-4 opacity-5 group-hover:opacity-10 transition-opacity">
              <Globe className="w-24 h-24 text-white" />
            </div>
            <CardHeader>
              <CardTitle className="text-sm font-bold uppercase tracking-widest text-indigo-400">Network ID</CardTitle>
              <CardDescription className="text-[10px] text-zinc-500 uppercase font-medium">Share this code with resellers to let them link to your stock.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-6">
              <div className="bg-zinc-950 border border-zinc-800 p-4 rounded-xl flex flex-col items-center justify-center space-y-3 shadow-inner">
                <span className="text-3xl font-black tracking-[0.3em] text-white font-mono">
                  {company.invite_code || '---'}
                </span>
                {company.invite_code && (
                  <Button 
                    variant="ghost" 
                    size="sm" 
                    onClick={copyToClipboard}
                    className="text-[10px] uppercase font-bold text-zinc-400 hover:text-white h-8"
                  >
                    {copied ? <Check className="w-3 h-3 mr-1 text-emerald-500" /> : <Copy className="w-3 h-3 mr-1" />}
                    {copied ? "Copied" : "Copy Code"}
                  </Button>
                )}
              </div>
              <Button 
                variant="outline" 
                onClick={generateInviteCode}
                className="w-full border-zinc-800 bg-zinc-900 hover:bg-zinc-800 text-zinc-400 hover:text-white text-[10px] uppercase font-bold tracking-widest h-10 transition-all"
              >
                <RefreshCw className="w-3 h-3 mr-2" />
                Regenerate Code
              </Button>
            </CardContent>
          </Card>

          <div className="p-6 bg-indigo-600/5 border border-indigo-500/10 rounded-2xl space-y-4">
             <div className="flex items-center gap-3">
               <div className="size-8 rounded-lg bg-indigo-500/20 flex items-center justify-center">
                 <CreditCard className="w-4 h-4 text-indigo-400" />
               </div>
               <h4 className="text-xs font-bold text-white uppercase tracking-wider">Multi-Currency Node</h4>
             </div>
             <p className="text-[10px] text-zinc-500 leading-relaxed uppercase tracking-tighter">
               Your company is configured for <b>{company.base_currency}</b>. When linking to other currencies, the platform's standard exchange rate will apply automatically.
             </p>
          </div>
        </div>
      </div>
    </div>
  );
}
