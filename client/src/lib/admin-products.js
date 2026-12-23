import axios from "axios";
import { authHeaders } from "@/lib/auth-headers";

// admin-এর product সংক্রান্ত সব API ডাক এক জায়গায়
const API = `${import.meta.env.VITE_API_URL}/api/admin/products`;
const json = () => ({ headers: authHeaders() });

export const fetchProducts = () =>
  axios.get(`${API}/get`, json()).then((res) => res.data);
export const addProduct = (body) =>
  axios.post(`${API}/add`, body, json()).then((res) => res.data);
export const updateProduct = (id, body) =>
  axios.put(`${API}/update/${id}`, body, json()).then((res) => res.data);
// table থেকে দ্রুত বদল: { totalStock } / { price, salePrice } / { isHidden }
export const quickUpdateProduct = (id, body) =>
  axios.put(`${API}/quick/${id}`, body, json()).then((res) => res.data);
export const deleteProduct = (id) =>
  axios.delete(`${API}/delete/${id}`, json()).then((res) => res.data);

// ছবি Cloudinary-তে তোলে, url-এর তালিকা ফেরত দেয়
export const uploadProductImages = async (files) => {
  const data = new FormData();
  files.forEach((file) => data.append("my_files", file));
  const res = await axios.post(`${API}/upload-image`, data, json());
  if (!res.data?.success) {
    throw new Error(res.data?.message || "Image upload failed");
  }
  return res.data.urls || [];
};

// এর সমান বা কম হলে "Low stock" (dashboard-এর সাথে একই)
export const LOW_STOCK_LIMIT = 5;

export const stockState = (product) => {
  const stock = Number(product?.totalStock) || 0;
  if (stock <= 0) return "out";
  if (stock <= LOW_STOCK_LIMIT) return "low";
  return "in";
};
