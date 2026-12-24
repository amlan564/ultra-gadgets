import { useEffect, useState } from "react";
import axios from "axios";
import ShoppingProductTile from "@/pages/shopping-view/product-tile";
import useAddToCart from "@/hooks/use-add-to-cart";
import {
  clearRecentlyViewed,
  getRecentlyViewedIds,
  saveRecentlyViewedIds,
} from "@/lib/recently-viewed";

/**
 * Home page-এর "Recently Viewed": ক্রেতা আগে যে product-গুলো দেখেছিল (শেষে দেখা আগে)।
 * product page খুললে id জমা হয় (addRecentlyViewed)। প্রথমবার আসা ক্রেতার জন্য অংশটা লুকানো।
 */
const RecentlyViewed = ({ background = "white" }) => {
  const [items, setItems] = useState([]);
  const handleAddToCart = useAddToCart();

  useEffect(() => {
    const ids = getRecentlyViewedIds();
    if (ids.length === 0) return;
    let ignore = false;

    axios
      .get(`${import.meta.env.VITE_API_URL}/api/shop/products/by-ids`, {
        params: { ids: ids.join(",") },
      })
      .then(({ data }) => {
        if (ignore) return;
        const found = data?.data || [];
        setItems(found);
        // মুছে ফেলা product-গুলো তালিকা থেকেও সরিয়ে দেয়
        saveRecentlyViewedIds(found.map((p) => p._id));
      })
      .catch(() => {});

    return () => {
      ignore = true;
    };
  }, []);

  const handleClear = () => {
    clearRecentlyViewed();
    setItems([]);
  };

  if (items.length === 0) return null;

  return (
    <section
      className={`py-12 ${background === "gray" ? "bg-gray-50" : "bg-white"}`}
      aria-labelledby="recently-viewed-heading"
    >
      <div className="px-6 xl:px-30">
        <div className="flex items-center justify-between gap-4 mb-8">
          <h2
            id="recently-viewed-heading"
            className="text-xl lg:text-2xl font-bold"
          >
            Recently Viewed
          </h2>
          <button
            type="button"
            onClick={handleClear}
            className="text-sm font-medium text-gray-500 hover:text-[#00684a] hover:underline cursor-pointer"
          >
            Clear
          </button>
        </div>
        {/* এক সারিতে, পাশে scroll করে দেখা যায় */}
        <div className="-mx-6 px-6 sm:mx-0 sm:px-0 flex gap-4 sm:gap-6 overflow-x-auto snap-x snap-mandatory pb-3 [scrollbar-width:thin]">
          {items.map((product) => (
            <div
              key={product._id}
              className="w-[46%] sm:w-[31%] md:w-[23%] 2xl:w-[18.5%] shrink-0 snap-start"
            >
              <ShoppingProductTile
                product={product}
                handleAddToCart={handleAddToCart}
              />
            </div>
          ))}
        </div>
      </div>
    </section>
  );
};

export default RecentlyViewed;
