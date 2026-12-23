import { useEffect, useState } from "react";
import axios from "axios";

// home-এর slider-এর banner: admin panel থেকে আসে (database)।
// শেষবার পাওয়া তালিকা মনে রাখে, যাতে page খুললেই banner দেখায়

const STORAGE_KEY = "banners";

// একদম প্রথমবার (মনে রাখা কিছু না থাকলে) দেখানোর জন্য, database-এর শুরুর ৩টার মতোই
const DEFAULTS = [
  {
    _id: "laptop",
    eyebrow: "New Season Sale",
    titleLight: "Premium",
    titleBold: "Laptops",
    description: "Top brands, latest processors, unbeatable prices.",
    discount: "25%",
    image: "/banners/laptop.png",
    theme: "purple",
    imageLeft: false,
    category: "laptop",
  },
  {
    _id: "headphone",
    eyebrow: "Just Arrived",
    titleLight: "Pure Sound",
    titleBold: "Headphones",
    description: "Immersive audio with all-day comfort.",
    discount: "15%",
    image: "/banners/headphone.png",
    theme: "blue",
    imageLeft: true,
    category: "headphone",
  },
  {
    _id: "camera",
    eyebrow: "Limited Time Deal",
    titleLight: "Capture",
    titleBold: "Every Moment",
    description: "Professional DSLR cameras for every creator.",
    discount: "20%",
    image: "/banners/camera.png",
    theme: "green",
    imageLeft: false,
    category: "camera",
  },
];

const readSaved = () => {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY));
    if (Array.isArray(saved)) return saved;
  } catch {
    // ignore
  }
  return DEFAULTS;
};

const useBanners = () => {
  const [banners, setBanners] = useState(readSaved);

  useEffect(() => {
    let alive = true;
    axios
      .get(`${import.meta.env.VITE_API_URL}/api/shop/banners/get`)
      .then((res) => {
        if (!alive || !res.data?.success || !Array.isArray(res.data.data))
          return;
        setBanners(res.data.data);
        try {
          localStorage.setItem(STORAGE_KEY, JSON.stringify(res.data.data));
        } catch {
          // ignore
        }
      })
      .catch(() => {
        // না পেলে শেষ জানা তালিকাই থাকে
      });
    return () => {
      alive = false;
    };
  }, []);

  return banners;
};

export default useBanners;
