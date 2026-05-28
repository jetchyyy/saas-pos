import { useTenant } from "../contexts/TenantContext";

export const useFeatures = () => {
  const { features, company, branches } = useTenant();

  // Check if a specific feature flag is active (e.g., "kitchenDisplay", "repairTracking")
  const isFeatureEnabled = (featureKey) => {
    if (!features) return false;
    return !!features[featureKey];
  };

  // Check plan limits
  const checkPlanLimit = (type) => {
    if (!company) return { allowed: false, current: 0, limit: 0 };
    
    const plan = company.subscriptionPlan || "starter";
    const status = company.subscriptionStatus || "active";
    
    if (status !== "active") return { allowed: false, current: 0, limit: 0 };

    if (type === "branches") {
      const currentCount = branches.length;
      let limit = company.branchLimit || 2; // default starter limit is 2
      if (plan === "business") limit = 10;
      if (plan === "enterprise") limit = 999;
      
      return {
        allowed: currentCount < limit,
        current: currentCount,
        limit
      };
    }

    if (type === "staff") {
      let limit = company.staffLimit || 5; // default starter limit is 5
      if (plan === "business") limit = 20;
      if (plan === "enterprise") limit = 999;
      
      return {
        allowed: true, // evaluated when adding staff
        limit
      };
    }

    return { allowed: true };
  };

  return {
    isFeatureEnabled,
    checkPlanLimit,
    features,
    plan: company?.subscriptionPlan || "starter",
    status: company?.subscriptionStatus || "active"
  };
};
export default useFeatures;
