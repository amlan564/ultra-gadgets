import axios from "axios";
import { authHeaders } from "@/lib/auth-headers";

// admin-এর অর্ডার সংক্রান্ত সব API ডাক এক জায়গায়
const API = `${import.meta.env.VITE_API_URL}/api/admin/orders`;
const CHANGED_EVENT = "admin-orders-changed";

const get = (path, params) =>
  axios
    .get(`${API}${path}`, { headers: authHeaders(), params })
    .then((res) => res.data);

const put = (path, body) =>
  axios.put(`${API}${path}`, body, { headers: authHeaders() }).then((res) => {
    // sidebar-এর সংখ্যা, তালিকা ইত্যাদি নতুন করে আনার জন্য
    window.dispatchEvent(new Event(CHANGED_EVENT));
    return res.data;
  });

// tab/খোঁজা/তারিখ থেকে শুধু ভরা ঘরগুলো
const cleanParams = (params = {}) =>
  Object.fromEntries(
    Object.entries(params).filter(
      ([, value]) => value !== "" && value !== undefined && value !== null,
    ),
  );

export const fetchOrders = (params) => get("/get", cleanParams(params));
export const fetchOrder = (id) => get(`/details/${id}`);
export const fetchCustomerHistory = (id) => get(`/customer-history/${id}`);

export const setOrderStatus = (id, body) => put(`/update/${id}`, body);
export const saveCourier = (id, body) => put(`/courier/${id}`, body);
export const saveAdminNote = (id, adminNote) =>
  put(`/note/${id}`, { adminNote });

/** filter অনুযায়ী অর্ডারগুলো CSV file হিসেবে নামায় */
export const downloadOrdersCsv = async (params) => {
  const res = await axios.get(`${API}/export`, {
    headers: authHeaders(),
    params: cleanParams(params),
    responseType: "blob",
  });
  const url = URL.createObjectURL(res.data);
  const link = document.createElement("a");
  const stamp = new Date().toLocaleDateString("en-CA", {
    timeZone: "Asia/Dhaka",
  });
  link.href = url;
  link.download = `orders-${stamp}.csv`;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
};

/** অর্ডার বদলালে কিছু করতে (যেমন sidebar-এর সংখ্যা) */
export const onOrdersChanged = (handler) => {
  window.addEventListener(CHANGED_EVENT, handler);
  return () => window.removeEventListener(CHANGED_EVENT, handler);
};

// পরের ধাপ: কোন অবস্থা থেকে কোন বোতাম
export const NEXT_STEP = {
  Pending: { status: "In Process", label: "Confirm order", short: "Confirm" },
  "In Process": {
    status: "In Shipping",
    label: "Mark as shipped",
    short: "Ship",
  },
  "In Shipping": {
    status: "Delivered",
    label: "Mark as delivered",
    short: "Delivered",
  },
};

export const PAYMENT_LABELS = { COD: "Cash on Delivery", Stripe: "Card" };

// courier-এর নামের suggestion
export const COURIERS = [
  "Pathao",
  "Steadfast",
  "RedX",
  "Paperfly",
  "Sundarban",
  "eCourier",
];

// অর্ডারের জিনিসের দাম যোগ (delivery আর ছাড়ের আগে)
export const orderSubtotal = (order) =>
  (order?.cartItems || []).reduce(
    (sum, item) => sum + (Number(item.price) || 0) * (item.quantity || 0),
    0,
  );

// "#6729C72A"
export const shortOrderId = (id) =>
  `#${String(id || "")
    .slice(-8)
    .toUpperCase()}`;
