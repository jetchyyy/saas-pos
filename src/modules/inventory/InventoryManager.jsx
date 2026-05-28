import React, { useState, useEffect } from "react";
import { useAuth } from "../../contexts/AuthContext";
import { useTenant } from "../../contexts/TenantContext";
import { usePermissions } from "../../hooks/usePermissions";
import { getProducts, createProduct, updateProduct, writeAuditLog, getAuditLogs } from "../../services/db";
import { useBranchStocks } from "../../hooks/useRealtimeStock";
import { updateLiveStock } from "../../services/rtdb";
import { 
  Package, 
  Plus, 
  Edit3, 
  ListOrdered, 
  History, 
  RotateCcw, 
  Trash2, 
  Check, 
  AlertTriangle,
  FolderMinus,
  Settings
} from "lucide-react";

export const InventoryManager = () => {
  const { userProfile } = useAuth();
  const { company, currentBranch } = useTenant();
  const { hasPermission } = usePermissions();
  const { stocks, loading: stocksLoading } = useBranchStocks();

  const [products, setProducts] = useState([]);
  const [logs, setLogs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [activeSubTab, setActiveSubTab] = useState("products"); // products | logs
  
  // Product Creation State
  const [isAddOpen, setIsAddOpen] = useState(false);
  const [pName, setPName] = useState("");
  const [pSku, setPSku] = useState("");
  const [pPrice, setPPrice] = useState(0);
  const [pCost, setPCost] = useState(0);
  const [pCategory, setPCategory] = useState("General");
  const [isTingi, setIsTingi] = useState(false);
  const [tingiPrice, setTingiPrice] = useState(0);
  const [isUnique, setIsUnique] = useState(false);
  const [modifiersText, setModifiersText] = useState(""); // E.g., "Size:S,M,L; Flavor:Spicy,Mild"

  // Stock Adjustment State
  const [isAdjustOpen, setIsAdjustOpen] = useState(false);
  const [adjustingProduct, setAdjustingProduct] = useState(null);
  const [adjustType, setAdjustType] = useState("ADJUSTMENT"); // ADJUSTMENT | DAMAGE | RECEIVED | RETURN
  const [adjustQty, setAdjustQty] = useState(0);

  // Load products and logs
  useEffect(() => {
    if (!userProfile) return;
    const companyId = userProfile.companyId;

    const loadData = async () => {
      setLoading(true);
      try {
        const prodData = await getProducts(companyId);
        setProducts(prodData);
        
        const logsData = await getAuditLogs(companyId);
        setLogs(logsData);
      } catch (err) {
        console.error(err);
      } finally {
        setLoading(false);
      }
    };

    loadData();
  }, [userProfile, activeSubTab]);

  const handleCreateProduct = async (e) => {
    e.preventDefault();
    if (!userProfile) return;
    const companyId = userProfile.companyId;

    // Parse modifiers string
    // Format: "Size:S,M,L; Flavor:Original,Spicy"
    const modifiers = [];
    if (modifiersText) {
      const groups = modifiersText.split(";");
      groups.forEach(g => {
        const parts = g.split(":");
        if (parts.length === 2) {
          modifiers.push({
            name: parts[0].trim(),
            options: parts[1].split(",").map(o => o.trim())
          });
        }
      });
    }

    const newProd = {
      name: pName,
      sku: pSku,
      price: parseFloat(pPrice),
      cost: parseFloat(pCost),
      category: pCategory,
      businessSpecific: {
        isUnique,
        isTingi,
        tingiPrice: isTingi ? parseFloat(tingiPrice) : null,
        modifiers
      }
    };

    try {
      const prodId = await createProduct(companyId, newProd);
      
      // Initialize stock in RTDB for current branch to 0
      await updateLiveStock(companyId, currentBranch.id, prodId, 0);

      // Create log
      await writeAuditLog(companyId, {
        type: "RECEIVED",
        productId: prodId,
        productName: pName,
        branchId: currentBranch.id,
        quantity: 0,
        beforeStock: 0,
        afterStock: 0,
        staffId: userProfile.uid,
        staffName: userProfile.name,
        referenceId: "INITIAL_CREATE"
      });

      // Reload
      const prodData = await getProducts(companyId);
      setProducts(prodData);
      setIsAddOpen(false);
      
      // Reset form
      setPName("");
      setPSku("");
      setPPrice(0);
      setPCost(0);
      setIsTingi(false);
      setTingiPrice(0);
      setIsUnique(false);
      setModifiersText("");
    } catch (err) {
      alert("Failed to create product: " + err.message);
    }
  };

  const handleAdjustStock = async (e) => {
    e.preventDefault();
    if (!userProfile || !adjustingProduct) return;

    const companyId = userProfile.companyId;
    const branchId = currentBranch.id;

    try {
      const delta = parseInt(adjustQty);
      const stockChange = await updateLiveStock(companyId, branchId, adjustingProduct.id, delta);

      await writeAuditLog(companyId, {
        type: adjustType,
        productId: adjustingProduct.id,
        productName: adjustingProduct.name,
        branchId,
        quantity: delta,
        beforeStock: stockChange.before,
        afterStock: stockChange.after,
        staffId: userProfile.uid,
        staffName: userProfile.name,
        referenceId: "MANUAL_ADJUST"
      });

      // Reset
      setIsAdjustOpen(false);
      setAdjustQty(0);
      setAdjustingProduct(null);
      
      // Reload logs
      const logsData = await getAuditLogs(companyId);
      setLogs(logsData);
    } catch (err) {
      alert("Adjustment failed: " + err.message);
    }
  };

  const isRestaurant = company?.businessType === "restaurant";
  const isSariSari = company?.businessType === "sari_sari";

  return (
    <div className="space-y-6">
      
      {/* Subnavigation Headers */}
      <div className="flex justify-between items-center bg-white dark:bg-slate-800 p-4 rounded-2xl border border-slate-100 dark:border-slate-700/60 shadow-sm transition-colors duration-300">
        <div className="flex gap-2">
          <button
            onClick={() => setActiveSubTab("products")}
            className={`px-4 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer ${
              activeSubTab === "products"
                ? "bg-purple-600 text-white shadow-md shadow-purple-500/10"
                : "text-slate-400 dark:text-slate-500 hover:bg-slate-50 dark:hover:bg-slate-900"
            }`}
          >
            <Package className="w-4 h-4 inline-block mr-1.5" /> Product Inventory
          </button>
          <button
            onClick={() => setActiveSubTab("logs")}
            className={`px-4 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer ${
              activeSubTab === "logs"
                ? "bg-purple-600 text-white shadow-md shadow-purple-500/10"
                : "text-slate-400 dark:text-slate-500 hover:bg-slate-50 dark:hover:bg-slate-900"
            }`}
          >
            <History className="w-4 h-4 inline-block mr-1.5" /> Inventory Logs
          </button>
        </div>

        {activeSubTab === "products" && hasPermission("canManageInventory") && (
          <button
            onClick={() => setIsAddOpen(true)}
            className="bg-purple-600 hover:bg-purple-700 text-white text-xs font-bold py-2.5 px-4 rounded-xl shadow-md transition-all cursor-pointer flex items-center gap-1.5"
          >
            <Plus className="w-4 h-4" /> Add Product
          </button>
        )}
      </div>

      {activeSubTab === "products" ? (
        /* PRODUCT TABLE */
        <div className="bg-white dark:bg-slate-850 rounded-3xl border border-slate-100 dark:border-slate-800 overflow-hidden shadow-sm">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="bg-slate-50 dark:bg-slate-900/60 border-b border-slate-100 dark:border-slate-800 text-slate-400 font-bold uppercase tracking-wider">
                  <th className="p-4">SKU / Code</th>
                  <th className="p-4">Product Name</th>
                  <th className="p-4">Category</th>
                  <th className="p-4 text-right">Cost Price</th>
                  <th className="p-4 text-right">Retail Price</th>
                  <th className="p-4 text-center">Live Stock</th>
                  <th className="p-4 text-center">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-slate-700 dark:text-slate-350">
                {loading ? (
                  <tr>
                    <td colSpan="7" className="p-8 text-center text-slate-400">Loading inventory records...</td>
                  </tr>
                ) : products.length === 0 ? (
                  <tr>
                    <td colSpan="7" className="p-8 text-center text-slate-400">No products configured. Add your first item.</td>
                  </tr>
                ) : (
                  products.map(p => {
                    const stock = stocks[p.id] !== undefined ? stocks[p.id] : 0;
                    return (
                      <tr key={p.id} className="hover:bg-slate-50/50 dark:hover:bg-slate-900/10 transition-colors">
                        <td className="p-4 font-mono font-bold text-slate-400">{p.sku || "--"}</td>
                        <td className="p-4">
                          <div>
                            <span className="font-extrabold text-slate-800 dark:text-white block">{p.name}</span>
                            {p.businessSpecific?.isTingi && (
                              <span className="text-[9px] bg-purple-50 dark:bg-purple-950/20 text-purple-600 px-1 py-0.5 rounded font-bold">
                                Tingi: ₱{p.businessSpecific.tingiPrice?.toFixed(2)}
                              </span>
                            )}
                          </div>
                        </td>
                        <td className="p-4">{p.category || "General"}</td>
                        <td className="p-4 text-right">₱{p.cost?.toFixed(2) || "0.00"}</td>
                        <td className="p-4 text-right font-bold text-slate-800 dark:text-white">₱{p.price.toFixed(2)}</td>
                        <td className="p-4 text-center">
                          <span className={`inline-block font-extrabold px-2 py-1 rounded-lg ${
                            stock <= 5 
                              ? "bg-red-50 dark:bg-red-950 text-red-600 dark:text-red-400" 
                              : "bg-green-50 dark:bg-green-950 text-green-600 dark:text-green-400"
                          }`}>
                            {stock}
                          </span>
                        </td>
                        <td className="p-4 text-center">
                          <button
                            onClick={() => {
                              setAdjustingProduct(p);
                              setIsAdjustOpen(true);
                            }}
                            className="bg-purple-50 hover:bg-purple-100 dark:bg-slate-900 dark:hover:bg-slate-800 text-purple-600 dark:text-purple-400 font-bold px-3 py-1.5 rounded-xl cursor-pointer transition-all"
                          >
                            Adjust Stock
                          </button>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      ) : (
        /* AUDIT LOGS DISPLAY */
        <div className="bg-white dark:bg-slate-850 rounded-3xl border border-slate-100 dark:border-slate-800 overflow-hidden shadow-sm p-4">
          <div className="space-y-3">
            {loading ? (
              <div className="p-8 text-center text-slate-400">Loading audit history...</div>
            ) : logs.length === 0 ? (
              <div className="p-8 text-center text-slate-400">No logs found. All stock changes will register here.</div>
            ) : (
              logs.map(log => (
                <div 
                  key={log.id} 
                  className="flex items-center justify-between p-3 border-b border-slate-100 dark:border-slate-800 text-xs hover:bg-slate-50/50 dark:hover:bg-slate-900/10 transition-colors"
                >
                  <div>
                    <div className="flex items-center gap-2">
                      <span className={`px-2 py-0.5 rounded font-extrabold text-[9px] ${
                        log.type === "SALE" ? "bg-green-50 dark:bg-green-950 text-green-600" :
                        log.type === "TRANSFER" ? "bg-blue-50 dark:bg-blue-950 text-blue-600" :
                        log.type === "DAMAGE" ? "bg-red-50 dark:bg-red-950 text-red-600" :
                        "bg-slate-100 dark:bg-slate-900 text-slate-500"
                      }`}>
                        {log.type}
                      </span>
                      <span className="font-extrabold text-slate-800 dark:text-white">{log.productName}</span>
                    </div>
                    <div className="text-[10px] text-slate-400 mt-1">
                      By: <span className="font-semibold">{log.staffName}</span> • Time: {new Date(log.timestamp).toLocaleString()}
                    </div>
                  </div>
                  
                  <div className="text-right">
                    <div className={`font-black ${log.quantity < 0 ? "text-red-500" : "text-green-500"}`}>
                      {log.quantity > 0 ? `+${log.quantity}` : log.quantity}
                    </div>
                    <div className="text-[10px] text-slate-400">
                      Stock: {log.beforeStock} → {log.afterStock}
                    </div>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {/* CREATE PRODUCT MODAL */}
      {isAddOpen && (
        <div className="fixed inset-0 bg-slate-950/70 z-50 flex items-center justify-center p-4">
          <form 
            onSubmit={handleCreateProduct}
            className="bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-3xl w-full max-w-lg p-6 shadow-2xl space-y-4"
          >
            <div className="flex justify-between items-center">
              <h3 className="text-lg font-bold text-slate-850 dark:text-white">Create New Catalog Product</h3>
              <button type="button" onClick={() => setIsAddOpen(false)} className="text-slate-400 hover:text-slate-600">✕</button>
            </div>

            <div className="space-y-3 max-h-[60vh] overflow-y-auto pr-1">
              <div>
                <label className="block text-xs font-semibold text-slate-400 mb-1">Product Title</label>
                <input
                  type="text" required
                  className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl py-2 px-3 text-xs focus:outline-none"
                  placeholder="e.g. Classic T-Shirt"
                  value={pName}
                  onChange={(e) => setPName(e.target.value)}
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-400 mb-1">SKU / Barcode Code</label>
                  <input
                    type="text" required
                    className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl py-2 px-3 text-xs focus:outline-none"
                    placeholder="e.g. 7801948301"
                    value={pSku}
                    onChange={(e) => setPSku(e.target.value)}
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-400 mb-1">Category</label>
                  <select
                    value={pCategory}
                    onChange={(e) => setPCategory(e.target.value)}
                    className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl py-2 px-3 text-xs focus:outline-none"
                  >
                    <option value="General">General</option>
                    <option value="Foods">Foods/Drinks</option>
                    <option value="Apparels">Apparels</option>
                    <option value="Services">Services/Labor</option>
                    <option value="Spare Parts">Spare Parts</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-400 mb-1">Cost Price (₱)</label>
                  <input
                    type="number" step="0.01" min="0" required
                    className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl py-2 px-3 text-xs focus:outline-none"
                    value={pCost || ""}
                    onChange={(e) => setPCost(e.target.value)}
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-400 mb-1">Retail Price (₱)</label>
                  <input
                    type="number" step="0.01" min="0" required
                    className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl py-2 px-3 text-xs focus:outline-none"
                    value={pPrice || ""}
                    onChange={(e) => setPPrice(e.target.value)}
                  />
                </div>
              </div>

              {/* Sari-Sari Tingi Support */}
              {isSariSari && (
                <div className="p-3 bg-purple-50/50 dark:bg-slate-900/40 rounded-xl space-y-2 border">
                  <div className="flex items-center gap-2">
                    <input 
                      type="checkbox" 
                      id="tingi_chk" 
                      checked={isTingi} 
                      onChange={(e) => setIsTingi(e.target.checked)} 
                    />
                    <label htmlFor="tingi_chk" className="text-xs font-bold text-slate-700 dark:text-slate-300">Enable "Tingi" Fractional Pricing</label>
                  </div>
                  {isTingi && (
                    <div>
                      <label className="block text-[10px] text-slate-400 mb-1">Tingi Price (per unit fraction)</label>
                      <input
                        type="number" step="0.01" min="0"
                        className="w-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg py-1.5 px-3 text-xs focus:outline-none"
                        placeholder="e.g. ₱5.00 instead of ₱50.00 pack price"
                        value={tingiPrice || ""}
                        onChange={(e) => setTingiPrice(e.target.value)}
                      />
                    </div>
                  )}
                </div>
              )}

              {/* Restaurant Modifier Setup */}
              {isRestaurant && (
                <div className="p-3 bg-slate-50 dark:bg-slate-900/20 rounded-xl border space-y-1">
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-350">Configure Food Modifiers</label>
                  <p className="text-[10px] text-slate-400">Use structure: OptionGroup:Val1,Val2; OptionGroup2:ValA,ValB</p>
                  <input
                    type="text"
                    className="w-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg py-1.5 px-3 text-xs focus:outline-none mt-1"
                    placeholder="e.g. Drinks:Water,Coke,Sprite; Rice:White,Garlic"
                    value={modifiersText}
                    onChange={(e) => setModifiersText(e.target.value)}
                  />
                </div>
              )}

              {/* Ukay-Ukay Unique Item Setup */}
              {company?.businessType === "ukay_ukay" && (
                <div className="flex items-center gap-2 p-2 bg-amber-50/50 dark:bg-amber-950/20 rounded-xl text-xs">
                  <input 
                    type="checkbox" 
                    id="uniq_chk" 
                    checked={isUnique} 
                    onChange={(e) => setIsUnique(e.target.checked)} 
                  />
                  <label htmlFor="uniq_chk" className="font-bold text-slate-700">Flag as Unique SKU Item (Limit checkout to qty: 1)</label>
                </div>
              )}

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
                Create Product
              </button>
            </div>
          </form>
        </div>
      )}

      {/* ADJUST STOCK MODAL */}
      {isAdjustOpen && adjustingProduct && (
        <div className="fixed inset-0 bg-slate-950/70 z-50 flex items-center justify-center p-4">
          <form 
            onSubmit={handleAdjustStock}
            className="bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-3xl w-full max-w-md p-6 shadow-2xl space-y-4"
          >
            <div className="flex justify-between items-center">
              <h3 className="text-lg font-bold text-slate-850 dark:text-white">Adjust Stock Count</h3>
              <button type="button" onClick={() => { setIsAdjustOpen(false); setAdjustingProduct(null); }} className="text-slate-400 hover:text-slate-600">✕</button>
            </div>

            <div>
              <span className="text-[10px] text-slate-400 block uppercase">Product Selection</span>
              <span className="text-sm font-bold text-slate-800 dark:text-white mt-0.5 block">{adjustingProduct.name}</span>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-400 mb-1">Adjustment Reason</label>
                <select
                  value={adjustType}
                  onChange={(e) => setAdjustType(e.target.value)}
                  className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl py-2 px-3 text-xs focus:outline-none"
                >
                  <option value="ADJUSTMENT">General Adjustment</option>
                  <option value="RECEIVED">Received Stock</option>
                  <option value="DAMAGE">Damaged / Expired</option>
                  <option value="RETURN">Customer Return</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-400 mb-1">Adjustment Quantity (Delta)</label>
                <input
                  type="number" required
                  className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl py-2 px-3 text-xs focus:outline-none"
                  placeholder="e.g. +10 or -5"
                  value={adjustQty || ""}
                  onChange={(e) => setAdjustQty(e.target.value)}
                />
              </div>
            </div>

            <div className="bg-amber-50 dark:bg-amber-950/20 p-3 rounded-xl text-[10px] text-slate-400 flex items-start gap-2 border">
              <AlertTriangle className="w-5 h-5 text-amber-500 flex-shrink-0" />
              <span>
                Entering positive numbers adds stock. Negative numbers subtracts stock. The system triggers real-time visual updates to all active cashier terminals and logs this action.
              </span>
            </div>

            <div className="flex gap-2 pt-2 border-t border-slate-100 dark:border-slate-700/50">
              <button
                type="button"
                onClick={() => { setIsAdjustOpen(false); setAdjustingProduct(null); }}
                className="flex-1 bg-slate-100 dark:bg-slate-900 text-slate-500 rounded-xl py-2.5 text-sm font-semibold cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="flex-1 bg-purple-600 hover:bg-purple-700 text-white rounded-xl py-2.5 text-sm font-semibold cursor-pointer"
              >
                Submit Adjustment
              </button>
            </div>
          </form>
        </div>
      )}

    </div>
  );
};
export default InventoryManager;
