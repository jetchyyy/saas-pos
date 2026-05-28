import React, { useState, useEffect } from "react";
import { useAuth } from "../../contexts/AuthContext";
import { useTenant } from "../../contexts/TenantContext";
import { usePermissions } from "../../hooks/usePermissions";
import { 
  getExpenses, 
  createExpense, 
  getCashDrawerLogs, 
  createCashDrawerLog,
  getReceiptTemplate
} from "../../services/db";
import { doc, setDoc, collection, getDocs } from "firebase/firestore";
import { db } from "../../services/firebase";
import { 
  Monitor, 
  TrendingUp, 
  DollarSign, 
  AlertCircle, 
  Clock, 
  Coins, 
  Calendar,
  Layers3,
  Printer,
  CheckCircle
} from "lucide-react";
import ReceiptPreview from "../../components/receipt/ReceiptPreview";

export const CybercafeManager = () => {
  const { userProfile } = useAuth();
  const { company, currentBranch } = useTenant();
  const { hasPermission } = usePermissions();

  const [activeTab, setActiveTab] = useState("sales"); // sales | finances | shifts
  const [expenses, setExpenses] = useState([]);
  const [drawerLogs, setDrawerLogs] = useState([]);
  const [allTransactions, setAllTransactions] = useState([]);
  const [receiptTemplate, setReceiptTemplate] = useState(null);
  const [loading, setLoading] = useState(true);
  const [msg, setMsg] = useState("");

  // Log PC Sale Form States
  const [pcNumberInput, setPcNumberInput] = useState("");
  const [pcCustomerName, setPcCustomerName] = useState("");
  const [pcHours, setPcHours] = useState("");
  const [pcAmount, setPcAmount] = useState("");
  const [pcPayMethod, setPcPayMethod] = useState("cash");

  // Print Modal States
  const [completedSale, setCompletedSale] = useState(null);
  const [receiptTxnId, setReceiptTxnId] = useState(null);

  // Expense Modal
  const [isExpenseOpen, setIsExpenseOpen] = useState(false);
  const [expAmt, setExpAmt] = useState("");
  const [expCategory, setExpCategory] = useState("Electricity");
  const [expDesc, setExpDesc] = useState("");
  const [expDate, setExpDate] = useState(new Date().toISOString().split("T")[0]);

  // Shift drawer local input states
  const [drawerOpenAmt, setDrawerOpenAmt] = useState("");
  const [drawerCloseAmt, setDrawerCloseAmt] = useState("");
  const [isCloseDrawerOpen, setIsCloseDrawerOpen] = useState(false);

  useEffect(() => {
    loadData();
  }, [userProfile, currentBranch, activeTab]);

  const loadData = async () => {
    if (!userProfile) return;
    const companyId = userProfile.companyId;
    setLoading(true);
    try {
      const exps = await getExpenses(companyId);
      setExpenses(exps);

      const shifts = await getCashDrawerLogs(companyId);
      setDrawerLogs(shifts);

      // Load receipt template settings
      const templateData = await getReceiptTemplate(companyId, "default");
      setReceiptTemplate(templateData);

      // Load transactions to calculate expected sales and PC performance analytics
      const txnColRef = collection(db, "companies", companyId, "transactions");
      const txnSnap = await getDocs(txnColRef);
      const txns = txnSnap.docs.map(doc => doc.data());
      setAllTransactions(txns);
    } catch (err) {
      console.error("Error loading Cybercafe data:", err);
    } finally {
      setLoading(false);
    }
  };

  // ----------------------------------------------------
  // RECORD PC SALES
  // ----------------------------------------------------
  const handleRecordPCSale = async (e) => {
    e.preventDefault();
    if (!userProfile || !currentBranch) return;

    const companyId = userProfile.companyId;
    const branchId = currentBranch.id;
    const amount = parseFloat(pcAmount);
    const customerName = pcCustomerName.trim() || "Guest";

    if (isNaN(amount) || amount <= 0) {
      alert("Please enter a valid amount");
      return;
    }

    if (!pcNumberInput) {
      alert("Please specify the PC number");
      return;
    }

    const pcLabel = pcNumberInput.toUpperCase().startsWith("PC-") 
      ? pcNumberInput.toUpperCase() 
      : `PC-${pcNumberInput}`;

    try {
      // 1. Create POS checkout transaction
      const transactionId = "TXN-PC-" + Date.now();
      const txnRecord = {
        id: transactionId,
        branchId,
        branchName: currentBranch.name,
        staffId: userProfile.uid,
        staffName: userProfile.name,
        items: [{
          productId: `pc-usage-${pcLabel.toLowerCase()}`,
          name: `PC Usage [${pcLabel}]`,
          price: amount,
          quantity: 1,
          cost: 0,
          pcNumber: pcLabel
        }],
        subtotal: amount,
        discount: 0,
        serviceCharge: 0,
        tax: 0,
        total: amount,
        paymentMethod: pcPayMethod,
        amountTendered: amount,
        change: 0,
        customer: { name: customerName, phone: "" },
        pcNumber: pcLabel,
        timestamp: new Date().toISOString()
      };

      await setDoc(doc(db, "companies", companyId, "transactions", transactionId), txnRecord);

      // 2. Update branch cash drawer balance if cash transaction
      if (pcPayMethod === "cash") {
        const currentBal = currentBranch.cashDrawer?.balance || 0;
        await setDoc(doc(db, "companies", companyId, "branches", branchId), {
          cashDrawer: {
            balance: currentBal + amount,
            status: "open"
          }
        }, { merge: true });
      }

      // Show success modal with print options
      setCompletedSale(txnRecord);
      setReceiptTxnId(transactionId);

      // Reset Form
      setPcNumberInput("");
      setPcCustomerName("");
      setPcHours("");
      setPcAmount("");
      setPcPayMethod("cash");
      loadData();
    } catch (err) {
      alert("Error logging PC sale: " + err.message);
    }
  };

  const handleFinishPrint = () => {
    setCompletedSale(null);
    setReceiptTxnId(null);
    setMsg("PC sale logged successfully.");
  };

  // ----------------------------------------------------
  // FINANCES & SHIFTS
  // ----------------------------------------------------
  const handleAddExpense = async (e) => {
    e.preventDefault();
    if (!userProfile || !currentBranch) return;

    const companyId = userProfile.companyId;
    const amount = parseFloat(expAmt);

    if (isNaN(amount) || amount <= 0) {
      alert("Invalid expense amount");
      return;
    }

    try {
      await createExpense(companyId, {
        amount,
        category: expCategory,
        description: expDesc,
        date: expDate,
        branchId: currentBranch.id,
        staffName: userProfile.name
      });

      setIsExpenseOpen(false);
      setExpAmt("");
      setExpDesc("");
      loadData();
      setMsg("Expense logged successfully!");
    } catch (err) {
      alert("Failed to log expense: " + err.message);
    }
  };

  const handleOpenShift = async () => {
    if (!userProfile || !currentBranch) return;
    const startCash = parseFloat(drawerOpenAmt);
    if (isNaN(startCash) || startCash < 0) {
      alert("Please enter a valid starting cash");
      return;
    }

    const companyId = userProfile.companyId;
    const branchId = currentBranch.id;

    try {
      await setDoc(doc(db, "companies", companyId, "branches", branchId), {
        cashDrawer: {
          balance: startCash,
          status: "open",
          openTime: new Date().toISOString(),
          cashierName: userProfile.name,
          startingCash: startCash
        }
      }, { merge: true });

      setDrawerOpenAmt("");
      setMsg("Shift started! Cash drawer initialized.");
      loadData();
    } catch (err) {
      alert("Failed to open drawer: " + err.message);
    }
  };

  const handleCloseShift = async () => {
    if (!userProfile || !currentBranch) return;

    const actualCash = parseFloat(drawerCloseAmt);
    if (isNaN(actualCash) || actualCash < 0) {
      alert("Please enter valid final cash in drawer");
      return;
    }

    const companyId = userProfile.companyId;
    const branchId = currentBranch.id;
    const drawer = currentBranch.cashDrawer || {};
    const startingCash = drawer.startingCash || 0;

    try {
      // Calculate cash sales since openTime
      let cashSalesTotal = 0;
      allTransactions.forEach(t => {
        if (t.branchId === branchId && t.paymentMethod === "cash" && t.timestamp && drawer.openTime) {
          if (new Date(t.timestamp) >= new Date(drawer.openTime)) {
            cashSalesTotal += t.total;
          }
        }
      });

      const expectedCash = startingCash + cashSalesTotal;
      const variance = actualCash - expectedCash;

      // 1. Save Shift log
      await createCashDrawerLog(companyId, {
        branchId,
        branchName: currentBranch.name,
        cashierName: drawer.cashierName || userProfile.name,
        openTime: drawer.openTime || new Date().toISOString(),
        closeTime: new Date().toISOString(),
        startingCash,
        cashSales: cashSalesTotal,
        expectedCash,
        actualCash,
        variance
      });

      // 2. Set cash drawer to closed
      await setDoc(doc(db, "companies", companyId, "branches", branchId), {
        cashDrawer: {
          balance: 0,
          status: "closed",
          startingCash: 0
        }
      }, { merge: true });

      setIsCloseDrawerOpen(false);
      setDrawerCloseAmt("");
      loadData();
      setMsg(`Shift closed. Expected: ₱${expectedCash.toFixed(2)}, Actual: ₱${actualCash.toFixed(2)}, Variance: ₱${variance.toFixed(2)}`);
    } catch (err) {
      alert("Failed to close shift: " + err.message);
    }
  };

  // ----------------------------------------------------
  // STATS & ANALYTICS HELPERS
  // ----------------------------------------------------
  const getPCSalesBreakdown = () => {
    const pcRevenue = {};
    allTransactions.forEach(t => {
      if (t.branchId === currentBranch?.id && t.pcNumber) {
        pcRevenue[t.pcNumber] = (pcRevenue[t.pcNumber] || 0) + t.total;
      }
    });
    return Object.keys(pcRevenue)
      .map(pc => ({ name: pc, revenue: pcRevenue[pc] }))
      .sort((a, b) => b.revenue - a.revenue);
  };

  const pcSalesBreakdown = getPCSalesBreakdown();
  const totalExpenses = expenses.reduce((acc, e) => acc + e.amount, 0);
  const isDrawerOpen = currentBranch?.cashDrawer?.status === "open";

  return (
    <div className="space-y-6 text-slate-800 dark:text-slate-100">
      
      {/* Header Banner */}
      <div className="bg-slate-900 text-white p-5 rounded-3xl border border-slate-800 shadow-xl flex flex-col md:flex-row md:items-center justify-between gap-4 relative overflow-hidden">
        <div className="absolute top-0 right-0 w-64 h-64 bg-purple-500/10 rounded-full blur-3xl pointer-events-none"></div>
        
        <div className="flex items-center gap-3.5 relative z-10">
          <div className="p-3 bg-purple-600/20 border border-purple-500/30 rounded-2xl text-purple-400">
            <Monitor className="w-8 h-8" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-base font-black tracking-wide">Cybercafe Cloud Registry</h2>
              <span className="bg-purple-500/15 border border-purple-500/30 text-purple-400 text-[9px] font-bold px-2 py-0.5 rounded-full">
                POS Sales Tracker
              </span>
            </div>
            <p className="text-[11px] text-slate-400 mt-0.5">Record local server sales, log PC usage sales by PC number, and manage cash drawer audits remotely</p>
          </div>
        </div>

        {/* Cash Drawer Status */}
        <div className="bg-slate-800/80 border border-slate-700/60 p-3.5 rounded-2xl min-w-[200px] flex items-center justify-between relative z-10">
          <div>
            <span className="text-[9px] font-bold text-slate-400 uppercase block tracking-wider">Drawer Balance</span>
            <div className="text-lg font-black text-purple-400 mt-0.5">
              ₱{isDrawerOpen ? (currentBranch.cashDrawer?.balance || 0).toLocaleString(undefined, { minimumFractionDigits: 2 }) : "0.00"}
            </div>
            <span className="text-[9px] text-slate-500">
              Drawer: <span className={`font-bold ${isDrawerOpen ? "text-emerald-400" : "text-amber-500"}`}>{isDrawerOpen ? "Open" : "Closed"}</span>
            </span>
          </div>
          <div>
            {isDrawerOpen ? (
              <button 
                onClick={() => setIsCloseDrawerOpen(true)}
                className="bg-red-650 hover:bg-red-700 text-white text-[10px] font-black py-1.5 px-3 rounded-lg shadow-md cursor-pointer transition-all uppercase"
              >
                End Shift
              </button>
            ) : (
              <div className="text-[10px] text-slate-555 uppercase tracking-widest font-bold">Shift Closed</div>
            )}
          </div>
        </div>
      </div>

      {msg && (
        <div className="bg-purple-600/10 text-purple-700 dark:text-purple-400 p-3.5 rounded-2xl text-xs border border-purple-500/20 font-semibold">
          {msg}
        </div>
      )}

      {/* Navigation tabs */}
      <div className="flex gap-2 border-b border-slate-200 dark:border-slate-800 pb-px">
        {[
          { id: "sales", label: "Log PC Sales", icon: Monitor },
          { id: "finances", label: "Expenses & Finances", icon: DollarSign },
          { id: "shifts", label: "Shift Close Reports", icon: Clock }
        ].map(tab => {
          const Icon = tab.icon;
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              className={`flex items-center gap-2 px-5 py-3 text-xs font-bold transition-all relative border-b-2 cursor-pointer ${
                active 
                  ? "border-purple-600 text-purple-600" 
                  : "border-transparent text-slate-400 hover:text-slate-200"
              }`}
            >
              <Icon className="w-4 h-4" />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      {/* TABS CONTAINER */}
      <div>
        {activeTab === "sales" && (
          /* ======================================================== */
          /* LOG PC SALES                                             */
          /* ======================================================== */
          <div className="space-y-6">
            {!isDrawerOpen ? (
              <div className="bg-white dark:bg-slate-800 p-8 rounded-3xl border text-center shadow-md max-w-md mx-auto space-y-4">
                <AlertCircle className="w-12 h-12 text-amber-500 mx-auto" />
                <div>
                  <h3 className="font-extrabold text-sm">Cash Drawer Closed</h3>
                  <p className="text-xs text-slate-400 mt-1">Please open the cash drawer shift with starting cash to log computer sales.</p>
                </div>
                <div className="space-y-3">
                  <input
                    type="number"
                    placeholder="Starting Cash (₱1,000.00)"
                    value={drawerOpenAmt}
                    onChange={(e) => setDrawerOpenAmt(e.target.value)}
                    className="w-full bg-slate-50 dark:bg-slate-900 border rounded-xl py-2 px-3 text-xs text-center focus:outline-none focus:ring-1 focus:ring-purple-500"
                  />
                  <button
                    onClick={handleOpenShift}
                    className="w-full bg-purple-600 hover:bg-purple-700 text-white rounded-xl py-2.5 text-xs font-bold cursor-pointer transition-all"
                  >
                    Open Drawer & Start Shift
                  </button>
                </div>
              </div>
            ) : (
              <div className="max-w-xl mx-auto">
                <form 
                  onSubmit={handleRecordPCSale}
                  className="bg-white dark:bg-slate-800 p-6 rounded-3xl border shadow-sm space-y-4"
                >
                  <h3 className="text-sm font-black text-slate-855 dark:text-white flex items-center gap-1.5 border-b pb-2">
                    <Monitor className="w-4.5 h-4.5 text-purple-600" /> Log PC Usage Sale
                  </h3>

                  <div className="space-y-3.5 text-xs font-semibold">
                    {/* PC Number Input */}
                    <div>
                      <label className="block text-[10px] text-slate-450 uppercase mb-1">PC Number</label>
                      <input
                        type="text"
                        required
                        placeholder="e.g. 05, VIP-01"
                        className="w-full bg-slate-50 dark:bg-slate-900 border rounded-xl py-2 px-3 text-xs focus:outline-none font-bold"
                        value={pcNumberInput}
                        onChange={(e) => setPcNumberInput(e.target.value)}
                      />
                    </div>

                    {/* Customer Name Input */}
                    <div>
                      <label className="block text-[10px] text-slate-450 uppercase mb-1">Customer Name</label>
                      <input
                        type="text"
                        placeholder="e.g. John Doe"
                        className="w-full bg-slate-50 dark:bg-slate-900 border rounded-xl py-2 px-3 text-xs focus:outline-none"
                        value={pcCustomerName}
                        onChange={(e) => setPcCustomerName(e.target.value)}
                      />
                    </div>

                    {/* Amount Input */}
                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <label className="block text-[10px] text-slate-450 uppercase mb-1">Duration (Hours)</label>
                        <input
                          type="number"
                          step="0.1"
                          placeholder="e.g. 2.5"
                          className="w-full bg-slate-50 dark:bg-slate-900 border rounded-xl py-2 px-3 text-xs focus:outline-none"
                          value={pcHours}
                          onChange={(e) => {
                            setPcHours(e.target.value);
                            const hrs = parseFloat(e.target.value);
                            if (!isNaN(hrs) && hrs > 0) {
                              setPcAmount((hrs * 20).toString());
                            }
                          }}
                        />
                      </div>
                      <div>
                        <label className="block text-[10px] text-slate-455 uppercase mb-1">Sale Amount (₱)</label>
                        <input
                          type="number"
                          step="0.01"
                          required
                          placeholder="₱0.00"
                          className="w-full bg-slate-50 dark:bg-slate-900 border rounded-xl py-2 px-3 text-xs focus:outline-none font-black text-slate-800 dark:text-white"
                          value={pcAmount}
                          onChange={(e) => setPcAmount(e.target.value)}
                        />
                      </div>
                    </div>

                    {/* Payment Method */}
                    <div>
                      <label className="block text-[10px] text-slate-450 uppercase mb-1">Payment Method</label>
                      <select
                        value={pcPayMethod}
                        onChange={(e) => setPcPayMethod(e.target.value)}
                        className="w-full bg-slate-50 dark:bg-slate-900 border rounded-xl py-2 px-2 text-xs focus:outline-none"
                      >
                        <option value="cash">Cash</option>
                        <option value="card">Card</option>
                        <option value="mobile">E-Wallet</option>
                      </select>
                    </div>
                  </div>

                  <button
                    type="submit"
                    className="w-full bg-purple-600 hover:bg-purple-700 text-white rounded-xl py-2.5 text-xs font-bold cursor-pointer transition-all shadow-md shadow-purple-650/10"
                  >
                    Log PC Usage Sale
                  </button>
                </form>
              </div>
            )}
          </div>
        )}

        {activeTab === "finances" && (
          /* ======================================================== */
          /* EXPENSES & PC REVENUE ANALYTICS                          */
          /* ======================================================== */
          <div className="flex flex-col lg:flex-row gap-6 items-start">
            
            {/* Expenses List & logger (Left) */}
            <div className="flex-1 bg-white dark:bg-slate-855 rounded-3xl border overflow-hidden shadow-sm w-full space-y-4">
              <div className="p-4 border-b bg-slate-50 dark:bg-slate-900/40 flex justify-between items-center">
                <h3 className="text-xs font-bold text-slate-550 uppercase tracking-wider">Branch Operating Expenses</h3>
                <button
                  onClick={() => setIsExpenseOpen(true)}
                  className="bg-purple-600 hover:bg-purple-700 text-white text-[10px] font-black py-1.5 px-3 rounded-lg shadow-md cursor-pointer transition-all uppercase"
                >
                  Log Expense
                </button>
              </div>

              <div className="divide-y divide-slate-100 dark:divide-slate-800 max-h-[50vh] overflow-y-auto">
                {expenses.length === 0 ? (
                  <div className="p-6 text-center text-slate-450 text-xs">No logged expenses found. Overhead logs will list here.</div>
                ) : (
                  expenses.map(exp => (
                    <div key={exp.id} className="p-4 hover:bg-slate-50/50 dark:hover:bg-slate-900/10 transition-colors flex items-center justify-between text-xs">
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="font-extrabold text-slate-855 dark:text-white">{exp.category}</span>
                          <span className="text-[10px] text-slate-450">• By: {exp.staffName}</span>
                        </div>
                        {exp.description && <p className="text-[11px] text-slate-455 mt-1">{exp.description}</p>}
                        <div className="text-[10px] text-slate-400 mt-0.5 flex items-center gap-1">
                          <Calendar className="w-3.5 h-3.5 text-slate-400" /> {exp.date}
                        </div>
                      </div>
                      <span className="font-black text-red-505 text-sm">₱{exp.amount.toLocaleString(undefined, { minimumFractionDigits: 2 })}</span>
                    </div>
                  ))
                )}
              </div>
            </div>

            {/* PC Sales Revenue Breakdown (Right) */}
            <div className="w-full lg:w-96 bg-white dark:bg-slate-800 border rounded-3xl p-5 shadow-sm space-y-6 shrink-0">
              <div>
                <h3 className="font-extrabold text-sm text-purple-600 tracking-wide flex items-center gap-1">
                  <Monitor className="w-4.5 h-4.5" /> PC Sales Audit Summary
                </h3>
                <p className="text-[10px] text-slate-450 mt-0.5">Summary of computer sales imported by PC number</p>
              </div>

              <div className="space-y-4">
                <div className="p-3.5 bg-slate-50 dark:bg-slate-900/60 border rounded-2xl space-y-2">
                  <span className="text-[9px] font-bold text-slate-400 uppercase tracking-wider block">Total Overhead Expenses</span>
                  <div className="text-base font-black text-red-500">₱{totalExpenses.toLocaleString(undefined, { minimumFractionDigits: 2 })}</div>
                </div>

                <div className="space-y-3">
                  <span className="text-[9px] font-bold text-slate-400 uppercase tracking-wider block border-b pb-1">PC Number Performance</span>
                  {pcSalesBreakdown.length === 0 ? (
                    <div className="text-center text-slate-450 text-xs py-4">No PC sales recorded yet.</div>
                  ) : (
                    pcSalesBreakdown.map(pc => (
                      <div key={pc.name} className="flex justify-between items-center text-xs">
                        <span className="font-bold text-slate-700 dark:text-slate-350">{pc.name}</span>
                        <span className="font-black text-slate-850 dark:text-white">₱{pc.revenue.toFixed(2)}</span>
                      </div>
                    ))
                  )}
                </div>
              </div>
            </div>

          </div>
        )}

        {activeTab === "shifts" && (
          /* ======================================================== */
          /* SHIFT AUDIT LOGS LIST                                    */
          /* ======================================================== */
          <div className="bg-white dark:bg-slate-855 rounded-3xl border overflow-hidden shadow-sm">
            <div className="p-4 border-b bg-slate-50 dark:bg-slate-900/40">
              <h3 className="text-xs font-bold text-slate-550 uppercase tracking-wider">Shift Close Reports</h3>
            </div>
            
            <div className="divide-y divide-slate-100 dark:divide-slate-800 max-h-[60vh] overflow-y-auto">
              {drawerLogs.length === 0 ? (
                <div className="p-6 text-center text-slate-455 text-xs">No shift logs found. Audits register here once cashier shifts end.</div>
              ) : (
                drawerLogs.map(log => (
                  <div key={log.id} className="p-4 hover:bg-slate-50/50 dark:hover:bg-slate-900/10 transition-colors flex items-center justify-between text-xs gap-4">
                    <div className="space-y-1 flex-1">
                      <div className="flex items-center gap-2">
                        <span className="font-extrabold text-slate-850 dark:text-white">Cashier: {log.cashierName}</span>
                        <span className="text-[9px] bg-slate-100 dark:bg-slate-900 px-1.5 py-0.5 rounded text-slate-500 font-bold uppercase">{log.branchName}</span>
                      </div>
                      <div className="text-[10px] text-slate-400">
                        Shift: <span className="font-semibold">{new Date(log.openTime).toLocaleString()}</span> → <span className="font-semibold">{new Date(log.closeTime).toLocaleString()}</span>
                      </div>
                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-[10px] text-slate-455 mt-1.5">
                        <div>Starting Cash: <span className="font-bold text-slate-700 dark:text-slate-350">₱{log.startingCash?.toFixed(2)}</span></div>
                        <div>Cash Sales: <span className="font-bold text-slate-700 dark:text-slate-350">₱{log.cashSales?.toFixed(2)}</span></div>
                        <div>Expected: <span className="font-bold text-slate-700 dark:text-slate-350">₱{log.expectedCash?.toFixed(2)}</span></div>
                        <div>Actual: <span className="font-bold text-slate-700 dark:text-slate-350">₱{log.actualCash?.toFixed(2)}</span></div>
                      </div>
                    </div>
                    
                    <div className="text-right shrink-0">
                      <span className={`inline-block font-black text-sm px-2.5 py-1 rounded-xl ${
                        log.variance < 0 
                          ? "bg-red-50 dark:bg-red-955/20 text-red-505" 
                          : log.variance > 0
                            ? "bg-emerald-50 dark:bg-emerald-955/20 text-emerald-606"
                            : "bg-slate-50 dark:bg-slate-900 text-slate-550"
                      }`}>
                        {log.variance > 0 ? `+₱${log.variance.toFixed(2)}` : `₱${log.variance.toFixed(2)}`}
                      </span>
                      <span className="text-[9px] text-slate-450 block mt-1 uppercase font-bold tracking-wider">Variance</span>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        )}
      </div>

      {/* SUCCESS & PRINT OPTION MODAL OVERLAY */}
      {completedSale && receiptTxnId && (
        <div className="fixed inset-0 bg-slate-950/70 z-50 flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-800 border border-slate-205 dark:border-slate-700 rounded-3xl w-full max-w-lg p-6 shadow-2xl space-y-4">
            
            <div className="flex flex-col items-center text-center space-y-2">
              <div className="w-12 h-12 bg-emerald-500/10 border border-emerald-500/30 text-emerald-500 rounded-full flex items-center justify-center">
                <CheckCircle className="w-6 h-6 animate-pulse" />
              </div>
              <h3 className="text-base font-black text-slate-855 dark:text-white">PC Sale Logged Successfully!</h3>
              <p className="text-[11px] text-slate-400">Registered for {completedSale.customer?.name} on {completedSale.pcNumber}</p>
            </div>
            
            <div className="bg-slate-50 dark:bg-slate-900 p-4 border rounded-2xl max-h-[40vh] overflow-y-auto font-mono">
              <ReceiptPreview 
                txnId={receiptTxnId}
                customer={completedSale.customer}
                cartItems={completedSale.items}
                totals={{
                  subtotal: completedSale.subtotal,
                  discountAmt: completedSale.discount,
                  serviceCharge: completedSale.serviceCharge,
                  taxAmt: completedSale.tax,
                  total: completedSale.total
                }}
                paymentMethod={completedSale.paymentMethod}
                amountTendered={completedSale.amountTendered}
                change={completedSale.change}
                template={receiptTemplate}
              />
            </div>

            <div className="flex gap-2">
              <button
                onClick={() => window.print()}
                className="flex-1 bg-purple-600 hover:bg-purple-700 text-white font-bold py-2.5 rounded-xl text-xs cursor-pointer transition-all uppercase flex items-center justify-center gap-1.5"
              >
                <Printer className="w-4 h-4" /> Print Receipt
              </button>
              <button
                onClick={handleFinishPrint}
                className="flex-1 bg-slate-100 dark:bg-slate-700 hover:bg-slate-200 dark:hover:bg-slate-650 text-slate-700 dark:text-slate-200 font-bold py-2.5 rounded-xl text-xs cursor-pointer transition-all uppercase"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* CLOSE SHIFT DRAWER MODAL */}
      {isCloseDrawerOpen && (
        <div className="fixed inset-0 bg-slate-950/70 z-50 flex items-center justify-center p-4">
          <form 
            onSubmit={(e) => { e.preventDefault(); handleCloseShift(); }}
            className="bg-white dark:bg-slate-800 border border-slate-202 dark:border-slate-700 rounded-3xl w-full max-w-sm p-6 shadow-2xl space-y-4"
          >
            <div className="flex justify-between items-center border-b pb-2">
              <h3 className="text-base font-black text-slate-850 dark:text-white">
                Close shift / End Cashier Shift
              </h3>
              <button type="button" onClick={() => setIsCloseDrawerOpen(false)} className="text-slate-400 hover:text-slate-655 font-bold">✕</button>
            </div>

            <div className="space-y-4">
              <div className="bg-slate-50 dark:bg-slate-900/60 p-3.5 border rounded-2xl text-[11px] font-semibold space-y-1">
                <div className="flex justify-between">
                  <span className="text-slate-400">Shift Started:</span>
                  <span>{currentBranch.cashDrawer?.openTime ? new Date(currentBranch.cashDrawer.openTime).toLocaleTimeString() : "--"}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-400">Starting Cash:</span>
                  <span>₱{currentBranch.cashDrawer?.startingCash?.toFixed(2)}</span>
                </div>
                <div className="text-[10px] text-slate-500 mt-1 pb-1 border-t leading-normal pt-1">
                  Cashier expectations will be audited against transactions completed in cash since open.
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-400 mb-1">Actual Cash In Drawer (₱)</label>
                <input
                  type="number"
                  required
                  min="0"
                  step="0.01"
                  placeholder="Counted cash balance..."
                  className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-202 dark:border-slate-700 rounded-xl py-3 px-4 font-black text-lg focus:outline-none focus:ring-1 focus:ring-purple-500 text-slate-700 dark:text-slate-200"
                  value={drawerCloseAmt}
                  onChange={(e) => setDrawerCloseAmt(e.target.value)}
                />
              </div>
            </div>

            <div className="flex gap-2 pt-2 border-t">
              <button
                type="button"
                onClick={() => setIsCloseDrawerOpen(false)}
                className="flex-1 bg-slate-100 dark:bg-slate-900 text-slate-550 rounded-xl py-2.5 text-xs font-bold cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="flex-1 bg-red-650 hover:bg-red-700 text-white rounded-xl py-2.5 text-xs font-bold cursor-pointer transition-all"
              >
                Verify & Close Shift
              </button>
            </div>
          </form>
        </div>
      )}

      {/* LOG EXPENSE MODAL */}
      {isExpenseOpen && (
        <div className="fixed inset-0 bg-slate-950/70 z-50 flex items-center justify-center p-4">
          <form 
            onSubmit={handleAddExpense}
            className="bg-white dark:bg-slate-800 border border-slate-202 dark:border-slate-700 rounded-3xl w-full max-w-sm p-6 shadow-2xl space-y-4"
          >
            <div className="flex justify-between items-center border-b pb-2">
              <h3 className="text-base font-black text-slate-855 dark:text-white">
                Log Operating Expense
              </h3>
              <button type="button" onClick={() => setIsExpenseOpen(false)} className="text-slate-400 hover:text-slate-655 font-bold">✕</button>
            </div>

            <div className="space-y-3">
              <div>
                <label className="block text-xs font-semibold text-slate-400 mb-1">Expense Amount (₱)</label>
                <input
                  type="number"
                  required
                  min="0.01"
                  step="0.01"
                  placeholder="₱0.00"
                  className="w-full bg-slate-50 dark:bg-slate-900 border rounded-xl py-2 px-3 text-xs focus:outline-none"
                  value={expAmt}
                  onChange={(e) => setExpAmt(e.target.value)}
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-400 mb-1">Category</label>
                  <select
                    value={expCategory}
                    onChange={(e) => setExpCategory(e.target.value)}
                    className="w-full bg-slate-50 dark:bg-slate-900 border rounded-xl py-2 px-2 text-xs focus:outline-none"
                  >
                    <option value="Electricity">Electricity</option>
                    <option value="Internet">Internet</option>
                    <option value="Rent">Rent</option>
                    <option value="Salaries">Salaries</option>
                    <option value="Snack Inventory">Snack/Stock Inventory</option>
                    <option value="Hardware Repairs">Hardware Repairs</option>
                    <option value="Water">Water bill</option>
                    <option value="Others">Others</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-400 mb-1">Date</label>
                  <input
                    type="date"
                    required
                    className="w-full bg-slate-50 dark:bg-slate-900 border rounded-xl py-2 px-3 text-xs focus:outline-none"
                    value={expDate}
                    onChange={(e) => setExpDate(e.target.value)}
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-400 mb-1">Description / Notes</label>
                <textarea
                  placeholder="Provide additional details..."
                  className="w-full bg-slate-50 dark:bg-slate-900 border rounded-xl py-2 px-3 text-xs focus:outline-none h-16 resize-none"
                  value={expDesc}
                  onChange={(e) => setExpDesc(e.target.value)}
                />
              </div>
            </div>

            <div className="flex gap-2 pt-2 border-t">
              <button
                type="button"
                onClick={() => setIsExpenseOpen(false)}
                className="flex-1 bg-slate-100 dark:bg-slate-900 text-slate-550 rounded-xl py-2.5 text-xs font-bold cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="flex-1 bg-purple-600 hover:bg-purple-700 text-white rounded-xl py-2.5 text-xs font-bold cursor-pointer"
              >
                Log Expense
              </button>
            </div>
          </form>
        </div>
      )}

    </div>
  );
};

export default CybercafeManager;
