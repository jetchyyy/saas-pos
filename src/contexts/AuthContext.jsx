import React, { createContext, useContext, useState, useEffect } from "react";
import { 
  signInWithEmailAndPassword, 
  createUserWithEmailAndPassword, 
  signOut, 
  onAuthStateChanged 
} from "firebase/auth";
import { doc, getDoc, setDoc } from "firebase/firestore";
import { auth, db } from "../services/firebase";

const AuthContext = createContext();

export const useAuth = () => useContext(AuthContext);

export const AuthProvider = ({ children }) => {
  const [currentUser, setCurrentUser] = useState(null);
  const [userProfile, setUserProfile] = useState(null);
  const [isSuperAdmin, setIsSuperAdmin] = useState(false);
  const [loading, setLoading] = useState(true);

  // Monitor Auth State
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (user) => {
      if (user) {
        setCurrentUser(user);
        
        // 1. Check if Super Admin
        let saSnap = null;
        try {
          const saRef = doc(db, "superadmins", user.uid);
          saSnap = await getDoc(saRef);
        } catch (e) {
          console.warn("Superadmin check skipped or blocked:", e);
        }
        
        if (saSnap && saSnap.exists()) {
          setIsSuperAdmin(true);
          setUserProfile({
            uid: user.uid,
            name: saSnap.data().name || "Super Admin",
            email: user.email,
            role: "superadmin"
          });
        } else {
          setIsSuperAdmin(false);
          // 2. We need to find which company this user belongs to.
          // Since we are multi-tenant and users are stored under /companies/{companyId}/users/{uid},
          // we can look at a global lookup table, or store the companyId in localStorage/custom claims.
          // For client-side React, we will read the user's last known companyId from localStorage or query.
          // Alternatively, when they sign in, we check localStorage. 
          // Let's implement a robust mechanism: check localStorage, and if not present, search.
          let companyId = localStorage.getItem("saas_pos_company_id");
          let profile = null;

          if (companyId) {
            const profileRef = doc(db, "companies", companyId, "users", user.uid);
            const profileSnap = await getDoc(profileRef);
            if (profileSnap.exists()) {
              profile = { id: profileSnap.id, companyId, ...profileSnap.data() };
            }
          }

          if (!profile) {
            // Fallback: If not found, let's search across companies
            // (In production, you'd use a server custom claims or a flat user-to-company registry,
            // but we can query or ask them to enter it, or store in user-to-company mapping collection `/userCompanies/{uid}`)
            const userCompRef = doc(db, "userCompanies", user.uid);
            const userCompSnap = await getDoc(userCompRef);
            if (userCompSnap.exists()) {
              companyId = userCompSnap.data().companyId;
              localStorage.setItem("saas_pos_company_id", companyId);
              const profileRef = doc(db, "companies", companyId, "users", user.uid);
              const profileSnap = await getDoc(profileRef);
              if (profileSnap.exists()) {
                profile = { id: profileSnap.id, companyId, ...profileSnap.data() };
              }
            }
          }
          
          setUserProfile(profile);
        }
      } else {
        setCurrentUser(null);
        setUserProfile(null);
        setIsSuperAdmin(false);
      }
      setLoading(false);
    });

    return unsubscribe;
  }, []);

  // Login
  const login = async (email, password, companyId = "") => {
    setLoading(true);
    try {
      if (companyId) {
        localStorage.setItem("saas_pos_company_id", companyId);
      }
      const credential = await signInWithEmailAndPassword(auth, email, password);
      return credential.user;
    } catch (err) {
      setLoading(false);
      throw err;
    }
  };

  // Register Owner + New Company
  const registerNewTenant = async (email, password, name, companyName, businessType) => {
    setLoading(true);
    try {
      const credential = await createUserWithEmailAndPassword(auth, email, password);
      const uid = credential.user.uid;
      
      const companyId = companyName.toLowerCase().replace(/[^a-z0-9]/g, "-") + "-" + Math.floor(1000 + Math.random() * 9000);
      localStorage.setItem("saas_pos_company_id", companyId);

      // Create company mapping
      await setDoc(doc(db, "userCompanies", uid), { companyId });

      // Create company profile
      const compRef = doc(db, "companies", companyId);
      await setDoc(compRef, {
        name: companyName,
        businessType,
        ownerId: uid,
        subscriptionPlan: "starter", // Default starter
        subscriptionStatus: "active",
        branchLimit: 2,
        staffLimit: 5,
        createdAt: new Date()
      });

      // Create default presets for features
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

      // Create default branch
      await setDoc(doc(db, "companies", companyId, "branches", "main-branch"), {
        name: "Main Branch",
        address: "Primary Location",
        phone: "",
        cashDrawer: { balance: 1000.0, status: "open" },
        createdAt: new Date()
      });

      // Create user profile inside company
      const staffRef = doc(db, "companies", companyId, "users", uid);
      const profileData = {
        uid,
        email,
        name,
        role: "owner",
        branchId: "main-branch",
        permissions: {
          canViewAnalytics: true,
          canTransferStock: true,
          canVoidSale: true,
          canManageInventory: true
        }
      };
      await setDoc(staffRef, profileData);

      setUserProfile({ id: uid, companyId, ...profileData });
      return credential.user;
    } catch (err) {
      setLoading(false);
      throw err;
    }
  };

  // Sign out
  const logout = async () => {
    setLoading(true);
    await signOut(auth);
    localStorage.removeItem("saas_pos_company_id");
  };

  const refreshProfile = async () => {
    if (!currentUser) return;
    if (isSuperAdmin) return;
    const companyId = localStorage.getItem("saas_pos_company_id");
    if (!companyId) return;

    const profileRef = doc(db, "companies", companyId, "users", currentUser.uid);
    const profileSnap = await getDoc(profileRef);
    if (profileSnap.exists()) {
      setUserProfile({ id: profileSnap.id, companyId, ...profileSnap.data() });
    }
  };

  const value = {
    currentUser,
    userProfile,
    isSuperAdmin,
    loading,
    login,
    registerNewTenant,
    logout,
    refreshProfile
  };

  return (
    <AuthContext.Provider value={value}>
      {!loading && children}
    </AuthContext.Provider>
  );
};
