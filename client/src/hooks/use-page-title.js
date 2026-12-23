import { useEffect } from "react";

export const SITE_NAME = "UltraGadgets";

/**
 * browser tab-এর নাম, যেমন "Shopping Cart | UltraGadgets"।
 * title খালি থাকলে (যেমন তথ্য আসার আগে) কিছু বদলায় না; page ছাড়লে আগের নাম ফিরে আসে।
 * full: true দিলে পুরো লেখাটাই নাম (home-এর মতো); suffix দিয়ে শেষের অংশ বদলানো যায় (admin)।
 */
const usePageTitle = (title, { full = false, suffix = SITE_NAME } = {}) => {
  const text = title ? (full ? title : `${title} | ${suffix}`) : "";
  useEffect(() => {
    if (!text) return;
    const previousTitle = document.title;
    document.title = text;
    return () => {
      document.title = previousTitle;
    };
  }, [text]);
};

export default usePageTitle;
