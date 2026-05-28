import { 
  ref, 
  set, 
  get, 
  update, 
  push, 
  remove, 
  onValue, 
  off 
} from "firebase/database";
import { rtdb } from "./firebase";

// --- Live Inventory Stock ---
export const getLiveStock = async (companyId, branchId, productId) => {
  const stockRef = ref(rtdb, `liveInventory/${companyId}/${branchId}/${productId}`);
  const snap = await get(stockRef);
  return snap.exists() ? snap.val().stock : 0;
};

export const updateLiveStock = async (companyId, branchId, productId, delta) => {
  const stockRef = ref(rtdb, `liveInventory/${companyId}/${branchId}/${productId}`);
  const snap = await get(stockRef);
  const current = snap.exists() ? snap.val().stock : 0;
  const nextStock = current + delta;
  await set(stockRef, { stock: nextStock });
  return { before: current, after: nextStock };
};

export const subscribeLiveStock = (companyId, branchId, productId, callback) => {
  const stockRef = ref(rtdb, `liveInventory/${companyId}/${branchId}/${productId}`);
  onValue(stockRef, (snap) => {
    const data = snap.val();
    callback(data ? data.stock : 0);
  });
  return () => off(stockRef);
};

export const subscribeBranchStocks = (companyId, branchId, callback) => {
  const branchStocksRef = ref(rtdb, `liveInventory/${companyId}/${branchId}`);
  onValue(branchStocksRef, (snap) => {
    const data = snap.val() || {};
    // map productIds to stock levels
    const stocks = {};
    Object.keys(data).forEach(prodId => {
      stocks[prodId] = data[prodId].stock;
    });
    callback(stocks);
  });
  return () => off(branchStocksRef);
};

// --- Live Cart Sharing ---
export const updateLiveCart = async (companyId, branchId, cashierId, items) => {
  const cartRef = ref(rtdb, `liveCarts/${companyId}/${branchId}/${cashierId}`);
  await set(cartRef, {
    items,
    lastUpdated: Date.now(),
  });
};

export const subscribeLiveCart = (companyId, branchId, cashierId, callback) => {
  const cartRef = ref(rtdb, `liveCarts/${companyId}/${branchId}/${cashierId}`);
  onValue(cartRef, (snap) => {
    callback(snap.val() ? snap.val().items : []);
  });
  return () => off(cartRef);
};

// --- Kitchen Display System (KDS) Queue ---
export const sendToKitchenQueue = async (companyId, branchId, orderId, orderDetails) => {
  const orderRef = ref(rtdb, `kitchenQueue/${companyId}/${branchId}/${orderId}`);
  await set(orderRef, {
    ...orderDetails,
    status: "pending",
    timestamp: Date.now(),
  });
};

export const updateKitchenStatus = async (companyId, branchId, orderId, status) => {
  const orderRef = ref(rtdb, `kitchenQueue/${companyId}/${branchId}/${orderId}`);
  await update(orderRef, { status });
};

export const subscribeKitchenQueue = (companyId, branchId, callback) => {
  const queueRef = ref(rtdb, `kitchenQueue/${companyId}/${branchId}`);
  onValue(queueRef, (snap) => {
    const val = snap.val() || {};
    const list = Object.keys(val).map(key => ({
      orderId: key,
      ...val[key]
    })).sort((a, b) => a.timestamp - b.timestamp);
    callback(list);
  });
  return () => off(queueRef);
};

// --- Realtime Stock Transfers ---
export const sendRealtimeTransfer = async (companyId, transferId, transferData) => {
  const transferRef = ref(rtdb, `realtimeTransfers/${companyId}/${transferId}`);
  await set(transferRef, {
    ...transferData,
    updatedAt: Date.now(),
  });
};

export const updateRealtimeTransferStatus = async (companyId, transferId, status) => {
  const transferRef = ref(rtdb, `realtimeTransfers/${companyId}/${transferId}`);
  await update(transferRef, { 
    status,
    updatedAt: Date.now()
  });
};

export const subscribeTransfers = (companyId, callback) => {
  const transfersRef = ref(rtdb, `realtimeTransfers/${companyId}`);
  onValue(transfersRef, (snap) => {
    const val = snap.val() || {};
    const list = Object.keys(val).map(key => ({
      transferId: key,
      ...val[key]
    })).sort((a, b) => b.updatedAt - a.updatedAt);
    callback(list);
  });
  return () => off(transfersRef);
};

// --- User Active Sessions (Online/Offline Tracking) ---
export const setUserActiveSession = async (companyId, branchId, userId, isOnline) => {
  const sessionRef = ref(rtdb, `activeSessions/${companyId}/${branchId}/${userId}`);
  if (isOnline) {
    await set(sessionRef, {
      online: true,
      lastActive: Date.now()
    });
  } else {
    await remove(sessionRef);
  }
};

export const subscribeActiveSessions = (companyId, branchId, callback) => {
  const sessionsRef = ref(rtdb, `activeSessions/${companyId}/${branchId}`);
  onValue(sessionsRef, (snap) => {
    const data = snap.val() || {};
    callback(data);
  });
  return () => off(sessionsRef);
};

// --- Live Cybercafe PC Sessions ---
export const updatePCSession = async (companyId, branchId, pcId, sessionData) => {
  const pcRef = ref(rtdb, `cybercafeSessions/${companyId}/${branchId}/${pcId}`);
  if (sessionData === null) {
    await remove(pcRef);
  } else {
    await set(pcRef, {
      ...sessionData,
      lastUpdated: Date.now()
    });
  }
};

export const subscribePCSessions = (companyId, branchId, callback) => {
  const sessionsRef = ref(rtdb, `cybercafeSessions/${companyId}/${branchId}`);
  onValue(sessionsRef, (snap) => {
    callback(snap.val() || {});
  });
  return () => off(sessionsRef);
};
