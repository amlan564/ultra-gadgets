const Promo = require("../models/Promo");
const Order = require("../models/Order");
const { VISIBLE_ORDER_FILTER } = require("./stripe-orders");

// ক্রেতার লেখা code → database-এর রূপ (" save500 " → "SAVE500")
const normalizePromoCode = (code) =>
  String(code || "")
    .trim()
    .toUpperCase();

// এখন যেগুলো চলে: চালু, শুরু হয়ে গেছে, আর মেয়াদ নেই বা এখনো শেষ হয়নি
const activePromoFilter = () => {
  const now = new Date();
  return {
    isActive: true,
    $and: [
      { $or: [{ startsAt: null }, { startsAt: { $lte: now } }] },
      { $or: [{ expiresAt: null }, { expiresAt: { $gt: now } }] },
    ],
  };
};

// code ঠিক আর চালু থাকলে promo, নইলে null
const findValidPromo = async (code) => {
  const clean = normalizePromoCode(code);
  if (!clean) return null;
  return Promo.findOne({ code: clean, ...activePromoFilter() }).lean();
};

// এখন অন্তত একটা promo চালু আছে কিনা (checkout-এ promo অংশ দেখাবে কিনা)
const hasActivePromo = async () =>
  Boolean(await Promo.exists(activePromoFilter()));

// "ব্যবহার হয়েছে" ধরা হয়: বাতিল/Rejected আর টাকা না দেওয়া card অর্ডার বাদে
// (অর্ডার বাতিল হলে code আবার ব্যবহার করা যায়)
const USED_ORDER_FILTER = {
  ...VISIBLE_ORDER_FILTER,
  orderStatus: { $nin: ["Cancelled", "Rejected"] },
};

const tk = (value) => `Tk ${Number(value).toLocaleString("en-IN")}`;

const limitOf = (value) => (Number(value) > 0 ? Number(value) : null);

/**
 * cart-এ promo চলে কিনা আর কত টাকা ছাড়, server-এর হিসাবে।
 * items: [{ price, quantity, category, brand }] (database-এর দাম)
 * shippingCost: জানা থাকলে free delivery-র ছাড় টাকায় আসে; না জানলে (checkout-এ Apply) 0
 * ফেরত: { error } অথবা { discount, freeShipping }
 */
const evaluatePromo = async ({ promo, userId, items, shippingCost = 0 }) => {
  const subtotal = items.reduce((sum, i) => sum + i.price * i.quantity, 0);

  const minSpend = Number(promo.minSpend) || 0;
  if (minSpend > 0 && subtotal < minSpend) {
    return {
      error: `This code needs a minimum order of ${tk(minSpend)}. Add ${tk(minSpend - subtotal)} more to use it.`,
    };
  }

  // নির্দিষ্ট category/brand-এ সীমিত হলে শুধু সেই জিনিসগুলোর দামে ছাড়
  const categories = (promo.categories || []).map((c) => c.toLowerCase());
  const brands = (promo.brands || []).map((b) => b.toLowerCase());
  const eligible = items.filter(
    (item) =>
      (!categories.length ||
        categories.includes(String(item.category || "").toLowerCase())) &&
      (!brands.length ||
        brands.includes(String(item.brand || "").toLowerCase())),
  );
  if (!eligible.length) {
    return { error: "This code doesn't apply to the items in your cart." };
  }
  const eligibleSubtotal = eligible.reduce(
    (sum, i) => sum + i.price * i.quantity,
    0,
  );

  const usageLimit = limitOf(promo.usageLimit);
  const perUserLimit = limitOf(promo.perUserLimit);
  const usedFilter = { promoCode: promo.code, ...USED_ORDER_FILTER };
  const [totalUsed, userUsed, userOrders] = await Promise.all([
    usageLimit ? Order.countDocuments(usedFilter) : 0,
    perUserLimit && userId
      ? Order.countDocuments({ ...usedFilter, userId: String(userId) })
      : 0,
    promo.firstOrderOnly && userId
      ? Order.countDocuments({ ...USED_ORDER_FILTER, userId: String(userId) })
      : 0,
  ]);
  if (usageLimit && totalUsed >= usageLimit) {
    return { error: "This code has reached its usage limit." };
  }
  if (perUserLimit && userUsed >= perUserLimit) {
    return {
      error:
        perUserLimit === 1
          ? "You have already used this code."
          : `You can use this code ${perUserLimit} times, and you have already used it.`,
    };
  }
  if (promo.firstOrderOnly && userOrders > 0) {
    return { error: "This code is only for your first order." };
  }

  if (promo.type === "freeShipping") {
    return {
      discount: Math.max(0, Number(shippingCost) || 0),
      freeShipping: true,
    };
  }

  let discount =
    promo.type === "percent"
      ? Math.floor((eligibleSubtotal * (Number(promo.discount) || 0)) / 100)
      : Number(promo.discount) || 0;
  const maxDiscount = limitOf(promo.maxDiscount);
  if (promo.type === "percent" && maxDiscount) {
    discount = Math.min(discount, maxDiscount);
  }
  // ছাড় কখনো যে জিনিসে চলে তার দামের বেশি না
  return {
    discount: Math.min(discount, eligibleSubtotal),
    freeShipping: false,
  };
};

module.exports = {
  normalizePromoCode,
  findValidPromo,
  hasActivePromo,
  evaluatePromo,
  USED_ORDER_FILTER,
};
