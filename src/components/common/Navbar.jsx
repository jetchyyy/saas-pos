import React from "react";
import { useOfflineSync } from "../../hooks/useOfflineSync";
import { RefreshCw, Wifi, WifiOff } from "lucide-react";

export const Navbar = ({ activeTab }) => {
  const { isOnline, syncing, pendingCount, triggerSync } = useOfflineSync();

  const getHeaderTitle = () => {
    switch (activeTab) {
      case "dashboard": return "Analytics Dashboard";
      case "pos": return "POS Cashier Terminal";
      case "kds": return "Kitchen Display System";
      case "inventory": return "Inventory Management";
      case "transfers": return "Inter-branch Transfers";
      case "repairs": return "Repairs & Service Orders";
      case "receipt_builder": return "Receipt Layout Designer";
      case "staff": return "Staff Permissions & RBAC";
      case "settings": return "Tenant Configuration";
      case "superadmin": return "Super Admin Panel";
      default: return "SaaS POS System";
    }
  };

  return (
    <header className="h-16 bg-white dark:bg-slate-800 border-b border-slate-200 dark:border-slate-700/60 px-6 flex items-center justify-between shrink-0 transition-colors duration-300">
      <h1 className="text-lg font-bold text-slate-800 dark:text-white capitalize">
        {getHeaderTitle()}
      </h1>

      <div className="flex items-center gap-4">
        {/* Offline Sync Controls */}
        <div className="flex items-center gap-2">
          {isOnline ? (
            <div className="flex items-center gap-1.5 px-3 py-1 bg-green-50 dark:bg-green-950/20 text-green-600 dark:text-green-400 border border-green-100 dark:border-green-900/30 rounded-full text-xs font-semibold">
              <Wifi className="w-3.5 h-3.5" />
              <span>Online Mode</span>
            </div>
          ) : (
            <div className="flex items-center gap-1.5 px-3 py-1 bg-amber-50 dark:bg-amber-950/20 text-amber-600 dark:text-amber-400 border border-amber-100 dark:border-amber-900/30 rounded-full text-xs font-semibold">
              <WifiOff className="w-3.5 h-3.5" />
              <span>Offline Mode</span>
            </div>
          )}

          {pendingCount > 0 && (
            <button
              onClick={triggerSync}
              disabled={syncing || !isOnline}
              className={`flex items-center gap-1.5 px-3 py-1 bg-purple-50 hover:bg-purple-100 dark:bg-purple-950/30 dark:hover:bg-purple-950/50 text-purple-600 dark:text-purple-400 border border-purple-100 dark:border-purple-900/35 rounded-full text-xs font-bold transition-all cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed`}
              title={`${pendingCount} transactions pending to sync.`}
            >
              <RefreshCw className={`w-3.5 h-3.5 ${syncing ? "animate-spin" : ""}`} />
              <span>Sync Queue ({pendingCount})</span>
            </button>
          )}
        </div>
      </div>
    </header>
  );
};
export default Navbar;
