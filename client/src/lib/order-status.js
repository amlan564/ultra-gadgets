// ক্রেতার কাছে অর্ডারের অবস্থার নাম: My Orders আর অর্ডারের পাতা দুই জায়গায় একই নাম দেখায়।
// server-এ admin যে নাম রাখে (Pending, In Process …) সেটা ক্রেতার ভাষায় বদলায়

// অর্ডারের ধাপ, ক্রমানুসারে
export const ORDER_STEPS = [
  { status: "Pending", label: "Order Placed" },
  { status: "In Process", label: "Confirmed" },
  { status: "In Shipping", label: "Shipped" },
  { status: "Delivered", label: "Delivered" },
];

const LABELS = {
  Pending: "Order Placed",
  "In Process": "Confirmed",
  "In Shipping": "Shipped",
  Delivered: "Delivered",
  Rejected: "Rejected",
  Cancelled: "Cancelled",
};

export const getOrderStatusLabel = (status) => LABELS[status] || status;

export const getOrderStatusStyle = (status) => {
  switch (status) {
    case "Pending":
      return "bg-yellow-100 text-yellow-800";
    case "In Process":
      return "bg-blue-100 text-blue-800";
    case "In Shipping":
      return "bg-purple-100 text-purple-800";
    case "Delivered":
      return "bg-[#d1ede4] text-[#00684a]";
    case "Rejected":
    case "Cancelled":
      return "bg-red-100 text-red-800";
    default:
      return "bg-gray-100 text-gray-800";
  }
};

// যেমন "23 Dec 2026"
export const formatOrderDate = (value) =>
  value
    ? new Date(value).toLocaleDateString("en-GB", {
        day: "numeric",
        month: "short",
        year: "numeric",
      })
    : "";
