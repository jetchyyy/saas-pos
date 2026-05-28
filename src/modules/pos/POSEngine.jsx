import React, { useState, useEffect } from "react";
import { useAuth } from "../../contexts/AuthContext";
import { useTenant } from "../../contexts/TenantContext";
import { useCart } from "../../contexts/CartContext";
import { usePermissions } from "../../hooks/usePermissions";
import { getProducts, getCompanyStaff, getReceiptTemplate } from "../../services/db";
import { useBranchStocks } from "../../hooks/useRealtimeStock";
import { 
  Search, 
  Tag, 
  Trash2, 
  Plus, 
  Minus, 
  User, 
  Coins, 
  Settings, 
  CreditCard, 
  Printer, 
  Percent, 
  Wrench, 
  UtensilsCrossed, 
  Sparkles,
  ShoppingBag,
  Scale
} from "lucide-react";
import ReceiptPreview from "../../components/receipt/ReceiptPreview";


export const POSEngine = () => {
  const { userProfile } = useAuth();
  const { company, currentBranch } = useTenant();
  const { hasPermission } = usePermissions();
  const { stocks, loading: stocksLoading } = useBranchStocks();
  
  const { 
    cartItems, 
    customer, 
    discount, 
    serviceCharge, 
    repairDetails, 
    totals,
    addToCart, 
    removeFromCart, 
    updateQty, 
    setCustomer, 
    setDiscount, 
    setServiceCharge, 
    setRepairDetails, 
    clearCart, 
    checkout 
  } = useCart();

  // State
  const [products, setProducts] = useState([]);
  const [staffList, setStaffList] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedCategory, setSelectedCategory] = useState("All");
  
  // Checkout Modal State
  const [isCheckoutOpen, setIsCheckoutOpen] = useState(false);
  const [paymentMethod, setPaymentMethod] = useState("cash");
  const [amountTendered, setAmountTendered] = useState(0);
  const [change, setChange] = useState(0);
  const [receiptTxnId, setReceiptTxnId] = useState(null);
  const [receiptTemplate, setReceiptTemplate] = useState(null);
  const [completedSale, setCompletedSale] = useState(null);
  
  // Modifiers Overlay State
  const [modifyingProduct, setModifyingProduct] = useState(null);
  const [selectedModifiers, setSelectedModifiers] = useState([]); // Array of { name, value }

  // Ukay-Ukay barcode auto-adder state
  const [barcodeInput, setBarcodeInput] = useState("");

  // Load products and staff
  useEffect(() => {
    if (!userProfile || !userProfile.companyId) return;
    const companyId = userProfile.companyId;

    const loadData = async () => {
      setLoading(true);
      try {
        const prodData = await getProducts(companyId);
        setProducts(prodData);

        const usersData = await getCompanyStaff(companyId);
        setStaffList(usersData);

        const templateData = await getReceiptTemplate(companyId, "default");
        setReceiptTemplate(templateData);
      } catch (err) {
        console.error("Error loading products/staff:", err);
      } finally {
        setLoading(false);
      }
    };

    loadData();
  }, [userProfile]);

  // Update change calculation
  useEffect(() => {
    if (completedSale) return;
    const changeAmt = amountTendered - totals.total;
    setChange(changeAmt > 0 ? changeAmt : 0);
  }, [amountTendered, totals.total, completedSale]);



  // Helper properties
  const isRestaurant = company?.businessType === "restaurant";
  const isBikeOrService = company?.businessType === "bike_shop" || company?.businessType === "service";
  const isUkayUkay = company?.businessType === "ukay_ukay";
  const isSariSari = company?.businessType === "sari_sari";

  const categories = ["All", ...new Set(products.map(p => p.category).filter(Boolean))];

  // Filter products
  const filteredProducts = products.filter(p => {
    const matchesSearch = p.name.toLowerCase().includes(searchQuery.toLowerCase()) || 
                          (p.sku && p.sku.includes(searchQuery));
    const matchesCategory = selectedCategory === "All" || p.category === selectedCategory;
    return matchesSearch && matchesCategory;
  });

  // Handle barcode submit (Ukay-Ukay / Retail fast mode)
  const handleBarcodeSubmit = (e) => {
    e.preventDefault();
    if (!barcodeInput) return;
    const product = products.find(p => p.sku === barcodeInput);
    if (product) {
      // In Ukay-Ukay, limit quantity to 1 since items are unique
      if (isUkayUkay) {
        addToCart(product, 1);
      } else {
        addToCart(product, 1);
      }
      setBarcodeInput("");
    } else {
      alert("Product not found with SKU: " + barcodeInput);
    }
  };

  // Open Modifier modal or add directly
  const handleProductClick = (product, isTingiSelected = false) => {
    // Check if stock is available (for non-service items)
    const availableStock = stocks[product.id] || 0;
    const currentCartQty = cartItems.find(i => i.productId === product.id)?.quantity || 0;
    
    if (product.category !== "Services" && availableStock - currentCartQty <= 0) {
      alert("Insufficient stock in this branch!");
      return;
    }

    if (isRestaurant && product.businessSpecific?.modifiers?.length > 0) {
      setModifyingProduct(product);
      setSelectedModifiers([]);
    } else {
      addToCart(product, 1, [], isTingiSelected);
    }
  };

  const submitModifiers = () => {
    if (modifyingProduct) {
      addToCart(modifyingProduct, 1, selectedModifiers);
      setModifyingProduct(null);
      setSelectedModifiers([]);
    }
  };

  const handleModifierToggle = (modifierName, choiceValue) => {
    setSelectedModifiers(prev => {
      const idx = prev.findIndex(m => m.name === modifierName);
      if (idx > -1) {
        const next = [...prev];
        next[idx] = { name: modifierName, value: choiceValue };
        return next;
      }
      return [...prev, { name: modifierName, value: choiceValue }];
    });
  };

  // Checkout process
  const handleCheckoutSubmit = async () => {
    try {
      const saleDetails = {
        items: [...cartItems],
        totals: { ...totals },
        customer: customer ? { ...customer } : null
      };

      const res = await checkout(paymentMethod, parseFloat(amountTendered));
      if (res.success) {
        setCompletedSale(saleDetails);
        setReceiptTxnId(res.transactionId);
        // Delay print to ensure the receipt template is fully loaded and rendered in DOM.
        // 600ms allows for Firestore template fetch + React re-render cycle.
        setTimeout(() => {
          window.print();
        }, 600);
      } else {
        alert("Transaction failed: " + res.error);
      }
    } catch (err) {
      console.error(err);
      alert("Error checking out: " + err.message);
    }
  };

  const handleFinishSale = () => {
    setIsCheckoutOpen(false);
    setReceiptTxnId(null);
    setAmountTendered(0);
    setChange(0);
    setCompletedSale(null);
  };

  return (
    <div className="h-[calc(100vh-88px)] flex gap-6 overflow-hidden">
      {/* Left panel: Catalog and search */}
      <div className="flex-1 flex flex-col h-full min-w-0">
        
        {/* Search, category bar, business specific selectors */}
        <div className="bg-white dark:bg-slate-800 p-4 rounded-2xl border border-slate-100 dark:border-slate-700/60 shadow-sm space-y-3 mb-4 shrink-0 transition-colors duration-300">
          <div className="flex flex-col md:flex-row gap-3">
            {/* Search Input */}
            <div className="relative flex-1">
              <Search className="absolute left-3 top-3 w-4 h-4 text-slate-400" />
              <input
                type="text"
                placeholder="Search products by name or barcode (SKU)..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl py-2 pl-10 pr-4 text-sm focus:outline-none focus:ring-2 focus:ring-purple-500 text-slate-700 dark:text-slate-200"
              />
            </div>

            {/* Ukay-Ukay or Retail Barcode quick scanner input */}
            {(isUkayUkay || !isRestaurant) && (
              <form onSubmit={handleBarcodeSubmit} className="relative w-full md:w-64">
                <input
                  type="text"
                  placeholder="Barcode quick scan..."
                  value={barcodeInput}
                  onChange={(e) => setBarcodeInput(e.target.value)}
                  className="w-full bg-purple-50/50 dark:bg-slate-900 border border-purple-200 dark:border-slate-700 rounded-xl py-2 px-4 text-sm focus:outline-none focus:ring-2 focus:ring-purple-500 font-mono text-purple-600 dark:text-purple-400 font-bold"
                />
              </form>
            )}
          </div>

          {/* Restaurant Tables Selector */}
          {isRestaurant && (
            <div className="flex items-center gap-2 border-t border-slate-100 dark:border-slate-700 pt-3 overflow-x-auto">
              <UtensilsCrossed className="w-4 h-4 text-purple-500 shrink-0" />
              <span className="text-xs font-bold text-slate-400 uppercase tracking-wider shrink-0 mr-2">Tables:</span>
              <div className="flex gap-1.5">
                {["Takeout", "Table 1", "Table 2", "Table 3", "Table 4", "Table 5", "Table 6", "Table 7", "Table 8"].map(tab => {
                  const isSelected = customer?.table === tab;
                  return (
                    <button
                      key={tab}
                      onClick={() => setCustomer({ ...customer, table: tab })}
                      className={`px-3 py-1 rounded-full text-xs font-bold transition-all cursor-pointer ${
                        isSelected 
                          ? "bg-purple-600 text-white shadow-md shadow-purple-500/10" 
                          : "bg-slate-100 dark:bg-slate-900 text-slate-500 hover:bg-slate-200 dark:hover:bg-slate-800"
                      }`}
                    >
                      {tab}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Category Tabs */}
          <div className="flex items-center gap-1 overflow-x-auto pt-1 pb-1">
            {categories.map(cat => (
              <button
                key={cat}
                onClick={() => setSelectedCategory(cat)}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer shrink-0 transition-colors ${
                  selectedCategory === cat
                    ? "bg-slate-800 dark:bg-white text-white dark:text-slate-900"
                    : "text-slate-400 dark:text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-900"
                }`}
              >
                {cat}
              </button>
            ))}
          </div>
        </div>

        {/* Product Grid */}
        <div className="flex-1 overflow-y-auto min-h-0 bg-white dark:bg-slate-800/40 rounded-3xl p-4 border border-slate-100 dark:border-slate-800 shadow-inner">
          {loading ? (
            <div className="h-full flex items-center justify-center text-sm text-slate-400">Loading catalog...</div>
          ) : filteredProducts.length === 0 ? (
            <div className="h-full flex items-center justify-center text-sm text-slate-400">No products found.</div>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4">
              {filteredProducts.map(p => {
                const stockLevel = stocks[p.id] !== undefined ? stocks[p.id] : 0;
                const isService = p.category === "Services";
                
                return (
                  <div
                    key={p.id}
                    className="bg-white dark:bg-slate-800 border border-slate-100 dark:border-slate-700/60 rounded-2xl p-3 flex flex-col justify-between hover:shadow-lg transition-all group hover:scale-[1.01]"
                  >
                    <div className="space-y-1.5">
                      <div className="flex justify-between items-start gap-1">
                        <span className="text-xs text-slate-400 uppercase tracking-wider font-semibold truncate">{p.category || "General"}</span>
                        
                        {/* Stock status indicator */}
                        {!isService && (
                          <span className={`text-[10px] font-bold px-1.5 py-0.5 rounded-full ${
                            stockLevel <= 5 
                              ? "bg-red-50 dark:bg-red-950/20 text-red-500 border border-red-100 dark:border-red-900/30" 
                              : "bg-slate-50 dark:bg-slate-900 text-slate-500"
                          }`}>
                            Qty: {stockLevel}
                          </span>
                        )}
                      </div>
                      
                      <h4 className="text-sm font-bold text-slate-800 dark:text-slate-200 line-clamp-2 min-h-[40px] group-hover:text-purple-600 transition-colors">
                        {p.name}
                      </h4>
                    </div>

                    <div className="mt-3 pt-3 border-t border-slate-50 dark:border-slate-700/50 flex flex-col gap-1.5">
                      {/* Pricing Row */}
                      <div className="flex items-baseline justify-between">
                        <span className="text-sm font-black text-slate-800 dark:text-slate-100">
                          ₱{p.price.toFixed(2)}
                        </span>
                        
                        {isSariSari && p.businessSpecific?.tingiPrice && (
                          <span className="text-[10px] text-purple-600 dark:text-purple-400 font-bold bg-purple-50 dark:bg-purple-950/20 px-1 py-0.5 rounded">
                            Tingi: ₱{p.businessSpecific.tingiPrice.toFixed(2)}
                          </span>
                        )}
                      </div>

                      {/* Add Action Buttons */}
                      {isSariSari && p.businessSpecific?.tingiPrice ? (
                        <div className="grid grid-cols-2 gap-1.5">
                          <button
                            onClick={() => handleProductClick(p, false)}
                            className="bg-purple-600 hover:bg-purple-700 text-white text-[10px] py-1.5 px-2 rounded-xl font-bold transition-all cursor-pointer"
                          >
                            Whole
                          </button>
                          <button
                            onClick={() => handleProductClick(p, true)}
                            className="bg-amber-500 hover:bg-amber-600 text-white text-[10px] py-1.5 px-2 rounded-xl font-bold transition-all cursor-pointer flex items-center justify-center gap-0.5"
                          >
                            <Scale className="w-3 h-3" /> Tingi
                          </button>
                        </div>
                      ) : (
                        <button
                          onClick={() => handleProductClick(p)}
                          className="w-full bg-slate-100 hover:bg-purple-600 dark:bg-slate-900 dark:hover:bg-purple-600 hover:text-white text-slate-600 dark:text-slate-300 py-1.5 rounded-xl font-bold text-xs transition-all cursor-pointer flex items-center justify-center gap-1"
                        >
                          <Plus className="w-3.5 h-3.5" /> Add to Cart
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* Right panel: Active Cart panel */}
      <div className="w-96 bg-white dark:bg-slate-800 border border-slate-100 dark:border-slate-700/60 rounded-3xl flex flex-col justify-between shadow-lg overflow-hidden shrink-0 transition-colors duration-300">
        
        {/* Cart Header */}
        <div className="p-4 border-b border-slate-100 dark:border-slate-700 flex justify-between items-center bg-slate-50 dark:bg-slate-900/20">
          <div className="flex items-center gap-2">
            <ShoppingBag className="w-5 h-5 text-purple-600" />
            <h3 className="font-bold text-sm text-slate-800 dark:text-white">Active Order</h3>
          </div>
          <button
            onClick={clearCart}
            disabled={cartItems.length === 0}
            className="text-xs text-red-500 hover:text-red-600 font-semibold cursor-pointer disabled:opacity-50"
          >
            Clear
          </button>
        </div>

        {/* Customer & Service Detail inputs */}
        <div className="px-4 py-3 border-b border-slate-100 dark:border-slate-700 space-y-2 bg-slate-50/50 dark:bg-slate-900/10">
          
          {/* Customer Input */}
          <div className="flex gap-2">
            <div className="relative flex-1">
              <User className="absolute left-2.5 top-2.5 w-3.5 h-3.5 text-slate-400" />
              <input
                type="text"
                placeholder="Customer Name..."
                value={customer?.name || ""}
                onChange={(e) => setCustomer({ ...customer, name: e.target.value })}
                className="w-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg py-1.5 pl-8 pr-3 text-xs focus:outline-none focus:ring-1 focus:ring-purple-500 text-slate-700 dark:text-slate-200"
              />
            </div>
            <input
              type="text"
              placeholder="Phone..."
              value={customer?.phone || ""}
              onChange={(e) => setCustomer({ ...customer, phone: e.target.value })}
              className="w-28 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg py-1.5 px-3 text-xs focus:outline-none focus:ring-1 focus:ring-purple-500 text-slate-700 dark:text-slate-200"
            />
          </div>

          {/* Bike Shop Mechanic / Repair Tracking Assignment */}
          {isBikeOrService && (
            <div className="p-2 bg-purple-50/50 dark:bg-slate-900/40 rounded-xl space-y-2 border border-purple-100 dark:border-slate-700/60">
              <div className="flex items-center gap-1.5">
                <Wrench className="w-3.5 h-3.5 text-purple-600" />
                <span className="text-[10px] font-bold text-purple-700 dark:text-purple-400 uppercase tracking-wider">Service & Repairs</span>
              </div>
              
              <div className="grid grid-cols-2 gap-2">
                {/* Mechanic Picker */}
                <div>
                  <label className="block text-[9px] text-slate-400 mb-0.5">Assign Mechanic/Staff</label>
                  <select
                    value={repairDetails.mechanicId || ""}
                    onChange={(e) => {
                      const staff = staffList.find(s => s.id === e.target.value);
                      setRepairDetails({
                        ...repairDetails,
                        isRepair: true,
                        mechanicId: e.target.value,
                        mechanicName: staff ? staff.name : ""
                      });
                    }}
                    className="w-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-md py-1 px-1.5 text-[10px] focus:outline-none"
                  >
                    <option value="">Unassigned</option>
                    {staffList.map(s => (
                      <option key={s.id} value={s.id}>{s.name}</option>
                    ))}
                  </select>
                </div>

                {/* Service Labor Fee Input */}
                <div>
                  <label className="block text-[9px] text-slate-400 mb-0.5">Labor/Service Charge</label>
                  <input
                    type="number"
                    min="0"
                    placeholder="₱0.00"
                    value={serviceCharge || ""}
                    onChange={(e) => setServiceCharge(parseFloat(e.target.value) || 0)}
                    className="w-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-md py-1 px-1.5 text-[10px] focus:outline-none"
                  />
                </div>
              </div>

              {/* Repair Notes */}
              <input
                type="text"
                placeholder="Job description / notes..."
                value={repairDetails.notes || ""}
                onChange={(e) => setRepairDetails({
                  ...repairDetails,
                  isRepair: true,
                  notes: e.target.value
                })}
                className="w-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-md py-1 px-1.5 text-[10px] focus:outline-none"
              />
            </div>
          )}
        </div>

        {/* Cart Item List */}
        <div className="flex-1 overflow-y-auto p-4 space-y-3 min-h-0">
          {cartItems.length === 0 ? (
            <div className="h-full flex flex-col items-center justify-center text-slate-400">
              <ShoppingBag className="w-8 h-8 opacity-20 mb-2" />
              <span className="text-xs font-semibold">Cart is empty</span>
            </div>
          ) : (
            cartItems.map(item => (
              <div 
                key={item.cartKey}
                className="flex items-start justify-between gap-3 p-3 bg-slate-50 dark:bg-slate-900/30 border border-slate-100 dark:border-slate-800 rounded-xl"
              >
                <div className="flex-1 min-w-0">
                  <div className="font-bold text-xs text-slate-800 dark:text-slate-200 truncate">
                    {item.name}
                  </div>
                  <div className="text-[10px] text-slate-400 flex items-center gap-1 mt-0.5">
                    <span>₱{item.price.toFixed(2)}</span>
                    {item.isTingi && <span className="bg-amber-100 dark:bg-amber-950 text-amber-700 dark:text-amber-400 text-[8px] font-bold px-1 rounded">Tingi</span>}
                  </div>
                  {/* Render modifiers if any */}
                  {item.modifiers && item.modifiers.length > 0 && (
                    <div className="flex flex-wrap gap-1 mt-1">
                      {item.modifiers.map(m => (
                        <span key={m.name} className="bg-purple-50 dark:bg-purple-950 text-purple-600 dark:text-purple-400 text-[8px] font-bold px-1.5 py-0.5 rounded-full">
                          {m.name}: {m.value}
                        </span>
                      ))}
                    </div>
                  )}
                </div>

                <div className="flex items-center gap-2">
                  {/* Quantity adjustments */}
                  <div className="flex items-center border border-slate-200 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-900">
                    <button
                      onClick={() => updateQty(item.cartKey, item.quantity - (item.isTingi ? 0.25 : 1))}
                      className="p-1 text-slate-500 hover:text-purple-600 cursor-pointer"
                    >
                      <Minus className="w-3 h-3" />
                    </button>
                    <span className="text-xs font-bold text-slate-800 dark:text-slate-100 min-w-[20px] text-center">
                      {item.quantity}
                    </span>
                    <button
                      onClick={() => updateQty(item.cartKey, item.quantity + (item.isTingi ? 0.25 : 1))}
                      className="p-1 text-slate-500 hover:text-purple-600 cursor-pointer"
                    >
                      <Plus className="w-3 h-3" />
                    </button>
                  </div>

                  {/* Remove */}
                  <button
                    onClick={() => removeFromCart(item.cartKey)}
                    className="p-1 text-red-500 hover:text-red-600 cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))
          )}
        </div>

        {/* Calculation summary & Checkout button */}
        <div className="p-4 border-t border-slate-100 dark:border-slate-700 space-y-4 bg-slate-50 dark:bg-slate-900/20">
          <div className="space-y-1.5">
            {/* Subtotal */}
            <div className="flex justify-between text-xs font-semibold text-slate-500">
              <span>Subtotal</span>
              <span>₱{totals.subtotal.toFixed(2)}</span>
            </div>

            {/* Discount Picker */}
            <div className="flex justify-between items-center text-xs font-semibold text-slate-500">
              <span className="flex items-center gap-1">
                <Percent className="w-3.5 h-3.5 text-purple-500" /> Discount
              </span>
              <div className="flex items-center gap-1.5">
                <select
                  value={discount.type}
                  onChange={(e) => setDiscount({ ...discount, type: e.target.value })}
                  className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded p-0.5 text-[10px]"
                >
                  <option value="percentage">%</option>
                  <option value="flat">₱</option>
                </select>
                <input
                  type="number"
                  min="0"
                  className="w-12 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded p-0.5 text-[10px] text-right"
                  value={discount.value || ""}
                  onChange={(e) => setDiscount({ ...discount, value: parseFloat(e.target.value) || 0 })}
                />
              </div>
            </div>

            {/* Service Charge */}
            {serviceCharge > 0 && (
              <div className="flex justify-between text-xs font-semibold text-slate-500">
                <span>Labor/Service fee</span>
                <span>₱{totals.serviceCharge.toFixed(2)}</span>
              </div>
            )}

            {/* Tax */}
            <div className="flex justify-between text-xs font-semibold text-slate-500">
              <span>VAT (12%)</span>
              <span>₱{totals.taxAmt.toFixed(2)}</span>
            </div>

            {/* Total */}
            <div className="flex justify-between text-base font-black text-slate-800 dark:text-white pt-1.5 border-t border-slate-200 dark:border-slate-700">
              <span>Total</span>
              <span>₱{totals.total.toFixed(2)}</span>
            </div>
          </div>

          <button
            onClick={() => setIsCheckoutOpen(true)}
            disabled={cartItems.length === 0}
            className="w-full bg-gradient-to-r from-purple-600 to-indigo-600 hover:from-purple-700 hover:to-indigo-700 text-white font-black text-sm rounded-xl py-3 shadow-md shadow-purple-600/10 hover:shadow-lg transition-all cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
          >
            Charge Transaction
          </button>
        </div>
      </div>

      {/* CHECKOUT MODAL OVERLAY */}
      {isCheckoutOpen && (
        <div className="fixed inset-0 bg-slate-950/70 z-50 flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-3xl w-full max-w-4xl max-h-[90vh] overflow-hidden flex flex-col md:flex-row shadow-2xl relative">
            
            {/* Modal close */}
            {!receiptTxnId && (
              <button 
                onClick={() => setIsCheckoutOpen(false)}
                className="absolute top-4 right-4 text-slate-400 hover:text-slate-600 dark:hover:text-white font-bold cursor-pointer text-sm"
              >
                ✕
              </button>
            )}

            {/* Left side: Checkout calculations */}
            <div className="p-6 md:w-1/2 flex flex-col justify-between">
              <div>
                <h3 className="text-xl font-bold text-slate-800 dark:text-white mb-1">Billing Summary</h3>
                <p className="text-xs text-slate-400 mb-6">Select payment method and input amount tendered</p>

                {/* Total box */}
                <div className="bg-slate-50 dark:bg-slate-900 p-4 rounded-2xl border border-slate-100 dark:border-slate-800 mb-5">
                  <div className="text-xs font-semibold text-slate-400 uppercase tracking-wider">Amount Due</div>
                  <div className="text-3xl font-black text-slate-800 dark:text-white mt-1">₱{(completedSale ? completedSale.totals.total : totals.total).toFixed(2)}</div>
                </div>

                {/* Payment Method Selector */}
                <div className="space-y-2 mb-5">
                  <label className="block text-xs font-semibold text-slate-400 uppercase tracking-wider">Payment Method</label>
                  <div className="grid grid-cols-3 gap-2">
                    {[
                      { id: "cash", label: "Cash", icon: Coins },
                      { id: "card", label: "Card", icon: CreditCard },
                      { id: "mobile", label: "E-Wallet", icon: Sparkles }
                    ].map(pm => {
                      const isSelected = paymentMethod === pm.id;
                      const Icon = pm.icon;
                      return (
                        <button
                          key={pm.id}
                          type="button"
                          onClick={() => setPaymentMethod(pm.id)}
                          className={`p-3 border rounded-xl flex flex-col items-center gap-1.5 cursor-pointer transition-all ${
                            isSelected 
                              ? "border-purple-600 bg-purple-50/50 dark:bg-purple-950/20 text-purple-700 dark:text-purple-400"
                              : "border-slate-200 dark:border-slate-700 hover:bg-slate-50"
                          }`}
                        >
                          <Icon className="w-5 h-5" />
                          <span className="text-[10px] font-bold">{pm.label}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Amount Tendered Input */}
                <div className="space-y-1">
                  <label className="block text-xs font-semibold text-slate-400 uppercase tracking-wider">Amount Tendered</label>
                  <input
                    type="number"
                    min="0"
                    placeholder="₱0.00"
                    disabled={!!receiptTxnId}
                    className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl py-3 px-4 font-black text-lg focus:outline-none focus:ring-2 focus:ring-purple-500 text-slate-700 dark:text-slate-200"
                    value={amountTendered || ""}
                    onChange={(e) => setAmountTendered(parseFloat(e.target.value) || 0)}
                  />
                  {paymentMethod === "cash" && !receiptTxnId && (
                    <div className="flex flex-wrap gap-1.5 mt-2">
                      <button
                        type="button"
                        onClick={() => setAmountTendered(totals.total)}
                        className="bg-purple-50 hover:bg-purple-100 dark:bg-slate-700 dark:hover:bg-slate-600 text-purple-700 dark:text-purple-300 text-[10px] font-extrabold px-3 py-1.5 rounded-lg transition-all cursor-pointer border border-purple-100 dark:border-purple-900/30"
                      >
                        Exact Amount
                      </button>
                      {[50, 100, 200, 500, 1000].map(den => {
                        // Only show helpful denominations relative to the total due
                        if (den < totals.total && den * 2 < totals.total) return null;
                        return (
                          <button
                            key={den}
                            type="button"
                            onClick={() => setAmountTendered(den)}
                            className="bg-slate-100 hover:bg-slate-200 dark:bg-slate-700 dark:hover:bg-slate-600 text-slate-700 dark:text-slate-200 text-[10px] font-extrabold px-3 py-1.5 rounded-lg transition-all cursor-pointer border border-slate-200 dark:border-slate-600"
                          >
                            ₱{den}
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>

                {/* Change calculation */}
                {paymentMethod === "cash" && (
                  <div className="mt-4 flex justify-between items-center text-sm font-semibold text-slate-500">
                    <span>Change</span>
                    <span className="font-extrabold text-slate-800 dark:text-white">₱{change.toFixed(2)}</span>
                  </div>
                )}
              </div>

              {/* Action checkout button */}
              <div className="pt-6 border-t border-slate-100 dark:border-slate-700/50">
                {receiptTxnId ? (
                  <button
                    onClick={handleFinishSale}
                    className="w-full bg-slate-800 hover:bg-slate-950 text-white rounded-xl py-3 font-bold text-sm transition-all cursor-pointer text-center"
                  >
                    Finish & New Sale
                  </button>
                ) : (
                  <button
                    onClick={handleCheckoutSubmit}
                    disabled={amountTendered < totals.total && paymentMethod === "cash"}
                    className="w-full bg-purple-600 hover:bg-purple-700 text-white rounded-xl py-3 font-bold text-sm shadow-md transition-all cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    Confirm Checkout (₱{totals.total.toFixed(2)})
                  </button>
                )}
              </div>
            </div>

            {/* Right side: Realtime Receipt Printable / Digital display */}
            <div className="md:w-1/2 bg-slate-50 dark:bg-slate-900/60 p-6 flex flex-col justify-between border-l border-slate-100 dark:border-slate-700/60 overflow-y-auto">
              <div>
                <h4 className="text-sm font-bold text-slate-400 mb-4 flex items-center gap-1">
                  <Printer className="w-4 h-4" /> Live Receipt Preview
                </h4>
                
                <div className="bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-2xl p-4 shadow-sm font-mono max-h-[50vh] overflow-y-auto">
                  <ReceiptPreview 
                    txnId={receiptTxnId || "TXN-PREVIEW-12345"}
                    customer={completedSale ? completedSale.customer : customer}
                    cartItems={completedSale ? completedSale.items : cartItems}
                    totals={completedSale ? completedSale.totals : totals}
                    paymentMethod={paymentMethod}
                    amountTendered={amountTendered}
                    change={change}
                    template={receiptTemplate}
                  />
                </div>
              </div>
            </div>

          </div>
        </div>
      )}

      {/* RESTAURANT MODIFIERS MODAL OVERLAY */}
      {modifyingProduct && (
        <div className="fixed inset-0 bg-slate-950/70 z-50 flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-3xl w-full max-w-md p-6 shadow-2xl space-y-4">
            <h3 className="text-lg font-bold text-slate-850 dark:text-white">
              Customize {modifyingProduct.name}
            </h3>

            <div className="space-y-4 max-h-[40vh] overflow-y-auto">
              {modifyingProduct.businessSpecific?.modifiers?.map(mod => (
                <div key={mod.name} className="space-y-2">
                  <span className="text-xs font-bold text-slate-400 uppercase tracking-wider">{mod.name}</span>
                  <div className="grid grid-cols-2 gap-2">
                    {mod.options?.map(opt => {
                      const isSelected = selectedModifiers.find(sm => sm.name === mod.name && sm.value === opt);
                      return (
                        <button
                          key={opt}
                          type="button"
                          onClick={() => handleModifierToggle(mod.name, opt)}
                          className={`p-2 border rounded-xl text-xs font-bold cursor-pointer transition-all text-center ${
                            isSelected 
                              ? "border-purple-600 bg-purple-50/50 dark:bg-purple-950/20 text-purple-700 dark:text-purple-400"
                              : "border-slate-200 dark:border-slate-700 hover:bg-slate-50"
                          }`}
                        >
                          {opt}
                        </button>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>

            <div className="flex gap-2 pt-2 border-t border-slate-100 dark:border-slate-700/50">
              <button
                onClick={() => setModifyingProduct(null)}
                className="flex-1 bg-slate-100 hover:bg-slate-200 dark:bg-slate-900 dark:hover:bg-slate-800 text-slate-500 rounded-xl py-2.5 text-sm font-semibold cursor-pointer"
              >
                Cancel
              </button>
              <button
                onClick={submitModifiers}
                className="flex-1 bg-purple-600 hover:bg-purple-700 text-white rounded-xl py-2.5 text-sm font-semibold cursor-pointer"
              >
                Apply & Add
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
export default POSEngine;
