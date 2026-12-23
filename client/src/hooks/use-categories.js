import { useEffect, useState } from "react";
import axios from "axios";
import laptopImg from "@/assets/laptop.png";
import monitorImg from "@/assets/monitor.png";
import phoneImg from "@/assets/phone.png";
import cameraImg from "@/assets/camera.png";
import headphoneImg from "@/assets/headphone.png";

// দোকানের category: admin panel থেকে আসে (header, home, filter, admin-এর product form সবাই এটা ব্যবহার করে)।
// প্রতিটা: { id: "laptop", label: "Laptop", image }

// আগের ৫টা category-র নিজের ছবি (admin ছবি না দিলে এটা দেখায়)
const BUILT_IN_IMAGES = {
  laptop: laptopImg,
  monitor: monitorImg,
  phone: phoneImg,
  camera: cameraImg,
  headphone: headphoneImg,
};

const DEFAULTS = [
  { slug: "laptop", name: "Laptop" },
  { slug: "monitor", name: "Monitor" },
  { slug: "phone", name: "Phone" },
  { slug: "camera", name: "Camera" },
  { slug: "headphone", name: "Headphone" },
];

const STORAGE_KEY = "categories";

const toItems = (list) =>
  (Array.isArray(list) ? list : [])
    .filter((c) => c && typeof c.slug === "string" && c.slug)
    .map((c) => ({
      id: c.slug,
      label: c.name || c.slug,
      image: c.image || BUILT_IN_IMAGES[c.slug] || "",
    }));

// page খুললেই menu দেখাতে শেষবার পাওয়া তালিকা (প্রথমবার আগের ৫টা)
const readSaved = () => {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY));
    if (Array.isArray(saved) && saved.length) return toItems(saved);
  } catch {
    // ignore
  }
  return toItems(DEFAULTS);
};

let current = readSaved();
let request = null;
const listeners = new Set();

const publish = (list) => {
  current = toItems(list);
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(list));
  } catch {
    // ignore
  }
  listeners.forEach((listener) => listener(current));
};

/** server থেকে নতুন তালিকা আনে (একসাথে অনেকে চাইলেও একবারই যায়) */
export const refreshCategories = () => {
  if (!request) {
    request = axios
      .get(`${import.meta.env.VITE_API_URL}/api/shop/categories/get`, {
        // admin বদলানোর পরে browser-এর পুরোনো copy না নিয়ে নতুনটা আনে
        params: { t: Date.now() },
      })
      .then((res) => {
        if (res.data?.success) publish(res.data.data);
      })
      .catch(() => {
        // না পেলে শেষ জানা তালিকাই থাকে
      })
      .finally(() => {
        request = null;
      });
  }
  return request;
};

let fetchedOnce = false;

const useCategories = () => {
  const [list, setList] = useState(current);
  useEffect(() => {
    listeners.add(setList);
    setList(current);
    if (!fetchedOnce) {
      fetchedOnce = true;
      refreshCategories();
    }
    return () => listeners.delete(setList);
  }, []);
  return list;
};

/** slug → নাম ("pc-components" → "PC Components"); না পেলে যা আছে তাই */
export const useCategoryLabel = () => {
  const list = useCategories();
  return (value) => {
    const id = String(value || "").toLowerCase();
    return list.find((c) => c.id === id)?.label || value || "";
  };
};

export default useCategories;

/** আগের ৫টা category-র নিজের ছবি (admin ছবি না দিলে) */
export const builtInCategoryImage = (slug) => BUILT_IN_IMAGES[slug] || "";
