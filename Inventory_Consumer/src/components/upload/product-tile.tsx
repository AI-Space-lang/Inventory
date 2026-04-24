import { ProductItem, Variant, Currency, ItemAttribute } from "@/lib/types";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { CreatableCombobox } from "@/components/ui/creatable-combobox";
import { MultiCreatableCombobox } from "@/components/ui/multi-creatable-combobox";
import { TagData } from "@/app/upload/page";
import { Button } from "@/components/ui/button";
import { Plus, X } from "lucide-react";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";

interface ProductTileProps {
  product: ProductItem;
  onUpdate: (id: string, field: keyof ProductItem, value: any) => void;
  tagData: TagData;
  onCreateTag: (type: string, value: string, dept?: string, subDept?: string, cat?: string) => void;
  itemAttributes: ItemAttribute[];
}

export function ProductTile({ product, onUpdate, tagData, onCreateTag, itemAttributes }: ProductTileProps) {
  
  // Compute available options based on current selections
  const departments = Object.keys(tagData.hierarchy);
  const subDepartments = product.department && tagData.hierarchy[product.department] ? Object.keys(tagData.hierarchy[product.department]) : [];
  const categories = product.department && product.subDepartment && tagData.hierarchy[product.department]?.[product.subDepartment] ? Object.keys(tagData.hierarchy[product.department][product.subDepartment]) : [];
  const subCategories = product.department && product.subDepartment && product.category && tagData.hierarchy[product.department]?.[product.subDepartment]?.[product.category] ? tagData.hierarchy[product.department][product.subDepartment][product.category] : [];

  const imageLevelAttrs = itemAttributes.filter(a => a.scope === "Image");
  const variantLevelAttrs = itemAttributes.filter(a => a.scope === "Variant");
  const batchLevelAttrs = itemAttributes.filter(a => a.scope === "Batch");

  const handleUpdateVariant = (variantId: string, field: keyof Variant, value: any) => {
    const updatedVariants = product.variants.map(v => {
      if (v.id === variantId) return { ...v, [field]: value };
      return v;
    });
    onUpdate(product.id, 'variants', updatedVariants);
  };

  const handleUpdateVariantAttribute = (variantId: string, attrKey: string, value: string) => {
    const updatedVariants = product.variants.map(v => {
      if (v.id === variantId) return { ...v, attributes: { ...v.attributes, [attrKey]: value } };
      return v;
    });
    onUpdate(product.id, 'variants', updatedVariants);
  };

  const handleUpdateImageAttribute = (attrKey: string, value: string) => {
    onUpdate(product.id, 'imageAttributes', { ...product.imageAttributes, [attrKey]: value });
  };

  const handleUpdateBatchAttribute = (attrKey: string, value: string) => {
    onUpdate(product.id, 'batchAttributes', { ...product.batchAttributes, [attrKey]: value });
  };

  const handleAddVariant = () => {
    const emptyAttributes: Record<string, string> = {};
    variantLevelAttrs.forEach(attr => emptyAttributes[attr.name] = "");
    
    if (variantLevelAttrs.find(a => a.name === "Currency")) {
       emptyAttributes["Currency"] = product.variants[0]?.attributes["Currency"] || "$";
    }
    
    const newVariant: Variant = {
      id: Math.random().toString(36).substring(7),
      currency: "$", // Legacy fallback
      price: "",     // Legacy fallback
      pieces: "1",   // Legacy fallback
      attributes: emptyAttributes,
      showToCustomer: true
    };
    onUpdate(product.id, 'variants', [...product.variants, newVariant]);
  };

  const handleRemoveVariant = (variantId: string) => {
    if (product.variants.length > 1) {
      onUpdate(product.id, 'variants', product.variants.filter(v => v.id !== variantId));
    }
  };

  return (
    <Card className="overflow-hidden bg-zinc-900 border-zinc-800 flex flex-col xl:flex-row">
      <div className="relative w-full xl:w-[250px] aspect-square xl:aspect-auto bg-zinc-950 shrink-0 flex flex-col">
        <img
          src={product.previewUrl}
          alt={product.originalFile.name}
          className="object-cover w-full flex-1 opacity-90 min-h-0"
        />
        <div className="p-2 bg-zinc-950 border-t border-zinc-800 text-xs text-zinc-500 font-mono truncate">
          {product.originalFile.name}
        </div>
      </div>
      
      <CardContent className="p-4 space-y-6 flex-1">
        
        {/* Basic Info */}
        <div className="flex justify-between items-start">
          <div className="space-y-1 flex-1 mr-4">
            <Label className="text-xs text-zinc-500">Item Name</Label>
            <Input 
              value={product.name || ""} 
              onChange={(e) => onUpdate(product.id, 'name', e.target.value)}
              className="h-9 bg-zinc-950 border-zinc-800 font-medium"
              placeholder="e.g. Red Silk Saree"
            />
          </div>
        </div>
        
        {/* Hierarchy */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="space-y-1">
            <Label className="text-xs text-zinc-500">Department</Label>
            <CreatableCombobox 
              options={departments} value={product.department}
              onChange={(val) => { onUpdate(product.id, 'department', val); onUpdate(product.id, 'subDepartment', ""); onUpdate(product.id, 'category', ""); onUpdate(product.id, 'subCategory', ""); }}
              onCreate={(val) => onCreateTag("department", val)} placeholder="Select..."
            />
          </div>
          <div className="space-y-1">
            <Label className="text-xs text-zinc-500">Sub-department</Label>
            <CreatableCombobox 
              options={subDepartments} value={product.subDepartment}
              onChange={(val) => { onUpdate(product.id, 'subDepartment', val); onUpdate(product.id, 'category', ""); onUpdate(product.id, 'subCategory', ""); }}
              onCreate={(val) => onCreateTag("subdepartment", val, product.department)} placeholder="Select..." disabled={!product.department}
            />
          </div>
          <div className="space-y-1">
            <Label className="text-xs text-zinc-500">Category</Label>
            <CreatableCombobox 
              options={categories} value={product.category}
              onChange={(val) => { onUpdate(product.id, 'category', val); onUpdate(product.id, 'subCategory', ""); }}
              onCreate={(val) => onCreateTag("category", val, product.department, product.subDepartment)} placeholder="Select..." disabled={!product.subDepartment}
            />
          </div>
          <div className="space-y-1">
            <Label className="text-xs text-zinc-500">Sub-category</Label>
            <CreatableCombobox 
              options={subCategories} value={product.subCategory}
              onChange={(val) => onUpdate(product.id, 'subCategory', val)}
              onCreate={(val) => onCreateTag("subcategory", val, product.department, product.subDepartment, product.category)} placeholder="Select..." disabled={!product.category}
            />
          </div>
        </div>

        {/* Custom Tags & Image/Batch Attributes */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <div className="space-y-1">
            <Label className="text-xs text-zinc-500">Additional Tags</Label>
            <MultiCreatableCombobox
              options={tagData.customTags} values={product.tags} onChange={(vals) => onUpdate(product.id, 'tags', vals)}
              onCreate={(val) => onCreateTag("custom_tag", val)} placeholder="Add tags like Summer..."
            />
          </div>

          {(imageLevelAttrs.length > 0 || batchLevelAttrs.length > 0) && (
             <div className="grid grid-cols-2 gap-4">
               {batchLevelAttrs.map(attr => (
                  <div key={attr.name} className="space-y-1">
                    <Label className="text-xs text-orange-400">{attr.name} (Batch Override)</Label>
                    <Input
                      value={product.batchAttributes[attr.name] || ""}
                      onChange={(e) => handleUpdateBatchAttribute(attr.name, e.target.value)}
                      className="h-10 bg-zinc-950 border-zinc-800"
                      placeholder={`Enter ${attr.name}...`}
                    />
                  </div>
               ))}
               {imageLevelAttrs.map(attr => (
                  <div key={attr.name} className="space-y-1">
                    <Label className="text-xs text-indigo-400">{attr.name} (Unique)</Label>
                    <Input
                      value={product.imageAttributes[attr.name] || ""}
                      onChange={(e) => handleUpdateImageAttribute(attr.name, e.target.value)}
                      className="h-10 bg-zinc-950 border-zinc-800"
                      placeholder={`Enter ${attr.name}...`}
                    />
                  </div>
               ))}
             </div>
          )}
        </div>

        {/* Variants Section */}
        {variantLevelAttrs.length > 0 && (
          <div className="space-y-3 pt-4 border-t border-zinc-800">
            <div className="flex justify-between items-center">
              <Label className="text-sm font-semibold text-zinc-300">Variants</Label>
              <Button variant="ghost" size="sm" onClick={handleAddVariant} className="h-8 text-indigo-400 hover:text-indigo-300">
                <Plus className="w-4 h-4 mr-1" /> Add Variant
              </Button>
            </div>
            
            <div className="space-y-2 overflow-x-auto">
              <div className="flex gap-2 text-xs text-zinc-500 px-1 min-w-max">
                {variantLevelAttrs.map(attr => (
                  <div key={attr.name} className={attr.name === "Currency" || attr.name === "Pieces" ? "w-[80px] shrink-0" : attr.name === "Price" ? "w-[100px] shrink-0" : "w-[120px] shrink-0"}>
                    {attr.name === "Currency" ? "Cur" : attr.name}
                  </div>
                ))}
                <div className="w-[40px] shrink-0 text-center">Show</div>
                <div className="w-8 shrink-0"></div>
              </div>

              {product.variants.map((variant, index) => (
                <div key={variant.id} className="flex gap-2 items-center min-w-max">
                  {variantLevelAttrs.map(attr => {
                    if (attr.name === "Currency") {
                      return (
                        <Select 
                          key={attr.name}
                          value={variant.attributes["Currency"] || "$"} 
                          onValueChange={(val) => handleUpdateVariantAttribute(variant.id, 'Currency', val || "$")}
                        >
                          <SelectTrigger className="w-[80px] h-9 bg-zinc-950 border-zinc-800 shrink-0">
                            <SelectValue placeholder="Cur" />
                          </SelectTrigger>
                          <SelectContent className="bg-zinc-950 border-zinc-800">
                            <SelectItem value="$">USD ($)</SelectItem>
                            <SelectItem value="₹">INR (₹)</SelectItem>
                          </SelectContent>
                        </Select>
                      );
                    }
                    if (attr.name === "Price" || attr.name === "Pieces") {
                      return (
                        <Input 
                          key={attr.name}
                          value={variant.attributes[attr.name] || ""}
                          onChange={(e) => handleUpdateVariantAttribute(variant.id, attr.name, e.target.value)}
                          className={attr.name === "Price" ? "w-[100px] h-9 bg-zinc-950 border-zinc-800 shrink-0" : "w-[80px] h-9 bg-zinc-950 border-zinc-800 shrink-0"}
                          type="number"
                          step={attr.name === "Price" ? "0.01" : "1"}
                          min="0"
                          placeholder={attr.name === "Price" ? "0.00" : "1"}
                        />
                      );
                    }
                    return (
                      <Input
                        key={attr.name}
                        value={variant.attributes[attr.name] || ""}
                        onChange={(e) => handleUpdateVariantAttribute(variant.id, attr.name, e.target.value)}
                        className="w-[120px] h-9 bg-zinc-950 border-zinc-800 shrink-0"
                        placeholder={attr.name}
                      />
                    );
                  })}

                  <div className="w-[40px] shrink-0 flex justify-center">
                    <input
                      type="checkbox"
                      checked={variant.showToCustomer}
                      onChange={(e) => handleUpdateVariant(variant.id, 'showToCustomer', e.target.checked)}
                      className="w-4 h-4 rounded border-zinc-700 bg-zinc-950 accent-indigo-500 cursor-pointer"
                    />
                  </div>

                  <Button 
                    variant="ghost" 
                    size="icon" 
                    onClick={() => handleRemoveVariant(variant.id)}
                    disabled={product.variants.length === 1}
                    className="w-8 h-8 text-zinc-500 hover:text-red-400 shrink-0"
                  >
                    <X className="w-4 h-4" />
                  </Button>
                </div>
              ))}
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
