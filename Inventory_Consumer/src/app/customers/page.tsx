"use client";

import { useState, useEffect, useMemo } from "react";
import { supabase } from "@/lib/supabase";
import { Order, Customer, CustomerAddress, Variant, ProductItem } from "@/lib/types";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Search, Plus, Minus, User, MapPin, History, ChevronRight, X, ShoppingCart, CreditCard, Trash2, UserPlus, Save, Banknote, CheckCircle2, Globe, ArrowLeft } from "lucide-react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogDescription } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { format } from "date-fns";
import { toast } from "sonner";
import { cn } from "@/lib/utils";

export default function CustomersPage() {
  const [activeTab, setActiveTab] = useState<"orders" | "customers">("orders");
  const [orders, setOrders] = useState<Order[]>([]);
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [companyId, setCompanyId] = useState<string>("");

  // Modals state
  const [selectedCustomer, setSelectedCustomer] = useState<Customer | null>(null);
  const [selectedOrder, setSelectedOrder] = useState<Order | null>(null);
  const [isCustomerModalOpen, setIsCustomerModalOpen] = useState(false);
  const [isOrderModalOpen, setIsOrderModalOpen] = useState(false);
  const [isOrderDetailsModalOpen, setIsOrderDetailsModalOpen] = useState(false);
  const [isNewCustomerModalOpen, setIsNewCustomerModalOpen] = useState(false);
  const [isNewAddressModalOpen, setIsNewAddressModalOpen] = useState(false);
  const [addresses, setAddresses] = useState<CustomerAddress[]>([]);
  
  // New Order / Checkout state
  const [inventory, setInventory] = useState<any[]>([]);
  const [cart, setCart] = useState<any[]>([]);
  const [selectedAddressId, setSelectedAddressId] = useState<string>("");
  const [paymentMethod, setPaymentMethod] = useState<"card" | "cash">("cash");
  const [amountReceived, setAmountReceived] = useState<string>("");
  const [inventorySearch, setInventorySearch] = useState("");
  const [customerTerminalSearch, setCustomerTerminalSearch] = useState("");

  // Form states
  const [newCustomerForm, setNewCustomerForm] = useState({ first_name: "", last_name: "", email: "", phone: "" });
  const [newAddressForm, setNewAddressForm] = useState({ address: "", city: "", zip_code: "" });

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

      const { data: ordersData, error: ordersError } = await supabase
        .from('orders')
        .select('*, seller:seller_id (company_name)')
        .or(`seller_id.eq.${cId},items.cs.[{"supplierId": "${cId}"}]`)
        .order('created_at', { ascending: false });

      if (ordersError) throw ordersError;
      setOrders(ordersData || []);

      const { data: custData } = await supabase
        .from('customers')
        .select('*');

      const customerMap = new Map<string, any>();
      
      // 1. Map registered/guest records from customers table
      (custData || []).forEach(c => {
        customerMap.set(c.email, { ...c, isShadow: false });
      });

      // 2. Identify "Shadow Guests" (only exist in orders)
      (ordersData || []).forEach(o => {
        if (!customerMap.has(o.customer_email)) {
          customerMap.set(o.customer_email, {
            id: o.id, 
            email: o.customer_email,
            first_name: o.first_name,
            last_name: o.last_name,
            phone: o.phone,
            created_at: o.created_at,
            status: 'guest',
            isShadow: true 
          });
        }
      });

      setCustomers(Array.from(customerMap.values()));

      const { data: invData } = await supabase
        .from('seller_variants')
        .select(`
          *,
          products (name, department, category, image_url)
        `)
        .eq('seller_id', cId)
        .gt('available_stock', 0);
      
      const mappedInventory = (invData || []).map((v: any) => ({
        ...v,
        id: v.variant_id,
        price: v.calculated_seller_price,
        pieces: v.available_stock,
        currency: v.seller_currency === 'INR' ? '₹' : '$'
      }));
      setInventory(mappedInventory);

    } catch (err: any) {
      console.error("Error fetching data:", err);
      toast.error("Failed to load data");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  const handleOpenCustomerProfile = async (customer: Customer) => {
    setSelectedCustomer(customer);
    setIsCustomerModalOpen(true);
    
    // If they have a real ID (in customers table), fetch addresses
    if (!(customer as any).isShadow) {
       const { data: addrData } = await supabase
        .from('customer_addresses')
        .select('*')
        .eq('customer_id', customer.id);
      
      if (addrData && addrData.length > 0) {
        setAddresses(addrData);
        return;
      }
    }

    // Fallback: derive from orders if it's a guest or shadow guest
    const lastOrder = orders.find(o => o.customer_email === customer.email);
    if (lastOrder) {
      const derived = {
        id: 'temp-addr',
        customer_id: customer.id,
        address: lastOrder.address,
        city: lastOrder.city,
        zip_code: lastOrder.zip_code,
        is_default: true
      };
      setAddresses([derived]);
      setSelectedAddressId(derived.id);
    } else {
      setAddresses([]);
      setSelectedAddressId("");
    }
  };

  const handleOpenOrderDetails = (order: Order) => {
    setSelectedOrder(order);
    setIsOrderDetailsModalOpen(true);
  };

  const handleOpenNewOrder = (customer?: Customer) => {
    if (customer) {
      setSelectedCustomer(customer);
      // Only fetch from DB if they aren't a shadow
      if (!(customer as any).isShadow) {
        supabase.from('customer_addresses').select('*').eq('customer_id', customer.id).then(({data}) => {
          const addrList = data || [];
          if (addrList.length === 0) {
            const lastOrder = orders.find(o => o.customer_email === customer.email);
            if (lastOrder) {
              addrList.push({
                id: 'temp-addr',
                customer_id: customer.id,
                address: lastOrder.address,
                city: lastOrder.city,
                zip_code: lastOrder.zip_code,
                is_default: true
              });
            }
          }
          setAddresses(addrList);
          if (addrList.length > 0) setSelectedAddressId(addrList.find(a => a.is_default)?.id || addrList[0].id);
          else setSelectedAddressId("");
        });
      } else {
        // Shadow guest
        const lastOrder = orders.find(o => o.customer_email === customer.email);
        const addrList = lastOrder ? [{
          id: 'temp-addr',
          customer_id: customer.id,
          address: lastOrder.address,
          city: lastOrder.city,
          zip_code: lastOrder.zip_code,
          is_default: true
        }] : [];
        setAddresses(addrList as any);
        if (addrList.length > 0) setSelectedAddressId(addrList[0].id);
        else setSelectedAddressId("");
      }
    } else {
      setSelectedCustomer(null);
      setAddresses([]);
      setSelectedAddressId("");
    }
    setCart([]);
    setPaymentMethod("cash");
    setAmountReceived("");
    setInventorySearch("");
    setCustomerTerminalSearch("");
    setIsOrderModalOpen(true);
  };

  const handleCreateCustomer = async () => {
    try {
      const { data, error } = await supabase
        .from('customers')
        .insert([{ ...newCustomerForm, status: 'guest' }]) 
        .select()
        .single();
      
      if (error) throw error;
      
      toast.success("Guest profile created!");
      setCustomers([...customers, { ...data, isShadow: false }]);
      setSelectedCustomer({ ...data, isShadow: false });
      setIsNewCustomerModalOpen(false);
      setNewCustomerForm({ first_name: "", last_name: "", email: "", phone: "" });
      setAddresses([]);
      setSelectedAddressId("");
    } catch (err: any) {
      toast.error(err.message || "Failed to create customer");
    }
  };

  const handleAddAddress = async () => {
    if (!selectedCustomer) return;
    
    setLoading(true);
    try {
      // 1. DYNAMIC VERIFICATION: Always check the DB for a real record first to prevent FK errors
      const { data: existingCust } = await supabase
        .from('customers')
        .select('id')
        .eq('email', selectedCustomer.email)
        .single();
      
      let customerId = existingCust?.id;

      // 2. AUTO-PROMOTION: If no real record exists, create one now
      if (!customerId) {
        const { data: newCust, error: custError } = await supabase
          .from('customers')
          .insert([{
            email: selectedCustomer.email,
            first_name: selectedCustomer.first_name,
            last_name: selectedCustomer.last_name,
            phone: selectedCustomer.phone,
            status: 'guest'
          }])
          .select()
          .single();
        
        if (custError) throw new Error(`Could not create profile: ${custError.message}`);
        customerId = newCust.id;
        
        // Sync local state
        const updatedCust = { ...newCust, isShadow: false };
        setSelectedCustomer(updatedCust);
        setCustomers(prev => prev.map(c => c.email === selectedCustomer.email ? updatedCust : c));
      }

      // 3. SECURE INSERT: Now we are 100% sure we have a valid Customer ID
      const { data, error: addrError } = await supabase
        .from('customer_addresses')
        .insert([{ ...newAddressForm, customer_id: customerId, is_default: addresses.length === 0 }])
        .select()
        .single();
      
      if (addrError) throw addrError;
      
      toast.success("Logistical point saved!");
      const updatedAddresses = [...addresses.filter(a => a.id !== 'temp-addr'), data];
      setAddresses(updatedAddresses);
      setSelectedAddressId(data.id);
      setIsNewAddressModalOpen(false);
      setNewAddressForm({ address: "", city: "", zip_code: "" });
      
      fetchData();
    } catch (err: any) {
      console.error("Address Error Detail:", err);
      toast.error(err.message || "Failed to add address");
    } finally {
      setLoading(false);
    }
  };

  const addToCart = (variant: any) => {
    const available = variant.pieces - (variant.hold || 0);
    const existing = cart.find(item => item.id === variant.id);
    if (existing) {
      if (existing.quantity >= available) {
        toast.error("No more available stock");
        return;
      }
      setCart(cart.map(item => item.id === variant.id ? { ...item, quantity: item.quantity + 1 } : item));
    } else {
      if (available <= 0) {
        toast.error("Item fully on hold or out of stock");
        return;
      }
      setCart([...cart, { ...variant, quantity: 1 }]);
    }
    toast.success(`${variant.products.name} added`, { duration: 800 });
  };

  const updateCartQuantity = (variantId: string, delta: number) => {
    const item = cart.find(i => i.id === variantId);
    if (!item) return;

    const newQty = item.quantity + delta;
    if (newQty <= 0) {
      setCart(cart.filter(i => i.id !== variantId));
      return;
    }

    const available = item.pieces - (item.hold || 0);
    if (newQty > available) {
      toast.error("Insufficient stock available");
      return;
    }

    setCart(cart.map(i => i.id === variantId ? { ...i, quantity: newQty } : i));
  };

  const removeFromCart = (variantId: string) => {
    setCart(cart.filter(item => item.id !== variantId));
  };

  const totalCartAmount = cart.reduce((sum, item) => sum + (item.price * item.quantity), 0);

  const submitManualOrder = async () => {
    if (!selectedCustomer || !cart.length) return;
    
    setLoading(true);
    try {
      // Final ID safety check before finalizing order
      const { data: existingCust } = await supabase
        .from('customers')
        .select('id')
        .eq('email', selectedCustomer.email)
        .single();

      const orderData = {
        customer_id: existingCust?.id || null,
        customer_email: selectedCustomer.email,
        first_name: selectedCustomer.first_name,
        last_name: selectedCustomer.last_name,
        phone: selectedCustomer.phone,
        address: addresses.find(a => a.id === selectedAddressId)?.address || "",
        city: addresses.find(a => a.id === selectedAddressId)?.city || "",
        zip_code: addresses.find(a => a.id === selectedAddressId)?.zip_code || "",
        total_amount: totalCartAmount,
        seller_id: companyId,
        status: 'processed',
        order_source: 'manual',
        payment_method: paymentMethod,
        amount_received: paymentMethod === 'cash' ? parseFloat(amountReceived || "0") : totalCartAmount,
        pricing_breakdown: {
          subtotal: totalCartAmount,
          shipping: 0,
          taxes: 0,
        },
        items: cart.map(item => ({
          variantId: item.id,
          productId: item.product_id,
          name: item.products.name,
          quantity: item.quantity,
          price: item.price,
          currency: item.currency === '₹' ? 'INR' : 'USD',
          supplierId: item.supplier_id,
          supplierBasePrice: item.supplier_base_price,
          supplierCurrency: item.supplier_currency,
          attributes: item.attributes
        }))
      };
      const { data: newOrder, error: orderError } = await supabase
        .from('orders')
        .insert([orderData])
        .select()
        .single();

      if (orderError) throw orderError;

      for (const item of cart) {
        await supabase
          .from('variants')
          .update({ pieces: item.pieces - item.quantity, sold: (item.sold || 0) + item.quantity })
          .eq('id', item.id);
      }

      toast.success("Transaction finalized");
      setIsOrderModalOpen(false);
      fetchData();
    } catch (err: any) {
      toast.error(err.message || "Failed to record transaction");
    } finally {
      setLoading(false);
    }
  };

  const [activeCurrencyTab, setActiveCurrencyTab] = useState<"USD" | "INR" | "">("");

  const ordersWithCurrency = useMemo(() => {
    return orders.map(o => {
      const isSeller = o.seller_id === companyId;
      const items = o.items as any[];
      let curr = 'USD';
      if (items.length > 0) {
        if (isSeller) {
          curr = (items[0].currency === 'INR' || items[0].currency === '₹') ? 'INR' : 'USD';
        } else {
          const myItem = items.find(i => i.supplierId === companyId);
          if (myItem) {
            curr = (myItem.supplierCurrency === 'INR' || myItem.supplierCurrency === '₹') ? 'INR' : 'USD';
          }
        }
      }
      return { ...o, __viewerCurrency: curr };
    });
  }, [orders, companyId]);

  const hasUSD = ordersWithCurrency.some(o => o.__viewerCurrency === 'USD');
  const hasINR = ordersWithCurrency.some(o => o.__viewerCurrency === 'INR');

  useEffect(() => {
    if (activeTab === "orders") {
      if (!activeCurrencyTab) {
        if (hasUSD) setActiveCurrencyTab("USD");
        else if (hasINR) setActiveCurrencyTab("INR");
      } else if (activeCurrencyTab === "USD" && !hasUSD && hasINR) {
        setActiveCurrencyTab("INR");
      } else if (activeCurrencyTab === "INR" && !hasINR && hasUSD) {
        setActiveCurrencyTab("USD");
      }
    }
  }, [hasUSD, hasINR, activeTab, activeCurrencyTab]);

  const filteredOrders = ordersWithCurrency.filter(o => 
    (activeTab !== "orders" || o.__viewerCurrency === activeCurrencyTab) &&
    (o.order_number?.toString().includes(search) ||
     o.customer_email.toLowerCase().includes(search.toLowerCase()) ||
     `${o.first_name} ${o.last_name}`.toLowerCase().includes(search.toLowerCase()))
  );

  const filteredCustomers = customers.filter(c => 
    c.email.toLowerCase().includes(search.toLowerCase()) ||
    `${c.first_name} ${c.last_name}`.toLowerCase().includes(search.toLowerCase()) ||
    c.phone?.includes(search)
  );

  const filteredInventory = useMemo(() => {
    return inventory.filter(item => 
      item.products.name.toLowerCase().includes(inventorySearch.toLowerCase()) ||
      item.products.category.toLowerCase().includes(inventorySearch.toLowerCase()) ||
      Object.values(item.attributes || {}).some(v => v?.toString().toLowerCase().includes(inventorySearch.toLowerCase()))
    );
  }, [inventory, inventorySearch]);

  const terminalCustomerResults = useMemo(() => {
    if (!customerTerminalSearch) return [];
    return customers.filter(c => 
      c.email.toLowerCase().includes(customerTerminalSearch.toLowerCase()) ||
      `${c.first_name} ${c.last_name}`.toLowerCase().includes(customerTerminalSearch.toLowerCase())
    ).slice(0, 5);
  }, [customers, customerTerminalSearch]);

  const handleSelectCustomerFromTerminal = (customer: Customer) => {
    handleOpenNewOrder(customer);
    setCustomerTerminalSearch("");
  };

  const parsedAmountReceived = parseFloat(amountReceived) || 0;

  const [isMobileBagOpen, setIsMobileBagOpen] = useState(false);

  return (
    <div className="p-4 md:p-8 space-y-6 max-w-7xl mx-auto min-h-screen bg-zinc-950">
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
        <div className="space-y-1">
          <h1 className="text-xl md:text-2xl font-bold tracking-tight text-white">Customer & Order Hub</h1>
          <p className="text-xs md:text-sm text-zinc-500">Manage manual sales and customer context.</p>
        </div>
        <div className="flex gap-2 w-full md:w-auto">
           <Button variant="outline" className="flex-1 md:flex-none border-zinc-800 bg-zinc-900/50 hover:bg-zinc-800 text-zinc-300 text-xs" onClick={fetchData}>
             Refresh
           </Button>
           <Button className="flex-1 md:flex-none bg-indigo-600 hover:bg-indigo-700 text-white font-semibold text-xs" onClick={() => handleOpenNewOrder()}>
             <Plus className="w-4 h-4 mr-1 md:mr-2" /> Manual Order
           </Button>
        </div>
      </div>

      <div className="flex border-b border-zinc-900">
        <button 
          onClick={() => setActiveTab("orders")}
          className={`px-8 py-4 text-xs font-semibold uppercase tracking-wider transition-all border-b-2 ${activeTab === "orders" ? "border-indigo-500 text-indigo-400" : "border-transparent text-zinc-600 hover:text-zinc-400"}`}
        >
          Orders History
        </button>
        <button 
          onClick={() => setActiveTab("customers")}
          className={`px-8 py-4 text-xs font-semibold uppercase tracking-wider transition-all border-b-2 ${activeTab === "customers" ? "border-indigo-500 text-indigo-400" : "border-transparent text-zinc-600 hover:text-zinc-400"}`}
        >
          Customers Directory
        </button>
      </div>

      <div className="relative group max-w-lg">
        <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-zinc-600 group-focus-within:text-indigo-400" />
        <Input 
          placeholder={`Search customers or orders...`} 
          className="pl-12 py-5 bg-zinc-900 border-zinc-800 focus:ring-1 focus:ring-indigo-500/50 text-sm"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
      </div>

      {activeTab === "orders" ? (
        <div className="space-y-4">
          {(hasUSD || hasINR) && (
            <div className="flex gap-2">
              {hasUSD && (
                <Button 
                  variant="outline" 
                  size="sm" 
                  onClick={() => setActiveCurrencyTab("USD")} 
                  className={activeCurrencyTab === "USD" ? "bg-indigo-500/20 text-indigo-400 border-indigo-500/50 uppercase tracking-widest text-[10px] font-bold" : "bg-transparent border-zinc-800 text-zinc-500 uppercase tracking-widest text-[10px] hover:text-zinc-300 font-bold"}
                >
                  Sold in Dollars ($)
                </Button>
              )}
              {hasINR && (
                <Button 
                  variant="outline" 
                  size="sm" 
                  onClick={() => setActiveCurrencyTab("INR")} 
                  className={activeCurrencyTab === "INR" ? "bg-indigo-500/20 text-indigo-400 border-indigo-500/50 uppercase tracking-widest text-[10px] font-bold" : "bg-transparent border-zinc-800 text-zinc-500 uppercase tracking-widest text-[10px] hover:text-zinc-300 font-bold"}
                >
                  Sold in Rupees (₹)
                </Button>
              )}
            </div>
          )}
          <Card className="bg-zinc-900/40 border-zinc-800/50 shadow-xl overflow-hidden rounded-xl">
          <Table>
            <TableHeader className="bg-zinc-950/80">
              <TableRow className="hover:bg-transparent border-zinc-800/50">
                <TableHead className="px-6 py-4 font-semibold text-zinc-500 uppercase text-[10px] tracking-widest">Order ID</TableHead>
                <TableHead className="py-4 font-semibold text-zinc-500 uppercase text-[10px] tracking-widest">Customer</TableHead>
                <TableHead className="py-4 font-semibold text-zinc-500 uppercase text-[10px] tracking-widest">Partner</TableHead>
                <TableHead className="py-4 font-semibold text-zinc-500 uppercase text-[10px] tracking-widest">Your Value</TableHead>
                <TableHead className="py-4 font-semibold text-zinc-500 uppercase text-[10px] tracking-widest">Status</TableHead>
                <TableHead className="py-4 font-semibold text-zinc-500 uppercase text-[10px] tracking-widest">Date</TableHead>
                <TableHead className="text-right px-6 py-4 font-semibold text-zinc-500 uppercase text-[10px] tracking-widest">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {loading && orders.length === 0 ? (
                <TableRow><TableCell colSpan={7} className="text-center py-24 text-zinc-600 animate-pulse">Syncing transactions...</TableCell></TableRow>
              ) : filteredOrders.length === 0 ? (
                <TableRow><TableCell colSpan={7} className="text-center py-24 text-zinc-600 italic">No records found.</TableCell></TableRow>
              ) : (
                filteredOrders.map(order => {
                  const isSeller = order.seller_id === companyId;
                  
                  // Calculate the specific value for the current user
                  const yourValue = isSeller ? (order.total_amount || 0) : (order.items as any[]).reduce((sum, item) => {
                    const isMyItemAsSupplier = (item.supplierId === companyId);
                    const price = isMyItemAsSupplier ? item.supplierBasePrice : 0;
                    return sum + (price * item.quantity);
                  }, 0);

                  const currency = order.__viewerCurrency === 'INR' ? '₹' : '$';

                  return (
                    <TableRow key={order.id} className="border-zinc-800/40 hover:bg-zinc-800/20 transition-all">
                      <TableCell className="px-6 py-4 font-mono text-[11px] text-zinc-500">
                        #{order.order_number?.toString().padStart(5, '0') || order.id.slice(0, 8)}
                      </TableCell>
                      <TableCell>
                        <div className="flex flex-col">
                          <span className="font-semibold text-zinc-200">{order.first_name} {order.last_name}</span>
                          <span className="text-[10px] text-zinc-500">{order.customer_email}</span>
                        </div>
                      </TableCell>
                      <TableCell>
                        {isSeller ? (
                          <Badge variant="outline" className={cn("text-[9px] uppercase tracking-wider py-0 px-2", order.order_source === 'manual' ? "border-amber-500/20 text-amber-500" : "border-sky-500/20 text-sky-500")}>
                            {order.order_source || 'storefront'}
                          </Badge>
                        ) : (
                          <div className="flex flex-col">
                            <span className="text-xs font-bold text-indigo-400">{(order as any).seller?.company_name || 'Storefront'}</span>
                            <span className="text-[8px] text-zinc-600 font-bold uppercase">Reseller</span>
                          </div>
                        )}
                      </TableCell>
                      <TableCell className="font-semibold text-white">
                         <div className="flex flex-col">
                           <span>{currency}{yourValue.toFixed(2)}</span>
                           <span className="text-[8px] text-zinc-600 font-bold uppercase tracking-tighter">
                             {isSeller ? 'Your Revenue' : 'Your Payout'}
                           </span>
                         </div>
                      </TableCell>
                      <TableCell>
                        <Badge variant="outline" className={cn("text-[10px] uppercase py-0 px-2", 
                          order.status === 'processed' ? "bg-emerald-500/10 text-emerald-400 border-emerald-500/20" :
                          order.status === 'shipped' ? "bg-blue-500/10 text-blue-400 border-blue-500/20" :
                          "bg-zinc-500/10 text-zinc-400 border-zinc-500/20"
                        )}>
                          {order.status}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-zinc-500 text-[11px]">
                        {format(new Date(order.created_at), "MMM d, yyyy")}
                      </TableCell>
                      <TableCell className="text-right px-6">
                        <Button 
                          variant="ghost" 
                          size="sm" 
                          className="h-8 text-zinc-400 hover:text-white rounded-md border border-zinc-800"
                          onClick={() => handleOpenOrderDetails(order)}
                        >
                          View
                        </Button>
                      </TableCell>
                    </TableRow>
                  );
                })
              )}
            </TableBody>
          </Table>
        </Card>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {loading && customers.length === 0 ? (
            <div className="col-span-full text-center py-24 text-zinc-600">Identifying customers...</div>
          ) : filteredCustomers.length === 0 ? (
            <div className="col-span-full text-center py-24 text-zinc-600 italic">No records found.</div>
          ) : (
            filteredCustomers.map(customer => (
              <Card key={customer.id} className="bg-zinc-900 border-zinc-800/60 hover:border-indigo-500/30 transition-all rounded-xl shadow-lg">
                <CardHeader className="p-5 border-b border-zinc-800/50 flex flex-row items-center justify-between space-y-0">
                  <div className="flex items-center gap-4">
                    <div className="w-10 h-10 rounded-lg bg-zinc-800 flex items-center justify-center text-indigo-400">
                      <User className="w-5 h-5" />
                    </div>
                    <div>
                      <CardTitle className="text-sm font-bold text-white leading-none">{customer.first_name} {customer.last_name}</CardTitle>
                      <p className={cn("text-[9px] font-semibold uppercase tracking-wider mt-1", (customer as any).status !== 'guest' ? "text-indigo-400" : "text-amber-400")}>
                        {(customer as any).status !== 'guest' ? "Registered Partner" : "Guest Contact"}
                      </p>
                    </div>
                  </div>
                  <Button 
                    variant="ghost" size="icon" className="h-8 w-8 text-zinc-500 hover:text-white"
                    onClick={() => handleOpenCustomerProfile(customer)}
                  >
                    <ChevronRight className="w-5 h-5" />
                  </Button>
                </CardHeader>
                <CardContent className="p-5 space-y-5">
                  <div className="space-y-2">
                    <div className="flex items-center text-xs text-zinc-500">
                      <Globe className="w-3.5 h-3.5 mr-2 opacity-50" /> {customer.email}
                    </div>
                    <div className="flex items-center text-xs text-zinc-500">
                      <MapPin className="w-3.5 h-3.5 mr-2 opacity-50" /> {customer.phone || 'No phone'}
                    </div>
                  </div>
                  <div className="flex gap-2">
                    <Button 
                      className="flex-1 bg-indigo-600 text-white hover:bg-indigo-700 h-9 text-[10px] font-bold uppercase tracking-wider"
                      onClick={() => handleOpenNewOrder(customer)}
                    >
                      New Order
                    </Button>
                    <Button 
                      variant="outline" 
                      className="flex-1 text-zinc-400 hover:text-white h-9 text-[10px] font-bold uppercase tracking-wider border-zinc-800"
                      onClick={() => handleOpenCustomerProfile(customer)}
                    >
                      Profile
                    </Button>
                  </div>
                </CardContent>
              </Card>
            ))
          )}
        </div>
      )}

      {/* Manual Order Terminal */}
      <Dialog open={isOrderModalOpen} onOpenChange={setIsOrderModalOpen}>
        <DialogContent showCloseButton={false} className="fixed inset-0 !top-0 !left-0 !translate-x-0 !translate-y-0 z-50 !max-w-none !sm:max-w-none w-screen h-screen bg-zinc-950 border-none text-white p-0 overflow-hidden flex flex-col md:flex-row rounded-none animate-in slide-in-from-right duration-300">
          <DialogTitle className="sr-only">POS Terminal</DialogTitle>
          <DialogDescription className="sr-only">Order processing interface</DialogDescription>
          
          <div className="flex flex-col md:flex-row h-full w-full min-h-0 relative">
            {/* Left Workspace: Inventory */}
            <div className={cn(
              "flex-1 min-w-0 border-r border-zinc-900 flex flex-col bg-zinc-950 h-full transition-all",
              isMobileBagOpen ? "hidden md:flex" : "flex"
            )}>
              <div className="p-4 md:p-6 bg-zinc-900/30 border-b border-zinc-900 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 shrink-0">
                <div className="flex items-center gap-3 shrink-0">
                  <ShoppingCart className="w-5 h-5 md:w-6 md:h-6 text-indigo-500" />
                  <h2 className="text-base md:text-lg font-bold tracking-tight uppercase">Picker</h2>
                </div>
                <div className="relative flex-1 w-full max-w-xl">
                  <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-zinc-600" />
                  <input 
                    placeholder="Search inventory..." 
                    className="w-full pl-12 pr-4 py-3 md:py-4 bg-zinc-950 border border-zinc-800 text-sm rounded-xl focus:outline-none focus:border-indigo-500/50" 
                    value={inventorySearch}
                    onChange={(e) => setInventorySearch(e.target.value)}
                  />
                </div>
                <Button variant="ghost" size="icon" onClick={() => setIsOrderModalOpen(false)} className="md:hidden absolute top-4 right-4 h-10 w-10">
                   <X className="w-5 h-5" />
                </Button>
              </div>
              
              <div className="flex-1 overflow-y-auto p-3 md:p-8 min-h-0 custom-scrollbar pb-24 md:pb-8">
                <div className="grid grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4 gap-3 md:gap-6">
                  {filteredInventory.map(item => {
                    const available = item.pieces - (item.hold || 0);
                    return (
                      <Card key={item.id} className="bg-zinc-900 border-zinc-800 hover:border-indigo-500/40 transition-all cursor-pointer group rounded-xl overflow-hidden shadow-lg flex flex-col h-[240px] md:h-[380px]" onClick={() => addToCart(item)}>
                        <div className="h-28 md:h-48 relative overflow-hidden shrink-0">
                          <img src={item.products.image_url} className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105" />
                          <div className="absolute top-2 right-2">
                            <Badge className="bg-zinc-950/90 border-zinc-800 text-[8px] md:text-[10px] font-bold text-indigo-400 px-2 py-0.5">{available}</Badge>
                          </div>
                        </div>
                        <CardContent className="p-2 md:p-5 flex-1 flex flex-col justify-between min-h-0">
                          <div className="space-y-1 md:space-y-3">
                            <p className="text-[10px] md:text-sm font-bold text-white uppercase leading-tight line-clamp-2">{item.products.name}</p>
                            <div className="hidden md:flex gap-1 flex-wrap">
                              {Object.entries(item.attributes || {}).slice(0, 3).map(([k, v]) => (
                                <Badge key={k} variant="outline" className="text-[7px] px-1 h-3 border-zinc-800 text-zinc-500 bg-zinc-950 uppercase">{String(v)}</Badge>
                              ))}
                            </div>
                          </div>
                          <div className="flex items-center justify-between mt-auto pt-2">
                            <span className="text-[8px] md:text-sm font-bold text-white">${item.price}</span>
                            <Button size="xs" className="h-6 w-10 md:h-8 md:w-auto bg-indigo-600 text-[8px] md:text-xs">Add</Button>
                          </div>
                        </CardContent>
                      </Card>
                    );
                  })}
                </div>
              </div>

              {/* Mobile Sticky Summary */}
              {!isMobileBagOpen && (
                <div className="md:hidden fixed bottom-0 left-0 right-0 bg-zinc-900 border-t border-zinc-800 p-4 flex items-center justify-between z-50">
                  <div className="flex flex-col">
                    <span className="text-[10px] text-zinc-500 uppercase font-bold">Total Bag</span>
                    <span className="text-xl font-bold text-white">${totalCartAmount.toFixed(2)}</span>
                  </div>
                  <Button 
                    className="bg-indigo-600 px-6 font-bold"
                    onClick={() => setIsMobileBagOpen(true)}
                  >
                    View Bag ({cart.length})
                  </Button>
                </div>
              )}
            </div>

            {/* Right Sidebar: Checkout */}
            <div className={cn(
              "w-full md:w-[350px] lg:w-[400px] 2xl:w-[480px] bg-zinc-950 flex flex-col border-l border-zinc-900 shadow-2xl shrink-0 h-full min-h-0 transition-all",
              isMobileBagOpen ? "flex" : "hidden md:flex"
            )}>
              <div className="p-4 md:p-6 border-b border-zinc-900 flex items-center justify-between bg-zinc-900/10 shrink-0">
                 <div className="flex items-center gap-2">
                   <button className="md:hidden p-2 -ml-2 text-zinc-400" onClick={() => setIsMobileBagOpen(false)}>
                     <ArrowLeft className="w-5 h-5" />
                   </button>
                   <h2 className="text-xs md:text-sm font-bold uppercase tracking-wider text-indigo-400">Order Terminal</h2>
                 </div>
                 <Button variant="ghost" size="icon" onClick={() => setIsOrderModalOpen(false)} className="hidden md:flex rounded-md hover:bg-zinc-800 h-10 w-10">
                   <X className="w-5 h-5" />
                 </Button>
              </div>

              <div className="flex-1 overflow-y-auto min-h-0 custom-scrollbar p-4 md:p-8 space-y-8">
                {/* Customer Context */}
                <div className="space-y-4">
                  <div className="flex justify-between items-end">
                    <label className="text-[9px] md:text-[10px] font-bold text-zinc-500 uppercase tracking-wider">Customer</label>
                    <Button variant="link" className="h-4 p-0 text-indigo-400 text-[9px] md:text-[10px] font-bold uppercase" onClick={() => setIsNewCustomerModalOpen(true)}>+ New Profile</Button>
                  </div>
                  
                  {selectedCustomer ? (
                    <div className="p-4 bg-zinc-900 border border-zinc-800 rounded-xl flex items-center justify-between">
                      <div className="flex items-center gap-3 overflow-hidden">
                        <div className="w-10 h-10 rounded-lg bg-zinc-800 flex items-center justify-center text-indigo-400 shrink-0">
                           <User className="w-5 h-5" />
                        </div>
                        <div className="truncate">
                          <p className="text-sm font-bold text-white truncate">{selectedCustomer.first_name} {selectedCustomer.last_name}</p>
                          <p className="text-[10px] text-zinc-500 italic">{(selectedCustomer as any).status}</p>
                        </div>
                      </div>
                      <Button variant="ghost" size="icon" onClick={() => setSelectedCustomer(null)} className="h-8 w-8 text-zinc-600"><X className="w-4 h-4" /></Button>
                    </div>
                  ) : (
                    <div className="relative">
                       <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-zinc-600" />
                       <input 
                          placeholder="Search partners..." 
                          className="w-full pl-12 py-4 bg-zinc-900 border border-zinc-800 rounded-xl text-sm focus:outline-none focus:border-indigo-500/50" 
                          value={customerTerminalSearch}
                          onChange={(e) => setCustomerTerminalSearch(e.target.value)}
                       />
                       {terminalCustomerResults.length > 0 && (
                         <div className="absolute top-[calc(100%+6px)] left-0 right-0 bg-zinc-900 border border-zinc-800 rounded-xl overflow-hidden z-50 shadow-2xl">
                           {terminalCustomerResults.map(c => (
                             <button 
                               key={c.email}
                               className="w-full text-left p-4 hover:bg-zinc-800 transition-colors flex items-center gap-4 border-b border-zinc-800/50"
                               onClick={() => handleSelectCustomerFromTerminal(c)}
                             >
                               <div className="w-8 h-8 rounded-md bg-zinc-950 flex items-center justify-center">
                                 <User className="w-4 h-4 text-zinc-500" />
                               </div>
                               <div>
                                 <p className="text-xs font-bold">{c.first_name} {c.last_name}</p>
                                 <p className="text-[9px] text-zinc-600">{c.email}</p>
                               </div>
                             </button>
                           ))}
                         </div>
                       )}
                    </div>
                  )}
                  
                  {selectedCustomer && (
                    <div className="space-y-3">
                      <label className="text-[9px] md:text-[10px] font-bold text-zinc-500 uppercase tracking-wider">Shipping Address</label>
                      {addresses.length > 0 ? (
                        <Select value={selectedAddressId} onValueChange={(val) => setSelectedAddressId(val || "")}>
                          <SelectTrigger className="h-12 bg-zinc-900 border-zinc-800 rounded-xl px-4 text-sm">
                            <SelectValue placeholder="Select address" />
                          </SelectTrigger>
                          <SelectContent className="bg-zinc-950 border-zinc-800 text-white">
                            {addresses.map(addr => (
                              <SelectItem key={addr.id} value={addr.id}>
                                {addr.address}, {addr.city}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      ) : (
                        <Button variant="outline" className="w-full border-dashed border-zinc-800 h-12 text-xs" onClick={() => setIsNewAddressModalOpen(true)}>+ Add Address</Button>
                      )}
                    </div>
                  )}
                </div>

                {/* Settlement */}
                <div className="space-y-4 pt-4 border-t border-zinc-900">
                  <label className="text-[9px] md:text-[10px] font-bold text-zinc-500 uppercase tracking-wider">Payment Method</label>
                  <div className="grid grid-cols-2 gap-3">
                    <Button 
                      variant="outline" 
                      className={cn("h-20 flex flex-col gap-2 rounded-2xl border-2", paymentMethod === 'card' ? "border-indigo-500 bg-indigo-500/5 text-indigo-400" : "border-zinc-800 text-zinc-500")}
                      onClick={() => setPaymentMethod('card')}
                    >
                      <CreditCard className="w-5 h-5" />
                      <span className="text-[9px] font-bold uppercase">Card</span>
                    </Button>
                    <Button 
                      variant="outline" 
                      className={cn("h-20 flex flex-col gap-2 rounded-2xl border-2", paymentMethod === 'cash' ? "border-amber-500 bg-amber-500/5 text-amber-500" : "border-zinc-800 text-zinc-500")}
                      onClick={() => setPaymentMethod('cash')}
                    >
                      <Banknote className="w-5 h-5" />
                      <span className="text-[9px] font-bold uppercase">Cash</span>
                    </Button>
                  </div>
                  {paymentMethod === 'cash' && (
                    <input 
                      type="number" 
                      placeholder="Amount Received" 
                      className="w-full h-12 bg-zinc-900 border border-zinc-800 rounded-xl px-4 text-lg font-bold text-white focus:outline-none focus:border-amber-500/50"
                      value={amountReceived}
                      onChange={(e) => setAmountReceived(e.target.value)}
                    />
                  )}
                </div>

                {/* Bag Items */}
                <div className="space-y-4 pt-4 border-t border-zinc-900">
                  <label className="text-[9px] md:text-[10px] font-bold text-zinc-500 uppercase tracking-wider">Bag ({cart.length})</label>
                  <div className="space-y-3">
                    {cart.map(item => (
                      <div key={item.id} className="flex gap-3 p-3 bg-zinc-900/50 border border-zinc-900 rounded-xl">
                        <div className="w-12 h-16 shrink-0 bg-zinc-900 rounded-md overflow-hidden">
                          <img src={item.products.image_url} className="object-cover w-full h-full" />
                        </div>
                        <div className="flex-1 min-w-0">
                          <div className="flex justify-between items-start">
                            <p className="text-[10px] font-bold uppercase text-white truncate">{item.products.name}</p>
                            <button onClick={() => removeFromCart(item.id)} className="text-zinc-600 ml-1"><Trash2 className="w-3 h-3" /></button>
                          </div>
                          <div className="mt-3 flex items-center justify-between">
                            <div className="flex items-center bg-zinc-950 rounded-lg border border-zinc-800">
                              <button onClick={() => updateCartQuantity(item.id, -1)} className="w-7 h-7 flex items-center justify-center text-zinc-400"><Minus className="w-3 h-3" /></button>
                              <span className="w-7 text-center text-xs font-bold">{item.quantity}</span>
                              <button onClick={() => updateCartQuantity(item.id, 1)} className="w-7 h-7 flex items-center justify-center text-zinc-400"><Plus className="w-3 h-3" /></button>
                            </div>
                            <p className="text-xs font-bold text-white">${(item.price * item.quantity).toFixed(2)}</p>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>

              <div className="p-4 md:p-8 bg-zinc-900 border-t border-zinc-800 shadow-2xl shrink-0">
                <div className="flex justify-between items-center mb-4">
                  <span className="text-sm text-zinc-400">Grand Total</span>
                  <span className="text-2xl font-bold text-white">${totalCartAmount.toFixed(2)}</span>
                </div>
                <Button 
                  className={cn("w-full h-12 font-bold uppercase tracking-widest text-xs", paymentMethod === 'cash' ? "bg-amber-600" : "bg-white text-black hover:bg-zinc-200")}
                  disabled={!selectedCustomer || !selectedAddressId || cart.length === 0 || loading || (paymentMethod === 'cash' && !amountReceived)}
                  onClick={submitManualOrder}
                >
                  {loading ? "Processing..." : `Complete Order`}
                </Button>
              </div>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* Customer Intelligence Dashboard */}
      <Dialog open={isCustomerModalOpen} onOpenChange={setIsCustomerModalOpen}>
        <DialogContent showCloseButton={false} className="fixed inset-0 !top-0 !left-0 !translate-x-0 !translate-y-0 z-50 !max-w-none !sm:max-w-none w-screen h-screen bg-zinc-950 border-none text-white p-0 overflow-hidden flex flex-col rounded-none animate-in slide-in-from-right duration-300">
          <DialogTitle className="sr-only">Customer Profile</DialogTitle>
          <DialogDescription className="sr-only">Customer details and history</DialogDescription>
          
          <div className="h-16 bg-zinc-900/50 border-b border-zinc-800 flex items-center justify-between px-8 shrink-0">
            <div className="flex items-center gap-4">
               <Button variant="ghost" size="icon" onClick={() => setIsCustomerModalOpen(false)} className="rounded-md hover:bg-zinc-800 h-10 w-10">
                 <X className="w-5 h-5" />
               </Button>
               <h2 className="text-sm font-bold uppercase tracking-widest text-zinc-400">Relationship Intelligence</h2>
            </div>
            <Badge variant="outline" className={cn("px-4 py-1 rounded-full text-[9px] font-bold uppercase tracking-wider", (selectedCustomer as any)?.status !== 'guest' ? "border-indigo-500/30 text-indigo-400" : "border-amber-500/30 text-amber-400")}>
               {(selectedCustomer as any)?.status !== 'guest' ? "Registered Partner" : "Guest Account"}
            </Badge>
          </div>

          <div className="flex-1 overflow-y-auto min-h-0 custom-scrollbar">
            <div className="max-w-6xl mx-auto py-16 px-8 space-y-16">
              <div className="flex items-center gap-10 border-b border-zinc-900 pb-12">
                 <div className="w-24 h-24 rounded-3xl bg-indigo-600 flex items-center justify-center text-white text-4xl font-bold shadow-xl border-4 border-zinc-900 shrink-0">
                    {selectedCustomer?.first_name[0]}
                 </div>
                 <div className="space-y-1">
                    <h2 className="text-4xl font-bold tracking-tight uppercase text-white">{selectedCustomer?.first_name} {selectedCustomer?.last_name}</h2>
                    <p className="text-sm text-zinc-500 font-mono tracking-wider uppercase opacity-80 flex items-center gap-2">
                      <User className="w-4 h-4 opacity-50" /> {selectedCustomer?.email}
                    </p>
                 </div>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-12 gap-16">
                <div className="lg:col-span-7 space-y-8">
                  <div className="flex justify-between items-center px-2">
                    <h3 className="text-[10px] font-bold uppercase tracking-[0.3em] text-indigo-500 flex items-center gap-3">
                      <MapPin className="w-4 h-4" /> Registered Points
                    </h3>
                    <Button variant="ghost" className="h-9 px-6 text-[10px] font-bold text-zinc-500 hover:text-white hover:bg-zinc-900 rounded-xl border border-zinc-800 uppercase tracking-widest" onClick={() => setIsNewAddressModalOpen(true)}>+ New Point</Button>
                  </div>
                  <div className="grid grid-cols-1 gap-4">
                    {addresses.map(addr => (
                      <Card 
                        key={addr.id} 
                        className={cn(
                          "p-6 bg-zinc-900/30 border rounded-2xl flex items-center gap-6 hover:border-indigo-500/20 transition-all group cursor-pointer",
                          selectedAddressId === addr.id ? "border-indigo-500/50 bg-indigo-500/5 shadow-indigo-500/5" : "border-zinc-800/50"
                        )}
                        onClick={() => setSelectedAddressId(addr.id)}
                      >
                        <div className={cn(
                          "w-12 h-12 rounded-xl flex items-center justify-center border shrink-0 transition-colors",
                          selectedAddressId === addr.id ? "bg-indigo-600 text-white border-indigo-500" : "bg-zinc-950 text-zinc-800 border-zinc-800/50 group-hover:text-indigo-500"
                        )}>
                          <MapPin className="w-5 h-5" />
                        </div>
                        <div className="flex-1">
                          <p className="text-base font-bold text-zinc-200 uppercase tracking-tight">{addr.address}</p>
                          <p className="text-[10px] text-zinc-600 uppercase font-bold tracking-widest mt-1">{addr.city} · {addr.zip_code}</p>
                        </div>
                        <div className="flex shrink-0">
                          {selectedAddressId === addr.id && <Badge className="bg-indigo-500/20 text-indigo-400 border-none text-[9px] font-bold uppercase tracking-wider px-3">Selected</Badge>}
                          {addr.is_default && selectedAddressId !== addr.id && <Badge className="bg-zinc-800 text-zinc-500 border-none text-[9px] font-bold uppercase tracking-wider px-3">Primary</Badge>}
                        </div>
                      </Card>
                    ))}
                  </div>
                </div>

                <div className="lg:col-span-5 space-y-12">
                  <div className="space-y-6">
                    <h3 className="text-[10px] font-bold uppercase tracking-[0.3em] text-indigo-500">Sales Intelligence</h3>
                    <div className="grid grid-cols-2 gap-4">
                      <div className="p-8 bg-zinc-900/30 border border-zinc-800/50 rounded-3xl text-center shadow-lg group hover:bg-zinc-900/50 transition-all">
                        <p className="text-4xl font-bold text-white group-hover:scale-105 transition-transform italic tabular-nums leading-none">{orders.filter(o => o.customer_email === selectedCustomer?.email).length}</p>
                        <p className="text-[10px] font-bold text-zinc-700 uppercase tracking-wider mt-3">Orders</p>
                      </div>
                      <div className="p-8 bg-zinc-900/30 border border-zinc-800/50 rounded-3xl text-center shadow-lg group hover:bg-zinc-900/50 transition-all">
                        <p className="text-4xl font-bold text-emerald-400 group-hover:scale-105 transition-transform italic tabular-nums leading-none">${orders.filter(o => o.customer_email === selectedCustomer?.email).reduce((sum, o) => sum + o.total_amount, 0).toFixed(0)}</p>
                        <p className="text-[10px] font-bold text-zinc-700 uppercase tracking-wider mt-3">Net Value</p>
                      </div>
                    </div>
                  </div>
                  
                  <div className="space-y-6">
                    <h3 className="text-[10px] font-bold uppercase tracking-[0.3em] text-indigo-500 flex items-center gap-3">
                      <History className="w-5 h-5" /> Activity Log
                    </h3>
                    <div className="space-y-4">
                      {orders.filter(o => o.customer_email === selectedCustomer?.email).map(order => (
                        <div 
                          key={order.id} 
                          className="flex items-center justify-between p-5 bg-zinc-900/20 border border-zinc-800/40 rounded-2xl hover:bg-zinc-900/40 transition-all shadow-md cursor-pointer group"
                          onClick={() => handleOpenOrderDetails(order)}
                        >
                          <div className="flex items-center gap-5">
                            <div className="w-10 h-10 rounded-xl bg-zinc-950 flex items-center justify-center border border-zinc-800 group-hover:border-indigo-500/30 transition-colors">
                              <History className="w-4 h-4 text-zinc-700 group-hover:text-indigo-400" />
                            </div>
                            <div>
                              <p className="text-xs font-bold uppercase tracking-tight text-zinc-300">#{order.order_number || order.id.slice(0, 8)}</p>
                              <p className="text-[9px] text-zinc-600 font-bold uppercase mt-0.5">{format(new Date(order.created_at), "MMM d, yyyy")}</p>
                            </div>
                          </div>
                          <div className="flex items-center gap-6">
                            <span className="text-xl font-bold text-white italic tabular-nums">${order.total_amount.toFixed(2)}</span>
                            <ChevronRight className="w-4 h-4 text-zinc-800 group-hover:text-zinc-400 transition-colors" />
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
          
          <div className="p-8 bg-zinc-900 border-t border-zinc-800 flex justify-center shadow-2xl shrink-0">
            <div className="max-w-xl w-full flex gap-4">
               <Button variant="ghost" className="h-14 px-10 text-zinc-500 hover:text-white font-bold uppercase tracking-widest text-[10px] rounded-xl" onClick={() => setIsCustomerModalOpen(false)}>Close</Button>
               <Button className="flex-1 bg-indigo-600 hover:bg-indigo-700 text-white font-bold uppercase tracking-wider text-[11px] h-14 shadow-lg rounded-xl transition-all" onClick={() => { setIsCustomerModalOpen(false); handleOpenNewOrder(selectedCustomer!); }}>
                  New Transaction
               </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* New Customer Modal */}
      <Dialog open={isNewCustomerModalOpen} onOpenChange={setIsNewCustomerModalOpen}>
        <DialogContent className="bg-zinc-950 border-zinc-800 text-white max-w-sm rounded-2xl p-8 shadow-2xl">
          <DialogHeader className="mb-6">
            <DialogTitle className="text-xl font-bold tracking-tight uppercase">New Customer</DialogTitle>
            <DialogDescription className="text-xs text-zinc-600 font-medium uppercase tracking-wider">Register a new profile</DialogDescription>
          </DialogHeader>
          <div className="grid grid-cols-2 gap-5">
            <div className="space-y-1.5">
              <label className="text-[10px] font-bold text-zinc-600 uppercase tracking-widest">First Name</label>
              <Input className="bg-zinc-900 border-zinc-800 rounded-lg h-11 text-sm" value={newCustomerForm.first_name} onChange={e => setNewCustomerForm({...newCustomerForm, first_name: e.target.value})} />
            </div>
            <div className="space-y-1.5">
              <label className="text-[10px] font-bold text-zinc-600 uppercase tracking-widest">Last Name</label>
              <Input className="bg-zinc-900 border-zinc-800 rounded-lg h-11 text-sm" value={newCustomerForm.last_name} onChange={e => setNewCustomerForm({...newCustomerForm, last_name: e.target.value})} />
            </div>
            <div className="space-y-1.5 col-span-2">
              <label className="text-[10px] font-bold text-zinc-600 uppercase tracking-widest">Email</label>
              <Input className="bg-zinc-900 border-zinc-800 rounded-lg h-11 text-sm" value={newCustomerForm.email} onChange={e => setNewCustomerForm({...newCustomerForm, email: e.target.value})} />
            </div>
            <div className="space-y-1.5 col-span-2">
              <label className="text-[10px] font-bold text-zinc-600 uppercase tracking-widest">Phone</label>
              <Input className="bg-zinc-900 border-zinc-800 rounded-lg h-11 text-sm" value={newCustomerForm.phone} onChange={e => setNewCustomerForm({...newCustomerForm, phone: e.target.value})} />
            </div>
          </div>
          <DialogFooter className="mt-8 gap-3">
            <Button variant="ghost" className="text-zinc-600 rounded-lg text-xs" onClick={() => setIsNewCustomerModalOpen(false)}>Cancel</Button>
            <Button className="bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg text-[10px] font-bold h-11 px-6 uppercase tracking-wider" onClick={handleCreateCustomer}>
              Create Profile
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* New Address Modal */}
      <Dialog open={isNewAddressModalOpen} onOpenChange={setIsNewAddressModalOpen}>
        <DialogContent className="bg-zinc-950 border-zinc-800 text-white max-w-sm rounded-2xl p-8 shadow-2xl">
          <DialogHeader className="mb-6">
            <DialogTitle className="text-xl font-bold tracking-tight uppercase">New Address</DialogTitle>
            <DialogDescription className="text-xs text-zinc-600 font-medium uppercase tracking-wider">Add shipping point</DialogDescription>
          </DialogHeader>
          <div className="space-y-5">
            <div className="space-y-1.5">
              <label className="text-[10px] font-bold text-zinc-600 uppercase tracking-widest">Street Address</label>
              <Input className="bg-zinc-900 border-zinc-800 rounded-lg h-12 text-sm" value={newAddressForm.address} onChange={e => setNewAddressForm({...newAddressForm, address: e.target.value})} />
            </div>
            <div className="grid grid-cols-2 gap-5">
              <div className="space-y-1.5">
                <label className="text-[10px] font-bold text-zinc-600 uppercase tracking-widest">City</label>
                <Input className="bg-zinc-900 border-zinc-800 rounded-lg h-11 text-sm" value={newAddressForm.city} onChange={e => setNewAddressForm({...newAddressForm, city: e.target.value})} />
              </div>
              <div className="space-y-1.5">
                <label className="text-[10px] font-bold text-zinc-600 uppercase tracking-widest">ZIP</label>
                <Input className="bg-zinc-900 border-zinc-800 rounded-lg h-11 text-sm" value={newAddressForm.zip_code} onChange={e => setNewAddressForm({...newAddressForm, zip_code: e.target.value})} />
              </div>
            </div>
          </div>
          <DialogFooter className="mt-8 gap-3">
            <Button variant="ghost" className="text-zinc-600 rounded-lg text-xs" onClick={() => setIsNewAddressModalOpen(false)}>Cancel</Button>
            <Button className="bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg text-[10px] font-bold h-11 px-6 uppercase tracking-wider" onClick={handleAddAddress}>
              Save Point
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
      {/* Order Details Intelligence */}
      <Dialog open={isOrderDetailsModalOpen} onOpenChange={setIsOrderDetailsModalOpen}>
        <DialogContent className="bg-zinc-950 border-zinc-800 text-white max-w-2xl rounded-3xl p-0 overflow-hidden shadow-[0_0_50px_rgba(0,0,0,0.5)]">
          <div className="p-8 bg-zinc-900/50 border-b border-zinc-900 flex justify-between items-center">
            <div className="space-y-1">
              <h2 className="text-xl font-bold tracking-tight uppercase">Order Details</h2>
              <div className="flex items-center gap-2">
                <p className="text-[10px] text-zinc-500 font-bold uppercase tracking-widest">#{selectedOrder?.order_number || selectedOrder?.id.slice(0, 8)} · {selectedOrder && format(new Date(selectedOrder.created_at), "MMMM d, yyyy")}</p>
                {selectedOrder?.seller_id !== companyId && selectedOrder?.seller && (
                  <Badge className="bg-indigo-500/10 text-indigo-400 border-indigo-500/20 text-[8px] uppercase px-2 py-0">Sold via {(selectedOrder as any).seller?.company_name}</Badge>
                )}
              </div>
            </div>
            <Button variant="ghost" size="icon" onClick={() => setIsOrderDetailsModalOpen(false)} className="rounded-xl hover:bg-zinc-800">
              <X className="w-5 h-5" />
            </Button>
          </div>
          
          <div className="p-8 space-y-10 max-h-[70vh] overflow-y-auto custom-scrollbar">
            {/* Customer Snapshot */}
            <div className="grid grid-cols-2 gap-8">
              <div className="space-y-3">
                <label className="text-[9px] font-bold text-zinc-500 uppercase tracking-[0.2em]">Partner Context</label>
                <div className="p-4 bg-zinc-900/30 border border-zinc-900 rounded-2xl">
                  <p className="text-sm font-bold text-white">{selectedOrder?.first_name} {selectedOrder?.last_name}</p>
                  <p className="text-[11px] text-zinc-500 mt-1">{selectedOrder?.customer_email}</p>
                  <p className="text-[11px] text-zinc-600 mt-1">{selectedOrder?.phone}</p>
                </div>
              </div>
              <div className="space-y-3">
                <label className="text-[9px] font-bold text-zinc-500 uppercase tracking-[0.2em]">Logistical Point</label>
                <div className="p-4 bg-zinc-900/30 border border-zinc-900 rounded-2xl">
                  <p className="text-sm font-bold text-white">{selectedOrder?.address}</p>
                  <p className="text-[11px] text-zinc-500 mt-1">{selectedOrder?.city}, {selectedOrder?.zip_code}</p>
                </div>
              </div>
            </div>

            {/* Line Items */}
            <div className="space-y-4">
              <label className="text-[9px] font-bold text-zinc-500 uppercase tracking-[0.2em]">Transaction Registry</label>
              <div className="border border-zinc-900 rounded-2xl overflow-hidden">
                <Table>
                  <TableHeader className="bg-zinc-900/50">
                    <TableRow className="hover:bg-transparent border-zinc-900">
                      <TableHead className="text-[10px] uppercase font-bold text-zinc-600 py-4">Item Description</TableHead>
                      <TableHead className="text-[10px] uppercase font-bold text-zinc-600 text-center py-4">Qty</TableHead>
                      <TableHead className="text-[10px] uppercase font-bold text-zinc-600 text-right py-4">Unit</TableHead>
                      <TableHead className="text-[10px] uppercase font-bold text-zinc-600 text-right py-4">Total</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {(selectedOrder?.items as any[])?.map((item, idx) => {
                      const isSeller = selectedOrder.seller_id === companyId;
                      const isSupplierForThisItem = item.supplierId === companyId;
                      
                      // Priority: If I am the reseller, I see the sold price.
                      const displayPrice = isSeller ? item.price : (isSupplierForThisItem ? item.supplierBasePrice : item.price);
                      const displayCurrency = (isSeller ? item.currency : (isSupplierForThisItem ? item.supplierCurrency : item.currency)) === 'INR' ? '₹' : '$';

                      return (
                        <TableRow key={idx} className="border-zinc-900 hover:bg-zinc-900/20">
                          <TableCell className="py-4">
                            <p className="text-xs font-bold text-zinc-200 uppercase tracking-tight">{item.name}</p>
                            <div className="flex flex-wrap gap-1.5 mt-2">
                              {Object.entries(item.attributes || {})
                                .filter(([k, v]) => v !== null && v !== "" && !['_visible_keys', 'show_to_customer'].includes(k))
                                .map(([k, v]) => (
                                  <span key={k} className="inline-flex items-center px-2 py-0.5 rounded text-[8px] font-bold bg-zinc-900 border border-zinc-800 text-zinc-500 uppercase tracking-tighter">
                                    {k}: {String(v)}
                                  </span>
                                ))}
                            </div>
                            {isSupplierForThisItem && !isSeller && (
                               <Badge variant="outline" className="mt-2 text-[7px] border-indigo-500/20 text-indigo-400 uppercase">Resold by Partner</Badge>
                            )}
                          </TableCell>
                          <TableCell className="text-center font-mono text-xs text-zinc-400">{item.quantity}</TableCell>
                          <TableCell className="text-right font-mono text-xs text-zinc-400">{displayCurrency}{displayPrice}</TableCell>
                          <TableCell className="text-right font-bold text-xs text-white">{displayCurrency}{(displayPrice * item.quantity).toFixed(2)}</TableCell>
                        </TableRow>
                      );
                    })}
                  </TableBody>
                </Table>
              </div>
            </div>

            {/* Settlement Summary */}
            <div className="flex justify-between items-start pt-6 border-t border-zinc-900">
               <div className="space-y-4">
                  <div className="space-y-1">
                    <label className="text-[9px] font-bold text-zinc-500 uppercase tracking-widest">Payment Meta</label>
                    <div className="flex items-center gap-3">
                      <Badge variant="outline" className="border-zinc-800 text-zinc-400 uppercase text-[9px] px-3">
                        {selectedOrder?.payment_method || 'Digital'}
                      </Badge>
                      {selectedOrder?.payment_method === 'cash' && (
                        <span className="text-[10px] text-zinc-600 font-bold uppercase tracking-tight">Received: ${selectedOrder.amount_received}</span>
                      )}
                    </div>
                  </div>
                  <div className="space-y-1">
                    <label className="text-[9px] font-bold text-zinc-500 uppercase tracking-widest">Registry Source</label>
                    <Badge variant="outline" className="border-indigo-500/20 text-indigo-400 uppercase text-[9px] px-3">
                      {selectedOrder?.order_source || 'storefront'}
                    </Badge>
                  </div>
               </div>
               <div className="text-right space-y-3 w-48">
                 {selectedOrder?.pricing_breakdown && selectedOrder.seller_id === companyId && (
                   <div className="space-y-2 text-[10px] font-bold text-zinc-500 uppercase tracking-widest border-b border-zinc-800 pb-3 mb-3">
                     <div className="flex justify-between">
                       <span>Subtotal</span>
                       <span className="text-zinc-300">{(selectedOrder as any)?.__viewerCurrency === 'INR' ? '₹' : '$'}{(selectedOrder.pricing_breakdown.subtotal || 0).toFixed(2)}</span>
                     </div>
                     <div className="flex justify-between">
                       <span>Shipping</span>
                       <span className="text-zinc-300">{(selectedOrder as any)?.__viewerCurrency === 'INR' ? '₹' : '$'}{(selectedOrder.pricing_breakdown.shipping || 0).toFixed(2)}</span>
                     </div>
                     <div className="flex justify-between">
                       <span>Estimated taxes</span>
                       <span className="text-zinc-300">{(selectedOrder as any)?.__viewerCurrency === 'INR' ? '₹' : '$'}{(selectedOrder.pricing_breakdown.taxes || 0).toFixed(2)}</span>
                     </div>
                   </div>
                 )}
                 <div className="space-y-2">
                   <p className="text-[10px] font-bold text-zinc-600 uppercase tracking-[0.2em]">
                     {selectedOrder?.seller_id === companyId ? "Order Total" : "Payout Value"}
                   </p>
                   <p className="text-4xl font-bold text-white italic tabular-nums leading-none">
                      {(selectedOrder as any)?.__viewerCurrency === 'INR' ? '₹' : '$'}
                      {selectedOrder?.seller_id === companyId 
                        ? (selectedOrder.total_amount || 0).toFixed(2)
                        : (selectedOrder?.items as any[])?.reduce((sum, item) => sum + (item.supplierBasePrice * item.quantity), 0).toFixed(2)
                      }
                   </p>
                   <div className="flex items-center justify-end gap-2 text-emerald-400 pt-1">
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      <span className="text-[10px] font-bold uppercase tracking-widest">Settled</span>
                   </div>
                 </div>
               </div>
            </div>
          </div>
          
          <div className="p-8 bg-zinc-950 border-t border-zinc-900 flex gap-4">
             <Button variant="outline" className="flex-1 h-12 rounded-xl border-zinc-800 text-zinc-400 font-bold uppercase text-[10px] tracking-widest" onClick={() => setIsOrderDetailsModalOpen(false)}>Close Registry</Button>
             <Button className="flex-1 h-12 rounded-xl bg-white text-black font-bold uppercase text-[10px] tracking-widest hover:bg-zinc-200">Print Receipt</Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
