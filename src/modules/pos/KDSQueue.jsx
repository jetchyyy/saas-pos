import React, { useState, useEffect } from "react";
import { useAuth } from "../../contexts/AuthContext";
import { useTenant } from "../../contexts/TenantContext";
import { collection, query, where, onSnapshot, doc, updateDoc } from "firebase/firestore";
import { db } from "../../services/firebase";
import { 
  MonitorPlay, 
  Clock, 
  Utensils, 
  Check, 
  ChefHat, 
  CookingPot 
} from "lucide-react";

export const KDSQueue = () => {
  const { userProfile } = useAuth();
  const { currentBranch } = useTenant();

  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);

  // Poll intervals to update preparation timers in UI
  const [timeTick, setTimeTick] = useState(Date.now());

  useEffect(() => {
    const timer = setInterval(() => setTimeTick(Date.now()), 10000);
    return () => clearInterval(timer);
  }, []);

  // Listen to Firestore active transactions for current branch
  useEffect(() => {
    if (!userProfile || !currentBranch) return;
    const companyId = userProfile.companyId;

    setLoading(true);
    
    // Select transactions where table is specified (or category food) and status is not served/completed
    const q = query(
      collection(db, "companies", companyId, "transactions"),
      where("branchId", "==", currentBranch.id)
    );

    const unsubscribe = onSnapshot(q, (snapshot) => {
      const list = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
      
      // Filter for orders that require KDS tracking (not completed/served and contains food items/tables)
      const kdsList = list
        .filter(t => t.customer?.table && t.kdsStatus !== "served" && t.kdsStatus !== "completed")
        .sort((a, b) => new Date(a.timestamp) - new Date(b.timestamp));

      setOrders(kdsList);
      setLoading(false);
    }, (err) => {
      console.error(err);
      setLoading(false);
    });

    return () => unsubscribe();
  }, [userProfile, currentBranch]);

  const handleUpdateStatus = async (txnId, status) => {
    if (!userProfile) return;
    const companyId = userProfile.companyId;

    try {
      const txnRef = doc(db, "companies", companyId, "transactions", txnId);
      await updateDoc(txnRef, {
        kdsStatus: status
      });
    } catch (err) {
      console.error("KDS state update failed:", err);
    }
  };

  const getElapsedTime = (timestamp) => {
    const start = new Date(timestamp);
    const diffMs = timeTick - start;
    const mins = Math.floor(diffMs / 60000);
    
    if (mins < 0) return "Just now";
    return `${mins}m ago`;
  };

  return (
    <div className="space-y-6">
      
      {/* Head */}
      <div className="bg-white dark:bg-slate-800 p-4 rounded-2xl border border-slate-100 dark:border-slate-700/60 shadow-sm flex items-center justify-between transition-colors duration-300">
        <div>
          <h2 className="text-sm font-extrabold text-slate-855 dark:text-white flex items-center gap-1.5">
            <MonitorPlay className="w-5 h-5 text-purple-600" /> Kitchen Display Screen (KDS)
          </h2>
          <p className="text-[11px] text-slate-400">Monitor active kitchen preparation orders in real-time</p>
        </div>

        <div className="flex items-center gap-1.5 px-3 py-1 bg-purple-50 dark:bg-purple-950/20 text-purple-600 dark:text-purple-400 border rounded-full text-[10px] font-bold">
          <ChefHat className="w-3.5 h-3.5" />
          <span>Active Queue: {orders.length}</span>
        </div>
      </div>

      {loading ? (
        <div className="text-center py-12 text-slate-400 bg-white dark:bg-slate-850 border rounded-3xl">Subscribing to active kitchen ticket channels...</div>
      ) : orders.length === 0 ? (
        <div className="text-center py-12 text-slate-400 bg-white dark:bg-slate-850 border rounded-3xl flex flex-col items-center justify-center space-y-2">
          <Utensils className="w-8 h-8 opacity-20" />
          <span className="text-xs font-semibold">Kitchen queue is empty. Ring up restaurant table sales.</span>
        </div>
      ) : (
        /* KDS Grid */
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
          {orders.map(order => {
            const status = order.kdsStatus || "pending";
            const timeAgo = getElapsedTime(order.timestamp);
            const isPreparing = status === "preparing";
            const isReady = status === "ready";

            return (
              <div 
                key={order.id}
                className={`bg-white dark:bg-slate-800 border rounded-3xl overflow-hidden shadow-sm flex flex-col justify-between transition-all ${
                  isReady 
                    ? "border-green-500 shadow-md shadow-green-500/10" 
                    : isPreparing 
                      ? "border-amber-500 shadow-md shadow-amber-500/10" 
                      : "border-slate-100 dark:border-slate-700/60"
                }`}
              >
                {/* Header Ticket Info */}
                <div className="p-4 bg-slate-50 dark:bg-slate-900/40 border-b flex justify-between items-center">
                  <div>
                    <span className="font-extrabold text-sm text-slate-800 dark:text-white block">{order.customer?.table}</span>
                    <span className="text-[10px] text-slate-400 font-semibold">{order.customer?.name || "Walk-in Guest"}</span>
                  </div>
                  <div className="text-right flex flex-col items-end">
                    <span className="text-[9px] bg-slate-200 dark:bg-slate-800 px-1.5 py-0.5 rounded font-mono font-bold">#{order.id.slice(-5)}</span>
                    <span className="text-[10px] text-purple-600 dark:text-purple-400 font-bold flex items-center gap-1 mt-1">
                      <Clock className="w-3 h-3" /> {timeAgo}
                    </span>
                  </div>
                </div>

                {/* Items manifest list */}
                <div className="p-4 flex-1 space-y-2.5">
                  {order.items?.map((item, idx) => (
                    <div key={idx} className="text-xs">
                      <div className="flex justify-between items-start">
                        <span className="font-bold text-slate-800 dark:text-slate-200">{item.name}</span>
                        <span className="font-black text-slate-500 bg-slate-100 dark:bg-slate-900 px-1.5 py-0.2 rounded">x{item.quantity}</span>
                      </div>
                      
                      {/* Modifiers List */}
                      {item.modifiers && item.modifiers.length > 0 && (
                        <div className="pl-3 mt-1 space-x-1">
                          {item.modifiers.map(m => (
                            <span key={m.name} className="text-[9px] font-bold text-slate-400 dark:text-slate-500 bg-slate-50 dark:bg-slate-900 px-1 rounded">
                              {m.name}: {m.value}
                            </span>
                          ))}
                        </div>
                      )}
                    </div>
                  ))}
                </div>

                {/* Status change actions */}
                <div className="p-4 border-t bg-slate-50/50 dark:bg-slate-900/10">
                  {status === "pending" && (
                    <button
                      onClick={() => handleUpdateStatus(order.id, "preparing")}
                      className="w-full bg-amber-500 hover:bg-amber-600 text-white text-xs font-bold py-2.5 rounded-xl transition-all cursor-pointer flex items-center justify-center gap-1.5"
                    >
                      <CookingPot className="w-4 h-4" /> Start Cooking
                    </button>
                  )}

                  {isPreparing && (
                    <button
                      onClick={() => handleUpdateStatus(order.id, "ready")}
                      className="w-full bg-green-600 hover:bg-green-700 text-white text-xs font-bold py-2.5 rounded-xl transition-all cursor-pointer flex items-center justify-center gap-1.5"
                    >
                      <Check className="w-4 h-4" /> Mark Ready for pickup
                    </button>
                  )}

                  {isReady && (
                    <button
                      onClick={() => handleUpdateStatus(order.id, "served")}
                      className="w-full bg-slate-800 hover:bg-slate-950 text-white text-xs font-bold py-2.5 rounded-xl transition-all cursor-pointer flex items-center justify-center gap-1.5"
                    >
                      <Check className="w-4 h-4" /> Serve & Complete
                    </button>
                  )}
                </div>

              </div>
            );
          })}
        </div>
      )}

    </div>
  );
};
export default KDSQueue;
