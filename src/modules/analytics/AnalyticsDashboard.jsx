import React, { useState, useEffect } from "react";
import { useAuth } from "../../contexts/AuthContext";
import { useTenant } from "../../contexts/TenantContext";
import { useBranchStocks } from "../../hooks/useRealtimeStock";
import { getProducts, getAuditLogs } from "../../services/db";
import { collection, getDocs } from "firebase/firestore";
import { db } from "../../services/firebase";
import { 
  TrendingUp, 
  DollarSign, 
  ShoppingBag, 
  AlertCircle, 
  Users, 
  BarChart3, 
  CalendarDays,
  Store
} from "lucide-react";

export const AnalyticsDashboard = () => {
  const { userProfile } = useAuth();
  const { company, branches, currentBranch } = useTenant();
  const { stocks } = useBranchStocks();

  const [products, setProducts] = useState([]);
  const [transactions, setTransactions] = useState([]);
  const [logs, setLogs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [timeRange, setTimeRange] = useState("all"); // 30days | all

  useEffect(() => {
    if (!userProfile || !userProfile.companyId) return;
    const companyId = userProfile.companyId;


    const loadData = async () => {
      setLoading(true);
      try {
        // Fetch products
        const prodData = await getProducts(companyId);
        setProducts(prodData);

        // Fetch logs
        const logsData = await getAuditLogs(companyId, 100);
        setLogs(logsData);

        // Fetch transactions from Firestore /companies/{company}/transactions
        const txnColRef = collection(db, "companies", companyId, "transactions");
        const txnSnap = await getDocs(txnColRef);
        const txnList = txnSnap.docs.map(doc => ({ id: doc.id, ...doc.data() }));
        setTransactions(txnList);
      } catch (err) {
        console.error("Error loading analytics data:", err);
      } finally {
        setLoading(false);
      }
    };

    loadData();
  }, [userProfile]);

  // Filtering transactions by range & branch
  const getFilteredTransactions = () => {
    let list = [...transactions];
    
    // Branch filter: managers see only their branch. owners see everything.
    const isOwnerOrAdmin = userProfile?.role === "owner" || userProfile?.role === "admin";
    if (!isOwnerOrAdmin && currentBranch) {
      list = list.filter(t => t.branchId === currentBranch.id);
    }

    if (timeRange === "30days") {
      const thirtyDaysAgo = new Date();
      thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);
      list = list.filter(t => new Date(t.timestamp) >= thirtyDaysAgo);
    }

    return list;
  };

  const filteredTxns = getFilteredTransactions();

  // Metrics
  const totalRevenue = filteredTxns.reduce((acc, t) => acc + t.total, 0);
  const totalTransactions = filteredTxns.length;
  
  // Estimate Profit
  // Profit = Item Price - Item Cost for all items in transactions + serviceCharge
  const totalProfit = filteredTxns.reduce((acc, t) => {
    let costTotal = 0;
    if (t.items) {
      t.items.forEach(item => {
        costTotal += (item.cost || 0) * item.quantity;
      });
    }
    const serviceFee = t.serviceCharge || 0;
    const revenue = t.total - (t.tax || 0); // Exclude tax
    const profit = revenue - costTotal;
    return acc + (profit > 0 ? profit : 0);
  }, 0);

  // Top Selling Items
  const getTopSelling = () => {
    const counts = {};
    filteredTxns.forEach(t => {
      if (t.items) {
        t.items.forEach(item => {
          if (!counts[item.name]) {
            counts[item.name] = { qty: 0, revenue: 0 };
          }
          counts[item.name].qty += item.quantity;
          counts[item.name].revenue += item.price * item.quantity;
        });
      }
    });

    return Object.keys(counts)
      .map(name => ({ name, ...counts[name] }))
      .sort((a, b) => b.qty - a.qty)
      .slice(0, 5);
  };

  const topItems = getTopSelling();

  // Low Stock Items list
  const lowStockItems = products
    .filter(p => p.category !== "Services")
    .map(p => {
      const stock = stocks[p.id] !== undefined ? stocks[p.id] : 0;
      return { id: p.id, name: p.name, stock };
    })
    .filter(item => item.stock <= 5);

  // Branch Performance (Revenue comparison)
  const getBranchPerformance = () => {
    const branchStats = {};
    // Seed branch stats
    branches.forEach(b => {
      branchStats[b.id] = { name: b.name, revenue: 0 };
    });

    transactions.forEach(t => {
      if (branchStats[t.branchId]) {
        branchStats[t.branchId].revenue += t.total;
      }
    });

    return Object.keys(branchStats).map(id => branchStats[id]);
  };

  const branchPerf = getBranchPerformance();
  const maxBranchRevenue = Math.max(...branchPerf.map(b => b.revenue), 1);

  // Staff Performance (Sales generated)
  const getStaffPerformance = () => {
    const staffStats = {};
    filteredTxns.forEach(t => {
      if (!staffStats[t.staffName]) {
        staffStats[t.staffName] = 0;
      }
      staffStats[t.staffName] += t.total;
    });
    return Object.keys(staffStats)
      .map(name => ({ name, sales: staffStats[name] }))
      .sort((a, b) => b.sales - a.sales);
  };

  const staffPerf = getStaffPerformance();

  // Revenue Trend points (For linear wave trend representation)
  const getRevenueTrendPoints = () => {
    // Group transactions by date
    const daily = {};
    filteredTxns.forEach(t => {
      const d = t.timestamp ? t.timestamp.split("T")[0] : "N/A";
      daily[d] = (daily[d] || 0) + t.total;
    });

    const dates = Object.keys(daily).sort().slice(-7); // Last 7 unique transaction days
    return dates.map(d => ({ date: d, amt: daily[d] }));
  };

  const trendData = getRevenueTrendPoints();
  const maxTrendAmt = Math.max(...trendData.map(t => t.amt), 1);

  return (
    <div className="space-y-6">
      
      {/* Filters Head */}
      <div className="bg-white dark:bg-slate-800 p-4 rounded-2xl border border-slate-100 dark:border-slate-700/60 shadow-sm flex justify-between items-center transition-colors duration-300">
        <div>
          <h2 className="text-sm font-extrabold text-slate-850 dark:text-white flex items-center gap-1.5">
            <BarChart3 className="w-5 h-5 text-purple-600" /> Analytics Summary
          </h2>
          <p className="text-[11px] text-slate-400">Consolidated business intelligence and branch performance logs</p>
        </div>

        <div className="flex items-center gap-2">
          <CalendarDays className="w-4 h-4 text-slate-400" />
          <select
            value={timeRange}
            onChange={(e) => setTimeRange(e.target.value)}
            className="bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl py-1.5 px-3 text-xs text-slate-700 dark:text-slate-200 font-bold focus:outline-none"
          >
            <option value="all">All-time Records</option>
            <option value="30days">Last 30 Days</option>
          </select>
        </div>
      </div>

      {loading ? (
        <div className="text-center py-12 text-slate-400 bg-white dark:bg-slate-850 border rounded-3xl">Loading report metrics...</div>
      ) : (
        <>
          {/* Metrics Grid */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {/* Revenue */}
            <div className="bg-white dark:bg-slate-800 border border-slate-100 dark:border-slate-700/60 p-5 rounded-3xl shadow-sm flex items-center justify-between">
              <div>
                <span className="text-xs font-bold text-slate-400 uppercase tracking-wider">Gross Sales</span>
                <h3 className="text-2xl font-black text-slate-800 dark:text-white mt-1">₱{totalRevenue.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</h3>
              </div>
              <div className="p-3.5 bg-green-50 dark:bg-green-950/20 text-green-600 dark:text-green-400 rounded-2xl">
                <DollarSign className="w-6 h-6" />
              </div>
            </div>

            {/* Profit */}
            <div className="bg-white dark:bg-slate-800 border border-slate-100 dark:border-slate-700/60 p-5 rounded-3xl shadow-sm flex items-center justify-between">
              <div>
                <span className="text-xs font-bold text-slate-400 uppercase tracking-wider">Est. Net Profit</span>
                <h3 className="text-2xl font-black text-slate-800 dark:text-white mt-1">₱{totalProfit.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</h3>
              </div>
              <div className="p-3.5 bg-purple-50 dark:bg-purple-950/20 text-purple-600 dark:text-purple-400 rounded-2xl">
                <TrendingUp className="w-6 h-6" />
              </div>
            </div>

            {/* Transactions Count */}
            <div className="bg-white dark:bg-slate-800 border border-slate-100 dark:border-slate-700/60 p-5 rounded-3xl shadow-sm flex items-center justify-between">
              <div>
                <span className="text-xs font-bold text-slate-400 uppercase tracking-wider">Checkout Transactions</span>
                <h3 className="text-2xl font-black text-slate-800 dark:text-white mt-1">{totalTransactions}</h3>
              </div>
              <div className="p-3.5 bg-blue-50 dark:bg-blue-950/20 text-blue-600 dark:text-blue-400 rounded-2xl">
                <ShoppingBag className="w-6 h-6" />
              </div>
            </div>

            {/* Low stock Alert Widget */}
            <div className="bg-white dark:bg-slate-800 border border-slate-100 dark:border-slate-700/60 p-5 rounded-3xl shadow-sm flex items-center justify-between">
              <div>
                <span className="text-xs font-bold text-slate-400 uppercase tracking-wider">Low Stock Items</span>
                <h3 className={`text-2xl font-black mt-1 ${lowStockItems.length > 0 ? "text-red-500" : "text-green-500"}`}>
                  {lowStockItems.length}
                </h3>
              </div>
              <div className={`p-3.5 rounded-2xl ${lowStockItems.length > 0 ? "bg-red-50 dark:bg-red-950/20 text-red-500" : "bg-slate-50 dark:bg-slate-900 text-slate-400"}`}>
                <AlertCircle className="w-6 h-6" />
              </div>
            </div>
          </div>

          {/* Visual SVG Graphs & Performance Comparison */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            
            {/* Revenue Wave Trend (SVG Line chart representation) */}
            <div className="bg-white dark:bg-slate-800 border border-slate-100 dark:border-slate-700/60 p-5 rounded-3xl shadow-sm flex flex-col justify-between">
              <div>
                <h4 className="font-extrabold text-sm text-slate-800 dark:text-white mb-0.5">Sales Trend Line</h4>
                <p className="text-[10px] text-slate-400 mb-6">Visual of gross daily revenues for the last 7 transaction days</p>
              </div>

              {trendData.length === 0 ? (
                <div className="h-48 flex items-center justify-center text-slate-400 text-xs">No trend logs. Complete sales to populate date data.</div>
              ) : (
                <div className="space-y-4">
                  {/* SVG Wave */}
                  <div className="h-44 w-full bg-slate-50 dark:bg-slate-900/40 rounded-2xl border p-2 relative flex items-end">
                    <svg className="w-full h-full" viewBox="0 0 100 50" preserveAspectRatio="none">
                      {/* Grid Lines */}
                      <line x1="0" y1="12.5" x2="100" y2="12.5" stroke="#f1f5f9" strokeWidth="0.5" className="dark:stroke-slate-800" />
                      <line x1="0" y1="25" x2="100" y2="25" stroke="#f1f5f9" strokeWidth="0.5" className="dark:stroke-slate-800" />
                      <line x1="0" y1="37.5" x2="100" y2="37.5" stroke="#f1f5f9" strokeWidth="0.5" className="dark:stroke-slate-800" />
                      
                      {/* Trend path */}
                      <path
                        fill="none"
                        stroke="#8b5cf6"
                        strokeWidth="1.5"
                        strokeLinecap="round"
                        d={trendData.map((item, idx) => {
                          const x = (idx / (trendData.length - 1)) * 100;
                          const y = 50 - ((item.amt / maxTrendAmt) * 40); // cap to 40 height max
                          return `${idx === 0 ? 'M' : 'L'} ${x} ${y}`;
                        }).join(' ')}
                      />
                    </svg>
                  </div>
                  {/* Dates axis */}
                  <div className="flex justify-between px-2 text-[9px] text-slate-400 font-bold">
                    {trendData.map((item, idx) => (
                      <span key={idx}>{item.date.split("-").slice(1).join("/")}</span>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {/* Branch Performance Comparison (Horizontal Bar Chart) */}
            <div className="bg-white dark:bg-slate-800 border border-slate-100 dark:border-slate-700/60 p-5 rounded-3xl shadow-sm space-y-4">
              <div>
                <h4 className="font-extrabold text-sm text-slate-800 dark:text-white mb-0.5">Corporate Branch Performance</h4>
                <p className="text-[10px] text-slate-400">Total gross receipts generated across active company locations</p>
              </div>

              <div className="space-y-4">
                {branchPerf.map(b => {
                  const pct = (b.revenue / maxBranchRevenue) * 100;
                  return (
                    <div key={b.name} className="space-y-1">
                      <div className="flex justify-between text-xs font-bold text-slate-700 dark:text-slate-350">
                        <span className="flex items-center gap-1.5"><Store className="w-3.5 h-3.5 text-slate-400" /> {b.name}</span>
                        <span className="font-black text-slate-800 dark:text-white">₱{b.revenue.toLocaleString()}</span>
                      </div>
                      <div className="w-full bg-slate-100 dark:bg-slate-900 h-2.5 rounded-full overflow-hidden">
                        <div 
                          className="bg-purple-600 h-full rounded-full transition-all duration-500" 
                          style={{ width: `${pct}%` }}
                        ></div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

          </div>

          {/* Bottom lists: Top Selling Products and Staff Sales Performance */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {/* Top items */}
            <div className="bg-white dark:bg-slate-800 border border-slate-100 dark:border-slate-700/60 p-5 rounded-3xl shadow-sm">
              <h4 className="font-extrabold text-sm text-slate-800 dark:text-white mb-4">Top 5 Best-Selling Products</h4>
              <div className="space-y-3">
                {topItems.length === 0 ? (
                  <div className="text-center text-slate-400 text-xs py-8">No records matching checkout transactions.</div>
                ) : (
                  topItems.map((item, idx) => (
                    <div key={idx} className="flex justify-between items-center text-xs p-2 bg-slate-50 dark:bg-slate-900/30 border border-slate-100 dark:border-slate-800 rounded-xl">
                      <div className="min-w-0">
                        <span className="font-black text-purple-600 mr-2">#{idx + 1}</span>
                        <span className="font-bold text-slate-700 dark:text-slate-350 truncate">{item.name}</span>
                      </div>
                      <div className="text-right shrink-0">
                        <div className="font-black text-slate-800 dark:text-white">x{item.qty} units</div>
                        <div className="text-[10px] text-slate-400">₱{item.revenue.toLocaleString()} sales</div>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>

            {/* Staff sales */}
            <div className="bg-white dark:bg-slate-800 border border-slate-100 dark:border-slate-700/60 p-5 rounded-3xl shadow-sm">
              <h4 className="font-extrabold text-sm text-slate-800 dark:text-white mb-4">Cashier / Staff Sales Contribution</h4>
              <div className="space-y-3">
                {staffPerf.length === 0 ? (
                  <div className="text-center text-slate-400 text-xs py-8">No cashier records found.</div>
                ) : (
                  staffPerf.map((staff, idx) => (
                    <div key={idx} className="flex justify-between items-center text-xs p-2 bg-slate-50 dark:bg-slate-900/30 border border-slate-100 dark:border-slate-800 rounded-xl">
                      <div className="flex items-center gap-2">
                        <div className="w-6 h-6 rounded-full bg-slate-200 dark:bg-slate-700 text-slate-600 dark:text-slate-300 font-bold flex items-center justify-center text-[10px]">
                          {staff.name.charAt(0)}
                        </div>
                        <span className="font-bold text-slate-700 dark:text-slate-350">{staff.name}</span>
                      </div>
                      <span className="font-black text-slate-800 dark:text-white">₱{staff.sales.toLocaleString()}</span>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>
        </>
      )}

    </div>
  );
};
export default AnalyticsDashboard;
