import { useEffect, useState } from "react";
import axios from "axios";
import { Link } from "react-router-dom";
import { Star } from "lucide-react";
import { authHeaders } from "@/lib/auth-headers";

// প্রথমে কয়টা দেখায় (বাকিগুলো "Show all"-এ)
const VISIBLE_COUNT = 3;

/**
 * হাতে পেয়েছে (Delivered) কিন্তু এখনো review দেয়নি এমন পণ্য, প্রতিটার পাশে "Write a review"।
 * কোনোটা না থাকলে (বা আনা না গেলে) কিছুই দেখায় না।
 * refreshKey বদলালে নতুন করে আনে (যেমন My Reviews-এ একটা review মোছার পর)
 */
const ReviewsToWrite = ({ refreshKey = 0 }) => {
  const [items, setItems] = useState([]);
  const [showAll, setShowAll] = useState(false);

  useEffect(() => {
    let ignore = false;
    axios
      .get(`${import.meta.env.VITE_API_URL}/api/shop/review/to-review`, {
        headers: authHeaders(),
      })
      .then(({ data }) => {
        if (!ignore && data?.success) setItems(data.data || []);
      })
      .catch(() => {});
    return () => {
      ignore = true;
    };
  }, [refreshKey]);

  if (!items.length) return null;
  const shown = showAll ? items : items.slice(0, VISIBLE_COUNT);

  return (
    <section
      aria-label="Waiting for your review"
      className="rounded-xl border border-gray-200 bg-white p-4 sm:p-6 shadow-sm"
    >
      <div className="flex items-center gap-2">
        <Star className="size-5 fill-amber-400 text-amber-400" />
        <h2 className="text-lg font-bold text-gray-900">
          Waiting for your review
        </h2>
        <span className="rounded-full bg-gray-100 px-2 py-0.5 text-xs text-gray-600">
          {items.length}
        </span>
      </div>
      <p className="mt-1 text-sm text-gray-500">
        Tell other shoppers what you think of the items you received.
      </p>

      <ul className="mt-4 divide-y divide-gray-100">
        {shown.map((item) => (
          <li
            key={item.productId}
            className="flex items-center gap-3 py-3 first:pt-0 last:pb-0"
          >
            <Link to={`/shop/product/${item.productId}`} className="shrink-0">
              <img
                src={item.image}
                alt=""
                loading="lazy"
                decoding="async"
                className="size-12 rounded-md bg-white object-contain"
              />
            </Link>
            <Link
              to={`/shop/product/${item.productId}`}
              className="min-w-0 flex-1 text-sm text-gray-800 line-clamp-2 hover:text-[#00684a]"
            >
              {item.title}
            </Link>
            <Link
              to={`/shop/product/${item.productId}?tab=reviews`}
              className="shrink-0 rounded-md border border-[#00684a]/30 px-3 py-1.5 text-sm font-medium text-[#00684a] hover:bg-[#00684a]/[0.06]"
            >
              Write a review
            </Link>
          </li>
        ))}
      </ul>

      {items.length > VISIBLE_COUNT && (
        <button
          type="button"
          onClick={() => setShowAll((v) => !v)}
          className="mt-3 text-sm font-medium text-[#00684a] hover:underline cursor-pointer"
        >
          {showAll ? "Show less" : `Show all (${items.length})`}
        </button>
      )}
    </section>
  );
};

export default ReviewsToWrite;
