import React, { useState, useEffect } from "react";
import { AuthProvider, useAuth } from "./contexts/AuthContext";
import { TenantProvider, useTenant } from "./contexts/TenantContext";
import { ThemeProvider, useTheme } from "./contexts/ThemeContext";
import { CartProvider } from "./contexts/CartContext";

import DashboardLayout from "./layouts/DashboardLayout";
import { AuthPage } from "./components/auth/AuthPage";


// Module Pages
import POSEngine from "./modules/pos/POSEngine";
import KDSQueue from "./modules/pos/KDSQueue";
import InventoryManager from "./modules/inventory/InventoryManager";
import TransferWorkflow from "./modules/inventory/TransferWorkflow";
import TemplateBuilder from "./components/receipt/TemplateBuilder";
import StaffManager from "./modules/staff/StaffManager";
import SettingsPanel from "./modules/settings/SettingsPanel";
import AnalyticsDashboard from "./modules/analytics/AnalyticsDashboard";
import SuperAdminDashboard from "./modules/superadmin/SuperAdminDashboard";
import HistoryPanel from "./modules/history/HistoryPanel";
import CybercafeManager from "./modules/cybercafe/CybercafeManager";

function AppContent() {
  const { currentUser, userProfile, isSuperAdmin } = useAuth();
  const [activeTab, setActiveTab] = useState("pos");

  // Adjust default tab based on role on login
  useEffect(() => {
    if (isSuperAdmin) {
      setActiveTab("superadmin");
    } else if (userProfile) {
      if (userProfile.role === "cashier") {
        setActiveTab("pos");
      } else {
        setActiveTab("dashboard");
      }
    }
  }, [userProfile, isSuperAdmin]);

  // If not authenticated or profile hasn't loaded (onboarding not completed)
  if (!currentUser || (!isSuperAdmin && !userProfile)) {
    return <AuthPage />;
  }

  // Render correct sub-view based on sidebar tab select
  const renderTabContent = () => {
    switch (activeTab) {
      case "dashboard":
        return <AnalyticsDashboard />;
      case "pos":
        return <POSEngine />;
      case "history":
        return <HistoryPanel />;
      case "kds":
        return <KDSQueue />;

      case "inventory":
        return <InventoryManager />;
      case "transfers":
        return <TransferWorkflow />;
      case "receipt_builder":
        return <TemplateBuilder />;
      case "staff":
        return <StaffManager />;
      case "settings":
        return <SettingsPanel />;
      case "superadmin":
        return <SuperAdminDashboard />;
      case "cybercafe":
        return <CybercafeManager />;
      default:
        return <POSEngine />;
    }
  };

  return (
    <DashboardLayout activeTab={activeTab} setActiveTab={setActiveTab}>
      {renderTabContent()}
    </DashboardLayout>
  );
}

export default function App() {
  return (
    <ThemeProvider>
      <AuthProvider>
        <TenantProvider>
          <CartProvider>
            <AppContent />
          </CartProvider>
        </TenantProvider>
      </AuthProvider>
    </ThemeProvider>
  );
}
