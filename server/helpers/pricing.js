/**
 * অর্ডারের দামের নিয়ম — server এখান থেকে হিসাব করে, browser-এর পাঠানো দাম বিশ্বাস করে না।
 * checkout page-এ (client/src/lib/shipping.js) একই delivery খরচ দেখানো হয়;
 * এখানে কিছু বদলালে সেখানেও বদলাতে হবে, নইলে page-এ এক দাম আর অর্ডারে আরেক দাম আসবে।
 */

// delivery খরচ (Tk): ঠিকানার শহর ঢাকা হলে ভেতরে, নইলে বাইরে
const SHIPPING_COSTS = {
  inside_dhaka: 60,
  outside_dhaka: 120,
};

// এর বেশি (বা সমান) দামের জিনিস কিনলে delivery free (Tk, promo-র আগের subtotal)
const FREE_SHIPPING_MIN = 50000;

// এর বেশি মোট টাকার অর্ডারে Cash on Delivery চলে না, card-এ দিতে হয় (ভুয়া/ফেরত বড় অর্ডারের ঝুঁকি)
const COD_MAX_AMOUNT = 100000;

// zone আর subtotal থেকে আসল delivery খরচ
const getShippingCost = (zone, subtotal) =>
  subtotal >= FREE_SHIPPING_MIN ? 0 : SHIPPING_COSTS[zone];

// ঠিকানার শহর থেকে delivery zone (ক্রেতা নিজে বাছতে পারে না, তাই কম খরচে বাইরে পাঠানো যায় না)
const getShippingZone = (city) => {
  const name = String(city || "")
    .trim()
    .toLowerCase();
  return /dhaka|ঢাকা/.test(name) ? "inside_dhaka" : "outside_dhaka";
};

// promo code-গুলো এখন database-এ (admin panel → Promo Codes); যাচাই helpers/promo.js-এ

// ক্রেতা যে দাম দেয়: ছাড় আসল দামের চেয়ে কম হলে তবেই sale price
const getFinalPrice = (product) => {
  const price = Number(product?.price) || 0;
  const sale = Number(product?.salePrice) || 0;
  return sale > 0 && sale < price ? sale : price;
};

module.exports = {
  SHIPPING_COSTS,
  FREE_SHIPPING_MIN,
  COD_MAX_AMOUNT,
  getShippingCost,
  getFinalPrice,
  getShippingZone,
};
