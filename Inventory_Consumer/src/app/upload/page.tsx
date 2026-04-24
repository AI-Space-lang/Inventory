"use client";

import { useState, useEffect } from "react";
import { Dropzone } from "@/components/upload/dropzone";
import { ProductTile } from "@/components/upload/product-tile";
import { ProductItem, ItemAttribute, AttributeScope, UploadSession } from "@/lib/types";
import { Button } from "@/components/ui/button";
import { SaveAll, ArrowRight, History, Plus, X, Save, FolderOpen } from "lucide-react";
import { toast } from "sonner";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { CreatableCombobox } from "@/components/ui/creatable-combobox";
import { MultiCreatableCombobox } from "@/components/ui/multi-creatable-combobox";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { HistoryView } from "@/components/upload/history-view";
import { supabase } from "@/lib/supabase";

interface UploadSettingRecord {
  id: string;
  name: string;
  global_dept: string;
  global_sub_dept: string;
  global_cat: string;
  global_subcat: string;
  global_tags: string[];
  item_attributes: ItemAttribute[];
  naming_strategy: string;
  append_base_name: string;
  pattern_elements: string[];
}

export interface TagData {
  hierarchy: Record<string, Record<string, Record<string, string[]>>>;
  customTags: string[];
}

// Dev fallback — replace with real auth once company profile is set up
const DEV_COMPANY_ID = 'e82085ee-ec06-4b22-9025-38fca8be50db';


export default function UploadPage() {
  const [products, setProducts] = useState<ProductItem[]>([]);
  const [isSaving, setIsSaving] = useState(false);
  const [isHistoryView, setIsHistoryView] = useState(false);
  const [tagData, setTagData] = useState<TagData>({ hierarchy: {}, customTags: [] });

  // Company / Auth
  const [companyId, setCompanyId] = useState<string | null>(null);

  // Upload Settings
  const [savedSettings, setSavedSettings] = useState<UploadSettingRecord[]>([]);
  const [selectedSettingId, setSelectedSettingId] = useState<string>("");
  const [settingName, setSettingName] = useState("");
  const [isSavingSetting, setIsSavingSetting] = useState(false);
  // 'idle' | 'new' | 'load' | 'copy'
  const [settingsMode, setSettingsMode] = useState<'idle' | 'new' | 'load' | 'copy'>('idle');
  const [copySourceId, setCopySourceId] = useState("");

  // Step 1: Global Template State
  const [step, setStep] = useState<1 | 2>(1);
  const [globalDept, setGlobalDept] = useState("");
  const [globalSubDept, setGlobalSubDept] = useState("");
  const [globalCat, setGlobalCat] = useState("");
  const [globalSubcat, setGlobalSubcat] = useState("");
  const [globalTags, setGlobalTags] = useState<string[]>([]);

  // Item Attributes (with Scopes)
  const [itemAttributes, setItemAttributes] = useState<ItemAttribute[]>([
    { name: "Currency", scope: "Variant", showToCustomer: false },
    { name: "Price", scope: "Variant", showToCustomer: false },
    { name: "Pieces", scope: "Variant", showToCustomer: false },
    { name: "Size", scope: "Variant", showToCustomer: true },
    { name: "Color", scope: "Image", showToCustomer: true }
  ]);
  const [newAttrName, setNewAttrName] = useState("");
  const [newAttrScope, setNewAttrScope] = useState<AttributeScope>("Image");
  const [newAttrShowToCustomer, setNewAttrShowToCustomer] = useState(false);

  // Automation State
  const [namingStrategy, setNamingStrategy] = useState<"manual" | "exact" | "append" | "parse">("manual");
  const [appendBaseName, setAppendBaseName] = useState("");
  const [patternElements, setPatternElements] = useState<string[]>([]);

  useEffect(() => {
    initPage();
  }, []);

  const initPage = async () => {
    fetchTags();
    fetchSavedSettings(); // load all for dev mode
    const { data: { user } } = await supabase.auth.getUser();
    if (user) {
      const { data: company } = await supabase
        .from('company')
        .select('id')
        .eq('auth_user_id', user.id)
        .single();
      if (company) {
        setCompanyId(company.id);
        fetchSavedSettings(company.id);
      }
    }
  };

  const fetchSavedSettings = async (cId?: string | null) => {
    let query = supabase.from('upload_settings').select('*').order('updated_at', { ascending: false });
    if (cId) query = query.eq('company_id', cId);
    const { data } = await query;
    if (data) setSavedSettings(data as UploadSettingRecord[]);
  };

  const applySettings = (setting: UploadSettingRecord) => {
    setGlobalDept(setting.global_dept || "");
    setGlobalSubDept(setting.global_sub_dept || "");
    setGlobalCat(setting.global_cat || "");
    setGlobalSubcat(setting.global_subcat || "");
    setGlobalTags(setting.global_tags || []);
    setItemAttributes(setting.item_attributes || []);
    setNamingStrategy((setting.naming_strategy as any) || "manual");
    setAppendBaseName(setting.append_base_name || "");
    setPatternElements(setting.pattern_elements || []);
    setSettingName(setting.name);
    setSelectedSettingId(setting.id);
    toast.success(`Loaded "${setting.name}"`);
  };

  const copyFromSetting = (setting: UploadSettingRecord) => {
    setGlobalDept(setting.global_dept || "");
    setGlobalSubDept(setting.global_sub_dept || "");
    setGlobalCat(setting.global_cat || "");
    setGlobalSubcat(setting.global_subcat || "");
    setGlobalTags(setting.global_tags || []);
    setItemAttributes(setting.item_attributes || []);
    setNamingStrategy((setting.naming_strategy as any) || "manual");
    setAppendBaseName(setting.append_base_name || "");
    setPatternElements(setting.pattern_elements || []);
    // Don't set name or selectedSettingId — this is a new copy
    setSettingName(`Copy of ${setting.name}`);
    setSelectedSettingId("");
    toast.success(`Copied settings from "${setting.name}". Give it a new name and save.`);
  };

  const handleSaveSetting = async () => {
    if (!settingName.trim()) { toast.error("Please enter a name for this setting."); return; }
    setIsSavingSetting(true);
    const payload = {
      company_id: companyId || DEV_COMPANY_ID,
      name: settingName.trim(),
      global_dept: globalDept,
      global_sub_dept: globalSubDept,
      global_cat: globalCat,
      global_subcat: globalSubcat,
      global_tags: globalTags,
      item_attributes: itemAttributes,
      naming_strategy: namingStrategy,
      append_base_name: appendBaseName,
      pattern_elements: patternElements,
      updated_at: new Date().toISOString(),
    };
    try {
      if (selectedSettingId) {
        const { error } = await supabase.from('upload_settings').update(payload).eq('id', selectedSettingId);
        if (error) throw new Error(`Supabase update error: ${error.message} (code: ${error.code})`);
        toast.success("Template updated!");
      } else {
        const { data, error } = await supabase.from('upload_settings').insert(payload).select().single();
        if (error) throw new Error(`Supabase insert error: ${error.message} (code: ${error.code})`);
        if (data) setSelectedSettingId(data.id);
        toast.success("Template saved!");
      }
      await fetchSavedSettings();
    } catch (e: any) {
      console.error('Save setting error:', e);
      toast.error(e?.message || 'Failed to save template. Check console for details.');
    } finally {
      setIsSavingSetting(false);
      setSettingsMode('idle');
    }
  };

  const fetchTags = async () => {
    try {
      const res = await fetch("/api/tags");
      const data = await res.json();
      setTagData(data);
    } catch (e) {
      toast.error("Failed to load tags");
    }
  };

  const handleCreateTag = async (type: string, value: string, dept?: string, subDept?: string, cat?: string) => {
    const resolvedDept = dept || (type === "department" ? value : globalDept);
    const resolvedSubDept = subDept || (type === "subdepartment" ? value : globalSubDept);
    const resolvedCat = cat || (type === "category" ? value : globalCat);
    const resolvedSubcat = type === "subcategory" ? value : globalSubcat;

    try {
      // 1. Update in-memory tags via API route
      await fetch("/api/tags", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: type === "custom_tag" ? "add_custom_tag" : `add_${type}`,
          department: resolvedDept,
          subDepartment: resolvedSubDept,
          category: resolvedCat,
          subcategory: resolvedSubcat,
          tag: value
        })
      });

      // 2. Persist to hierarchy_values table
      const hvPayload: Record<string, any> = {
        company_id: companyId || DEV_COMPANY_ID,
        department: resolvedDept || null,
        sub_department: resolvedSubDept || null,
        category: resolvedCat || null,
        sub_category: resolvedSubcat || null,
        custom_tags: type === "custom_tag" ? [value] : [],
      };
      const { error: hvError } = await supabase.from('hierarchy_values').insert(hvPayload);
      if (hvError) console.error('hierarchy_values insert error:', hvError);

      fetchTags();
    } catch (e) {
      toast.error("Failed to save tag");
    }
  };

  const handleAddAttribute = () => {
    if (newAttrName.trim()) {
      setItemAttributes([...itemAttributes, { name: newAttrName.trim(), scope: newAttrScope, value: "", showToCustomer: newAttrShowToCustomer }]);
      setNewAttrName("");
      setNewAttrShowToCustomer(false);
    }
  };

  const handleToggleShowToCustomer = (index: number, val: boolean) => {
    const updated = [...itemAttributes];
    updated[index].showToCustomer = val;
    setItemAttributes(updated);
  };

  const handleRemoveAttribute = (index: number) => {
    setItemAttributes(itemAttributes.filter((_, i) => i !== index));
    // Also remove from pattern if it was there
    const attrToRemove = itemAttributes[index].name;
    setPatternElements(patternElements.filter(el => el !== `[${attrToRemove}]`));
  };

  const handleUpdateAttributeScope = (index: number, scope: AttributeScope) => {
    const updated = [...itemAttributes];
    updated[index].scope = scope;
    setItemAttributes(updated);
  };

  const updateBatchAttributeValue = (index: number, val: string) => {
    const updated = [...itemAttributes];
    updated[index].value = val;
    setItemAttributes(updated);
  };

  // --- Parser Logic ---
  const handleFilesSelected = (files: File[]) => {
    // Prep empty objects based on attributes
    const batchAttrs: Record<string, string> = {};
    const imgAttrs: Record<string, string> = {};
    const varAttrs: Record<string, string> = {};

    itemAttributes.forEach(attr => {
      if (attr.scope === "Batch") batchAttrs[attr.name] = attr.value || "";
      if (attr.scope === "Image") imgAttrs[attr.name] = "";
      if (attr.scope === "Variant") varAttrs[attr.name] = "";
    });

    const newProducts: ProductItem[] = files.map((file) => {
      let finalName = "";
      let finalDept = globalDept;
      let finalSubDept = globalSubDept;
      let finalCat = globalCat;
      let finalSubcat = globalSubcat;
      const finalImgAttrs = { ...imgAttrs };
      const finalVarAttrs = { ...varAttrs };

      const fileNameWithoutExt = file.name.replace(/\.[^/.]+$/, "");

      if (namingStrategy === "exact") {
        finalName = fileNameWithoutExt;
      } else if (namingStrategy === "append") {
        finalName = `${appendBaseName}${fileNameWithoutExt}`;
      } else if (namingStrategy === "parse" && patternElements.length > 0) {
        // Simple sequential parsing simulation based on pattern
        // (In a real scenario with complex delimiters, regex might be needed)
        // Let's assume the delimiters actually split the string nicely.

        let delimiters = patternElements.filter(el => !el.startsWith("["));
        let tokens = patternElements.filter(el => el.startsWith("["));

        // Very basic split by assuming first delimiter splits everything. 
        // A robust parser would use regex. For now, simple split:
        let parts = [fileNameWithoutExt];
        if (delimiters.length > 0) {
          parts = fileNameWithoutExt.split(delimiters[0]);
        }

        tokens.forEach((token, index) => {
          if (parts[index]) {
            const cleanToken = token.replace("[", "").replace("]", "");
            if (cleanToken === "Department") finalDept = parts[index];
            else if (cleanToken === "Sub-Department") finalSubDept = parts[index];
            else if (cleanToken === "Category") finalCat = parts[index];
            else if (cleanToken === "Sub-Category") finalSubcat = parts[index];
            else if (cleanToken === "Product Name") finalName = parts[index];
            else if (finalImgAttrs[cleanToken] !== undefined) finalImgAttrs[cleanToken] = parts[index];
            else if (finalVarAttrs[cleanToken] !== undefined) finalVarAttrs[cleanToken] = parts[index];
          }
        });
      }

      return {
        id: Math.random().toString(36).substring(7),
        originalFile: file,
        previewUrl: URL.createObjectURL(file),
        name: finalName,
        department: finalDept,
        subDepartment: finalSubDept,
        category: finalCat,
        subCategory: finalSubcat,
        tags: [...globalTags],
        imageAttributes: finalImgAttrs,
        batchAttributes: { ...batchAttrs },
        variants: [
          {
            id: Math.random().toString(36).substring(7),
            currency: "$",
            price: "",
            attributes: finalVarAttrs,
            pieces: "1",
            showToCustomer: true
          }
        ]
      };
    });

    setProducts(prev => [...prev, ...newProducts]);
  };

  const handleUpdateProduct = (id: string, field: keyof ProductItem, value: any) => {
    setProducts(current =>
      current.map(p => {
        if (p.id === id) {
          return { ...p, [field]: value };
        }
        return p;
      })
    );
  };

  const handleSaveAll = async () => {
    setIsSaving(true);
    let sessionId: string | null = null;

    try {
      // 1. Insert Upload Session
      const { data: sessionData, error: sessionError } = await supabase
        .from('upload_sessions')
        .insert({
          global_tags: {
            department: globalDept,
            subDepartment: globalSubDept,
            category: globalCat,
            subCategory: globalSubcat
          },
          total_images: products.length
        })
        .select()
        .single();

      if (sessionError) throw sessionError;
      sessionId = sessionData.id;

      // 2. Loop through products
      for (const product of products) {
        // a. Upload image to Storage
        const file = product.originalFile;
        const fileExt = file.name.split('.').pop();
        const fileName = `${Math.random().toString(36).substring(2, 15)}_${Date.now()}.${fileExt}`;
        const filePath = `${sessionId}/${fileName}`;

        const { error: uploadError } = await supabase.storage
          .from('product-images')
          .upload(filePath, file);

        if (uploadError) throw uploadError;

        // Get public URL
        const { data: { publicUrl } } = supabase.storage
          .from('product-images')
          .getPublicUrl(filePath);

        // Clean up standard attributes from JSONB payloads
        const cleanBatchAttrs = { ...product.batchAttributes };
        const cleanImageAttrs = { ...product.imageAttributes };
        delete cleanBatchAttrs['Price']; delete cleanBatchAttrs['Pieces']; delete cleanBatchAttrs['Currency'];
        delete cleanImageAttrs['Price']; delete cleanImageAttrs['Pieces']; delete cleanImageAttrs['Currency'];
        
        // Derive which keys should be visible to customers based on the template
        const visibleKeys = itemAttributes
          .filter(attr => attr.showToCustomer)
          .map(attr => attr.name);

        // b. Insert Product
        const { data: productData, error: productError } = await supabase
          .from('products')
          .insert({
            upload_session_id: sessionId,
            name: product.name,
            brand: "", 
            company_name: "", 
            image_url: publicUrl,
            department: product.department,
            sub_department: product.subDepartment,
            category: product.category,
            sub_category: product.subCategory,
            custom_tags: product.tags,
            batch_attributes: cleanBatchAttrs,
            image_attributes: cleanImageAttrs,
            variant_attributes: product.variants.map(v => ({
              ...v,
              attributes: {
                ...v.attributes,
                show_to_customer: String(v.showToCustomer),
                _visible_keys: JSON.stringify(visibleKeys)
              }
            }))
          })
          .select()
          .single();

        if (productError) throw productError;
        const newProductId = productData.id;

        // c. Insert Variants
        const variantsToInsert = product.variants.map(v => {
          const priceStr = product.batchAttributes['Price'] || product.imageAttributes['Price'] || v.attributes['Price'] || v.price || "0";
          const piecesStr = product.batchAttributes['Pieces'] || product.imageAttributes['Pieces'] || v.attributes['Pieces'] || v.pieces || "0";
          const currencyStr = product.batchAttributes['Currency'] || product.imageAttributes['Currency'] || v.attributes['Currency'] || v.currency || "$";

          const cleanAttributes = { ...v.attributes };
          delete cleanAttributes['Price'];
          delete cleanAttributes['Pieces'];
          delete cleanAttributes['Currency'];
          
          cleanAttributes['show_to_customer'] = String(v.showToCustomer);
          cleanAttributes['_visible_keys'] = JSON.stringify(visibleKeys);

          return {
            product_id: newProductId,
            currency: currencyStr,
            price: parseFloat(priceStr) || 0,
            pieces: parseInt(piecesStr) || 0,
            attributes: cleanAttributes
          };
        });

        const { error: variantsError } = await supabase
          .from('variants')
          .insert(variantsToInsert);

        if (variantsError) throw variantsError;
      }

      toast.success(`${products.length} products saved successfully!`);
      setProducts([]);
      setStep(1);
    } catch (e: any) {
      console.error(e);
      toast.error(`Failed to save: ${e.message}`);

      // Rollback database
      if (sessionId) {
        try {
          await supabase.from('upload_sessions').delete().eq('id', sessionId);
          console.log('Rolled back database state for session', sessionId);
        } catch (rollbackErr) {
          console.error('Failed to rollback session', rollbackErr);
        }
      }
    } finally {
      setIsSaving(false);
    }
  };

  // Compute options
  const departments = Object.keys(tagData.hierarchy);
  const subDepartments = globalDept && tagData.hierarchy[globalDept] ? Object.keys(tagData.hierarchy[globalDept]) : [];
  const categories = globalDept && globalSubDept && tagData.hierarchy[globalDept]?.[globalSubDept] ? Object.keys(tagData.hierarchy[globalDept][globalSubDept]) : [];
  const subCategories = globalDept && globalSubDept && globalCat && tagData.hierarchy[globalDept]?.[globalSubDept]?.[globalCat] ? tagData.hierarchy[globalDept][globalSubDept][globalCat] : [];

  const availablePatternTokens = [
    "Product Name", "Department", "Sub-Department", "Category", "Sub-Category",
    ...itemAttributes.map(a => a.name)
  ];

  if (isHistoryView) {
    return (
      <div className="flex flex-col h-[calc(100vh-2rem)] max-w-7xl mx-auto p-4 md:p-6">
        <HistoryView onClose={() => setIsHistoryView(false)} />
      </div>
    );
  }

  return (
    <div className="flex flex-col h-full max-w-7xl mx-auto p-6 space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Bulk Upload</h1>
          <p className="text-zinc-400 mt-1">
            {step === 1 ? "Step 1: Set template and automation." : "Step 2: Upload and validate images."}
          </p>
        </div>

        <div className="flex gap-3">
          <Button variant="outline" className="text-zinc-300" onClick={() => setIsHistoryView(true)}>
            <History className="w-4 h-4 mr-2" /> Upload History
          </Button>
          {step === 2 && products.length > 0 && (
            <>
              <Button variant="outline" onClick={() => setProducts([])}>Clear All</Button>
              <Button onClick={handleSaveAll} disabled={isSaving} className="bg-indigo-600 hover:bg-indigo-700">
                <SaveAll className="w-4 h-4 mr-2" /> {isSaving ? "Saving..." : "Save to Database"}
              </Button>
            </>
          )}
        </div>
      </div>

      {step === 1 && (
        <Card className="bg-zinc-900 border-zinc-800">
          <CardHeader className="pb-2">
            <div className="flex items-center justify-between">
              <div>
                <CardTitle className="text-base">Template Settings</CardTitle>
                <CardDescription className="text-xs">Manage your upload templates — save, load, or build from an existing one.</CardDescription>
              </div>
              {settingsMode !== 'idle' && (
                <button onClick={() => setSettingsMode('idle')} className="text-xs text-zinc-400 hover:text-zinc-200 underline underline-offset-2">← Back</button>
              )}
            </div>
          </CardHeader>
          <CardContent>
            {/* MODE PICKER */}
            {settingsMode === 'idle' && (
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <button
                  onClick={() => { setSettingsMode('new'); setSelectedSettingId(''); setSettingName(''); }}
                  className="group flex flex-col items-start gap-1 p-4 rounded-lg border border-zinc-700 bg-zinc-950 hover:border-indigo-500 hover:bg-indigo-500/5 transition-all text-left"
                >
                  <div className="flex items-center gap-2">
                    <Save className="w-4 h-4 text-indigo-400 group-hover:text-indigo-300" />
                    <span className="text-sm font-semibold text-zinc-200">Save Current as New</span>
                  </div>
                  <p className="text-xs text-zinc-500">Name and save all your current settings for future uploads.</p>
                </button>

                <button
                  disabled={savedSettings.length === 0}
                  onClick={() => setSettingsMode('load')}
                  className="group flex flex-col items-start gap-1 p-4 rounded-lg border border-zinc-700 bg-zinc-950 hover:border-emerald-500 hover:bg-emerald-500/5 transition-all text-left disabled:opacity-40 disabled:cursor-not-allowed"
                >
                  <div className="flex items-center gap-2">
                    <FolderOpen className="w-4 h-4 text-emerald-400 group-hover:text-emerald-300" />
                    <span className="text-sm font-semibold text-zinc-200">Load a Saved Template</span>
                  </div>
                  <p className="text-xs text-zinc-500">
                    {savedSettings.length === 0 ? "No saved templates yet." : `Pick from ${savedSettings.length} saved template${savedSettings.length > 1 ? 's' : ''} and restore all settings.`}
                  </p>
                </button>

                <button
                  disabled={savedSettings.length === 0}
                  onClick={() => setSettingsMode('copy')}
                  className="group flex flex-col items-start gap-1 p-4 rounded-lg border border-zinc-700 bg-zinc-950 hover:border-amber-500 hover:bg-amber-500/5 transition-all text-left disabled:opacity-40 disabled:cursor-not-allowed"
                >
                  <div className="flex items-center gap-2">
                    <Plus className="w-4 h-4 text-amber-400 group-hover:text-amber-300" />
                    <span className="text-sm font-semibold text-zinc-200">Start from Existing</span>
                  </div>
                  <p className="text-xs text-zinc-500">
                    {savedSettings.length === 0 ? "No saved templates yet." : "Use a saved template as a starting point and save it under a new name."}
                  </p>
                </button>
              </div>
            )}

            {/* SAVE NEW */}
            {settingsMode === 'new' && (
              <div className="space-y-3">
                <p className="text-xs text-zinc-400">All your current settings (hierarchy, attributes, naming) will be saved under this name.</p>
                <div className="flex gap-3 items-end">
                  <div className="space-y-1 flex-1">
                    <Label className="text-xs">Template Name</Label>
                    <Input
                      placeholder="e.g. Summer Collection, Men's Basics..."
                      value={settingName}
                      onChange={e => setSettingName(e.target.value)}
                      className="bg-zinc-950 border-zinc-800 h-9"
                      autoFocus
                    />
                  </div>
                  <Button onClick={handleSaveSetting} disabled={isSavingSetting} className="bg-indigo-600 hover:bg-indigo-700 h-9">
                    <Save className="w-4 h-4 mr-2" />
                    {isSavingSetting ? "Saving..." : "Save Template"}
                  </Button>
                </div>
              </div>
            )}

            {/* LOAD EXISTING */}
            {settingsMode === 'load' && (
              <div className="space-y-3">
                <p className="text-xs text-zinc-400">Select a saved template to load. All current settings will be replaced.</p>
                <div className="flex gap-3 items-end flex-wrap">
                  <div className="space-y-1 flex-1 min-w-[200px]">
                    <Label className="text-xs">Select Template</Label>
                    <Select
                      value={selectedSettingId}
                      onValueChange={(id) => {
                        const s = savedSettings.find(x => x.id === (id as string));
                        if (s) applySettings(s);
                      }}
                    >
                      <SelectTrigger className="bg-zinc-950 border-zinc-800 h-9">
                        <SelectValue placeholder="Choose a saved template..." />
                      </SelectTrigger>
                      <SelectContent className="bg-zinc-950 border-zinc-800">
                        {savedSettings.map(s => (
                          <SelectItem key={s.id} value={s.id}>
                            <span className="font-medium">{s.name}</span>
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  {selectedSettingId && (
                    <>
                      <div className="space-y-1 flex-1 min-w-[160px]">
                        <Label className="text-xs">Rename (optional)</Label>
                        <Input
                          placeholder="Keep existing name or change it"
                          value={settingName}
                          onChange={e => setSettingName(e.target.value)}
                          className="bg-zinc-950 border-zinc-800 h-9"
                        />
                      </div>
                      <Button onClick={handleSaveSetting} disabled={isSavingSetting} className="bg-emerald-700 hover:bg-emerald-600 h-9">
                        <Save className="w-4 h-4 mr-2" />
                        {isSavingSetting ? "Updating..." : "Update Template"}
                      </Button>
                    </>
                  )}
                </div>
                {selectedSettingId && (
                  <p className="text-xs text-emerald-400">✓ Template loaded. Modify the settings above then click Update to save your changes.</p>
                )}
              </div>
            )}

            {/* COPY FROM EXISTING */}
            {settingsMode === 'copy' && (
              <div className="space-y-3">
                <p className="text-xs text-zinc-400">Pick a template to copy from. Its settings will be applied here, and you can save it under a new name.</p>
                <div className="flex gap-3 items-end flex-wrap">
                  <div className="space-y-1 flex-1 min-w-[200px]">
                    <Label className="text-xs">Copy From</Label>
                    <Select
                      value={copySourceId}
                      onValueChange={(id) => {
                        setCopySourceId(id as string);
                        const s = savedSettings.find(x => x.id === (id as string));
                        if (s) copyFromSetting(s);
                      }}
                    >
                      <SelectTrigger className="bg-zinc-950 border-zinc-800 h-9">
                        <SelectValue placeholder="Choose template to copy from..." />
                      </SelectTrigger>
                      <SelectContent className="bg-zinc-950 border-zinc-800">
                        {savedSettings.map(s => (
                          <SelectItem key={s.id} value={s.id}>{s.name}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  {copySourceId && (
                    <>
                      <div className="space-y-1 flex-1 min-w-[160px]">
                        <Label className="text-xs">New Template Name</Label>
                        <Input
                          placeholder="Give your copy a unique name..."
                          value={settingName}
                          onChange={e => setSettingName(e.target.value)}
                          className="bg-zinc-950 border-zinc-800 h-9"
                        />
                      </div>
                      <Button onClick={handleSaveSetting} disabled={isSavingSetting} className="bg-amber-600 hover:bg-amber-500 h-9">
                        <Save className="w-4 h-4 mr-2" />
                        {isSavingSetting ? "Saving..." : "Save as New"}
                      </Button>
                    </>
                  )}
                </div>
                {copySourceId && (
                  <p className="text-xs text-amber-400">✓ Settings copied. Customize as needed then save under a new name.</p>
                )}
              </div>
            )}
          </CardContent>
        </Card>
      )}

      {step === 1 ? (
        <div className="grid gap-6 grid-cols-1 xl:grid-cols-2">
          {/* LEFT COL */}
          <div className="space-y-6">
            <Card className="bg-zinc-900 border-zinc-800">
              <CardHeader>
                <CardTitle>Global Hierarchy Template</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label>Department</Label>
                    <CreatableCombobox
                      options={departments} value={globalDept}
                      onChange={(val) => { setGlobalDept(val); setGlobalSubDept(""); setGlobalCat(""); setGlobalSubcat(""); }}
                      onCreate={(val) => { setGlobalDept(val); handleCreateTag("department", val); }}
                    />
                  </div>
                  <div className="space-y-2">
                    <Label>Sub-department</Label>
                    <CreatableCombobox
                      options={subDepartments} value={globalSubDept}
                      onChange={(val) => { setGlobalSubDept(val); setGlobalCat(""); setGlobalSubcat(""); }}
                      onCreate={(val) => { setGlobalSubDept(val); handleCreateTag("subdepartment", val, globalDept); }} disabled={!globalDept}
                    />
                  </div>
                  <div className="space-y-2">
                    <Label>Category</Label>
                    <CreatableCombobox
                      options={categories} value={globalCat}
                      onChange={(val) => { setGlobalCat(val); setGlobalSubcat(""); }}
                      onCreate={(val) => { setGlobalCat(val); handleCreateTag("category", val, globalDept, globalSubDept); }} disabled={!globalSubDept}
                    />
                  </div>
                  <div className="space-y-2">
                    <Label>Sub-category</Label>
                    <CreatableCombobox
                      options={subCategories} value={globalSubcat}
                      onChange={setGlobalSubcat}
                      onCreate={(val) => { setGlobalSubcat(val); handleCreateTag("subcategory", val, globalDept, globalSubDept, globalCat); }} disabled={!globalCat}
                    />
                  </div>
                </div>
                <div className="space-y-2 pt-2 border-t border-zinc-800">
                  <Label>Additional Tags (Optional)</Label>
                  <MultiCreatableCombobox
                    options={tagData.customTags} values={globalTags} onChange={setGlobalTags}
                    onCreate={(val) => handleCreateTag("custom_tag", val)}
                  />
                </div>
              </CardContent>
            </Card>

            <Card className="bg-zinc-900 border-zinc-800">
              <CardHeader>
                <CardTitle>Item Attributes</CardTitle>
                <CardDescription>Define flexible properties and how they scope.</CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="flex gap-2 items-end mb-2 flex-wrap">
                  <div className="space-y-2 flex-1 min-w-[140px]">
                    <Label className="text-xs">New Attribute Name</Label>
                    <Input
                      placeholder="e.g. Material, Weight..."
                      value={newAttrName} onChange={e => setNewAttrName(e.target.value)}
                      className="bg-zinc-950 border-zinc-800"
                    />
                  </div>
                  <div className="space-y-2 w-44">
                    <Label className="text-xs">Scope</Label>
                    <Select value={newAttrScope} onValueChange={(v) => setNewAttrScope(v as AttributeScope)}>
                      <SelectTrigger className="bg-zinc-950 border-zinc-800"><SelectValue /></SelectTrigger>
                      <SelectContent className="bg-zinc-950 border-zinc-800 w-[250px]">
                        <SelectItem value="Batch">Batch (Same for all images)</SelectItem>
                        <SelectItem value="Image">Image (Unique to each image)</SelectItem>
                        <SelectItem value="Variant">Variant (Multiple per image)</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="flex flex-col space-y-2">
                    <Label className="text-xs">Show to Customer</Label>
                    <div className="flex items-center h-9">
                      <input
                        type="checkbox"
                        checked={newAttrShowToCustomer}
                        onChange={e => setNewAttrShowToCustomer(e.target.checked)}
                        className="w-4 h-4 rounded border-zinc-600 bg-zinc-950 accent-indigo-500 cursor-pointer"
                      />
                    </div>
                  </div>
                  <Button
                    onClick={handleAddAttribute}
                    disabled={!newAttrName.trim()}
                    className={!newAttrName.trim() ? "bg-zinc-800 text-zinc-500" : "bg-indigo-600 hover:bg-indigo-700 text-white"}
                  >
                    Add
                  </Button>
                </div>

                <div className="space-y-3 pt-4 border-t border-zinc-800">
                  <Label className="text-sm font-semibold text-zinc-300 mb-2 block">Added Attributes</Label>
                  {itemAttributes.length === 0 && (
                    <div className="text-sm text-zinc-500 italic">No custom attributes added yet.</div>
                  )}
                  {itemAttributes.map((attr, idx) => (
                    <div key={idx} className="flex gap-2 items-center bg-zinc-950 p-2 rounded-md border border-zinc-800 flex-wrap">
                      <Select
                        value={attr.scope}
                        onValueChange={(val) => handleUpdateAttributeScope(idx, val as AttributeScope)}
                      >
                        <SelectTrigger className="w-[110px] h-8 bg-zinc-900 border-zinc-700 text-xs text-zinc-300">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent className="bg-zinc-900 border-zinc-700">
                          <SelectItem value="Batch" className="text-xs">Batch</SelectItem>
                          <SelectItem value="Image" className="text-xs">Image</SelectItem>
                          <SelectItem value="Variant" className="text-xs">Variant</SelectItem>
                        </SelectContent>
                      </Select>

                      <div className="flex-1 font-medium text-sm text-zinc-300">
                        {attr.name}
                        {["Currency", "Price", "Pieces"].includes(attr.name) && (
                          <span className="text-xs text-zinc-500 font-normal ml-2">(Default)</span>
                        )}
                      </div>

                      <label className="flex items-center gap-1.5 cursor-pointer text-xs text-zinc-400 select-none">
                        <input
                          type="checkbox"
                          checked={attr.showToCustomer || false}
                          onChange={e => handleToggleShowToCustomer(idx, e.target.checked)}
                          className="w-3.5 h-3.5 rounded border-zinc-600 bg-zinc-950 accent-indigo-500 cursor-pointer"
                        />
                        Show to Customer
                      </label>

                      {attr.scope === "Batch" && (
                        <Input
                          placeholder="Enter batch value..." className="h-8 bg-zinc-900 border-zinc-700 w-40"
                          value={attr.value || ""} onChange={(e) => updateBatchAttributeValue(idx, e.target.value)}
                        />
                      )}

                      {!["Currency", "Price", "Pieces"].includes(attr.name) && (
                        <Button variant="ghost" size="icon" className="h-8 w-8 text-zinc-500 hover:text-red-400" onClick={() => handleRemoveAttribute(idx)}>
                          <X className="h-4 w-4" />
                        </Button>
                      )}
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>
          </div>

          {/* RIGHT COL */}
          <div className="space-y-6 flex flex-col h-full">
            <Card className="bg-zinc-900 border-zinc-800 flex-1">
              <CardHeader>
                <CardTitle>Product Naming & Automation</CardTitle>
                <CardDescription>Extract magic from your filenames.</CardDescription>
              </CardHeader>
              <CardContent className="space-y-6">
                <div className="space-y-2">
                  <Label>Naming Strategy</Label>
                  <Select value={namingStrategy} onValueChange={(v: any) => setNamingStrategy(v)}>
                    <SelectTrigger className="bg-zinc-950 border-zinc-800"><SelectValue /></SelectTrigger>
                    <SelectContent className="bg-zinc-950 border-zinc-800">
                      <SelectItem value="manual">Manual Entry (Do Nothing)</SelectItem>
                      <SelectItem value="exact">Use Exact Filename</SelectItem>
                      <SelectItem value="append">Append Filename to Base</SelectItem>
                      <SelectItem value="parse">Parse Pattern from Filename (Advanced)</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                {namingStrategy === "append" && (
                  <div className="space-y-2">
                    <Label>Base Name</Label>
                    <Input
                      placeholder="e.g. Summer Collection - "
                      value={appendBaseName} onChange={e => setAppendBaseName(e.target.value)}
                      className="bg-zinc-950 border-zinc-800"
                    />
                  </div>
                )}

                {namingStrategy === "parse" && (
                  <div className="space-y-4 pt-4 border-t border-zinc-800">
                    <Label>Pattern Builder</Label>
                    <p className="text-xs text-zinc-400">Click tokens and type delimiters to build your expected filename format.</p>

                    <div className="flex flex-wrap gap-2 p-4 bg-zinc-950 rounded-lg border border-zinc-800 min-h-16 items-center">
                      {patternElements.length === 0 && <span className="text-zinc-600 text-sm italic">Pattern will appear here...</span>}
                      {patternElements.map((el, i) => (
                        <Badge key={i} variant={el.startsWith("[") ? "default" : "secondary"} className="cursor-pointer" onClick={() => setPatternElements(patternElements.filter((_, idx) => idx !== i))}>
                          {el}
                        </Badge>
                      ))}
                    </div>

                    <div className="space-y-2">
                      <div className="flex flex-wrap gap-2">
                        {availablePatternTokens.map(token => (
                          <Button key={token} variant="outline" size="sm" className="h-7 text-xs border-zinc-700" onClick={() => setPatternElements([...patternElements, `[${token}]`])}>
                            {token}
                          </Button>
                        ))}
                      </div>
                      <div className="flex flex-wrap gap-2 mt-2">
                        {["_", "-", " "].map(delim => (
                          <Button key={delim} variant="secondary" size="sm" className="h-7 w-8 text-xs font-bold" onClick={() => setPatternElements([...patternElements, delim])}>
                            {delim === " " ? "spc" : delim}
                          </Button>
                        ))}
                      </div>
                    </div>
                  </div>
                )}

                <div className="pt-8">
                  <Button onClick={() => setStep(2)} className="bg-zinc-100 text-zinc-900 hover:bg-zinc-200 w-full font-bold">
                    Continue to Upload <ArrowRight className="w-4 h-4 ml-2" />
                  </Button>
                </div>
              </CardContent>
            </Card>
          </div>
        </div>
      ) : (
        <div className="grid gap-6 h-full">
          {products.length === 0 ? (
            <Dropzone onFilesSelected={handleFilesSelected} className="mt-4" />
          ) : (
            <ScrollArea className="h-[calc(100vh-180px)] border border-zinc-800 rounded-xl bg-zinc-950/50 p-6">
              <div className="grid grid-cols-1 gap-6">
                {products.map((product) => (
                  <ProductTile
                    key={product.id}
                    product={product}
                    onUpdate={handleUpdateProduct}
                    tagData={tagData}
                    onCreateTag={handleCreateTag}
                    itemAttributes={itemAttributes}
                  />
                ))}
              </div>

              <div className="mt-8">
                <Dropzone onFilesSelected={handleFilesSelected} className="h-32 border-dashed border-zinc-700 bg-zinc-900/30" />
              </div>
            </ScrollArea>
          )}
        </div>
      )}
    </div>
  );
}
