import React, { useState, useEffect } from "react";
import { useAuth } from "../../contexts/AuthContext";
import { useTenant } from "../../contexts/TenantContext";
import { getProducts, writeAuditLog } from "../../services/db";
import { sendRealtimeTransfer, updateRealtimeTransferStatus, subscribeTransfers, updateLiveStock } from "../../services/rtdb";
import { 
  Send, 
  Plus, 
  ArrowRightLeft, 
  Check, 
  X, 
  Truck, 
  ShoppingBag,
  Clock
} from "lucide-react";

export const TransferWorkflow = () => {
  const { userProfile } = useAuth();
  const { company, branches, currentBranch } = useTenant();

  const [products, setProducts] = useState([]);
  const [transfers, setTransfers] = useState([]);
  const [loading, setLoading] = useState(true);

  // New Transfer Request Form state
  const [isRequestOpen, setIsRequestOpen] = useState(false);
  const [targetBranchId, setTargetBranchId] = useState("");
  const [selectedProductId, setSelectedProductId] = useState("");
  const [transferQty, setTransferQty] = useState(1);
  const [transferItems, setTransferItems] = useState([]); // Array of { productId, name, qty }

  // Listen to realtime transfers
  useEffect(() => {
    if (!userProfile) return;
    const companyId = userProfile.companyId;

    setLoading(true);
    const unsubscribe = subscribeTransfers(companyId, (transfersList) => {
      // Filter transfers relative to current branch (either sender or receiver)
      const relativeTransfers = transfersList.filter(t => 
        t.senderBranchId === currentBranch.id || t.receiverBranchId === currentBranch.id
      );
      setTransfers(relativeTransfers);
      setLoading(false);
    });

    // Load products
    getProducts(companyId).then(setProducts).catch(console.error);

    return () => unsubscribe();
  }, [userProfile, currentBranch]);

  const handleAddItem = () => {
    if (!selectedProductId || transferQty <= 0) return;
    const prod = products.find(p => p.id === selectedProductId);
    if (!prod) return;

    setTransferItems(prev => {
      const idx = prev.findIndex(item => item.productId === selectedProductId);
      if (idx > -1) {
        const next = [...prev];
        next[idx].qty += parseInt(transferQty);
        return next;
      }
      return [...prev, { productId: selectedProductId, name: prod.name, qty: parseInt(transferQty) }];
    });

    setTransferQty(1);
    setSelectedProductId("");
  };

  const handleRemoveItem = (index) => {
    setTransferItems(prev => prev.filter((_, i) => i !== index));
  };

  const handleSubmitRequest = async (e) => {
    e.preventDefault();
    if (!userProfile || !currentBranch || transferItems.length === 0 || !targetBranchId) return;

    const companyId = userProfile.companyId;
    const targetBranch = branches.find(b => b.id === targetBranchId);
    const transferId = "TR-" + Date.now();

    const transferData = {
      senderBranchId: currentBranch.id,
      senderBranchName: currentBranch.name,
      receiverBranchId: targetBranchId,
      receiverBranchName: targetBranch ? targetBranch.name : "Target Branch",
      items: transferItems,
      status: "pending",
      createdByStaffId: userProfile.uid,
      createdByStaffName: userProfile.name,
    };

    try {
      await sendRealtimeTransfer(companyId, transferId, transferData);
      
      setIsRequestOpen(false);
      setTransferItems([]);
      setTargetBranchId("");
    } catch (err) {
      alert("Failed to submit transfer request: " + err.message);
    }
  };

  const handleApprove = async (transfer) => {
    if (!userProfile) return;
    const companyId = userProfile.companyId;

    try {
      // Deduct stock from Sender branch and move transfer to 'in_transit'
      for (const item of transfer.items) {
        const stockChange = await updateLiveStock(companyId, transfer.senderBranchId, item.productId, -item.qty);
        
        // Write audit log for sender branch deduction
        await writeAuditLog(companyId, {
          type: "TRANSFER",
          productId: item.productId,
          productName: item.name,
          branchId: transfer.senderBranchId,
          quantity: -item.qty,
          beforeStock: stockChange.before,
          afterStock: stockChange.after,
          staffId: userProfile.uid,
          staffName: userProfile.name,
          referenceId: transfer.transferId
        });
      }

      await updateRealtimeTransferStatus(companyId, transfer.transferId, "in_transit");
    } catch (err) {
      alert("Approval failed: " + err.message);
    }
  };

  const handleReceive = async (transfer) => {
    if (!userProfile) return;
    const companyId = userProfile.companyId;

    try {
      // Increment stock in Receiver branch and move transfer to 'completed'
      for (const item of transfer.items) {
        const stockChange = await updateLiveStock(companyId, transfer.receiverBranchId, item.productId, item.qty);

        // Write audit log for receiver branch receipt
        await writeAuditLog(companyId, {
          type: "RECEIVED",
          productId: item.productId,
          productName: item.name,
          branchId: transfer.receiverBranchId,
          quantity: item.qty,
          beforeStock: stockChange.before,
          afterStock: stockChange.after,
          staffId: userProfile.uid,
          staffName: userProfile.name,
          referenceId: transfer.transferId
        });
      }

      await updateRealtimeTransferStatus(companyId, transfer.transferId, "completed");
    } catch (err) {
      alert("Receipt confirmation failed: " + err.message);
    }
  };

  const handleReject = async (transfer) => {
    if (!userProfile) return;
    const companyId = userProfile.companyId;

    try {
      // If stock was already in_transit (deducted from sender), return it to sender
      if (transfer.status === "in_transit") {
        for (const item of transfer.items) {
          const stockChange = await updateLiveStock(companyId, transfer.senderBranchId, item.productId, item.qty);
          
          await writeAuditLog(companyId, {
            type: "RETURN",
            productId: item.productId,
            productName: item.name,
            branchId: transfer.senderBranchId,
            quantity: item.qty,
            beforeStock: stockChange.before,
            afterStock: stockChange.after,
            staffId: userProfile.uid,
            staffName: userProfile.name,
            referenceId: transfer.transferId
          });
        }
      }

      await updateRealtimeTransferStatus(companyId, transfer.transferId, "rejected");
    } catch (err) {
      alert("Rejection failed: " + err.message);
    }
  };

  const getStatusBadge = (status) => {
    switch (status) {
      case "pending": return <span className="bg-amber-50 dark:bg-amber-950/20 text-amber-600 dark:text-amber-400 font-extrabold px-2 py-0.5 rounded-full border border-amber-100 dark:border-amber-900/30 flex items-center gap-1"><Clock className="w-3 h-3" /> Pending Approval</span>;
      case "in_transit": return <span className="bg-blue-50 dark:bg-blue-950/20 text-blue-600 dark:text-blue-400 font-extrabold px-2 py-0.5 rounded-full border border-blue-100 dark:border-blue-900/30 flex items-center gap-1"><Truck className="w-3 h-3" /> In Transit</span>;
      case "completed": return <span className="bg-green-50 dark:bg-green-950/20 text-green-600 dark:text-green-400 font-extrabold px-2 py-0.5 rounded-full border border-green-100 dark:border-green-900/30 flex items-center gap-1"><Check className="w-3 h-3" /> Completed</span>;
      case "rejected": return <span className="bg-red-50 dark:bg-red-950/20 text-red-600 dark:text-red-400 font-extrabold px-2 py-0.5 rounded-full border border-red-100 dark:border-red-900/30 flex items-center gap-1"><X className="w-3 h-3" /> Rejected</span>;
      default: return <span className="bg-slate-100 text-slate-500 font-extrabold px-2 py-0.5 rounded-full">{status}</span>;
    }
  };

  return (
    <div className="space-y-6">
      
      {/* Header Panel */}
      <div className="bg-white dark:bg-slate-800 p-4 rounded-2xl border border-slate-100 dark:border-slate-700/60 shadow-sm flex justify-between items-center transition-colors duration-300">
        <div>
          <h3 className="text-sm font-extrabold text-slate-850 dark:text-white flex items-center gap-2">
            <ArrowRightLeft className="w-4 h-4 text-purple-600" /> Stock Transfer Center
          </h3>
          <p className="text-[11px] text-slate-400">Request and reconcile inventory movements between corporate branches</p>
        </div>

        <button
          onClick={() => setIsRequestOpen(true)}
          className="bg-purple-600 hover:bg-purple-700 text-white text-xs font-bold py-2.5 px-4 rounded-xl shadow-md transition-all cursor-pointer flex items-center gap-1.5"
        >
          <Plus className="w-4 h-4" /> Request Transfer
        </button>
      </div>

      {/* Transfers List */}
      <div className="space-y-4">
        {loading ? (
          <div className="text-center text-slate-400 py-8 bg-white dark:bg-slate-800/40 border rounded-3xl">Loading transfers database...</div>
        ) : transfers.length === 0 ? (
          <div className="text-center text-slate-400 py-8 bg-white dark:bg-slate-800/40 border rounded-3xl">No transfer requests pending or completed.</div>
        ) : (
          transfers.map(tr => {
            const isSender = tr.senderBranchId === currentBranch.id;
            const isReceiver = tr.receiverBranchId === currentBranch.id;
            
            return (
              <div 
                key={tr.transferId} 
                className="bg-white dark:bg-slate-800 border border-slate-100 dark:border-slate-700/60 rounded-3xl p-5 shadow-sm transition-colors duration-300 space-y-4"
              >
                {/* Meta info row */}
                <div className="flex flex-col md:flex-row justify-between md:items-center gap-2 border-b border-slate-100 dark:border-slate-700 pb-3">
                  <div>
                    <span className="font-extrabold text-slate-850 dark:text-white text-xs block">{tr.transferId}</span>
                    <span className="text-[10px] text-slate-400 mt-1 block">
                      Created by: <span className="font-semibold text-slate-500">{tr.createdByStaffName}</span> • Updated: {new Date(tr.updatedAt).toLocaleString()}
                    </span>
                  </div>
                  <div className="flex items-center gap-3">
                    {/* Direction Indicators */}
                    <div className="text-right">
                      <div className="text-[10px] font-extrabold text-slate-400 uppercase">Movement Direction</div>
                      <div className="text-xs font-bold text-slate-800 dark:text-white mt-0.5">
                        {tr.senderBranchName} → {tr.receiverBranchName}
                      </div>
                    </div>
                    {getStatusBadge(tr.status)}
                  </div>
                </div>

                {/* Items grid list */}
                <div>
                  <span className="text-[9px] font-bold text-slate-400 uppercase tracking-wider block mb-2">Transit Manifest</span>
                  <div className="grid grid-cols-2 md:grid-cols-3 gap-2">
                    {tr.items?.map(item => (
                      <div 
                        key={item.productId}
                        className="bg-slate-50 dark:bg-slate-900/30 border border-slate-100 dark:border-slate-800 rounded-xl p-2.5 flex items-center justify-between text-xs"
                      >
                        <span className="font-bold text-slate-700 dark:text-slate-350 truncate pr-2">{item.name}</span>
                        <span className="bg-purple-50 dark:bg-purple-950/40 text-purple-600 px-2 py-0.5 rounded font-extrabold shrink-0">x{item.qty}</span>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Workflow Action Buttons */}
                <div className="flex gap-2 justify-end pt-2 border-t border-slate-50 dark:border-slate-750">
                  {/* SENDER Actions when Pending */}
                  {isSender && tr.status === "pending" && (
                    <>
                      <button
                        onClick={() => handleReject(tr)}
                        className="bg-red-50 hover:bg-red-100 text-red-600 text-xs font-bold px-4 py-2 rounded-xl transition-all cursor-pointer"
                      >
                        Reject Request
                      </button>
                      <button
                        onClick={() => handleApprove(tr)}
                        className="bg-purple-600 hover:bg-purple-700 text-white text-xs font-bold px-4 py-2 rounded-xl shadow transition-all cursor-pointer flex items-center gap-1"
                      >
                        <Check className="w-4 h-4" /> Approve & Dispatch
                      </button>
                    </>
                  )}

                  {/* RECEIVER Actions when In Transit */}
                  {isReceiver && tr.status === "in_transit" && (
                    <>
                      <button
                        onClick={() => handleReject(tr)}
                        className="bg-red-50 hover:bg-red-100 text-red-600 text-xs font-bold px-4 py-2 rounded-xl transition-all cursor-pointer"
                      >
                        Decline (Return to Sender)
                      </button>
                      <button
                        onClick={() => handleReceive(tr)}
                        className="bg-green-600 hover:bg-green-700 text-white text-xs font-bold px-4 py-2 rounded-xl shadow transition-all cursor-pointer flex items-center gap-1"
                      >
                        <Check className="w-4 h-4" /> Confirm Receipt (Add to Stock)
                      </button>
                    </>
                  )}
                </div>

              </div>
            );
          })
        )}
      </div>

      {/* REQUEST TRANSFER SLIDE OVERLAY */}
      {isRequestOpen && (
        <div className="fixed inset-0 bg-slate-950/70 z-50 flex items-center justify-center p-4">
          <form 
            onSubmit={handleSubmitRequest}
            className="bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-3xl w-full max-w-lg p-6 shadow-2xl space-y-4"
          >
            <div className="flex justify-between items-center">
              <h3 className="text-lg font-bold text-slate-850 dark:text-white">Create Stock Requisition</h3>
              <button type="button" onClick={() => { setIsRequestOpen(false); setTransferItems([]); }} className="text-slate-400 hover:text-slate-600">✕</button>
            </div>

            <div className="space-y-3">
              {/* Branch Selector */}
              <div>
                <label className="block text-xs font-semibold text-slate-400 mb-1">Target Dispatching Branch</label>
                <select
                  value={targetBranchId}
                  required
                  onChange={(e) => setTargetBranchId(e.target.value)}
                  className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl py-2 px-3 text-xs focus:outline-none"
                >
                  <option value="">Select Branch...</option>
                  {branches.filter(b => b.id !== currentBranch.id).map(b => (
                    <option key={b.id} value={b.id}>{b.name}</option>
                  ))}
                </select>
              </div>

              {/* Item Adder Row */}
              <div className="p-3 bg-slate-50 dark:bg-slate-900/20 border rounded-2xl space-y-2">
                <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">Add Items to list</span>
                <div className="flex gap-2">
                  <select
                    value={selectedProductId}
                    onChange={(e) => setSelectedProductId(e.target.value)}
                    className="flex-1 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl py-1.5 px-3 text-xs focus:outline-none"
                  >
                    <option value="">Select Product...</option>
                    {products.filter(p => p.category !== "Services").map(p => (
                      <option key={p.id} value={p.id}>{p.name}</option>
                    ))}
                  </select>
                  <input
                    type="number"
                    min="1"
                    className="w-20 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl py-1.5 px-3 text-xs focus:outline-none text-center font-bold"
                    value={transferQty}
                    onChange={(e) => setTransferQty(e.target.value)}
                  />
                  <button
                    type="button"
                    onClick={handleAddItem}
                    className="bg-purple-600 text-white rounded-xl py-1.5 px-3 text-xs font-bold cursor-pointer"
                  >
                    Add
                  </button>
                </div>
              </div>

              {/* Added items manifest list */}
              <div className="space-y-1.5 max-h-[25vh] overflow-y-auto pr-1">
                {transferItems.length === 0 ? (
                  <div className="text-center text-slate-400 text-xs py-4 border border-dashed rounded-xl">Manifest is empty. Add items above.</div>
                ) : (
                  transferItems.map((item, idx) => (
                    <div 
                      key={item.productId}
                      className="bg-slate-50 dark:bg-slate-900/30 border border-slate-100 dark:border-slate-800 rounded-xl py-2 px-3 flex items-center justify-between text-xs"
                    >
                      <span className="font-bold text-slate-800 dark:text-slate-350">{item.name}</span>
                      <div className="flex items-center gap-3">
                        <span className="font-extrabold text-purple-600">x{item.qty}</span>
                        <button
                          type="button"
                          onClick={() => handleRemoveItem(idx)}
                          className="text-red-500 hover:text-red-600 font-bold"
                        >
                          ✕
                        </button>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>

            <div className="flex gap-2 pt-2 border-t border-slate-100 dark:border-slate-700/50">
              <button
                type="button"
                onClick={() => { setIsRequestOpen(false); setTransferItems([]); }}
                className="flex-1 bg-slate-100 dark:bg-slate-900 text-slate-500 rounded-xl py-2.5 text-sm font-semibold cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={transferItems.length === 0 || !targetBranchId}
                className="flex-1 bg-purple-600 hover:bg-purple-700 text-white rounded-xl py-2.5 text-sm font-semibold cursor-pointer disabled:opacity-50"
              >
                Send Request
              </button>
            </div>
          </form>
        </div>
      )}

    </div>
  );
};
export default TransferWorkflow;
