import { shopInfoData, SHOP_PHONE } from "@/lib/data";
import { formatPrice } from "@/lib/product";
import { SHIPPING_ZONES } from "@/lib/shipping";
import {
  orderSubtotal,
  PAYMENT_LABELS,
  shortOrderId,
} from "@/lib/admin-orders";

// admin-এর invoice আর packing slip: নতুন window-এ সাজিয়ে browser-এর print খোলে

const SHOP_NAME = "UltraGadgets";
const SHOP_ADDRESS = (shopInfoData[0]?.desc || "").trim();

const escapeHtml = (value) =>
  String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");

const tk = (value) => `Tk ${formatPrice(value)}`;

const formatDate = (value) =>
  value
    ? new Date(value).toLocaleString("en-GB", {
        day: "numeric",
        month: "short",
        year: "numeric",
        hour: "numeric",
        minute: "2-digit",
        hour12: true,
        timeZone: "Asia/Dhaka",
      })
    : "";

const BASE_STYLE = `
  * { box-sizing: border-box; }
  body { font-family: Arial, Helvetica, sans-serif; color: #111; margin: 0; padding: 32px; font-size: 13px; }
  h1 { font-size: 22px; margin: 0; }
  .muted { color: #555; }
  .row { display: flex; justify-content: space-between; gap: 24px; }
  table { width: 100%; border-collapse: collapse; margin-top: 16px; }
  th, td { text-align: left; padding: 8px 6px; border-bottom: 1px solid #ddd; vertical-align: top; }
  th { font-size: 11px; text-transform: uppercase; letter-spacing: .04em; color: #555; }
  .num { text-align: right; white-space: nowrap; }
  .brand { color: #00684a; font-weight: 700; font-size: 20px; }
  @page { margin: 12mm; }
  @media print { body { padding: 0; } }
`;

const openPrintWindow = (title, body, style = "") => {
  const win = window.open("", "_blank", "width=820,height=900");
  if (!win) return false;
  win.document.write(
    `<!DOCTYPE html><html><head><meta charset="utf-8"><title>${escapeHtml(title)}</title><style>${BASE_STYLE}${style}</style></head><body>${body}</body></html>`,
  );
  win.document.close();
  win.focus();
  // load হওয়ার পরে একবারই print (কিছু browser-এ onload আসে না, তাই সময় ধরেও)
  let printed = false;
  const print = () => {
    if (printed || win.closed) return;
    printed = true;
    win.print();
  };
  win.onload = print;
  setTimeout(print, 600);
  return true;
};

const addressLines = (order) => {
  const a = order.addressInfo || {};
  return [a.address, [a.city, a.postalCode].filter(Boolean).join(" ")]
    .filter(Boolean)
    .map(escapeHtml)
    .join("<br>");
};

const amountDue = (order) =>
  order.paymentMethod === "COD" && order.paymentStatus !== "Paid"
    ? order.totalAmount
    : 0;

export const printInvoice = (order) => {
  const items = order.cartItems || [];
  const subtotal = orderSubtotal(order);
  const zone = SHIPPING_ZONES[order.shippingMethod];
  const rows = items
    .map(
      (item) => `<tr>
        <td>${escapeHtml(item.title)}</td>
        <td class="num">${item.quantity}</td>
        <td class="num">${tk(item.price)}</td>
        <td class="num">${tk((Number(item.price) || 0) * item.quantity)}</td>
      </tr>`,
    )
    .join("");
  const totals = [
    ["Subtotal", tk(subtotal)],
    [
      `Delivery${zone ? ` (${escapeHtml(zone.label)})` : ""}`,
      order.shippingCost ? tk(order.shippingCost) : "Free",
    ],
    ...(order.promoDiscount
      ? [
          [
            `Discount${order.promoCode ? ` (${escapeHtml(order.promoCode)})` : ""}`,
            `- ${tk(order.promoDiscount)}`,
          ],
        ]
      : []),
  ]
    .map(
      ([label, value]) =>
        `<tr><td colspan="3" class="num muted">${label}</td><td class="num">${value}</td></tr>`,
    )
    .join("");

  const body = `
    <div class="row">
      <div>
        <div class="brand">${SHOP_NAME}</div>
        <div class="muted">${escapeHtml(SHOP_ADDRESS)}<br>${escapeHtml(SHOP_PHONE)}</div>
      </div>
      <div style="text-align:right">
        <h1>INVOICE</h1>
        <div>${shortOrderId(order._id)}</div>
        <div class="muted">${formatDate(order.orderDate)}</div>
      </div>
    </div>
    <div class="row" style="margin-top:24px">
      <div>
        <div class="muted" style="font-size:11px;text-transform:uppercase">Bill to</div>
        <strong>${escapeHtml(order.addressInfo?.name || order.fullName)}</strong><br>
        ${addressLines(order)}<br>
        ${escapeHtml(order.addressInfo?.phone)}
      </div>
      <div style="text-align:right">
        <div class="muted" style="font-size:11px;text-transform:uppercase">Payment</div>
        ${escapeHtml(PAYMENT_LABELS[order.paymentMethod] || order.paymentMethod)}<br>
        ${escapeHtml(order.paymentStatus)}
      </div>
    </div>
    <table>
      <thead><tr><th>Item</th><th class="num">Qty</th><th class="num">Price</th><th class="num">Amount</th></tr></thead>
      <tbody>${rows}</tbody>
      <tfoot>
        ${totals}
        <tr><td colspan="3" class="num"><strong>Total</strong></td><td class="num"><strong>${tk(order.totalAmount)}</strong></td></tr>
        ${amountDue(order) ? `<tr><td colspan="3" class="num"><strong>Amount due (cash on delivery)</strong></td><td class="num"><strong>${tk(amountDue(order))}</strong></td></tr>` : ""}
      </tfoot>
    </table>
    <p class="muted" style="margin-top:32px">Thank you for shopping with ${SHOP_NAME}.</p>`;
  return openPrintWindow(`Invoice ${shortOrderId(order._id)}`, body);
};

export const printPackingSlip = (order) => {
  const items = order.cartItems || [];
  const due = amountDue(order);
  const body = `
    <div class="slip">
      <div class="row">
        <div class="brand">${SHOP_NAME}</div>
        <div style="text-align:right"><strong>${shortOrderId(order._id)}</strong><br><span class="muted">${formatDate(order.orderDate)}</span></div>
      </div>
      <div class="to">
        <div class="label">Deliver to</div>
        <div class="name">${escapeHtml(order.addressInfo?.name || order.fullName)}</div>
        <div class="phone">${escapeHtml(order.addressInfo?.phone)}</div>
        <div class="address">${addressLines(order)}</div>
      </div>
      <div class="cod ${due ? "" : "paid"}">
        ${due ? `Collect cash: ${tk(due)}` : "PAID – do not collect money"}
      </div>
      ${order.courierName || order.trackingNumber ? `<p><strong>Courier:</strong> ${escapeHtml(order.courierName)} ${order.trackingNumber ? `&nbsp; <strong>Tracking:</strong> ${escapeHtml(order.trackingNumber)}` : ""}</p>` : ""}
      ${order.orderNote ? `<p><strong>Note:</strong> ${escapeHtml(order.orderNote)}</p>` : ""}
      <table>
        <thead><tr><th>Item</th><th class="num">Qty</th></tr></thead>
        <tbody>${items.map((item) => `<tr><td>${escapeHtml(item.title)}</td><td class="num">${item.quantity}</td></tr>`).join("")}</tbody>
      </table>
      <p class="muted" style="margin-top:16px;font-size:11px">From: ${SHOP_NAME}, ${escapeHtml(SHOP_ADDRESS)} · ${escapeHtml(SHOP_PHONE)}</p>
    </div>`;
  const style = `
    .slip { border: 2px dashed #999; padding: 20px; max-width: 520px; }
    .to { margin-top: 16px; padding: 12px; border: 1px solid #111; }
    .label { font-size: 11px; text-transform: uppercase; color: #555; }
    .name { font-size: 20px; font-weight: 700; margin-top: 4px; }
    .phone { font-size: 18px; font-weight: 700; margin-top: 2px; }
    .address { font-size: 15px; margin-top: 6px; line-height: 1.4; }
    .cod { margin-top: 12px; padding: 10px; font-size: 18px; font-weight: 700; text-align: center; border: 2px solid #111; }
    .cod.paid { border-color: #00684a; color: #00684a; }
  `;
  return openPrintWindow(
    `Packing slip ${shortOrderId(order._id)}`,
    body,
    style,
  );
};
