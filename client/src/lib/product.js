/**
 * Product-এর দাম আর stock দেখানোর নিয়ম।
 * listing-এর card আর product page দুটোই এটা ব্যবহার করে, তাই দুই জায়গায় একই জিনিস দেখায়।
 */

// 68500 → "68,500"
export const formatPrice = (value) =>
  Number(value || 0).toLocaleString("en-IN", { maximumFractionDigits: 0 });

// stock এর চেয়ে কম বা সমান হলে তবেই "Only X left" দেখায়;
// সব product-এ দেখালে ক্রেতা আর খেয়াল করে না
export const LOW_STOCK_LIMIT = 3;

// ক্রেতা যে দাম দেয় আর ছাড়ের হিসাব
export const getPricing = (product) => {
  const price = Number(product?.price) || 0;
  const sale = Number(product?.salePrice) || 0;
  // ছাড়ের দাম আসল দামের চেয়ে কম হলে তবেই সেটা ছাড়
  const hasDiscount = sale > 0 && sale < price;
  const finalPrice = sale > 0 ? sale : price;
  return { price, finalPrice, hasDiscount, saved: price - sale };
};
