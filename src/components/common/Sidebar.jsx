import React from "react";
import { useAuth } from "../../contexts/AuthContext";
import { useTenant } from "../../contexts/TenantContext";
import { usePermissions } from "../../hooks/usePermissions";
import { useTheme } from "../../contexts/ThemeContext";
import { 
  Store, 
  LayoutDashboard, 
  ShoppingCart, 
  Package, 
  Send, 
  History, 
  Receipt, 
  Users, 
  Settings, 
  MonitorPlay, 
  Wrench,
  Sun, 
  Moon, 
  LogOut,
  Monitor
} from "lucide-react";

export const Sidebar = ({ activeTab, setActiveTab }) => {
  const { logout, isSuperAdmin } = useAuth();
  const { company, branches, currentBranch, switchBranch, features } = useTenant();
  const { hasPermission, getRoleLabel, role, userProfile } = usePermissions();
  const { theme, toggleTheme } = useTheme();

  const handleLogout = () => {
    logout().catch(console.error);
  };

  // Define sidebar navigation items
  const menuItems = [
    {
      id: "dashboard",
      label: "Dashboard",
      icon: LayoutDashboard,
      show: isSuperAdmin || hasPermission("canViewAnalytics")
    },
    {
      id: "pos",
      label: "POS Cashier",
      icon: ShoppingCart,
      show: !isSuperAdmin && hasPermission("canAccessPOS")
    },
    {
      id: "cybercafe",
      label: "Cybercafe Manager",
      icon: Monitor,
      show: !isSuperAdmin && !!features?.cybercafe && (hasPermission("canViewAnalytics") || hasPermission("canAccessPOS"))
    },
    {
      id: "history",
      label: "Sales History",
      icon: History,
      show: !isSuperAdmin && (hasPermission("canViewAnalytics") || hasPermission("canAccessPOS"))
    },
    {
      id: "kds",
      label: "KDS Screen",
      icon: MonitorPlay,
      show: !isSuperAdmin && !!features?.kitchenDisplay && hasPermission("canAccessPOS")
    },
    {
      id: "inventory",
      label: "Inventory",
      icon: Package,
      show: !isSuperAdmin && hasPermission("canManageInventory")
    },
    {
      id: "transfers",
      label: "Stock Transfers",
      icon: Send,
      show: !isSuperAdmin && !!features?.transfers && (hasPermission("canTransferStock") || hasPermission("canManageInventory"))
    },
    {
      id: "repairs",
      label: "Repair Tracking",
      icon: Wrench,
      show: !isSuperAdmin && !!features?.repairTracking && (hasPermission("canManageInventory") || hasPermission("canAccessPOS"))
    },
    {
      id: "receipt_builder",
      label: "Receipt Customizer",
      icon: Receipt,
      show: !isSuperAdmin && hasPermission("canManageSettings")
    },
    {
      id: "staff",
      label: "Staff & RBAC",
      icon: Users,
      show: !isSuperAdmin && hasPermission("canManageStaff")
    },
    {
      id: "settings",
      label: "Settings",
      icon: Settings,
      show: !isSuperAdmin && hasPermission("canManageSettings")
    },
    {
      id: "superadmin",
      label: "Super Admin",
      icon: ShieldAlert,
      show: isSuperAdmin
    }
  ];

  function ShieldAlert(props) {
    return (
      <svg
        {...props}
        xmlns="http://www.w3.org/2000/svg"
        width="24"
        height="24"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
        <path d="M12 8v4" />
        <path d="M12 16h.01" />
      </svg>
    );
  }

  return (
    <aside className="w-64 bg-slate-900 text-slate-300 border-r border-slate-800 flex flex-col justify-between shrink-0">
      <div>
        {/* Brand / Logo */}
        <div className="p-6 border-b border-slate-800 flex items-center gap-3">
          <img src="/odclogo.jpg" className="w-8 h-8 rounded-lg object-cover" alt="Odyssey Logo" />
          <div>
            <div className="font-extrabold text-white tracking-wide text-sm truncate">
              {isSuperAdmin ? "Odyssey-POS Admin" : (company?.name || "Loading...")}
            </div>
            <div className="text-[10px] text-purple-400 font-medium tracking-wider uppercase">
              {isSuperAdmin ? "Super Admin" : getRoleLabel(role)}
            </div>
          </div>
        </div>

        {/* Branch Selector (Multi-Branch support) */}
        {!isSuperAdmin && branches.length > 0 && (
          <div className="p-4 border-b border-slate-800">
            <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-wider mb-1.5">
              Active Branch
            </label>
            <select
              value={currentBranch?.id || ""}
              onChange={(e) => switchBranch(e.target.value)}
              disabled={role !== "owner" && role !== "admin" && role !== "manager"}
              className="w-full bg-slate-800 border border-slate-700 rounded-lg py-1.5 px-3 text-xs text-white focus:outline-none focus:ring-1 focus:ring-purple-500 cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed"
            >
              {branches.map(branch => (
                <option key={branch.id} value={branch.id}>
                  {branch.name}
                </option>
              ))}
            </select>
          </div>
        )}

        {/* Navigation list */}
        <nav className="p-4 space-y-1">
          {menuItems.map(item => {
            if (!item.show) return null;
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                onClick={() => setActiveTab(item.id)}
                className={`w-full flex items-center gap-3 px-3 py-2 rounded-xl text-sm font-semibold transition-all duration-150 cursor-pointer ${
                  active 
                    ? "bg-purple-600 text-white shadow-md shadow-purple-600/20" 
                    : "hover:bg-slate-800 text-slate-400 hover:text-slate-200"
                }`}
              >
                <Icon className="w-5 h-5 shrink-0" />
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>
      </div>

      {/* Footer controls (Theme switcher / profile / logout) */}
      <div className="p-4 border-t border-slate-800 space-y-3">
        {/* User profile card summary */}
        {userProfile && (
          <div className="bg-slate-800/40 rounded-xl p-3 flex items-center gap-3 border border-slate-800/50">
            <div className="w-8 h-8 rounded-full bg-gradient-to-tr from-purple-500 to-indigo-500 flex items-center justify-center font-bold text-white text-xs">
              {userProfile.name?.charAt(0).toUpperCase() || "U"}
            </div>
            <div className="overflow-hidden">
              <div className="text-xs font-semibold text-white truncate">{userProfile.name}</div>
              <div className="text-[9px] text-slate-500 truncate">{userProfile.email}</div>
            </div>
          </div>
        )}

        <div className="flex items-center justify-between">
          {/* Light/Dark Toggle */}
          <button
            onClick={toggleTheme}
            className="p-2 bg-slate-850 hover:bg-slate-800 rounded-lg text-slate-400 hover:text-white transition-colors cursor-pointer"
            title={theme === "dark" ? "Switch to Light Mode" : "Switch to Dark Mode"}
          >
            {theme === "dark" ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
          </button>

          {/* Log out */}
          <button
            onClick={handleLogout}
            className="flex items-center gap-1.5 px-3 py-2 bg-red-950/20 hover:bg-red-900/30 text-red-400 hover:text-red-300 rounded-lg text-xs font-bold transition-all cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>Logout</span>
          </button>
        </div>
      </div>
    </aside>
  );
};
export default Sidebar;
