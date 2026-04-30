export type Currency = "$" | "₹";

export type AttributeScope = "Batch" | "Image" | "Variant";

export interface ItemAttribute {
  name: string;
  scope: AttributeScope;
  value?: string; // Only used for Batch scoped attributes in the template
  showToCustomer?: boolean; // Whether this attribute is visible on the storefront
}

export interface Variant {
  id: string;
  currency: Currency;
  price: string;
  attributes: Record<string, string>; // Keys match Variant Level attributes
  pieces: string;
  showToCustomer: boolean;
}

export interface ProductItem {
  id: string;
  originalFile: File;
  previewUrl: string;
  name: string;
  department: string;
  subDepartment: string;
  category: string;
  subCategory: string;
  tags: string[]; // custom tags
  imageAttributes: Record<string, string>; // Keys match Image Level attributes
  batchAttributes: Record<string, string>; // Keys match Batch Level attributes
  variants: Variant[];
}

export interface Customer {
  id: string;
  email: string;
  first_name: string;
  last_name: string;
  phone: string;
  created_at: string;
}

export interface CustomerAddress {
  id: string;
  customer_id: string;
  address: string;
  city: string;
  zip_code: string;
  is_default: boolean;
}

export interface Order {
  id: string;
  order_number: string;
  customer_id?: string;
  customer_email: string;
  phone: string;
  first_name: string;
  last_name: string;
  address: string;
  city: string;
  zip_code: string;
  total_amount: number;
  seller_id?: string;
  status: string;
  order_source: 'manual' | 'storefront';
  payment_method?: 'card' | 'cash' | 'direct';
  amount_received?: number;
  pricing_breakdown?: Record<string, number>;
  items: any[];
  created_at: string;
}

export interface UploadSession {
  id: string;
  created_at: string;
  global_tags: {
    department?: string;
    subDepartment?: string;
    category?: string;
    subCategory?: string;
  };
  total_images: number;
}
