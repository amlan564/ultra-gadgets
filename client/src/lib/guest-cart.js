import axios from "axios";

// login ছাড়া cart: browser-এ (localStorage) শুধু productId আর পরিমাণ জমা থাকে।
// tab বন্ধ করলেও থাকে; দাম, ছবি, stock প্রতিবার server থেকে টাটকা আসে।
// login করলে account-এর cart-এ মিশে যায় আর এখান থেকে মুছে যায়
export const GUEST_CART_KEY = "guestCart";

const API = `${import.meta.env.VITE_API_URL}/api/shop/cart`;

export const readGuestCart = () => {
  try {
    const items = JSON.parse(localStorage.getItem(GUEST_CART_KEY) || "[]");
    return Array.isArray(items)
      ? items.filter((i) => i?.productId && Number(i.quantity) > 0)
      : [];
  } catch {
    return [];
  }
};

export const writeGuestCart = (items) => {
  try {
    if (items.length) {
      localStorage.setItem(GUEST_CART_KEY, JSON.stringify(items));
    } else {
      localStorage.removeItem(GUEST_CART_KEY);
    }
  } catch {
    // private mode-এ storage না থাকলে cart শুধু এই পাতায় থাকে
  }
};

const save = (items) => {
  const clean = items
    .filter((i) => i.quantity > 0)
    .map(({ productId, quantity }) => ({
      productId: String(productId),
      quantity,
    }));
  writeGuestCart(clean);
  return clean;
};

export const addToGuestCart = (productId, quantity) => {
  const items = readGuestCart();
  const line = items.find((i) => i.productId === String(productId));
  if (line) line.quantity += quantity;
  else items.push({ productId: String(productId), quantity });
  return save(items);
};

export const setGuestCartQuantity = (productId, quantity) =>
  save(
    readGuestCart().map((i) =>
      i.productId === String(productId) ? { ...i, quantity } : i,
    ),
  );

export const removeFromGuestCart = (productId) =>
  save(readGuestCart().filter((i) => i.productId !== String(productId)));

// cart page যে আকারে চায় (ছবি, দাম, stock সহ)। মুছে যাওয়া product browser থেকেও বাদ দেয়
export const previewGuestCart = async (items = readGuestCart()) => {
  if (!items.length) return { success: true, data: { items: [] } };
  const response = await axios.post(`${API}/preview`, { items });
  const data = response?.data?.data || { items: [] };
  const kept = new Set(data.items.map((i) => String(i.productId)));
  if (kept.size < items.length) {
    save(readGuestCart().filter((i) => kept.has(i.productId)));
  }
  return { success: true, data };
};

// login-এর পরে browser-এর cart account-এ মেশায়। আগে browser থেকে মুছে নেয়,
// তাই দুটো tab একসাথে login করলেও পরিমাণ দুবার যোগ হয় না; ব্যর্থ হলে ফেরত রাখে
export const mergeGuestCart = async (token) => {
  const items = readGuestCart();
  if (!items.length || !token) return;
  writeGuestCart([]);
  try {
    await axios.post(
      `${API}/merge`,
      { items },
      { headers: { Authorization: `Bearer ${token}` } },
    );
  } catch {
    // পরের বার (সাইটে এলেই check-auth) আবার চেষ্টা হবে
    // মাঝখানে নতুন কিছু যোগ হয়ে থাকলে সেটাও থাকে
    items.forEach((i) => addToGuestCart(i.productId, i.quantity));
  }
};
