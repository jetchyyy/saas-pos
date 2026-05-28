import React, { useState, useEffect } from "react";
import { useAuth } from "../../contexts/AuthContext";
import { useTenant } from "../../contexts/TenantContext";
import { getCompanyStaff, createUserProfile, updateUserProfile } from "../../services/db";
import { createUserWithEmailAndPassword } from "firebase/auth";
import { auth, db } from "../../services/firebase";
import { doc, setDoc } from "firebase/firestore";
import { 
  Users, 
  Plus, 
  Shield, 
  UserCheck, 
  Check, 
  X, 
  SlidersHorizontal,
  Store
} from "lucide-react";

export const StaffManager = () => {
  const { userProfile } = useAuth();
  const { branches } = useTenant();

  const [staff, setStaff] = useState([]);
  const [loading, setLoading] = useState(true);
  const [selectedMember, setSelectedMember] = useState(null);
  const [msg, setMsg] = useState("");

  // Creation State
  const [isAddOpen, setIsAddOpen] = useState(false);
  const [sName, setSName] = useState("");
  const [sEmail, setSEmail] = useState("");
  const [sPassword, setSPassword] = useState("");
  const [sRole, setSRole] = useState("cashier");
  const [sBranchId, setSBranchId] = useState("");

  // Overrides mapping state
  const [overrides, setOverrides] = useState({
    canAccessPOS: false,
    canViewAnalytics: false,
    canManageInventory: false,
    canTransferStock: false,
    canVoidSale: false,
    canManageStaff: false,
    canManageSettings: false
  });

  // Creation permissions state
  const [sPermissions, setSPermissions] = useState({
    canAccessPOS: true,
    canViewAnalytics: false,
    canManageInventory: false,
    canTransferStock: false,
    canVoidSale: false,
    canManageStaff: false,
    canManageSettings: false
  });

  const handleRoleChange = (role) => {
    setSRole(role);
    const defaults = {
      admin: {
        canAccessPOS: true,
        canViewAnalytics: true,
        canManageInventory: true,
        canTransferStock: true,
        canVoidSale: true,
        canManageStaff: true,
        canManageSettings: true
      },
      manager: {
        canAccessPOS: true,
        canViewAnalytics: true,
        canManageInventory: true,
        canTransferStock: true,
        canVoidSale: true,
        canManageStaff: false,
        canManageSettings: false
      },
      cashier: {
        canAccessPOS: true,
        canViewAnalytics: false,
        canManageInventory: false,
        canTransferStock: false,
        canVoidSale: false,
        canManageStaff: false,
        canManageSettings: false
      },
      inventory_staff: {
        canAccessPOS: false,
        canViewAnalytics: false,
        canManageInventory: true,
        canTransferStock: true,
        canVoidSale: false,
        canManageStaff: false,
        canManageSettings: false
      },
      accountant: {
        canAccessPOS: false,
        canViewAnalytics: true,
        canManageInventory: false,
        canTransferStock: false,
        canVoidSale: false,
        canManageStaff: false,
        canManageSettings: false
      },
      viewer: {
        canAccessPOS: false,
        canViewAnalytics: true,
        canManageInventory: false,
        canTransferStock: false,
        canVoidSale: false,
        canManageStaff: false,
        canManageSettings: false
      }
    };
    if (defaults[role]) {
      setSPermissions(defaults[role]);
    }
  };

  useEffect(() => {
    if (!userProfile) return;
    loadStaffMembers();
  }, [userProfile]);

  const loadStaffMembers = async () => {
    setLoading(true);
    try {
      const data = await getCompanyStaff(userProfile.companyId);
      setStaff(data);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const handleSelectStaff = (member) => {
    setSelectedMember(member);
    setOverrides({
      canAccessPOS: !!member.permissions?.canAccessPOS,
      canViewAnalytics: !!member.permissions?.canViewAnalytics,
      canManageInventory: !!member.permissions?.canManageInventory,
      canTransferStock: !!member.permissions?.canTransferStock,
      canVoidSale: !!member.permissions?.canVoidSale,
      canManageStaff: !!member.permissions?.canManageStaff,
      canManageSettings: !!member.permissions?.canManageSettings
    });
    setMsg("");
  };

  const handleAddStaffSubmit = async (e) => {
    e.preventDefault();
    if (!userProfile) return;

    const companyId = userProfile.companyId;
    setMsg("");

    try {
      // 1. Create credential in Auth using secondary auth check or secondary app
      // Because client-side Firebase Auth state updates currentUser if we call createUserWithEmailAndPassword,
      // a common pattern is to create the user profile record and let them log in, or register.
      // To prevent signing out the current owner, we can write a mock invite token, OR
      // we can call Firebase Auth directly and restore owner session.
      // Let's implement creating a staff user directly by generating a unique UID for them in firestore,
      // and letting them sign in. 
      // (For a clean React client-only mock, we will create the staff document in Firestore directly so the owner can add them and assign roles,
      // and allow them to log in by creating a standard record. To actually register in Auth without signing out, 
      // in production we use a Cloud Function, but since we are client-side only, we will write to the users collection directly,
      // and let the model simulate credential mapping or register them).
      // Let's write the record to Firestore companies/{companyId}/users/staff-uid
      const generatedUid = "STAFF-" + Date.now().toString().slice(-6);

      const staffData = {
        uid: generatedUid,
        email: sEmail,
        name: sName,
        role: sRole,
        branchId: sBranchId || "main-branch",
        permissions: sPermissions
      };

      // Register company mapping so they can find their tenant ID
      await setDoc(doc(db, "userCompanies", generatedUid), { companyId });

      // Create staff profile
      await createUserProfile(companyId, generatedUid, staffData);

      setMsg(`Staff member ${sName} added successfully. Access Key: ${generatedUid}`);
      
      // Reload
      loadStaffMembers();
      setIsAddOpen(false);

      // Reset
      setSName("");
      setSEmail("");
      setSPassword("");
      setSBranchId("");
    } catch (err) {
      alert("Failed to add staff: " + err.message);
    }
  };

  const handleUpdatePermissions = async () => {
    if (!selectedMember || !userProfile) return;
    setMsg("");
    try {
      const companyId = userProfile.companyId;
      await updateUserProfile(companyId, selectedMember.uid, {
        permissions: overrides
      });
      setMsg("Permissions overrides updated successfully!");
      
      // Reload state list
      setStaff(prev => prev.map(m => 
        m.uid === selectedMember.uid ? { ...m, permissions: overrides } : m
      ));
    } catch (err) {
      setMsg("Failed: " + err.message);
    }
  };

  return (
    <div className="space-y-6">
      
      {/* Head */}
      <div className="bg-white dark:bg-slate-800 p-4 rounded-2xl border border-slate-100 dark:border-slate-700/60 shadow-sm flex justify-between items-center transition-colors duration-300">
        <div>
          <h2 className="text-sm font-extrabold text-slate-850 dark:text-white flex items-center gap-1.5">
            <Users className="w-5 h-5 text-purple-600" /> Staff & Access Control (RBAC)
          </h2>
          <p className="text-[11px] text-slate-400">Configure roles, permissions overrides, and assign staff branches</p>
        </div>

        <button
          onClick={() => setIsAddOpen(true)}
          className="bg-purple-600 hover:bg-purple-700 text-white text-xs font-bold py-2.5 px-4 rounded-xl shadow-md transition-all cursor-pointer flex items-center gap-1.5"
        >
          <Plus className="w-4 h-4" /> Add Staff Member
        </button>
      </div>

      {msg && (
        <div className="bg-purple-50 dark:bg-purple-950/20 text-purple-600 dark:text-purple-400 p-3 rounded-xl text-xs border border-purple-100 dark:border-purple-900/30">
          {msg}
        </div>
      )}

      <div className="flex flex-col lg:flex-row gap-6 items-start">
        
        {/* Staff Directory (Left) */}
        <div className="flex-1 bg-white dark:bg-slate-850 border border-slate-100 dark:border-slate-800 rounded-3xl overflow-hidden shadow-sm w-full">
          <div className="p-4 border-b bg-slate-50 dark:bg-slate-900/40">
            <h3 className="text-xs font-bold text-slate-500 uppercase tracking-wider">Staff Directory</h3>
          </div>
          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {loading ? (
              <div className="p-6 text-center text-slate-400 text-xs">Loading staff...</div>
            ) : staff.length === 0 ? (
              <div className="p-6 text-center text-slate-400 text-xs">No staff found. Create accounts to delegate access.</div>
            ) : (
              staff.map(m => {
                const isActive = selectedMember?.uid === m.uid;
                const branchName = branches.find(b => b.id === m.branchId)?.name || m.branchId;
                return (
                  <button
                    key={m.uid}
                    onClick={() => handleSelectStaff(m)}
                    className={`w-full text-left p-4 hover:bg-slate-50 dark:hover:bg-slate-900/20 transition-all flex items-center justify-between cursor-pointer ${
                      isActive ? "bg-purple-50/50 dark:bg-purple-950/15 border-l-4 border-purple-600" : ""
                    }`}
                  >
                    <div>
                      <span className="font-extrabold text-slate-800 dark:text-white text-xs block">{m.name}</span>
                      <span className="text-[10px] text-slate-400 mt-1 block flex items-center gap-1.5">
                        <Store className="w-3.5 h-3.5" /> Branch: <span className="font-semibold">{branchName}</span>
                      </span>
                    </div>

                    <div className="flex items-center gap-3">
                      <span className="font-mono text-[9px] bg-slate-100 dark:bg-slate-900 px-1.5 py-0.5 rounded text-slate-400">ID: {m.uid}</span>
                      <span className="text-[10px] bg-purple-50 dark:bg-purple-950/30 text-purple-600 dark:text-purple-400 font-bold px-2 py-0.5 rounded-full capitalize">
                        {m.role}
                      </span>
                    </div>
                  </button>
                );
              })
            )}
          </div>
        </div>

        {/* Custom Overrides Selector (Right) */}
        {selectedMember && (
          <div className="w-full lg:w-96 bg-white dark:bg-slate-800 border border-slate-100 dark:border-slate-700/60 rounded-3xl p-5 shadow-md space-y-6 transition-colors duration-300">
            <div>
              <div className="flex items-center gap-1.5 text-purple-600 dark:text-purple-400">
                <Shield className="w-4 h-4" />
                <h3 className="font-extrabold text-sm uppercase tracking-wide">Permissions Overrides</h3>
              </div>
              <p className="text-[10px] text-slate-400 mt-0.5">Toggle flags to customize access for {selectedMember.name}</p>
            </div>

            <div className="space-y-4">
              {[
                { key: "canAccessPOS", label: "POS Cashier Terminal & KDS" },
                { key: "canViewAnalytics", label: "Dashboard, Analytics & History" },
                { key: "canManageInventory", label: "Inventory Management" },
                { key: "canTransferStock", label: "Stock Transfers" },
                { key: "canVoidSale", label: "Void Completed Sales" },
                { key: "canManageStaff", label: "Staff & RBAC Control" },
                { key: "canManageSettings", label: "Settings & Receipt Designer" }
              ].map(perm => {
                const isEnabled = overrides[perm.key];
                return (
                  <div key={perm.key} className="flex justify-between items-center text-xs">
                    <span className="font-bold text-slate-700 dark:text-slate-350">{perm.label}</span>
                    <button
                      onClick={() => setOverrides(prev => ({ ...prev, [perm.key]: !isEnabled }))}
                      className={`w-9 h-5 rounded-full p-0.5 cursor-pointer transition-colors duration-200 focus:outline-none ${
                        isEnabled ? "bg-purple-600" : "bg-slate-300 dark:bg-slate-750"
                      }`}
                    >
                      <div 
                        className={`bg-white w-4 h-4 rounded-full shadow transition-transform duration-200 ${
                          isEnabled ? "translate-x-4" : ""
                        }`}
                      ></div>
                    </button>
                  </div>
                );
              })}
            </div>

            <button
              onClick={handleUpdatePermissions}
              className="w-full bg-purple-600 hover:bg-purple-700 text-white rounded-xl py-2.5 font-bold text-xs shadow-md transition-all cursor-pointer"
            >
              Apply Permission Overrides
            </button>
          </div>
        )}

      </div>

      {/* CREATE STAFF MODAL */}
      {isAddOpen && (
        <div className="fixed inset-0 bg-slate-950/70 z-50 flex items-center justify-center p-4">
          <form 
            onSubmit={handleAddStaffSubmit}
            className="bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-3xl w-full max-w-md p-6 shadow-2xl space-y-4"
          >
            <div className="flex justify-between items-center">
              <h3 className="text-lg font-bold text-slate-850 dark:text-white">Add Staff Member</h3>
              <button type="button" onClick={() => setIsAddOpen(false)} className="text-slate-400 hover:text-slate-650">✕</button>
            </div>

            <div className="space-y-3">
              <div>
                <label className="block text-xs font-semibold text-slate-400 mb-1">Full Name</label>
                <input
                  type="text" required
                  className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl py-2 px-3 text-xs focus:outline-none"
                  placeholder="e.g. Jane Doe"
                  value={sName}
                  onChange={(e) => setSName(e.target.value)}
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-400 mb-1">Email Address</label>
                <input
                  type="email" required
                  className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl py-2 px-3 text-xs focus:outline-none"
                  placeholder="staff@company.com"
                  value={sEmail}
                  onChange={(e) => setSEmail(e.target.value)}
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-400 mb-1">Default Role Template</label>
                  <select
                    value={sRole}
                    onChange={(e) => handleRoleChange(e.target.value)}
                    className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl py-2 px-3 text-xs focus:outline-none"
                  >
                    <option value="admin">Admin</option>
                    <option value="manager">Manager</option>
                    <option value="cashier">Cashier</option>
                    <option value="inventory_staff">Inventory Staff</option>
                    <option value="accountant">Accountant</option>
                    <option value="viewer">Viewer</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-400 mb-1">Branch Assignment</label>
                  <select
                    value={sBranchId}
                    required
                    onChange={(e) => setSBranchId(e.target.value)}
                    className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl py-2 px-3 text-xs focus:outline-none"
                  >
                    <option value="">Select Branch...</option>
                    {branches.map(b => (
                      <option key={b.id} value={b.id}>{b.name}</option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-450 uppercase tracking-wider mb-2">Sidebar Access Permissions</label>
                <div className="bg-slate-50 dark:bg-slate-900/60 p-3.5 rounded-2xl border border-slate-100 dark:border-slate-700/50 space-y-2.5 max-h-[180px] overflow-y-auto">
                  {[
                    { key: "canAccessPOS", label: "POS Cashier Terminal & KDS Queue" },
                    { key: "canViewAnalytics", label: "Dashboard, Analytics & Sales History" },
                    { key: "canManageInventory", label: "Inventory Management" },
                    { key: "canTransferStock", label: "Stock Transfers" },
                    { key: "canVoidSale", label: "Void Completed Sales" },
                    { key: "canManageStaff", label: "Staff & RBAC Control" },
                    { key: "canManageSettings", label: "System Settings & Receipt Designer" }
                  ].map(perm => (
                    <label key={perm.key} className="flex items-center gap-2.5 text-xs text-slate-650 dark:text-slate-350 cursor-pointer hover:text-slate-800 dark:hover:text-white select-none">
                      <input
                        type="checkbox"
                        checked={sPermissions[perm.key]}
                        onChange={(e) => setSPermissions(prev => ({ ...prev, [perm.key]: e.target.checked }))}
                        className="rounded border-slate-300 dark:border-slate-700 text-purple-600 focus:ring-purple-500 w-4 h-4 cursor-pointer"
                      />
                      <span className="font-semibold">{perm.label}</span>
                    </label>
                  ))}
                </div>
              </div>
            </div>

            <div className="flex gap-2 pt-2 border-t border-slate-100 dark:border-slate-700/50">
              <button
                type="button"
                onClick={() => setIsAddOpen(false)}
                className="flex-1 bg-slate-100 dark:bg-slate-900 text-slate-500 rounded-xl py-2.5 text-sm font-semibold cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="flex-1 bg-purple-600 hover:bg-purple-700 text-white rounded-xl py-2.5 text-sm font-semibold cursor-pointer"
              >
                Save Account
              </button>
            </div>
          </form>
        </div>
      )}

    </div>
  );
};
export default StaffManager;
