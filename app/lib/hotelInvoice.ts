import { type SelectedAddOnRecord } from "./hotelPricing";

export interface InvoiceBookingData {
  id: string;
  hotelName: string;
  roomName: string;
  customerName: string;
  customerEmail: string;
  customerPhone?: string;
  checkIn: string;
  checkOut: string;
  arrivalTime?: string;
  departureTime?: string;
  guests: number;
  status: string;
  stayStatus?: string;
  transactionId?: string;
  totalPriceBase: number;
  roomSubtotalBase?: number;
  discountsTotalBase?: number;
  selectedAddOns?: SelectedAddOnRecord[];
  addOnsTotalBase?: number;
  promoCode?: string;
  promoDiscountBase?: number;
}

export interface InvoiceHotelMeta {
  hotelName: string;
  city?: string;
  phone?: string;
  email?: string;
  gstNumber?: string;
  upiId?: string;
}

function esc(value: unknown): string {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

/**
 * Opens a clean print-ready booking receipt / invoice window so front-desk staff
 * can print or Save as PDF with zero external PDF dependencies.
 */
export function printBookingInvoice(
  booking: InvoiceBookingData,
  hotel: InvoiceHotelMeta,
  symbol: string,
  convert: (base: number) => number
): boolean {
  if (typeof window === "undefined") return false;
  const win = window.open("", "_blank", "width=820,height=920");
  if (!win) return false;

  const fmt = (base: number) =>
    `${esc(symbol)}${convert(base).toLocaleString(undefined, { maximumFractionDigits: 0 })}`;

  const addOnsRows = Array.isArray(booking.selectedAddOns)
    ? booking.selectedAddOns
        .map(
          (a) =>
            `<tr>
              <td>${esc(a.name)} <span style="color:#6b7280;font-size:11px;">(${esc(
                a.pricingType.replace("_", " ")
              )})</span></td>
              <td style="text-align:right;font-family:monospace;">${fmt(a.totalPriceBase)}</td>
            </tr>`
        )
        .join("")
    : "";

  const roomBase =
    typeof booking.roomSubtotalBase === "number"
      ? booking.roomSubtotalBase
      : Math.max(
          0,
          booking.totalPriceBase -
            (booking.addOnsTotalBase || 0) +
            (booking.discountsTotalBase || 0) +
            (booking.promoDiscountBase || 0)
        );

  const invoiceNo = `AERO-${booking.id.slice(0, 8).toUpperCase()}`;
  const issuedDate = new Date().toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });

  const html = `<!doctype html>
<html>
<head>
  <meta charset="utf-8" />
  <title>Invoice ${esc(invoiceNo)} - ${esc(hotel.hotelName)}</title>
  <style>
    * { box-sizing: border-box; }
    body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif; color: #111827; margin: 0; padding: 32px; background: #fff; }
    .sheet { max-width: 720px; margin: 0 auto; border: 1px solid #e5e7eb; border-radius: 16px; padding: 32px; }
    .top { display: flex; justify-content: space-between; align-items: flex-start; border-bottom: 2px solid #10b981; padding-bottom: 20px; margin-bottom: 24px; gap: 16px; }
    .brand { font-size: 24px; font-weight: 900; letter-spacing: -0.02em; margin: 0; }
    .badge { display: inline-block; padding: 4px 10px; border-radius: 999px; font-size: 11px; font-weight: 700; text-transform: uppercase; letter-spacing: 0.08em; background: #d1fae5; color: #065f46; }
    .grid { display: grid; grid-template-columns: 1fr 1fr; gap: 20px; margin-bottom: 24px; }
    .box { background: #f9fafb; border: 1px solid #e5e7eb; border-radius: 12px; padding: 14px 16px; }
    .label { font-size: 10px; font-weight: 700; text-transform: uppercase; letter-spacing: 0.12em; color: #6b7280; margin: 0 0 6px; }
    .val { font-size: 14px; font-weight: 700; margin: 2px 0; }
    .sub { font-size: 12px; color: #4b5563; margin: 2px 0; }
    table { width: 100%; border-collapse: collapse; margin-top: 8px; }
    th { text-align: left; font-size: 10px; text-transform: uppercase; letter-spacing: 0.12em; color: #6b7280; padding: 10px 8px; border-bottom: 1px solid #e5e7eb; }
    td { padding: 12px 8px; border-bottom: 1px solid #f3f4f6; font-size: 13px; }
    .total-row td { font-size: 16px; font-weight: 900; border-top: 2px solid #111827; border-bottom: none; padding-top: 14px; }
    .footer { margin-top: 28px; padding-top: 16px; border-top: 1px dashed #d1d5db; display: flex; justify-content: space-between; font-size: 11px; color: #6b7280; gap: 12px; flex-wrap: wrap; }
    .print-btn { display: inline-block; margin-bottom: 16px; padding: 10px 18px; border-radius: 999px; border: none; background: #10b981; color: #052e16; font-weight: 800; font-size: 12px; text-transform: uppercase; letter-spacing: 0.08em; cursor: pointer; }
    @media print { .no-print { display: none; } body { padding: 0; } .sheet { border: none; padding: 12px; } }
  </style>
</head>
<body>
  <div class="no-print" style="max-width:720px;margin:0 auto;text-align:right;">
    <button class="print-btn" onclick="window.print()">Print / Save PDF</button>
  </div>
  <div class="sheet">
    <div class="top">
      <div>
        <h1 class="brand">${esc(hotel.hotelName)}</h1>
        ${hotel.city ? `<p class="sub">${esc(hotel.city)}</p>` : ""}
        ${hotel.phone ? `<p class="sub">Phone: ${esc(hotel.phone)}</p>` : ""}
        ${hotel.email ? `<p class="sub">Email: ${esc(hotel.email)}</p>` : ""}
        ${hotel.gstNumber ? `<p class="sub">GSTIN: ${esc(hotel.gstNumber)}</p>` : ""}
      </div>
      <div style="text-align:right;">
        <span class="badge">${esc(booking.stayStatus ? booking.stayStatus.replace("_", " ") : booking.status)}</span>
        <p class="val" style="margin-top:8px;">Invoice #${esc(invoiceNo)}</p>
        <p class="sub">Issued: ${esc(issuedDate)}</p>
        ${booking.transactionId ? `<p class="sub" style="font-family:monospace;">Txn: ${esc(booking.transactionId)}</p>` : ""}
      </div>
    </div>

    <div class="grid">
      <div class="box">
        <p class="label">Guest Details</p>
        <p class="val">${esc(booking.customerName)}</p>
        <p class="sub">${esc(booking.customerEmail)}</p>
        ${booking.customerPhone ? `<p class="sub">${esc(booking.customerPhone)}</p>` : ""}
        <p class="sub">${esc(booking.guests)} Guest${booking.guests === 1 ? "" : "s"}</p>
      </div>
      <div class="box">
        <p class="label">Stay Schedule</p>
        <p class="val">${esc(booking.roomName)}</p>
        <p class="sub">Check-In: ${esc(booking.checkIn)} (${esc(booking.arrivalTime || "14:00")})</p>
        <p class="sub">Check-Out: ${esc(booking.checkOut)} (${esc(booking.departureTime || "11:00")})</p>
      </div>
    </div>

    <table>
      <thead>
        <tr>
          <th>Description</th>
          <th style="text-align:right;">Amount</th>
        </tr>
      </thead>
      <tbody>
        <tr>
          <td>Room Stay — ${esc(booking.roomName)}</td>
          <td style="text-align:right;font-family:monospace;">${fmt(roomBase)}</td>
        </tr>
        ${
          booking.discountsTotalBase && booking.discountsTotalBase > 0
            ? `<tr>
                <td style="color:#059669;">Long-Stay / Group Discount</td>
                <td style="text-align:right;font-family:monospace;color:#059669;">-${fmt(booking.discountsTotalBase)}</td>
              </tr>`
            : ""
        }
        ${addOnsRows}
        ${
          booking.promoDiscountBase && booking.promoDiscountBase > 0
            ? `<tr>
                <td style="color:#059669;">Promo Code (${esc(booking.promoCode || "DEAL")})</td>
                <td style="text-align:right;font-family:monospace;color:#059669;">-${fmt(booking.promoDiscountBase)}</td>
              </tr>`
            : ""
        }
        <tr>
          <td style="color:#6b7280;">AERO Partner Platform Fee</td>
          <td style="text-align:right;font-family:monospace;color:#059669;">0% (Free)</td>
        </tr>
        <tr class="total-row">
          <td>Total Amount</td>
          <td style="text-align:right;font-family:monospace;">${fmt(booking.totalPriceBase)}</td>
        </tr>
      </tbody>
    </table>

    <div class="footer">
      <span>Generated via AERO Partner Portal</span>
      <span>Booking Ref: ${esc(booking.id)}</span>
    </div>
  </div>
</body>
</html>`;

  win.document.open();
  win.document.write(html);
  win.document.close();
  win.focus();
  return true;
}

