/**
 * "Recently Viewed": ক্রেতা কোন product দেখেছে, তার id browser-এ (localStorage) জমা থাকে।
 * শুধু id রাখা হয়; দাম আর stock প্রতিবার server থেকে নতুন আনা হয়, তাই পুরনো দাম দেখায় না।
 */

const STORAGE_KEY = "recentlyViewed";
export const MAX_RECENTLY_VIEWED = 12;

export const getRecentlyViewedIds = () => {
  try {
    const ids = JSON.parse(localStorage.getItem(STORAGE_KEY) || "[]");
    return Array.isArray(ids) ? ids.filter((id) => typeof id === "string") : [];
  } catch {
    return [];
  }
};

export const saveRecentlyViewedIds = (ids) => {
  try {
    localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify(ids.slice(0, MAX_RECENTLY_VIEWED)),
    );
  } catch {
    // private mode বা জায়গা না থাকলে চুপচাপ বাদ
  }
};

// product page খুললে: এই product-টা তালিকার শুরুতে (আগে থাকলে সরিয়ে এনে)
export const addRecentlyViewed = (productId) => {
  if (!productId) return;
  saveRecentlyViewedIds([
    productId,
    ...getRecentlyViewedIds().filter((id) => id !== productId),
  ]);
};

export const clearRecentlyViewed = () => saveRecentlyViewedIds([]);
