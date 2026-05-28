import React, { useEffect, useState } from "react";
import { useAuth } from "../../contexts/AuthContext";
import { useTenant } from "../../contexts/TenantContext";
import { getReceiptTemplate } from "../../services/db";

export const ReceiptPreview = ({ 
  txnId = "TXN-PREVIEW-12345", 
  customer = null, 
  cartItems = [], 
  totals = { subtotal: 0, discountAmt: 0, serviceCharge: 0, taxAmt: 0, total: 0 }, 
  paymentMethod = "cash", 
  amountTendered = 0, 
  change = 0,
  template: templateProp = null
}) => {
  const { userProfile } = useAuth();
  const { company, currentBranch } = useTenant();
  const [dbTemplate, setDbTemplate] = useState(null);

  useEffect(() => {
    if (templateProp) return;
    if (!userProfile) return;
    const companyId = userProfile.companyId;

    getReceiptTemplate(companyId, "default")
      .then(data => {
        if (data) {
          setDbTemplate(data);
        } else {
          // Standard defaults
          setDbTemplate({
            receiptName: "",
            color: "#c25b26", // burnt orange
            footerText: "Thank you for supporting our business!",
            receiptMessage: "Items purchased are subject to our standard return policies.",
            taxSettings: { vatRate: 12, inclusive: true },
            socialLinks: { facebook: "", instagram: "" },
            type: "thermal",
            taxMode: "vat",
            documentType: "receipt"
          });
        }
      })
      .catch(err => console.error("Error loading receipt template:", err));
  }, [userProfile, templateProp]);

  const template = templateProp || dbTemplate || {
    receiptName: "",
    color: "#c25b26", // burnt orange
    footerText: "Thank you for supporting our business!",
    receiptMessage: "Items purchased are subject to our standard return policies.",
    taxSettings: { vatRate: 12, inclusive: true },
    socialLinks: { facebook: "", instagram: "" },
    type: "thermal",
    taxMode: "vat",
    documentType: "receipt"
  };

  // Formatting date
  const dateStr = new Date().toLocaleString();

  // Generate QR Code URL using free API (qrserver)
  const qrCodeUrl = `https://api.qrserver.com/v1/create-qr-code/?size=100x100&data=https://odyssey-pos.com/receipt/${txnId}`;

  // Custom colors styling from template
  const customColor = template.color || "#000000";

  const isThermal = template.type === "thermal";

  return (
    <div id="printable-receipt" className="w-full text-black text-[12px] leading-snug select-none font-mono bg-white format-thermal" style={{ letterSpacing: '0' }}>
      
      {/* Receipt Header */}
      <div className="text-center pb-1">
        <h3 className="font-black text-sm uppercase text-black" style={{ wordBreak: 'break-word', letterSpacing: '0' }}>{template.receiptName || company?.name || "Company Name"}</h3>
        <div className="text-black">{currentBranch?.name || "Branch Address"}</div>
        <div className="text-black">Tel: {currentBranch?.phone || "N/A"}</div>
        <div className="font-black uppercase text-black mt-1">
          {template.documentType === "invoice" ? "SALES INVOICE" : "OFFICIAL RECEIPT"}
        </div>
      </div>

      <div className="text-center text-black">========================</div>

      {/* Meta Info */}
      <div className="py-1 space-y-0.5 text-left text-black">
        <div>Date: {dateStr}</div>
        <div>Txn: <span className="font-bold">{txnId}</span></div>
        {userProfile && <div>Cashier: {userProfile.name}</div>}
        {customer?.name && <div>Customer: {customer.name}{customer.phone ? ` (${customer.phone})` : ""}</div>}
        {customer?.table && <div>Location: {customer.table}</div>}
      </div>

      <div className="text-center text-black">------------------------</div>

      {/* Cart Items List */}
      <div className="py-1">
        <div className="space-y-1">
          {cartItems.length === 0 ? (
            <div className="text-center text-black py-1">-- No Items --</div>
          ) : (
            cartItems.map(item => (
              <div key={item.cartKey} className="text-left">
                <div className="font-bold text-black" style={{ wordBreak: 'break-word' }}>
                  {item.name}
                </div>
                <div className="flex justify-between text-black">
                  <span>{item.quantity}x @ P{item.price.toFixed(2)}</span>
                  <span className="font-bold">P{(item.price * item.quantity).toFixed(2)}</span>
                </div>
                {item.modifiers && item.modifiers.length > 0 && (
                  <div className="text-black text-[10px]">
                    {item.modifiers.map(m => (
                      <span key={m.name}> [{m.name}: {m.value}]</span>
                    ))}
                  </div>
                )}
              </div>
            ))
          )}
        </div>
      </div>

      <div className="text-center text-black">------------------------</div>

      {/* Calculations */}
      <div className="py-1 space-y-0.5 text-black">
        <div className="flex justify-between">
          <span>Subtotal</span>
          <span>P{totals.subtotal.toFixed(2)}</span>
        </div>

        {totals.discountAmt > 0 && (
          <div className="flex justify-between font-bold">
            <span>Discount</span>
            <span>-P{totals.discountAmt.toFixed(2)}</span>
          </div>
        )}

        {totals.serviceCharge > 0 && (
          <div className="flex justify-between">
            <span>Service Fee</span>
            <span>P{totals.serviceCharge.toFixed(2)}</span>
          </div>
        )}

        {template.taxMode === "non_vat" ? (
          <div className="flex justify-between">
            <span>Non-VAT</span>
            <span>P0.00</span>
          </div>
        ) : (
          <div className="flex justify-between">
            <span>VAT (12%)</span>
            <span>P{totals.taxAmt.toFixed(2)}</span>
          </div>
        )}
      </div>

      <div className="text-center text-black">========================</div>

      {/* Total */}
      <div className="py-1 flex justify-between font-black text-black text-sm">
        <span>TOTAL DUE</span>
        <span>P{totals.total.toFixed(2)}</span>
      </div>

      <div className="text-center text-black">========================</div>

      {/* Payments */}
      <div className="py-1 space-y-0.5 text-left text-black">
        <div>Payment: <span className="font-bold uppercase">{paymentMethod}</span></div>
        <div>Tendered: P{parseFloat(amountTendered || 0).toFixed(2)}</div>
        <div>Change:   P{parseFloat(change || 0).toFixed(2)}</div>
      </div>

      <div className="text-center text-black">------------------------</div>

      {/* Footer Text */}
      <div className="py-2 text-center space-y-1 text-black">
        {template.receiptMessage && (
          <div className="text-[10px]">{template.receiptMessage}</div>
        )}
        
        {/* QR Code */}
        <div className="py-1">
          <img 
            src={qrCodeUrl} 
            alt="QR" 
            className="w-16 h-16 mx-auto bg-white" 
            style={{ border: 'none' }}
          />
          <div className="text-[9px] mt-0.5">Scan for Digital Copy</div>
        </div>

        {template.footerText && (
          <div className="font-bold uppercase text-black" style={{ letterSpacing: '0' }}>
            {template.footerText}
          </div>
        )}
      </div>
    </div>
  );
};
export default ReceiptPreview;
