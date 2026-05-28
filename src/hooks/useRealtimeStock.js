import { useState, useEffect } from "react";
import { useAuth } from "../contexts/AuthContext";
import { useTenant } from "../contexts/TenantContext";
import { subscribeLiveStock, subscribeBranchStocks } from "../services/rtdb";

// Subscribes to stock level for a single product
export const useRealtimeStock = (productId) => {
  const { userProfile } = useAuth();
  const { currentBranch } = useTenant();
  const [stock, setStock] = useState(0);

  useEffect(() => {
    if (!userProfile || !currentBranch || !productId) return;

    const companyId = userProfile.companyId;
    const branchId = currentBranch.id;

    const unsubscribe = subscribeLiveStock(companyId, branchId, productId, (liveCount) => {
      setStock(liveCount);
    });

    return () => unsubscribe();
  }, [userProfile, currentBranch, productId]);

  return stock;
};

// Subscribes to stock levels for all products in the active branch
export const useBranchStocks = () => {
  const { userProfile } = useAuth();
  const { currentBranch } = useTenant();
  const [stocks, setStocks] = useState({});
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!userProfile || !currentBranch) {
      setLoading(false);
      return;
    }

    const companyId = userProfile.companyId;
    const branchId = currentBranch.id;
    setLoading(true);

    const unsubscribe = subscribeBranchStocks(companyId, branchId, (liveStocksMap) => {
      setStocks(liveStocksMap);
      setLoading(false);
    });

    return () => unsubscribe();
  }, [userProfile, currentBranch]);

  return { stocks, loading };
};
