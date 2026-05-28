import { useAuth } from "../contexts/AuthContext";

// Define default role permissions
const ROLE_PERMISSIONS = {
  owner: {
    canViewAnalytics: true,
    canTransferStock: true,
    canVoidSale: true,
    canManageInventory: true,
    canManageStaff: true,
    canManageSettings: true,
    canAccessPOS: true,
  },
  admin: {
    canViewAnalytics: true,
    canTransferStock: true,
    canVoidSale: true,
    canManageInventory: true,
    canManageStaff: true,
    canManageSettings: true,
    canAccessPOS: true,
  },
  manager: {
    canViewAnalytics: true,
    canTransferStock: true,
    canVoidSale: true,
    canManageInventory: true,
    canManageStaff: false,
    canManageSettings: false,
    canAccessPOS: true,
  },
  cashier: {
    canViewAnalytics: false,
    canTransferStock: false,
    canVoidSale: false,
    canManageInventory: false,
    canManageStaff: false,
    canManageSettings: false,
    canAccessPOS: true,
  },
  inventory_staff: {
    canViewAnalytics: false,
    canTransferStock: true,
    canVoidSale: false,
    canManageInventory: true,
    canManageStaff: false,
    canManageSettings: false,
    canAccessPOS: false,
  },
  accountant: {
    canViewAnalytics: true,
    canTransferStock: false,
    canVoidSale: false,
    canManageInventory: false,
    canManageStaff: false,
    canManageSettings: false,
    canAccessPOS: false,
  },
  viewer: {
    canViewAnalytics: true,
    canTransferStock: false,
    canVoidSale: false,
    canManageInventory: false,
    canManageStaff: false,
    canManageSettings: false,
    canAccessPOS: false,
  }
};

export const usePermissions = () => {
  const { userProfile, isSuperAdmin } = useAuth();

  const hasPermission = (permissionKey) => {
    // Super admins bypassed
    if (isSuperAdmin) return true;
    if (!userProfile) return false;

    const role = userProfile.role || "viewer";
    
    // Check if custom override exists in profile permissions
    if (userProfile.permissions && userProfile.permissions[permissionKey] !== undefined) {
      return !!userProfile.permissions[permissionKey];
    }

    // Otherwise fallback to default permissions for role
    const defaults = ROLE_PERMISSIONS[role];
    return defaults ? !!defaults[permissionKey] : false;
  };

  const getRoleLabel = (role) => {
    const labels = {
      owner: "Business Owner",
      admin: "Administrator",
      manager: "Branch Manager",
      cashier: "Cashier",
      inventory_staff: "Inventory Staff",
      accountant: "Accountant",
      viewer: "General Viewer"
    };
    return labels[role] || role;
  };

  return {
    hasPermission,
    getRoleLabel,
    role: userProfile?.role || "viewer",
    userProfile
  };
};
export default usePermissions;
