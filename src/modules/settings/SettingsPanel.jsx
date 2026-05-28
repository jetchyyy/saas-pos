import React, { useState } from "react";
import { useAuth } from "../../contexts/AuthContext";
import { useTenant } from "../../contexts/TenantContext";
import { useFeatures } from "../../hooks/useFeatures";
import { createBranch } from "../../services/db";
import { 
  Settings, 
  Store, 
  Plus, 
  CreditCard, 
  Check, 
  Building2, 
  MapPin 
} from "lucide-react";

export const SettingsPanel = () => {
  const { userProfile } = useAuth();
  const { company, branches } = useTenant();
  const { checkPlanLimit } = useFeatures();

  const [msg, setMsg] = useState("");
  
  // Branch creation form states
  const [bName, setBName] = useState("");
  const [bAddress, setBAddress] = useState("");
  const [bPhone, setBPhone] = useState("");
  const [isAddBranchOpen, setIsAddBranchOpen] = useState(false);

  const handleCreateBranch = async (e) => {
    e.preventDefault();
    if (!userProfile) return;
    const companyId = userProfile.companyId;

    // Check Plan Limits first
    const limitCheck = checkPlanLimit("branches");
    if (!limitCheck.allowed) {
      alert(`Limit reached! Your plan (${company.subscriptionPlan}) only allows up to ${limitCheck.limit} branches. Upgrade to add more.`);
      return;
    }

    const branchId = bName.toLowerCase().replace(/[^a-z0-9]/g, "-") + "-" + Math.floor(1000 + Math.random() * 9000);
    const branchData = {
      name: bName,
      address: bAddress,
      phone: bPhone,
      cashDrawer: {
        balance: 1000.0, // Initial cash drawer float
        status: "open"
      }
    };

    try {
      await createBranch(companyId, branchId, branchData);
      setMsg("New branch created successfully!");
      setIsAddBranchOpen(false);
      setBName("");
      setBAddress("");
      setBPhone("");
    } catch (err) {
      alert("Failed to create branch: " + err.message);
    }
  };

  return (
    <div className="space-y-6">
      
      {/* Head */}
      <div className="bg-white dark:bg-slate-800 p-4 rounded-2xl border border-slate-100 dark:border-slate-700/60 shadow-sm flex items-center gap-2 transition-colors duration-300">
        <Settings className="w-5 h-5 text-purple-600" />
        <div>
          <h2 className="text-sm font-extrabold text-slate-850 dark:text-white">Tenant Settings</h2>
          <p className="text-[11px] text-slate-400">Manage corporate branch expansions, view subscription tiers, and edit configs</p>
        </div>
      </div>

      {msg && (
        <div className="bg-purple-50 dark:bg-purple-950/20 text-purple-600 dark:text-purple-400 p-3 rounded-xl text-xs border border-purple-100 dark:border-purple-900/30">
          {msg}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        
        {/* Branch listing (Col-span 2) */}
        <div className="lg:col-span-2 bg-white dark:bg-slate-850 border border-slate-100 dark:border-slate-800 rounded-3xl p-5 shadow-sm space-y-4">
          <div className="flex justify-between items-center border-b pb-3">
            <h3 className="text-xs font-bold text-slate-500 uppercase tracking-wider flex items-center gap-1">
              <Building2 className="w-4 h-4" /> Expansion Branches
            </h3>
            <button
              onClick={() => setIsAddBranchOpen(true)}
              className="bg-purple-600 hover:bg-purple-700 text-white text-xs font-bold py-2 px-3 rounded-lg shadow-sm transition-all cursor-pointer flex items-center gap-1"
            >
              <Plus className="w-3.5 h-3.5" /> Add Branch
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {branches.map(b => (
              <div 
                key={b.id}
                className="p-4 bg-slate-50 dark:bg-slate-900/30 border border-slate-100 dark:border-slate-850 rounded-2xl space-y-3"
              >
                <div className="flex justify-between items-start">
                  <span className="font-extrabold text-slate-800 dark:text-white text-xs">{b.name}</span>
                  <span className="text-[8px] bg-slate-200 dark:bg-slate-800 px-1 py-0.5 rounded font-mono font-semibold">ID: {b.id}</span>
                </div>
                
                <div className="text-[10px] text-slate-400 space-y-1">
                  <div className="flex items-center gap-1"><MapPin className="w-3 h-3" /> {b.address || "Address unconfigured"}</div>
                  <div>Phone: <span className="font-semibold">{b.phone || "N/A"}</span></div>
                </div>

                <div className="pt-2 border-t flex justify-between items-center text-[10px] text-slate-500">
                  <span>Cash Drawer Float</span>
                  <span className="font-bold text-slate-800 dark:text-white">₱{b.cashDrawer?.balance?.toFixed(2) || "0.00"}</span>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Subscription Plan details */}
        <div className="bg-white dark:bg-slate-800 border border-slate-100 dark:border-slate-700/60 rounded-3xl p-5 shadow-sm space-y-4">
          <h3 className="text-xs font-bold text-slate-500 uppercase tracking-wider flex items-center gap-1.5 border-b pb-3">
            <CreditCard className="w-4 h-4" /> Subscription Account
          </h3>

          <div className="space-y-4 text-xs">
            <div className="flex justify-between items-center">
              <span className="text-slate-400">Current Plan</span>
              <span className="bg-purple-50 dark:bg-purple-950 text-purple-600 dark:text-purple-400 px-2 py-0.5 rounded-full font-bold uppercase tracking-wider">
                {company?.subscriptionPlan || "Starter"}
              </span>
            </div>

            <div className="flex justify-between items-center">
              <span className="text-slate-400">Billing Status</span>
              <span className="bg-green-50 dark:bg-green-950 text-green-600 dark:text-green-400 px-2 py-0.5 rounded-full font-bold uppercase">
                {company?.subscriptionStatus || "Active"}
              </span>
            </div>

            <div className="pt-3 border-t space-y-2">
              <span className="text-[9px] font-bold text-slate-400 uppercase tracking-wider block">Allocation Limits</span>
              <div className="flex justify-between items-center text-[11px] text-slate-500">
                <span>Active Branch limit</span>
                <span className="font-bold text-slate-800 dark:text-white">{company?.branchLimit} branches</span>
              </div>
              <div className="flex justify-between items-center text-[11px] text-slate-500">
                <span>Active Staff limit</span>
                <span className="font-bold text-slate-800 dark:text-white">{company?.staffLimit} members</span>
              </div>
            </div>

            <div className="bg-slate-50 dark:bg-slate-900/40 p-3 rounded-xl text-[10px] text-slate-400 border">
              Upgrade your subscription to unlock unlimited branches, detailed reports, loyalty portals, and technician assignments. Contact support for customized invoicing.
            </div>
          </div>
        </div>

      </div>

      {/* ADD BRANCH MODAL */}
      {isAddBranchOpen && (
        <div className="fixed inset-0 bg-slate-950/70 z-50 flex items-center justify-center p-4">
          <form 
            onSubmit={handleCreateBranch}
            className="bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-3xl w-full max-w-md p-6 shadow-2xl space-y-4"
          >
            <div className="flex justify-between items-center">
              <h3 className="text-lg font-bold text-slate-855 dark:text-white">Register Corporate Branch</h3>
              <button type="button" onClick={() => setIsAddBranchOpen(false)} className="text-slate-400 hover:text-slate-600">✕</button>
            </div>

            <div className="space-y-3">
              <div>
                <label className="block text-xs font-semibold text-slate-400 mb-1">Branch Name</label>
                <input
                  type="text" required
                  className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl py-2.5 px-3 text-xs focus:outline-none"
                  placeholder="e.g. Cebu Downtown Branch"
                  value={bName}
                  onChange={(e) => setBName(e.target.value)}
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-400 mb-1">Address / Street</label>
                <input
                  type="text" required
                  className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl py-2.5 px-3 text-xs focus:outline-none"
                  placeholder="e.g. 456 Colon Street"
                  value={bAddress}
                  onChange={(e) => setBAddress(e.target.value)}
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-400 mb-1">Contact Telephone</label>
                <input
                  type="text" required
                  className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl py-2.5 px-3 text-xs focus:outline-none"
                  placeholder="e.g. (032) 123-4567"
                  value={bPhone}
                  onChange={(e) => setBPhone(e.target.value)}
                />
              </div>
            </div>

            <div className="flex gap-2 pt-2 border-t border-slate-100 dark:border-slate-700/50">
              <button
                type="button"
                onClick={() => setIsAddBranchOpen(false)}
                className="flex-1 bg-slate-100 dark:bg-slate-900 text-slate-505 rounded-xl py-2.5 text-sm font-semibold cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="flex-1 bg-purple-600 hover:bg-purple-700 text-white rounded-xl py-2.5 text-sm font-semibold cursor-pointer"
              >
                Create Branch
              </button>
            </div>
          </form>
        </div>
      )}

    </div>
  );
};
export default SettingsPanel;
