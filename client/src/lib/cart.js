import { getPricing, LOW_STOCK_LIMIT } from "@/lib/product";

/**
 * একটা cart item-এর দাম, ছাড় আর stock-এর হিসাব।
 * cart page আর checkout page দুটোই এটা ব্যবহার করে, তাই দুই জায়গায় একই নিয়ম।
 */
export const getCartItemInfo = (item) => {
  const { price, finalPrice, hasDiscount } = getPricing(item);
  const quantity = Number(item?.quantity) || 0;
  const stock = typeof item?.totalStock === "number" ? item.totalStock : null;

  // cart-এ রাখার পরে stock শেষ হয়ে গেলে বা কমে গেলে ক্রেতাকে জানাতে হবে
  let issue = null;
  if (stock !== null && stock <= 0) {
    issue = "Out of stock. Please remove it to continue.";
  } else if (stock !== null && quantity > stock) {
    issue = `Only ${stock} available. Please reduce the quantity.`;
  }

  return {
    price,
    finalPrice,
    hasDiscount,
    quantity,
    lineTotal: finalPrice * quantity,
    // একটার দামে কত ছাড়, আর পুরো লাইনে কত বাঁচল
    unitSaving: hasDiscount ? price - finalPrice : 0,
    lineSaving: hasDiscount ? (price - finalPrice) * quantity : 0,
    issue,
    lowStock: !issue && stock !== null && stock > 0 && stock <= LOW_STOCK_LIMIT,
    stock,
    maxReached: stock !== null && quantity >= stock,
    productUrl: `/shop/product/${item?.productId}`,
  };
};

// পুরো cart-এর যোগফল
export const getCartTotals = (items = []) => {
  const infos = items.map(getCartItemInfo);
  return {
    infos,
    subtotal: infos.reduce((sum, info) => sum + info.lineTotal, 0),
    totalSaving: infos.reduce((sum, info) => sum + info.lineSaving, 0),
    totalQuantity: infos.reduce((sum, info) => sum + info.quantity, 0),
    hasIssues: infos.some((info) => info.issue),
  };
};
