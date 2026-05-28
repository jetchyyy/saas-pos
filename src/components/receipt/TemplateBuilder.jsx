import React, { useState, useEffect } from "react";
import { useAuth } from "../../contexts/AuthContext";
import { getReceiptTemplate, saveReceiptTemplate } from "../../services/db";
import ReceiptPreview from "./ReceiptPreview";
import { Palette, Receipt, Link, HelpCircle } from "lucide-react";

export const TemplateBuilder = () => {
  const { userProfile } = useAuth();
  
  const [receiptName, setReceiptName] = useState("");
  const [color, setColor] = useState("#c25b26");
  const [footerText, setFooterText] = useState("");
  const [receiptMessage, setReceiptMessage] = useState("");
  const [facebook, setFacebook] = useState("");
  const [instagram, setInstagram] = useState("");
  const [type, setType] = useState("thermal");
  const [taxMode, setTaxMode] = useState("vat");
  const [documentType, setDocumentType] = useState("receipt");

  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState("");

  // Load active template
  useEffect(() => {
    if (!userProfile) return;
    const companyId = userProfile.companyId;

    getReceiptTemplate(companyId, "default")
      .then(data => {
        if (data) {
          setReceiptName(data.receiptName || "");
          setColor(data.color || "#c25b26");
          setFooterText(data.footerText || "");
          setReceiptMessage(data.receiptMessage || "");
          setFacebook(data.socialLinks?.facebook || "");
          setInstagram(data.socialLinks?.instagram || "");
          setType(data.type || "thermal");
          setTaxMode(data.taxMode || "vat");
          setDocumentType(data.documentType || "receipt");
        }
      })
      .catch(err => console.error(err));
  }, [userProfile]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!userProfile) return;
    const companyId = userProfile.companyId;

    setSaving(true);
    setMsg("");
    try {
      await saveReceiptTemplate(companyId, "default", {
        receiptName,
        color,
        footerText,
        receiptMessage,
        socialLinks: { facebook, instagram },
        type,
        taxMode,
        documentType
      });
      setMsg("Receipt template saved successfully!");
    } catch (err) {
      console.error(err);
      setMsg("Failed to save: " + err.message);
    } finally {
      setSaving(false);
    }
  };


  // Mock data for preview rendering
  const mockItems = [
    { cartKey: "1", name: "Premium Leather Shoes", price: 1250, quantity: 1, modifiers: [{ name: "Size", value: "42" }] },
    { cartKey: "2", name: "Classic Cotton Socks", price: 150, quantity: 2, modifiers: [] }
  ];

  const mockTotals = {
    subtotal: 1550,
    discountAmt: 100,
    serviceCharge: 0,
    taxAmt: 174,
    total: 1624
  };

  return (
    <div className="flex flex-col lg:flex-row gap-6 h-full items-start">
      
      {/* Configuration Controls (Left) */}
      <form 
        onSubmit={handleSubmit} 
        className="flex-1 bg-white dark:bg-slate-800 p-6 rounded-3xl border border-slate-100 dark:border-slate-700/60 shadow-sm space-y-5 w-full transition-colors duration-300"
      >
        <div>
          <h3 className="text-lg font-extrabold text-slate-800 dark:text-white flex items-center gap-2">
            <Receipt className="w-5 h-5 text-purple-600" /> Receipt Designer
          </h3>
          <p className="text-xs text-slate-400">Customize physical receipts, digital receipts, and A4 invoice outputs</p>
        </div>

        {msg && (
          <div className="bg-purple-50 dark:bg-purple-950/20 text-purple-600 dark:text-purple-400 p-3 rounded-xl text-xs border border-purple-100 dark:border-purple-900/30">
            {msg}
          </div>
        )}

        <div className="space-y-4">
          
          {/* Layout type selection */}
          <div>
            <label className="block text-xs font-semibold text-slate-400 uppercase tracking-wider mb-1.5">Template Format</label>
            <div className="grid grid-cols-3 gap-2">
              {["thermal", "a4", "digital"].map(t => (
                <button
                  key={t}
                  type="button"
                  onClick={() => setType(t)}
                  className={`py-2 px-3 border rounded-xl text-xs font-bold capitalize cursor-pointer transition-all ${
                    type === t 
                      ? "border-purple-600 bg-purple-50/50 dark:bg-purple-950/20 text-purple-700 dark:text-purple-400"
                      : "border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-900"
                  }`}
                >
                  {t} format
                </button>
              ))}
            </div>
          </div>

          {/* Tax & Receipt Type Dual Controls */}
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-400 uppercase tracking-wider mb-1.5">Tax Calculation</label>
              <div className="grid grid-cols-2 gap-2">
                {[
                  { id: "vat", label: "VAT (12%)" },
                  { id: "non_vat", label: "Non-VAT" }
                ].map(opt => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setTaxMode(opt.id)}
                    className={`py-2 px-2 border rounded-xl text-[10px] font-extrabold capitalize cursor-pointer transition-all ${
                      taxMode === opt.id 
                        ? "border-purple-600 bg-purple-50/50 dark:bg-purple-950/20 text-purple-700 dark:text-purple-400"
                        : "border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-900"
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-400 uppercase tracking-wider mb-1.5">Document Header</label>
              <div className="grid grid-cols-2 gap-2">
                {[
                  { id: "receipt", label: "Official Receipt" },
                  { id: "invoice", label: "Sales Invoice" }
                ].map(opt => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setDocumentType(opt.id)}
                    className={`py-2 px-2 border rounded-xl text-[10px] font-extrabold capitalize cursor-pointer transition-all ${
                      documentType === opt.id 
                        ? "border-purple-600 bg-purple-50/50 dark:bg-purple-950/20 text-purple-700 dark:text-purple-400"
                        : "border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-900"
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Receipt Display Name Override */}
          <div>
            <label className="block text-xs font-semibold text-slate-400 uppercase tracking-wider mb-1.5">Receipt Header Title Override</label>
            <input
              type="text"
              className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl py-2 px-4 text-xs font-bold focus:outline-none focus:ring-2 focus:ring-purple-500 text-slate-700 dark:text-slate-200"
              placeholder="e.g. My Custom Brand Name (Leave blank to use default Store Name)"
              value={receiptName}
              onChange={(e) => setReceiptName(e.target.value)}
            />
          </div>


          {/* Theme Color Selector */}
          <div>
            <label className="block text-xs font-semibold text-slate-400 uppercase tracking-wider mb-1.5 flex items-center gap-1">
              <Palette className="w-3.5 h-3.5" /> Accent Brand Color
            </label>
            <div className="flex items-center gap-3">
              <input
                type="color"
                className="w-10 h-10 border border-slate-200 dark:border-slate-700 rounded-xl cursor-pointer p-0 overflow-hidden"
                value={color}
                onChange={(e) => setColor(e.target.value)}
              />
              <input
                type="text"
                className="w-32 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl py-2 px-4 text-xs font-mono focus:outline-none focus:ring-2 focus:ring-purple-500"
                value={color}
                onChange={(e) => setColor(e.target.value)}
              />
            </div>
          </div>

          {/* Receipt Custom Messages */}
          <div>
            <label className="block text-xs font-semibold text-slate-400 uppercase tracking-wider mb-1.5">Return/Terms Policy Message</label>
            <textarea
              rows="2"
              className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl py-2 px-4 text-xs focus:outline-none focus:ring-2 focus:ring-purple-500"
              placeholder="e.g. Terms: Goods sold are non-refundable but exchangeable within 7 days."
              value={receiptMessage}
              onChange={(e) => setReceiptMessage(e.target.value)}
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-400 uppercase tracking-wider mb-1.5">Footer Greeting</label>
            <input
              type="text"
              className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl py-2 px-4 text-xs focus:outline-none focus:ring-2 focus:ring-purple-500"
              placeholder="e.g. THANK YOU FOR SHOPPING WITH US!"
              value={footerText}
              onChange={(e) => setFooterText(e.target.value)}
            />
          </div>

          {/* Social Links */}
          <div className="space-y-2">
            <label className="block text-xs font-semibold text-slate-400 uppercase tracking-wider mb-1 flex items-center gap-1">
              <Link className="w-3.5 h-3.5" /> Social Media Links
            </label>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <span className="text-[10px] text-slate-400 block mb-0.5">Facebook Page</span>
                <input
                  type="text"
                  className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg py-1.5 px-3 text-xs focus:outline-none"
                  placeholder="acmeretail"
                  value={facebook}
                  onChange={(e) => setFacebook(e.target.value)}
                />
              </div>
              <div>
                <span className="text-[10px] text-slate-400 block mb-0.5">Instagram Handle</span>
                <input
                  type="text"
                  className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg py-1.5 px-3 text-xs focus:outline-none"
                  placeholder="@acmeretail"
                  value={instagram}
                  onChange={(e) => setInstagram(e.target.value)}
                />
              </div>
            </div>
          </div>

        </div>

        <button
          type="submit"
          disabled={saving}
          className="w-full bg-purple-600 hover:bg-purple-700 text-white rounded-xl py-2.5 font-bold text-sm shadow-md transition-all cursor-pointer"
        >
          {saving ? "Saving Changes..." : "Save Template Settings"}
        </button>
      </form>

      {/* Live Preview Display (Right) */}
      <div className="w-96 shrink-0 bg-slate-100 dark:bg-slate-900/60 p-6 rounded-3xl border border-slate-200 dark:border-slate-800 flex flex-col items-center">
        <h4 className="text-xs font-bold text-slate-400 uppercase tracking-wider mb-4 flex items-center gap-1.5">
          Live Template Preview
        </h4>

        {/* Paper Container */}
        <div className="bg-white dark:bg-slate-850 p-6 rounded-2xl shadow-xl w-full border border-slate-200 dark:border-slate-800 max-h-[60vh] overflow-y-auto font-mono">
          <ReceiptPreview 
            txnId="TXN-SAMPLE-98765"
            customer={{ name: "John Doe", phone: "0917-123-4567", table: "Table 4" }}
            cartItems={mockItems}
            totals={mockTotals}
            paymentMethod="card"
            amountTendered={2000}
            change={376}
            template={{
              receiptName,
              color,
              footerText,
              receiptMessage,
              socialLinks: { facebook, instagram },
              type,
              taxMode,
              documentType
            }}
          />
        </div>
      </div>

    </div>
  );
};
export default TemplateBuilder;
