/**
 * Delivery খরচ আর সময়: ঠিকানার শহর ঢাকা হলে ভেতরে, নইলে বাইরে।
 * আসল খরচ server হিসাব করে (server/helpers/pricing.js); দুটো সবসময় মিলিয়ে রাখতে হবে।
 */
export const SHIPPING_ZONES = {
  inside_dhaka: {
    id: "inside_dhaka",
    label: "Inside Dhaka",
    price: 60,
    minDays: 1,
    maxDays: 2,
  },
  outside_dhaka: {
    id: "outside_dhaka",
    label: "Outside Dhaka",
    price: 120,
    minDays: 3,
    maxDays: 5,
  },
};

// এর বেশি (বা সমান) দামের জিনিস কিনলে delivery free (Tk, promo-র আগের subtotal; server-এর একই সীমা)
export const FREE_SHIPPING_MIN = 50000;

// এর বেশি মোট টাকার অর্ডারে Cash on Delivery চলে না (server-এর একই সীমা: COD_MAX_AMOUNT)
export const COD_MAX_AMOUNT = 100000;

// zone আর subtotal থেকে আসল delivery খরচ
export const getShippingCost = (zone, subtotal) =>
  !zone ? 0 : subtotal >= FREE_SHIPPING_MIN ? 0 : zone.price;

// ঠিকানার শহর থেকে zone (server-এর একই নিয়ম)
export const getShippingZone = (city) =>
  /dhaka|ঢাকা/.test(
    String(city || "")
      .trim()
      .toLowerCase(),
  )
    ? SHIPPING_ZONES.inside_dhaka
    : SHIPPING_ZONES.outside_dhaka;
