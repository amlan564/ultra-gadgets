import { Heart } from "lucide-react";
import useWishlist from "@/hooks/use-wishlist";

/**
 * ♡ বোতাম: চাপলে wishlist-এ যোগ হয়, আবার চাপলে সরে যায় (ভরা লাল ♥ মানে আছে)।
 *  variant="icon": product card-এর ছবির কোণে গোল বোতাম
 *  variant="text": product page-এ Share-এর পাশে "Wishlist" লেখাসহ
 */
// onRemove: থাকলে, ভরা ♥ চাপলে সাধারণ সরানোর বদলে এটা চলে (wishlist পাতা নিজে Undo-সহ সরায়)
const WishlistButton = ({
  productId,
  title = "",
  variant = "icon",
  onRemove,
}) => {
  const { isInWishlist, toggleWishlist } = useWishlist();
  const saved = isInWishlist(productId);
  const toggle = () =>
    saved && onRemove ? onRemove() : toggleWishlist(productId);
  const label = saved
    ? `Remove ${title || "this item"} from wishlist`
    : `Add ${title || "this item"} to wishlist`;

  const heart = (
    <Heart
      className={`size-4 transition-colors ${
        saved ? "fill-red-500 text-red-500" : ""
      }`}
    />
  );

  if (variant === "text") {
    return (
      <button
        type="button"
        onClick={toggle}
        aria-pressed={saved}
        aria-label={label}
        className="inline-flex items-center gap-1.5 rounded-md px-2 py-1 text-sm text-gray-500 hover:bg-gray-100 hover:text-[#00684a] cursor-pointer"
      >
        {heart}
        {saved ? "Saved" : "Wishlist"}
      </button>
    );
  }

  return (
    <button
      type="button"
      onClick={(e) => {
        // card-এর লিঙ্কের ভেতরে থাকলেও পণ্যের পাতায় চলে যায় না
        e.preventDefault();
        e.stopPropagation();
        toggle();
      }}
      aria-pressed={saved}
      aria-label={label}
      title={saved ? "Remove from wishlist" : "Add to wishlist"}
      className={`grid size-9 place-items-center rounded-full bg-white/90 shadow-sm ring-1 ring-gray-200 backdrop-blur transition-colors cursor-pointer hover:bg-white ${
        saved ? "" : "text-gray-500 hover:text-red-500"
      }`}
    >
      {heart}
    </button>
  );
};

export default WishlistButton;
