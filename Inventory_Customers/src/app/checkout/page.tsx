"use client";

import { useState, useEffect } from "react";
import { useCartStore } from "@/lib/store";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Separator } from "@/components/ui/separator";
import { supabase } from "@/lib/supabase";
import Link from "next/link";
import { CheckCircle2, AlertTriangle } from "lucide-react";
import { formatPrice } from "@/lib/utils";

export default function CheckoutPage() {
  const { items, clearCart } = useCartStore();
  const [isMounted, setIsMounted] = useState(false);
  const [isSuccess, setIsSuccess] = useState(false);
  const [unavailableItems, setUnavailableItems] = useState<{ [id: string]: number }>({});
  const [isCheckingStock, setIsCheckingStock] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [orderNumber, setOrderNumber] = useState<string | null>(null);

  const checkStock = async () => {
    if (items.length === 0) return true;
    
    setIsCheckingStock(true);
    setError(null);
    const unavailable: { [id: string]: number } = {};
    
    try {
      const variantIds = items.map(item => item.variantId);
      const { data, error: dbError } = await supabase
        .from('variants')
        .select('id, pieces, hold')
        .in('id', variantIds);

      if (dbError) throw dbError;

      items.forEach(item => {
        const dbVariant = data?.find(v => v.id === item.variantId);
        const available = (dbVariant?.pieces || 0) - (dbVariant?.hold || 0);
        if (available < item.quantity) {
          unavailable[item.id] = available;
        }
      });

      setUnavailableItems(unavailable);
      return Object.keys(unavailable).length === 0;
    } catch (err) {
      console.error("Stock check failed:", err);
      setError("Unable to verify stock levels. Please try again.");
      return false;
    } finally {
      setIsCheckingStock(false);
    }
  };

  useEffect(() => {
    setIsMounted(true);
  }, []);

  useEffect(() => {
    if (isMounted) {
      checkStock();
    }
  }, [items, isMounted]);

  if (!isMounted) return null;

  const subtotal = items.reduce((acc, item) => acc + item.price * item.quantity, 0);
  const currentCurrency = items[0]?.currency || 'USD';
  const shipping = subtotal > 0 ? 15 : 0;
  const taxes = subtotal * 0.08;
  const total = subtotal + shipping + taxes;

  const handleCheckout = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const form = e.currentTarget;
    
    setIsProcessing(true);
    setError(null);

    // Final stock check
    const allInStock = await checkStock();
    
    if (!allInStock) {
      setError("Some items in your bag are no longer available in the requested quantity.");
      setIsProcessing(false);
      return;
    }

    try {
      // 1. Collect Form Data
      const SELLER_ID = process.env.NEXT_PUBLIC_SELLER_ID || 'e82085ee-ec06-4b22-9025-38fca8be50db';
      const formData = new FormData(form);
      const orderData = {
        customer_email: formData.get('email') as string,
        phone: formData.get('phone') as string,
        first_name: formData.get('firstName') as string,
        last_name: formData.get('lastName') as string,
        address: formData.get('address') as string,
        city: formData.get('city') as string,
        zip_code: formData.get('zip') as string,
        total_amount: total,
        seller_id: SELLER_ID,
        pricing_breakdown: {
          subtotal,
          shipping,
          taxes
        },
        items: items.map(item => ({
          productId: item.productId,
          variantId: item.variantId,
          name: item.name,
          quantity: item.quantity,
          price: item.price,
          currency: item.currency,
          supplierId: item.supplierId,
          supplierBasePrice: item.supplierBasePrice,
          supplierCurrency: item.supplierCurrency,
          attributes: item.attributes
        })),
        status: 'processed'
      };

      // 2. Subtract quantities from variants table
      for (const item of items) {
        const { data: currentVariant } = await supabase
          .from('variants')
          .select('pieces, sold')
          .eq('id', item.variantId)
          .single();

        if (currentVariant) {
          const newPieces = Math.max(0, currentVariant.pieces - item.quantity);
          const newSold = (currentVariant.sold || 0) + item.quantity;
          
          await supabase
            .from('variants')
            .update({ 
              pieces: newPieces,
              sold: newSold 
            })
            .eq('id', item.variantId);
        }
      }

      // 3. Create Order Record
      const { data: orderData2, error: orderError } = await supabase
        .from('orders')
        .insert([orderData])
        .select('id, order_number')
        .single();

      if (orderError) {
        console.error("Supabase Order Error:", orderError);
        throw new Error(`Order creation failed: ${orderError.message}`);
      }

      // Display the real order number from DB, fallback to short ID
      const displayNumber = orderData2?.order_number
        ? String(orderData2.order_number).padStart(5, '0')
        : orderData2?.id?.slice(0, 8).toUpperCase() ?? 'N/A';
      setOrderNumber(displayNumber);

      setIsSuccess(true);
      clearCart();
    } catch (err: any) {
      console.error("Complete Checkout Error:", err);
      setError(err.message || "An error occurred while processing your order. Please check your connection and try again.");
    } finally {
      setIsProcessing(false);
    }
  };

  if (isSuccess) {
    return (
      <div className="max-w-3xl mx-auto py-24 px-6 text-center">
        <CheckCircle2 className="w-16 h-16 text-green-600 mx-auto mb-6" />
        <h1 className="font-serif text-4xl mb-4 text-zinc-900">Order Confirmed</h1>
        <p className="text-zinc-600 mb-8">Thank you for your purchase. Your order number is <span className="font-semibold text-zinc-900">#{orderNumber ?? 'N/A'}</span>.</p>
        <Link href="/">
          <Button className="bg-zinc-900 text-white rounded-none uppercase tracking-widest px-8 h-12">
            Continue Shopping
          </Button>
        </Link>
      </div>
    );
  }

  if (items.length === 0) {
    return (
      <div className="max-w-3xl mx-auto py-24 px-6 text-center">
        <h1 className="font-serif text-3xl mb-4 text-zinc-900">Your bag is empty</h1>
        <Link href="/">
          <Button className="bg-zinc-900 text-white rounded-none uppercase tracking-widest px-8 h-12 mt-4">
            Shop New Arrivals
          </Button>
        </Link>
      </div>
    );
  }

  return (
    <div className="max-w-[1200px] mx-auto py-12 px-6">
      <h1 className="font-serif text-3xl mb-10 text-zinc-900">Checkout</h1>
      
      {error && (
        <div className="mb-8 p-4 bg-rose-50 border border-rose-200 text-rose-700 text-sm flex items-center">
          <AlertTriangle className="w-4 h-4 mr-2" />
          {error}
        </div>
      )}

      <div className="flex flex-col lg:flex-row gap-16">
        {/* Forms */}
        <div className="flex-1 space-y-12">
          <form id="checkout-form" onSubmit={handleCheckout}>
            <div className="space-y-6">
              <h2 className="font-serif text-xl border-b border-zinc-200 pb-2">Contact Information</h2>
              <div className="space-y-4">
                <div className="space-y-2">
                  <Label htmlFor="email">Email address</Label>
                  <Input id="email" name="email" type="email" required className="rounded-none border-zinc-300 focus-visible:ring-zinc-900" />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="phone">Phone number</Label>
                  <Input id="phone" name="phone" type="tel" required className="rounded-none border-zinc-300 focus-visible:ring-zinc-900" />
                </div>
              </div>

              <h2 className="font-serif text-xl border-b border-zinc-200 pb-2 mt-10">Shipping Address</h2>
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="firstName">First name</Label>
                  <Input id="firstName" name="firstName" required className="rounded-none border-zinc-300 focus-visible:ring-zinc-900" />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="lastName">Last name</Label>
                  <Input id="lastName" name="lastName" required className="rounded-none border-zinc-300 focus-visible:ring-zinc-900" />
                </div>
                <div className="space-y-2 col-span-2">
                  <Label htmlFor="address">Address</Label>
                  <Input id="address" name="address" required className="rounded-none border-zinc-300 focus-visible:ring-zinc-900" />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="city">City</Label>
                  <Input id="city" name="city" required className="rounded-none border-zinc-300 focus-visible:ring-zinc-900" />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="zip">ZIP code</Label>
                  <Input id="zip" name="zip" required className="rounded-none border-zinc-300 focus-visible:ring-zinc-900" />
                </div>
              </div>

              <h2 className="font-serif text-xl border-b border-zinc-200 pb-2 mt-10">Payment</h2>
              <div className="space-y-4 p-4 border border-zinc-200 bg-zinc-50">
                <p className="text-sm text-zinc-500 mb-4">This is a demo. No real payment is required.</p>
                <div className="space-y-2">
                  <Label htmlFor="card">Card number</Label>
                  <Input id="card" placeholder="0000 0000 0000 0000" className="rounded-none border-zinc-300 bg-white focus-visible:ring-zinc-900" />
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label htmlFor="exp">Expiration date (MM/YY)</Label>
                    <Input id="exp" placeholder="MM/YY" className="rounded-none border-zinc-300 bg-white focus-visible:ring-zinc-900" />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="cvc">Security code</Label>
                    <Input id="cvc" placeholder="CVC" className="rounded-none border-zinc-300 bg-white focus-visible:ring-zinc-900" />
                  </div>
                </div>
              </div>
            </div>
          </form>
        </div>

        {/* Order Summary */}
        <div className="w-full lg:w-[400px]">
          <div className="bg-zinc-50 p-6 border border-zinc-200 sticky top-24">
            <h2 className="font-serif text-xl mb-6">Order Summary</h2>
            
            <div className="space-y-4 mb-6">
              {items.map((item) => {
                const availableCount = unavailableItems[item.id];
                const isOutOfStock = availableCount !== undefined;
                return (
                  <div key={item.id} className={`flex gap-4 p-2 transition-all ${isOutOfStock ? 'border-2 border-rose-500 bg-rose-50' : ''}`}>
                    <div className="w-16 h-20 relative bg-zinc-100 flex-shrink-0">
                      <img src={item.imageUrl} alt={item.name} className="object-cover w-full h-full" />
                    </div>
                    <div className="flex-1 text-sm">
                      <div className="flex justify-between">
                        <p className="font-medium text-zinc-900">{item.name}</p>
                        {isOutOfStock && (
                          <div className="text-right">
                            <p className="text-[10px] font-bold text-rose-600 uppercase tracking-tight">Unavailable</p>
                            <p className="text-[9px] text-rose-500 font-medium">Only {availableCount} left</p>
                          </div>
                        )}
                      </div>
                      {Object.entries(item.attributes || {})
                        .filter(([k, v]) => !['_visible_keys', 'show_to_customer', 'is_mandatory'].includes(k) && v !== null && v !== undefined && v !== "null" && String(v).trim() !== "")
                        .map(([k, v]) => (
                          <p key={k} className="text-zinc-500 text-xs">{k}: {String(v)}</p>
                        ))}
                      <p className="text-zinc-500 text-xs mt-1">Qty: {item.quantity}</p>
                    </div>
                    <p className="font-medium text-sm">{formatPrice(item.price * item.quantity, item.currency)}</p>
                  </div>
                );
              })}
            </div>

            <Separator className="bg-zinc-200 my-4" />
            
            <div className="space-y-2 text-sm text-zinc-600 mb-4">
              <div className="flex justify-between">
                <span>Subtotal</span>
                <span>{formatPrice(subtotal, currentCurrency)}</span>
              </div>
              <div className="flex justify-between">
                <span>Shipping</span>
                <span>{formatPrice(shipping, currentCurrency)}</span>
              </div>
              <div className="flex justify-between">
                <span>Estimated taxes</span>
                <span>{formatPrice(taxes, currentCurrency)}</span>
              </div>
            </div>
            
            <Separator className="bg-zinc-200 my-4" />
            
            <div className="flex justify-between font-medium text-lg text-zinc-900 mb-8">
              <span>Total</span>
              <span>{formatPrice(total, currentCurrency)}</span>
            </div>

            <Button 
              type="submit" 
              form="checkout-form"
              disabled={isCheckingStock || isProcessing || Object.keys(unavailableItems).length > 0}
              className="w-full bg-zinc-900 text-white hover:bg-zinc-800 rounded-none h-12 uppercase tracking-widest text-xs disabled:bg-zinc-400"
            >
              {isCheckingStock ? "Checking Stock..." : isProcessing ? "Processing..." : Object.keys(unavailableItems).length > 0 ? "Items Unavailable" : `Pay ${formatPrice(total, currentCurrency)}`}
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}
