import React, { useState, useEffect } from "react";
import { useAuth } from "../../contexts/AuthContext";
import { getCompanies, updateFeatures, getCompany } from "../../services/db";
import { doc, updateDoc, setDoc } from "firebase/firestore";
import { db } from "../../services/firebase";
import { initializeApp, deleteApp } from "firebase/app";
import { getAuth, createUserWithEmailAndPassword, signOut } from "firebase/auth";
import { 
  ShieldAlert, 
  Store, 
  Settings2, 
  Check, 
  X, 
  Sliders, 
  Briefcase, 
  Key,
  Users,
  PlusCircle,
  Mail,
  User,
  Lock,
  Building2,
  Sparkles
} from "lucide-react";

export const SuperAdminDashboard = () => {
  const { isSuperAdmin } = useAuth();
  
  const [companies, setCompanies] = useState([]);
  const [selectedComp, setSelectedComp] = useState(null);
  const [compFeatures, setCompFeatures] = useState({});
  const [loading, setLoading] = useState(true);
  const [msg, setMsg] = useState("");

  // Provision Modal States
  const [isOnboardOpen, setIsOnboardOpen] = useState(false);
  const [onboardingLoading, setOnboardingLoading] = useState(false);
  const [regName, setRegName] = useState("");
  const [regEmail, setRegEmail] = useState("");
  const [regPassword, setRegPassword] = useState("");
  const [companyName, setCompanyName] = useState("");
  const [businessType, setBusinessType] = useState("retail");
  const [plan, setPlan] = useState("starter");

  // Plan limits mapping
  const planLimits = {
    starter: { branches: 2, staff: 5 },
    business: { branches: 10, staff: 20 },
    enterprise: { branches: 999, staff: 999 }
  };

  useEffect(() => {
    if (!isSuperAdmin) return;
    loadAllCompanies();
  }, [isSuperAdmin]);

  const loadAllCompanies = async () => {
    setLoading(true);
    try {
      const list = await getCompanies();
      setCompanies(list);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const handleSelectCompany = async (company) => {
    setSelectedComp(company);
    setMsg("");
    try {
      // Fetch features for this company
      const featRef = doc(db, "companies", company.id, "features", "active");
      const featSnap = await getDoc(featRef);
      if (featSnap.exists()) {
        setCompFeatures(featSnap.data());
      } else {
        setCompFeatures({});
      }
    } catch (err) {
      console.error(err);
    }
  };

  const loadCompanyFeatures = async (companyId) => {
    const featRef = doc(db, "companies", companyId, "features", "active");
    const docSnap = await getDoc(featRef);
    if (docSnap.exists()) {
      setCompFeatures(docSnap.data());
    } else {
      setCompFeatures({});
    }
  };

  // Helper for inline getDoc
  const getDoc = async (docRef) => {
    const { getDoc: getDocFirebase } = await import("firebase/firestore");
    return await getDocFirebase(docRef);
  };

  const handleUpdatePlan = async (companyId, plan) => {
    setMsg("");
    try {
      const compRef = doc(db, "companies", companyId);
      const limits = planLimits[plan] || planLimits.starter;
      await updateDoc(compRef, {
        subscriptionPlan: plan,
        branchLimit: limits.branches,
        staffLimit: limits.staff
      });

      setMsg(`Plan updated to ${plan} for company ${companyId}`);
      
      // Update local state list
      setCompanies(prev => prev.map(c => 
        c.id === companyId 
          ? { ...c, subscriptionPlan: plan, branchLimit: limits.branches, staffLimit: limits.staff } 
          : c
      ));
      
      if (selectedComp && selectedComp.id === companyId) {
        setSelectedComp(prev => ({ ...prev, subscriptionPlan: plan, branchLimit: limits.branches, staffLimit: limits.staff }));
      }
    } catch (err) {
      setMsg("Failed to update plan: " + err.message);
    }
  };

  const handleUpdateStatus = async (companyId, status) => {
    setMsg("");
    try {
      const compRef = doc(db, "companies", companyId);
      await updateDoc(compRef, {
        subscriptionStatus: status
      });
      setMsg(`Subscription status updated to ${status} for company ${companyId}`);
      
      setCompanies(prev => prev.map(c => 
        c.id === companyId ? { ...c, subscriptionStatus: status } : c
      ));

      if (selectedComp && selectedComp.id === companyId) {
        setSelectedComp(prev => ({ ...prev, subscriptionStatus: status }));
      }
    } catch (err) {
      setMsg("Failed: " + err.message);
    }
  };

  const handleFeatureToggle = async (featureKey, val) => {
    if (!selectedComp) return;
    try {
      const nextFeats = { ...compFeatures, [featureKey]: val };
      const featRef = doc(db, "companies", selectedComp.id, "features", "active");
      await setDoc(featRef, nextFeats, { merge: true });
      setCompFeatures(nextFeats);
      setMsg("Feature flags updated!");
    } catch (err) {
      setMsg("Feature flag toggle failed: " + err.message);
    }
  };

  // Multi-Tenant Client Provisioning Form handler
  const handleOnboardSubmit = async (e) => {
    e.preventDefault();
    setMsg("");
    setOnboardingLoading(true);

    const firebaseConfig = {
      apiKey: import.meta.env.VITE_FIREBASE_API_KEY,
      authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN,
      databaseURL: import.meta.env.VITE_FIREBASE_DATABASE_URL,
      projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID,
      storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET,
      messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID,
      appId: import.meta.env.VITE_FIREBASE_APP_ID,
      measurementId: import.meta.env.VITE_FIREBASE_MEASUREMENT_ID,
    };

    let tempApp;
    try {
      const tempAppName = "TempOnboardApp-" + Date.now();
      tempApp = initializeApp(firebaseConfig, tempAppName);
      const tempAuth = getAuth(tempApp);

      // Create owner user in Firebase Auth without logging out Super Admin
      const credential = await createUserWithEmailAndPassword(tempAuth, regEmail, regPassword);
      const uid = credential.user.uid;
      await signOut(tempAuth);

      // Generate Company Tenant Key ID
      const companyId = companyName.toLowerCase().replace(/[^a-z0-9]/g, "-") + "-" + Math.floor(1000 + Math.random() * 9000);

      // Write global user-company mapping
      await setDoc(doc(db, "userCompanies", uid), { companyId });

      const limits = planLimits[plan] || planLimits.starter;

      // Create primary Company Tenant document
      await setDoc(doc(db, "companies", companyId), {
        name: companyName,
        businessType,
        ownerId: uid,
        subscriptionPlan: plan,
        subscriptionStatus: "active",
        branchLimit: limits.branches,
        staffLimit: limits.staff,
        createdAt: new Date().toISOString()
      });

      // Write default Preset Active Features
      const featurePresets = {
        retail: { inventory: true, analytics: true, transfers: true, kitchenDisplay: false, repairTracking: false, loyaltyProgram: true, variants: true, tingi: false },
        restaurant: { inventory: true, analytics: true, transfers: true, kitchenDisplay: true, repairTracking: false, loyaltyProgram: true, variants: false, tingi: false },
        service: { inventory: true, analytics: true, transfers: false, kitchenDisplay: false, repairTracking: true, loyaltyProgram: true, variants: false, tingi: false },
        bike_shop: { inventory: true, analytics: true, transfers: true, kitchenDisplay: false, repairTracking: true, loyaltyProgram: true, variants: true, tingi: false },
        ukay_ukay: { inventory: true, analytics: true, transfers: true, kitchenDisplay: false, repairTracking: false, loyaltyProgram: false, variants: false, tingi: false },
        sari_sari: { inventory: true, analytics: true, transfers: false, kitchenDisplay: false, repairTracking: false, loyaltyProgram: false, variants: false, tingi: true },
        computer_shop: { inventory: true, analytics: true, transfers: true, kitchenDisplay: false, repairTracking: false, loyaltyProgram: true, variants: false, tingi: false, cybercafe: true }
      };

      const features = featurePresets[businessType] || { inventory: true, analytics: true };
      await setDoc(doc(db, "companies", companyId, "features", "active"), features);

      // Create initial default Branch
      await setDoc(doc(db, "companies", companyId, "branches", "main-branch"), {
        name: "Main Branch",
        address: "Primary Location",
        phone: "",
        cashDrawer: { balance: 1000.0, status: "open" },
        createdAt: new Date().toISOString()
      });

      // Create owner user profile inside company Users collection
      await setDoc(doc(db, "companies", companyId, "users", uid), {
        uid,
        email: regEmail,
        name: regName,
        role: "owner",
        branchId: "main-branch",
        permissions: {
          canViewAnalytics: true,
          canTransferStock: true,
          canVoidSale: true,
          canManageInventory: true
        }
      });

      setMsg(`Onboarded successfully: ${companyName} (Company ID: ${companyId})`);
      
      // Reset onboarding form
      setIsOnboardOpen(false);
      setRegName("");
      setRegEmail("");
      setRegPassword("");
      setCompanyName("");
      
      // Refresh list
      loadAllCompanies();
    } catch (err) {
      alert("Tenant onboarding failed: " + err.message);
    } finally {
      if (tempApp) {
        try {
          await deleteApp(tempApp);
        } catch (e) {
          console.error(e);
        }
      }
      setOnboardingLoading(false);
    }
  };

  const businessTypesList = [
    { id: "retail", label: "Retail Shop" },
    { id: "restaurant", label: "Restaurant / Cafe" },
    { id: "service", label: "Service Business" },
    { id: "bike_shop", label: "Bike / Repair Shop" },
    { id: "ukay_ukay", label: "Ukay-Ukay Boutique" },
    { id: "sari_sari", label: "Sari-Sari Store" },
    { id: "computer_shop", label: "Computer Shop / Cybercafe" }
  ];

  if (!isSuperAdmin) {
    return (
      <div className="h-full flex items-center justify-center p-6 text-red-500 font-bold text-sm bg-red-50 dark:bg-red-950/20 border border-red-100 rounded-3xl">
        <ShieldAlert className="w-5 h-5 mr-2" /> ACCESS DENIED: Super Admin clearances required.
      </div>
    );
  }

  return (
    <div className="space-y-6">
      
      {/* Head */}
      <div className="bg-white dark:bg-slate-800 p-5 rounded-3xl border border-slate-100 dark:border-slate-700/60 shadow-sm flex items-center justify-between transition-colors duration-300">
        <div className="flex items-center gap-3">
          <ShieldAlert className="w-8 h-8 text-purple-600" />
          <div>
            <h2 className="text-sm font-extrabold text-slate-850 dark:text-white">Super Admin Dashboard</h2>
            <p className="text-[11px] text-slate-400">Onboard companies, manage global feature flags, and update tenant billing plans</p>
          </div>
        </div>

        {/* Onboard client trigger */}
        <button
          onClick={() => setIsOnboardOpen(true)}
          className="bg-purple-600 hover:bg-purple-700 text-white text-xs font-bold py-2.5 px-4 rounded-xl shadow-md cursor-pointer transition-all flex items-center gap-1.5"
        >
          <PlusCircle className="w-4 h-4" /> Onboard Tenant Client
        </button>
      </div>

      {msg && (
        <div className="bg-purple-50 dark:bg-purple-950/30 text-purple-600 dark:text-purple-400 p-3 rounded-xl text-xs border border-purple-100 dark:border-purple-900/30">
          {msg}
        </div>
      )}

      <div className="flex flex-col lg:flex-row gap-6 items-start">
        
        {/* Company Tenants List (Left) */}
        <div className="flex-1 bg-white dark:bg-slate-850 border border-slate-100 dark:border-slate-800 rounded-3xl overflow-hidden shadow-sm w-full">
          <div className="p-4 border-b bg-slate-50 dark:bg-slate-900/40">
            <h3 className="text-xs font-bold text-slate-500 uppercase tracking-wider">Registered Companies</h3>
          </div>
          <div className="divide-y divide-slate-100 dark:divide-slate-850">
            {loading ? (
              <div className="p-6 text-center text-slate-400 text-xs">Loading tenant database...</div>
            ) : companies.length === 0 ? (
              <div className="p-6 text-center text-slate-400 text-xs">No registered companies onboarded.</div>
            ) : (
              companies.map(c => {
                const isActive = selectedComp?.id === c.id;
                return (
                  <button
                    key={c.id}
                    onClick={() => {
                      handleSelectCompany(c);
                      loadCompanyFeatures(c.id);
                    }}
                    className={`w-full text-left p-4 hover:bg-slate-50 dark:hover:bg-slate-900/20 transition-all flex items-center justify-between cursor-pointer ${
                      isActive ? "bg-purple-50/50 dark:bg-purple-950/15 border-l-4 border-purple-600" : ""
                    }`}
                  >
                    <div>
                      <span className="font-extrabold text-slate-800 dark:text-white text-xs block">{c.name}</span>
                      <span className="text-[10px] text-slate-400 mt-1 block">
                        Tenant ID: <span className="font-mono">{c.id}</span> • Preset: <span className="font-bold text-purple-600">{c.businessType}</span>
                      </span>
                    </div>

                    <div className="flex items-center gap-3 shrink-0">
                      <span className="text-[9px] bg-slate-100 dark:bg-slate-900 font-bold px-2 py-0.5 rounded uppercase tracking-wider text-slate-500">
                        {c.subscriptionPlan}
                      </span>
                      <span className={`text-[9px] font-black px-2 py-0.5 rounded-full uppercase ${
                        c.subscriptionStatus === "active" ? "bg-green-50 text-green-600" : "bg-red-50 text-red-600"
                      }`}>
                        {c.subscriptionStatus}
                      </span>
                    </div>
                  </button>
                );
              })
            )}
          </div>
        </div>

        {/* Selected Tenant Controls (Right) */}
        {selectedComp && (
          <div className="w-full lg:w-96 bg-white dark:bg-slate-800 border border-slate-100 dark:border-slate-700/60 rounded-3xl p-5 shadow-md space-y-6 transition-colors duration-300">
            <div>
              <h3 className="font-extrabold text-sm text-slate-850 dark:text-white">{selectedComp.name}</h3>
              <span className="text-[10px] text-slate-400">Settings Manager</span>
            </div>

            {/* Subscription & Billing Controls */}
            <div className="space-y-3">
              <span className="text-[9px] font-bold text-slate-400 uppercase tracking-wider block border-b pb-1">Subscription Plan</span>
              <div className="grid grid-cols-3 gap-1.5">
                {["starter", "business", "enterprise"].map(p => (
                  <button
                    key={p}
                    onClick={() => handleUpdatePlan(selectedComp.id, p)}
                    className={`py-1.5 px-2 rounded-xl text-[10px] font-bold uppercase transition-all cursor-pointer ${
                      selectedComp.subscriptionPlan === p
                        ? "bg-purple-600 text-white"
                        : "bg-slate-50 dark:bg-slate-900 border text-slate-500"
                    }`}
                  >
                    {p}
                  </button>
                ))}
              </div>
              <div className="flex gap-2">
                <button
                  onClick={() => handleUpdateStatus(selectedComp.id, "active")}
                  className={`flex-1 py-1.5 rounded-xl text-[10px] font-bold cursor-pointer transition-all ${
                    selectedComp.subscriptionStatus === "active"
                      ? "bg-green-600 text-white"
                      : "bg-slate-50 dark:bg-slate-900 border text-green-600"
                  }`}
                >
                  Activate
                </button>
                <button
                  onClick={() => handleUpdateStatus(selectedComp.id, "suspended")}
                  className={`flex-1 py-1.5 rounded-xl text-[10px] font-bold cursor-pointer transition-all ${
                    selectedComp.subscriptionStatus === "suspended"
                      ? "bg-red-600 text-white"
                      : "bg-slate-50 dark:bg-slate-900 border text-red-600"
                  }`}
                >
                  Suspend
                </button>
              </div>
            </div>

            {/* Threshold limits */}
            <div className="p-3.5 bg-slate-50 dark:bg-slate-900/40 rounded-2xl border space-y-2">
              <span className="text-[9px] font-bold text-slate-400 uppercase tracking-wider block">Limits Allocation</span>
              <div className="grid grid-cols-2 text-xs">
                <div>
                  <span className="text-slate-400 text-[10px]">Branch Limit</span>
                  <div className="font-extrabold text-slate-800 dark:text-white text-sm mt-0.5">{selectedComp.branchLimit}</div>
                </div>
                <div>
                  <span className="text-slate-400 text-[10px]">Staff Limit</span>
                  <div className="font-extrabold text-slate-850 dark:text-white text-sm mt-0.5">{selectedComp.staffLimit}</div>
                </div>
              </div>
            </div>

            {/* Database-Driven Feature Flags Toggle */}
            <div className="space-y-3">
              <span className="text-[9px] font-bold text-slate-400 uppercase tracking-wider block border-b pb-1">Enabled Feature Flags</span>
              <div className="space-y-2.5">
                {[
                  { key: "inventory", label: "Inventory Module" },
                  { key: "analytics", label: "Analytics Dashboard" },
                  { key: "transfers", label: "Inter-branch Transfers" },
                  { key: "kitchenDisplay", label: "Kitchen Display Queue" },
                  { key: "repairTracking", label: "Service Repair tracking" },
                  { key: "loyaltyProgram", label: "Customer Loyalty system" },
                  { key: "cybercafe", label: "Cybercafe PC Manager" }
                ].map(flag => {
                  const isEnabled = !!compFeatures[flag.key];
                  return (
                    <div key={flag.key} className="flex justify-between items-center text-xs">
                      <span className="font-bold text-slate-705 dark:text-slate-350">{flag.label}</span>
                      <button
                        onClick={() => handleFeatureToggle(flag.key, !isEnabled)}
                        className={`w-9 h-5 rounded-full p-0.5 cursor-pointer transition-colors duration-200 focus:outline-none ${
                          isEnabled ? "bg-purple-600" : "bg-slate-300 dark:bg-slate-700"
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
            </div>

          </div>
        )}
      </div>

      {/* SUPER ADMIN DIRECT ONBOARDING MODAL OVERLAY */}
      {isOnboardOpen && (
        <div className="fixed inset-0 bg-slate-950/70 z-50 flex items-center justify-center p-4">
          <form 
            onSubmit={handleOnboardSubmit}
            className="bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-3xl w-full max-w-lg p-6 shadow-2xl space-y-4"
          >
            <div className="flex justify-between items-center">
              <h3 className="text-lg font-bold text-slate-850 dark:text-white flex items-center gap-2">
                <Building2 className="w-5 h-5 text-purple-600" /> Onboard Business Tenant
              </h3>
              <button type="button" onClick={() => setIsOnboardOpen(false)} className="text-slate-400 hover:text-slate-600">✕</button>
            </div>

            <div className="space-y-3 max-h-[60vh] overflow-y-auto pr-1">
              {/* Owner Account */}
              <div className="p-3 bg-slate-50 dark:bg-slate-900/40 border rounded-2xl space-y-2.5">
                <span className="text-[9px] font-bold text-slate-400 uppercase tracking-wider block">Owner Credentials</span>
                
                <div>
                  <label className="block text-[10px] font-bold text-slate-500 mb-0.5">Owner Full Name</label>
                  <div className="relative">
                    <User className="absolute left-2.5 top-2 w-3.5 h-3.5 text-slate-400" />
                    <input
                      type="text" required
                      className="w-full bg-white dark:bg-slate-900 border rounded-lg py-1.5 pl-8 pr-3 text-xs focus:outline-none"
                      placeholder="e.g. Maria Clara"
                      value={regName}
                      onChange={(e) => setRegName(e.target.value)}
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block text-[10px] font-bold text-slate-500 mb-0.5">Owner Email</label>
                    <div className="relative">
                      <Mail className="absolute left-2.5 top-2 w-3.5 h-3.5 text-slate-400" />
                      <input
                        type="email" required
                        className="w-full bg-white dark:bg-slate-900 border rounded-lg py-1.5 pl-8 pr-3 text-xs focus:outline-none"
                        placeholder="owner@email.com"
                        value={regEmail}
                        onChange={(e) => setRegEmail(e.target.value)}
                      />
                    </div>
                  </div>
                  <div>
                    <label className="block text-[10px] font-bold text-slate-500 mb-0.5">Initial Password</label>
                    <div className="relative">
                      <Lock className="absolute left-2.5 top-2 w-3.5 h-3.5 text-slate-400" />
                      <input
                        type="password" required minLength="6"
                        className="w-full bg-white dark:bg-slate-900 border rounded-lg py-1.5 pl-8 pr-3 text-xs focus:outline-none"
                        placeholder="Min 6 chars"
                        value={regPassword}
                        onChange={(e) => setRegPassword(e.target.value)}
                      />
                    </div>
                  </div>
                </div>
              </div>

              {/* Company configuration */}
              <div className="p-3 bg-slate-50 dark:bg-slate-900/40 border rounded-2xl space-y-2.5">
                <span className="text-[9px] font-bold text-slate-400 uppercase tracking-wider block">Store Configuration</span>
                
                <div>
                  <label className="block text-[10px] font-bold text-slate-500 mb-0.5">Company / Store Name</label>
                  <input
                    type="text" required
                    className="w-full bg-white dark:bg-slate-900 border rounded-lg py-1.5 px-3 text-xs focus:outline-none"
                    placeholder="e.g. Apex Hardware Store"
                    value={companyName}
                    onChange={(e) => setCompanyName(e.target.value)}
                  />
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block text-[10px] font-bold text-slate-500 mb-0.5">Business Preset</label>
                    <select
                      value={businessType}
                      onChange={(e) => setBusinessType(e.target.value)}
                      className="w-full bg-white dark:bg-slate-900 border rounded-lg py-1.5 px-2 text-xs focus:outline-none"
                    >
                      {businessTypesList.map(t => (
                        <option key={t.id} value={t.id}>{t.label}</option>
                      ))}
                    </select>
                  </div>
                  
                  <div>
                    <label className="block text-[10px] font-bold text-slate-500 mb-0.5">Subscription Tier</label>
                    <select
                      value={plan}
                      onChange={(e) => setPlan(e.target.value)}
                      className="w-full bg-white dark:bg-slate-900 border rounded-lg py-1.5 px-2 text-xs focus:outline-none"
                    >
                      <option value="starter">Starter Plan (Free)</option>
                      <option value="business">Business Plan ($49)</option>
                      <option value="enterprise">Enterprise Plan ($129)</option>
                    </select>
                  </div>
                </div>
              </div>

            </div>

            <div className="flex gap-2 pt-2 border-t">
              <button
                type="button"
                onClick={() => setIsOnboardOpen(false)}
                className="flex-1 bg-slate-100 dark:bg-slate-900 text-slate-500 rounded-xl py-2.5 text-xs font-bold cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={onboardingLoading}
                className="flex-1 bg-purple-600 hover:bg-purple-700 text-white rounded-xl py-2.5 text-xs font-bold cursor-pointer disabled:opacity-50"
              >
                {onboardingLoading ? "Provisioning..." : "Onboard & Create Tenant"}
              </button>
            </div>
          </form>
        </div>
      )}

    </div>
  );
};
export default SuperAdminDashboard;
