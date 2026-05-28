import React, { useState, useEffect } from "react";
import { useAuth } from "../../contexts/AuthContext";
import { useTenant } from "../../contexts/TenantContext";
import { getTransactions } from "../../services/db";
import ReceiptPreview from "../../components/receipt/ReceiptPreview";
import { 
  History, 
  Search, 
  Filter, 
  Calendar, 
  Coins, 
  CreditCard, 
  Sparkles, 
  Printer, 
  User, 
  Wrench, 
  FileText,
  Clock,
  ArrowRight
} from "lucide-react";

export const HistoryPanel = () => {
  const { userProfile } = useAuth();
  const { company, currentBranch, branches } = useTenant();

  const [transactions, setTransactions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  // Filters State
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedBranch, setSelectedBranch] = useState("all");
  const [selectedPayment, setSelectedPayment] = useState("all");
  const [selectedType, setSelectedType] = useState("all"); // all | sale | service

  // Detailed Modal State
  const [selectedTxn, setSelectedTxn] = useState(null);

  useEffect(() => {
    if (!userProfile) return;
    const companyId = userProfile.companyId;

    const fetchHistory = async () => {
      setLoading(true);
      setError("");
      try {
        const data = await getTransactions(companyId, 150);
        setTransactions(data);
      } catch (err) {
        console.error("Error fetching transactions:", err);
        setError("Failed to load transaction history: " + err.message);
      } finally {
        setLoading(false);
      }
    };

    fetchHistory();
  }, [userProfile]);

  // Filtering Logic
  const filteredTxns = transactions.filter(t => {
    // Search filter
    const matchesSearch = 
      t.id.toLowerCase().includes(searchQuery.toLowerCase()) ||
      (t.customer?.name && t.customer.name.toLowerCase().includes(searchQuery.toLowerCase())) ||
      (t.staffName && t.staffName.toLowerCase().includes(searchQuery.toLowerCase()));

    // Branch filter
    const matchesBranch = selectedBranch === "all" || t.branchId === selectedBranch;

    // Payment Method filter
    const matchesPayment = selectedPayment === "all" || t.paymentMethod === selectedPayment;

    // Type filter (services check repairDetails)
    let matchesType = true;
    if (selectedType === "service") {
      matchesType = !!t.repairDetails?.isRepair;
    } else if (selectedType === "sale") {
      matchesType = !t.repairDetails?.isRepair;
    }

    return matchesSearch && matchesBranch && matchesPayment && matchesType;
  });

  const getPaymentIcon = (method) => {
    switch (method) {
      case "cash": return <Coins className="w-3.5 h-3.5" />;
      case "card": return <CreditCard className="w-3.5 h-3.5" />;
      default: return <Sparkles className="w-3.5 h-3.5" />;
    }
  };

  const getPaymentBadge = (method) => {
    const base = "inline-flex items-center gap-1 px-2.5 py-1 rounded-xl text-[10px] font-extrabold capitalize border";
    switch (method) {
      case "cash": 
        return `${base} bg-purple-50 dark:bg-purple-950/20 text-purple-700 dark:text-purple-400 border-purple-100 dark:border-purple-900/30`;
      case "card": 
        return `${base} bg-emerald-50 dark:bg-emerald-950/20 text-emerald-700 dark:text-emerald-400 border-emerald-100 dark:border-emerald-900/30`;
      default: // e-wallet / mobile
        return `${base} bg-blue-50 dark:bg-blue-950/20 text-blue-700 dark:text-blue-400 border-blue-100 dark:border-blue-900/30`;
    }
  };

  return (
    <div className="space-y-6">
      
      {/* Header section */}
      <div className="flex justify-between items-center bg-white dark:bg-slate-800 p-6 rounded-3xl border border-slate-100 dark:border-slate-700/60 shadow-sm transition-colors duration-300">
        <div>
          <h3 className="text-base font-black text-slate-850 dark:text-white flex items-center gap-2">
            <History className="w-5 h-5 text-purple-600" /> Transaction & Service Records
          </h3>
          <p className="text-xs text-slate-400 mt-1">Review checkouts, payment breakdowns, and technician assignments</p>
        </div>
      </div>

      {/* Filter Options Controls */}
      <div className="bg-white dark:bg-slate-850 p-4 rounded-3xl border border-slate-100 dark:border-slate-800 flex flex-wrap gap-4 items-center shadow-sm">
        
        {/* Search */}
        <div className="flex-1 min-w-[200px] relative">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
          <input
            type="text"
            className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl py-2 pl-9 pr-4 text-xs font-semibold focus:outline-none"
            placeholder="Search transaction ID, customer, staff..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
          />
        </div>

        {/* Branch Filter */}
        {(userProfile?.role === "owner" || userProfile?.role === "admin") && branches.length > 0 && (
          <div className="w-44 shrink-0">
            <select
              value={selectedBranch}
              onChange={(e) => setSelectedBranch(e.target.value)}
              className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl py-2 px-3 text-xs font-bold focus:outline-none"
            >
              <option value="all">All Branches</option>
              {branches.map(b => (
                <option key={b.id} value={b.id}>{b.name}</option>
              ))}
            </select>
          </div>
        )}

        {/* Payment Filter */}
        <div className="w-36 shrink-0">
          <select
            value={selectedPayment}
            onChange={(e) => setSelectedPayment(e.target.value)}
            className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl py-2 px-3 text-xs font-bold focus:outline-none"
          >
            <option value="all">All Payments</option>
            <option value="cash">Cash Only</option>
            <option value="card">Card Only</option>
            <option value="mobile">E-Wallet Only</option>
          </select>
        </div>

        {/* Type Filter */}
        <div className="w-36 shrink-0">
          <select
            value={selectedType}
            onChange={(e) => setSelectedType(e.target.value)}
            className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl py-2 px-3 text-xs font-bold focus:outline-none"
          >
            <option value="all">All Types</option>
            <option value="sale">Products Sale</option>
            <option value="service">Service/Repairs</option>
          </select>
        </div>

      </div>

      {/* Main Grid Records */}
      <div className="bg-white dark:bg-slate-850 rounded-3xl border border-slate-100 dark:border-slate-800 overflow-hidden shadow-sm">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="bg-slate-50 dark:bg-slate-900/60 border-b border-slate-100 dark:border-slate-800 text-slate-400 font-bold uppercase tracking-wider">
                <th className="p-4">Transaction ID</th>
                <th className="p-4">Date / Time</th>
                <th className="p-4">Branch</th>
                <th className="p-4">Items / Details</th>
                <th className="p-4">Payment</th>
                <th className="p-4 text-right">Total Due</th>
                <th className="p-4 text-center">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-slate-700 dark:text-slate-350">
              {loading ? (
                <tr>
                  <td colSpan="7" className="p-8 text-center text-slate-400">Loading audit transaction logs...</td>
                </tr>
              ) : error ? (
                <tr>
                  <td colSpan="7" className="p-8 text-center text-red-500 font-bold">{error}</td>
                </tr>
              ) : filteredTxns.length === 0 ? (
                <tr>
                  <td colSpan="7" className="p-8 text-center text-slate-400">No transactions match the filter criteria.</td>
                </tr>
              ) : (
                filteredTxns.map(t => (
                  <tr key={t.id} className="hover:bg-slate-50/50 dark:hover:bg-slate-900/10 transition-colors">
                    <td className="p-4 font-mono font-black text-slate-850 dark:text-white">{t.id}</td>
                    <td className="p-4 whitespace-nowrap text-slate-400">
                      {new Date(t.timestamp).toLocaleString()}
                    </td>
                    <td className="p-4 font-bold text-slate-500">{t.branchName || "Main Branch"}</td>
                    <td className="p-4 max-w-xs truncate">
                      {t.repairDetails?.isRepair ? (
                        <span className="inline-flex items-center gap-1.5 font-bold text-amber-600 dark:text-amber-400">
                          <Wrench className="w-3 h-3" /> Service: {t.repairDetails.notes || "Device Tuning"}
                        </span>
                      ) : (
                        <span className="font-semibold text-slate-650 dark:text-slate-300">
                          {t.items?.map(i => `${i.name} x${i.quantity}`).join(", ") || "--"}
                        </span>
                      )}
                    </td>
                    <td className="p-4">
                      <span className={getPaymentBadge(t.paymentMethod)}>
                        {getPaymentIcon(t.paymentMethod)} {t.paymentMethod}
                      </span>
                    </td>
                    <td className="p-4 text-right font-black text-slate-850 dark:text-white">
                      ₱{t.total.toFixed(2)}
                    </td>
                    <td className="p-4 text-center">
                      <button
                        onClick={() => setSelectedTxn(t)}
                        className="bg-purple-50 hover:bg-purple-100 dark:bg-slate-900 dark:hover:bg-slate-800 text-purple-600 dark:text-purple-400 font-bold px-3.5 py-1.5 rounded-xl cursor-pointer transition-all flex items-center gap-1 mx-auto"
                      >
                        Details <ArrowRight className="w-3.5 h-3.5" />
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* TRANSACTION DETAIL MODAL OVERLAY */}
      {selectedTxn && (
        <div className="fixed inset-0 bg-slate-950/70 z-50 flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-3xl w-full max-w-4xl max-h-[90vh] overflow-hidden flex flex-col md:flex-row shadow-2xl relative">
            
            <button 
              onClick={() => setSelectedTxn(null)}
              className="absolute top-4 right-4 text-slate-400 hover:text-slate-600 dark:hover:text-white font-bold cursor-pointer text-sm"
            >
              ✕
            </button>

            {/* Left Column: Transaction Metadata & Properties */}
            <div className="p-6 md:w-1/2 flex flex-col justify-between overflow-y-auto">
              <div className="space-y-5">
                <div>
                  <h3 className="text-lg font-bold text-slate-800 dark:text-white flex items-center gap-2">
                    <FileText className="w-5 h-5 text-purple-500" /> Transaction Summary
                  </h3>
                  <p className="text-xs text-slate-400 mt-1">Full transaction details and execution logs</p>
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div className="bg-slate-50 dark:bg-slate-900/40 p-3 rounded-2xl border border-slate-100 dark:border-slate-800">
                    <span className="text-[10px] text-slate-400 block uppercase font-bold">Transaction Reference</span>
                    <span className="text-xs font-mono font-black text-slate-800 dark:text-white block mt-0.5">{selectedTxn.id}</span>
                  </div>
                  <div className="bg-slate-50 dark:bg-slate-900/40 p-3 rounded-2xl border border-slate-100 dark:border-slate-800">
                    <span className="text-[10px] text-slate-400 block uppercase font-bold">Date & Time</span>
                    <span className="text-xs font-bold text-slate-800 dark:text-white block mt-0.5">{new Date(selectedTxn.timestamp).toLocaleString()}</span>
                  </div>
                </div>

                <div className="bg-slate-50 dark:bg-slate-900/40 p-4 rounded-2xl border border-slate-100 dark:border-slate-800 space-y-2.5">
                  <div className="flex justify-between items-center text-xs">
                    <span className="text-slate-400 font-semibold">Serving Location:</span>
                    <span className="font-bold text-slate-700 dark:text-slate-350">{selectedTxn.branchName || "Main Branch"}</span>
                  </div>
                  <div className="flex justify-between items-center text-xs">
                    <span className="text-slate-400 font-semibold">Tended Cashier:</span>
                    <span className="font-bold text-slate-700 dark:text-slate-350">{selectedTxn.staffName || "Staff Member"}</span>
                  </div>
                  {selectedTxn.customer?.name && (
                    <div className="flex justify-between items-center text-xs">
                      <span className="text-slate-400 font-semibold">Customer Tag:</span>
                      <span className="font-bold text-slate-700 dark:text-slate-350">{selectedTxn.customer.name} {selectedTxn.customer.phone ? `(${selectedTxn.customer.phone})` : ""}</span>
                    </div>
                  )}
                  {selectedTxn.customer?.table && (
                    <div className="flex justify-between items-center text-xs">
                      <span className="text-slate-400 font-semibold">Table / Order Type:</span>
                      <span className="font-bold text-slate-700 dark:text-slate-350 capitalize">{selectedTxn.customer.table}</span>
                    </div>
                  )}
                </div>

                {/* Service Details (Labor, Mechanic, Assigned Staff) */}
                {selectedTxn.repairDetails?.isRepair && (
                  <div className="bg-amber-50/50 dark:bg-amber-950/10 p-4 rounded-2xl border border-amber-100 dark:border-amber-900/20 space-y-2.5">
                    <h4 className="text-xs font-bold text-amber-700 dark:text-amber-400 flex items-center gap-1.5">
                      <Wrench className="w-3.5 h-3.5" /> Service / Repair Tracking Details
                    </h4>
                    <div className="text-xs space-y-1.5">
                      <div className="flex justify-between">
                        <span className="text-slate-400 font-semibold">Assigned Mechanic:</span>
                        <span className="font-bold text-slate-700 dark:text-slate-300">{selectedTxn.repairDetails.mechanicName || "Not Assigned"}</span>
                      </div>
                      <div>
                        <span className="text-slate-400 font-semibold block">Service Diagnostics/Notes:</span>
                        <span className="block font-medium text-slate-700 dark:text-slate-300 mt-1 bg-white dark:bg-slate-900 p-2 rounded-lg border text-[11px] leading-relaxed">
                          {selectedTxn.repairDetails.notes || "General checkup & tuning details."}
                        </span>
                      </div>
                    </div>
                  </div>
                )}

                <div className="bg-slate-50 dark:bg-slate-900/40 p-4 rounded-2xl border border-slate-100 dark:border-slate-800 space-y-2">
                  <div className="flex justify-between text-xs text-slate-400 font-bold">
                    <span>Payment Method</span>
                    <span>Tendered / Change</span>
                  </div>
                  <div className="flex justify-between items-center">
                    <span className={getPaymentBadge(selectedTxn.paymentMethod)}>
                      {getPaymentIcon(selectedTxn.paymentMethod)} {selectedTxn.paymentMethod}
                    </span>
                    <span className="text-xs font-mono font-bold text-slate-600 dark:text-slate-300">
                      ₱{parseFloat(selectedTxn.amountTendered || 0).toFixed(2)} / ₱{parseFloat(selectedTxn.change || 0).toFixed(2)}
                    </span>
                  </div>
                </div>

              </div>

              <div className="pt-6 border-t border-slate-100 dark:border-slate-700/50 flex gap-3">
                <button
                  onClick={() => window.print()}
                  className="flex-1 bg-purple-650 hover:bg-purple-700 text-white rounded-xl py-3 font-bold text-sm transition-all cursor-pointer text-center flex items-center justify-center gap-1.5 shadow-sm"
                >
                  <Printer className="w-4 h-4" /> Reprint Receipt
                </button>
                <button
                  onClick={() => setSelectedTxn(null)}
                  className="flex-1 bg-slate-800 hover:bg-slate-950 text-white rounded-xl py-3 font-bold text-sm transition-all cursor-pointer text-center"
                >
                  Close Details
                </button>
              </div>
            </div>

            {/* Right Column: Printed Receipt Simulation rendering */}
            <div className="md:w-1/2 bg-slate-50 dark:bg-slate-900/60 p-6 flex flex-col justify-between border-l border-slate-100 dark:border-slate-700/60 overflow-y-auto">
              <div>
                <h4 className="text-sm font-bold text-slate-400 mb-4 flex items-center gap-1.5">
                  <Printer className="w-4 h-4" /> Simulated Invoiced Receipt
                </h4>
                
                <div className="bg-white dark:bg-slate-850 border border-slate-200 dark:border-slate-700 rounded-2xl p-6 shadow-xl font-mono max-h-[60vh] overflow-y-auto w-full">
                  <ReceiptPreview 
                    txnId={selectedTxn.id}
                    customer={selectedTxn.customer}
                    cartItems={selectedTxn.items}
                    totals={{
                      subtotal: selectedTxn.subtotal,
                      discountAmt: selectedTxn.discount,
                      serviceCharge: selectedTxn.serviceCharge || 0,
                      taxAmt: selectedTxn.tax,
                      total: selectedTxn.total
                    }}
                    paymentMethod={selectedTxn.paymentMethod}
                    amountTendered={selectedTxn.amountTendered}
                    change={selectedTxn.change}
                  />
                </div>
              </div>
            </div>

          </div>
        </div>
      )}

    </div>
  );
};
export default HistoryPanel;
