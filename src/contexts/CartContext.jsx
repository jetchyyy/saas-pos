import React, { createContext, useContext, useState, useEffect } from "react";
import { useAuth } from "./AuthContext";
import { useTenant } from "./TenantContext";
import { updateLiveCart, updateLiveStock, sendToKitchenQueue } from "../services/rtdb";
import { writeAuditLog, getReceiptTemplate } from "../services/db";
import { collection, doc, setDoc } from "firebase/firestore";
import { db } from "../services/firebase";

const CartContext = createContext();

export const useCart = () => useContext(CartContext);

export const CartProvider = ({ children }) => {
  const { userProfile } = useAuth();
  const { company, currentBranch } = useTenant();
  
  const [cartItems, setCartItems] = useState([]);
  const [customer, setCustomer] = useState(null); // { name: '', phone: '' }
  const [discount, setDiscount] = useState({ type: "percentage", value: 0 }); // type: percentage | flat
  const [taxRate, setTaxRate] = useState(12); // Default 12%
  const [serviceCharge, setServiceCharge] = useState(0); // Service fee (service/bike shop)
  const [repairDetails, setRepairDetails] = useState({ mechanicId: "", mechanicName: "", notes: "", isRepair: false });
  const [isOffline, setIsOffline] = useState(!navigator.onLine);

  // Load active tax rate from receipt template settings (VAT vs Non-VAT)
  useEffect(() => {
    if (!userProfile) return;
    const companyId = userProfile.companyId;
    getReceiptTemplate(companyId, "default")
      .then(data => {
        if (data) {
          setTaxRate(data.taxMode === "non_vat" ? 0 : 12);
        } else {
          setTaxRate(12);
        }
      })
      .catch(err => {
        console.error("Error loading tax rate from receipt template:", err);
        setTaxRate(12);
      });
  }, [userProfile]);


  // Connection monitoring
  useEffect(() => {
    const goOnline = () => setIsOffline(false);
    const goOffline = () => setIsOffline(true);
    window.addEventListener("online", goOnline);
    window.addEventListener("offline", goOffline);
    return () => {
      window.removeEventListener("online", goOnline);
      window.removeEventListener("offline", goOffline);
    };
  }, []);

  // Sync cart to RTDB for multi-terminal realtime cart sharing
  useEffect(() => {
    if (!userProfile || !currentBranch || isOffline) return;
    const companyId = userProfile.companyId;
    const branchId = currentBranch.id;
    const cashierId = userProfile.uid;

    const timer = setTimeout(() => {
      updateLiveCart(companyId, branchId, cashierId, cartItems).catch(err => 
        console.error("Live cart sync failed:", err)
      );
    }, 1000); // Debounce updates

    return () => clearTimeout(timer);
  }, [cartItems, userProfile, currentBranch, isOffline]);

  // Add Item to Cart
  const addToCart = (product, quantity = 1, modifiers = [], isTingi = false) => {
    setCartItems(prev => {
      // Create a unique cart key based on product ID + modifiers combined
      const modifierKey = modifiers.map(m => `${m.name}:${m.value}`).join("|");
      const cartKey = modifierKey ? `${product.id}-${modifierKey}` : product.id;

      const existingIndex = prev.findIndex(item => item.cartKey === cartKey);
      
      if (existingIndex > -1) {
        const next = [...prev];
        next[existingIndex] = {
          ...next[existingIndex],
          quantity: next[existingIndex].quantity + quantity
        };
        return next;
      } else {
        const price = isTingi && product.businessSpecific?.tingiPrice 
          ? product.businessSpecific.tingiPrice 
          : product.price;

        return [
          ...prev,
          {
            cartKey,
            productId: product.id,
            name: product.name,
            sku: product.sku || "",
            price,
            cost: product.cost || 0,
            quantity,
            modifiers,
            isUnique: product.businessSpecific?.isUnique || false,
            isTingi,
            category: product.category || ""
          }
        ];
      }
    });
  };

  // Remove Item
  const removeFromCart = (cartKey) => {
    setCartItems(prev => prev.filter(item => item.cartKey !== cartKey));
  };

  // Update Item Quantity
  const updateQty = (cartKey, newQty) => {
    if (newQty <= 0) {
      removeFromCart(cartKey);
      return;
    }
    setCartItems(prev => prev.map(item => 
      item.cartKey === cartKey ? { ...item, quantity: newQty } : item
    ));
  };

  // Calculate Totals
  const getSubtotal = () => {
    return cartItems.reduce((acc, item) => acc + (item.price * item.quantity), 0);
  };

  const getDiscountAmount = () => {
    const sub = getSubtotal();
    if (discount.type === "percentage") {
      return (sub * discount.value) / 100;
    }
    return discount.value;
  };

  const getTaxAmount = () => {
    const base = getSubtotal() - getDiscountAmount() + serviceCharge;
    return (base * taxRate) / 100;
  };

  const getTotal = () => {
    return getSubtotal() - getDiscountAmount() + serviceCharge + getTaxAmount();
  };

  // Reset Cart
  const clearCart = () => {
    setCartItems([]);
    setCustomer(null);
    setDiscount({ type: "percentage", value: 0 });
    setServiceCharge(0);
    setRepairDetails({ mechanicId: "", mechanicName: "", notes: "", isRepair: false });
  };

  // Perform checkout/transaction
  const checkout = async (paymentMethod = "cash", amountTendered = 0) => {
    if (!userProfile || !currentBranch) return { success: false, error: "Missing session context" };

    const companyId = userProfile.companyId;
    const branchId = currentBranch.id;
    const subtotal = getSubtotal();
    const discountAmt = getDiscountAmount();
    const taxAmt = getTaxAmount();
    const total = getTotal();
    
    if (cartItems.length === 0) return { success: false, error: "Cart is empty" };

    const transactionId = "TXN-" + Date.now();
    const txnRecord = {
      id: transactionId,
      branchId,
      branchName: currentBranch.name,
      staffId: userProfile.uid,
      staffName: userProfile.name,
      items: cartItems,
      subtotal,
      discount: discountAmt,
      serviceCharge,
      tax: taxAmt,
      total,
      paymentMethod,
      amountTendered,
      change: amountTendered - total >= 0 ? amountTendered - total : 0,
      customer,
      repairDetails: repairDetails.isRepair ? repairDetails : null,
      timestamp: new Date().toISOString(),
      offline: isOffline
    };

    if (isOffline) {
      // OFFLINE MODE: Save to localStorage queue for later syncing
      const queue = JSON.parse(localStorage.getItem(`saas_pos_offline_txns_${companyId}`) || "[]");
      queue.push(txnRecord);
      localStorage.setItem(`saas_pos_offline_txns_${companyId}`, JSON.stringify(queue));

      // Decrement inventory locally in local cache
      const cachedStocks = JSON.parse(localStorage.getItem(`saas_pos_offline_stocks_${companyId}_${branchId}`) || "{}");
      cartItems.forEach(item => {
        if (cachedStocks[item.productId] !== undefined) {
          cachedStocks[item.productId] -= item.quantity;
        }
      });
      localStorage.setItem(`saas_pos_offline_stocks_${companyId}_${branchId}`, JSON.stringify(cachedStocks));
      
      clearCart();
      return { success: true, offline: true, transactionId };
    } else {
      // ONLINE MODE: Save directly to Firestore and update Realtime DB stock
      try {
        // Write to Firestore /companies/{companyId}/transactions/{txnId}
        const txnDocRef = doc(db, "companies", companyId, "transactions", transactionId);
        await setDoc(txnDocRef, txnRecord);

        // Deduct inventory and log Audit movements
        for (const item of cartItems) {
          // RTDB Live Inventory Stock Update
          const stockChange = await updateLiveStock(companyId, branchId, item.productId, -item.quantity);
          
          // Firestore Audit Logs
          await writeAuditLog(companyId, {
            type: "SALE",
            productId: item.productId,
            productName: item.name,
            branchId,
            quantity: -item.quantity,
            beforeStock: stockChange.before,
            afterStock: stockChange.after,
            staffId: userProfile.uid,
            staffName: userProfile.name,
            referenceId: transactionId
          });
        }

        // Restaurant support: Write order to KDS queue on RTDB
        const isRestaurant = company.businessType === "restaurant";
        if (isRestaurant && company.features?.kitchenDisplay) {
          await sendToKitchenQueue(companyId, branchId, transactionId, {
            items: cartItems.map(i => ({
              name: i.name,
              qty: i.quantity,
              modifiers: i.modifiers.map(m => `${m.name}: ${m.value}`)
            })),
            table: customer?.table || "Takeout",
            staffName: userProfile.name
          });
        }

        // Update branch cash drawer balance if cash transaction
        if (paymentMethod === "cash") {
          const currentBal = currentBranch.cashDrawer?.balance || 0;
          await setDoc(doc(db, "companies", companyId, "branches", branchId), {
            cashDrawer: {
              balance: currentBal + total,
              status: "open"
            }
          }, { merge: true });
        }

        clearCart();
        return { success: true, offline: false, transactionId };
      } catch (err) {
        console.error("Checkout failed:", err);
        return { success: false, error: err.message };
      }
    }
  };

  const value = {
    cartItems,
    customer,
    discount,
    taxRate,
    serviceCharge,
    repairDetails,
    isOffline,
    addToCart,
    removeFromCart,
    updateQty,
    setCustomer,
    setDiscount,
    setServiceCharge,
    setRepairDetails,
    clearCart,
    checkout,
    totals: {
      subtotal: getSubtotal(),
      discountAmt: getDiscountAmount(),
      serviceCharge,
      taxAmt: getTaxAmount(),
      total: getTotal()
    }
  };

  return (
    <CartContext.Provider value={value}>
      {children}
    </CartContext.Provider>
  );
};
