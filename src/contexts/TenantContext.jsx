import React, { createContext, useContext, useState, useEffect } from "react";
import { doc, getDoc, collection, onSnapshot } from "firebase/firestore";
import { db } from "../services/firebase";
import { useAuth } from "./AuthContext";

const TenantContext = createContext();

export const useTenant = () => useContext(TenantContext);

export const TenantProvider = ({ children }) => {
  const { userProfile, isSuperAdmin } = useAuth();
  const [company, setCompany] = useState(null);
  const [branches, setBranches] = useState([]);
  const [currentBranch, setCurrentBranch] = useState(null);
  const [features, setFeatures] = useState({});
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    // If not logged in, or super admin, clear tenant state
    if (!userProfile || isSuperAdmin || !userProfile.companyId) {
      setCompany(null);
      setBranches([]);
      setCurrentBranch(null);
      setFeatures({});
      setLoading(false);
      return;
    }

    const companyId = userProfile.companyId;
    setLoading(true);

    // 1. Listen to company info
    const unsubCompany = onSnapshot(doc(db, "companies", companyId), (docSnap) => {
      if (docSnap.exists()) {
        setCompany({ id: docSnap.id, ...docSnap.data() });
      }
    });

    // 2. Listen to active features
    const unsubFeatures = onSnapshot(doc(db, "companies", companyId, "features", "active"), (docSnap) => {
      if (docSnap.exists()) {
        setFeatures(docSnap.data());
      } else {
        setFeatures({});
      }
    });

    // 3. Listen to branches
    const unsubBranches = onSnapshot(collection(db, "companies", companyId, "branches"), (colSnap) => {
      const branchesList = colSnap.docs.map(doc => ({ id: doc.id, ...doc.data() }));
      setBranches(branchesList);
      
      // Determine active branch
      const storedBranchId = localStorage.getItem(`saas_pos_branch_id_${companyId}`);
      const userBranchId = userProfile.branchId;
      
      let branch = null;
      if (storedBranchId) {
        branch = branchesList.find(b => b.id === storedBranchId);
      }
      if (!branch && userBranchId) {
        branch = branchesList.find(b => b.id === userBranchId);
      }
      if (!branch && branchesList.length > 0) {
        branch = branchesList[0];
      }
      
      setCurrentBranch(branch);
      setLoading(false);
    }, (err) => {
      console.error("Error fetching branches:", err);
      setLoading(false);
    });

    return () => {
      unsubCompany();
      unsubFeatures();
      unsubBranches();
    };
  }, [userProfile, isSuperAdmin]);

  const switchBranch = (branchId) => {
    if (!userProfile) return;
    const branch = branches.find(b => b.id === branchId);
    if (branch) {
      setCurrentBranch(branch);
      localStorage.setItem(`saas_pos_branch_id_${userProfile.companyId}`, branchId);
    }
  };

  const value = {
    company,
    branches,
    currentBranch,
    features,
    loading,
    switchBranch
  };

  return (
    <TenantContext.Provider value={value}>
      {!loading && children}
    </TenantContext.Provider>
  );
};
