import { Button } from "@/components/ui/button";
import { Check, Loader2, ShoppingCart, Star } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { formatPrice, getPricing, LOW_STOCK_LIMIT } from "@/lib/product";
import WishlistButton from "@/components/shopping-view/wishlist-button";

// "Added ✓" কতক্ষণ দেখায়
const ADDED_DURATION = 1800;

// note: দামের নিচে বাড়তি ছোট লেখা (যেমন wishlist-এ "দাম কমেছে")।
// onWishlistRemove: ভরা ♥ চাপলে সাধারণ সরানোর বদলে এটা চলে (wishlist পাতার Undo-সহ সরানো)
const ShoppingProductTile = ({
  product,
  handleAddToCart,
  note = null,
  onWishlistRemove,
}) => {
  const productUrl = `/shop/product/${product?._id}`;
  const { price, finalPrice, hasDiscount, saved } = getPricing(product);
  const stock = product?.totalStock ?? 0;
  const outOfStock = stock === 0;
  const lowStock = !outOfStock && stock <= LOW_STOCK_LIMIT;
  // review থাকলে তবেই rating দেখায়
  const rating = Number(product?.averageReview) || 0;
  const reviewCount = Number(product?.reviewCount) || 0;

  // বোতামের অবস্থা: "idle" → "adding" (অপেক্ষা) → "added" (✓) → আবার "idle"
  const [cartStatus, setCartStatus] = useState("idle");
  const resetTimer = useRef(null);
  useEffect(() => () => clearTimeout(resetTimer.current), []);

  const onAddToCart = async () => {
    if (cartStatus !== "idle") return;
    const result = handleAddToCart(product?._id, stock);
    // পুরনো ধরনের function কিছু ফেরত না দিলে বোতাম আগের মতোই থাকে
    if (!result || typeof result.then !== "function") return;
    setCartStatus("adding");
    let added = false;
    try {
      added = await result;
    } catch {
      added = false;
    }
    if (!added) {
      setCartStatus("idle");
      return;
    }
    setCartStatus("added");
    resetTimer.current = setTimeout(
      () => setCartStatus("idle"),
      ADDED_DURATION,
    );
  };

  return (
    <div className="group relative flex flex-col h-full bg-white rounded-lg border border-gray-200 overflow-hidden transition-all duration-300 hover:shadow-lg hover:border-gray-300 hover:-translate-y-0.5">
      {/* ছবি */}
      <Link
        to={productUrl}
        className="relative block aspect-square bg-white p-4 sm:p-5"
      >
        <img
          src={product?.images?.[0]}
          alt={product?.title}
          loading="lazy"
          className={`size-full object-contain transition-transform duration-500 group-hover:scale-105 ${
            outOfStock ? "opacity-50 grayscale" : ""
          }`}
        />

        {/* উপরের বাম কোণার badge: stock শেষ হলে বা খুব কম থাকলে তবেই দেখায় */}
        {outOfStock ? (
          <span className="absolute top-0 left-0 rounded-br-lg bg-gray-700 px-2.5 py-1 text-xs font-bold text-white">
            Out of stock
          </span>
        ) : lowStock ? (
          <span className="absolute top-0 left-0 rounded-br-lg bg-red-500 px-2.5 py-1 text-xs font-bold text-white">
            Only {stock} left
          </span>
        ) : null}
      </Link>

      {/* ছবির ডান কোণে ♡ (লিঙ্কের বাইরে, তাই চাপলে পণ্যের পাতায় যায় না) */}
      <div className="absolute top-2 right-2 z-10">
        <WishlistButton
          productId={product?._id}
          title={product?.title}
          onRemove={onWishlistRemove}
        />
      </div>

      {/* তথ্য */}
      <div className="flex flex-col flex-1 px-3.5 pt-1 pb-3.5">
        <Link
          to={productUrl}
          title={product?.title}
          className="text-[15px] font-medium leading-snug text-gray-900 line-clamp-2 min-h-[2.75rem] hover:text-[#00684a] transition-colors"
        >
          {product?.title}
        </Link>

        {/* rating: ★ 4.5 (23) */}
        {rating > 0 && (
          <p
            className="mt-2 flex items-center gap-1 text-xs text-gray-500"
            aria-label={`Rated ${rating.toFixed(1)} out of 5${
              reviewCount ? `, ${reviewCount} reviews` : ""
            }`}
          >
            <Star className="size-3.5 fill-amber-400 text-amber-400" />
            <span className="font-semibold text-gray-800">
              {rating.toFixed(1)}
            </span>
            {reviewCount > 0 && <span>({reviewCount})</span>}
          </p>
        )}

        {/* ক্রেতা যে দাম দেয় */}
        <p className="mt-3 text-base sm:text-lg font-bold leading-tight text-[#00684a]">
          Tk {formatPrice(finalPrice)}
        </p>

        {/* ছাড় থাকলে: কাটা আসল দাম আর কত টাকা বাঁচে, পাশাপাশি */}
        <p className="mt-1.5 min-h-[1.375rem] flex flex-wrap items-center gap-x-2 gap-y-1 text-[13px]">
          {hasDiscount && (
            <>
              <span className="whitespace-nowrap text-gray-400 line-through">
                Tk {formatPrice(price)}
              </span>
              <span className="whitespace-nowrap rounded bg-[#e6f4ef] px-1.5 py-0.5 font-semibold text-[#00684a]">
                Save Tk {formatPrice(saved)}
              </span>
            </>
          )}
        </p>

        {note}

        <div className="mt-auto pt-4">
          <Button
            onClick={onAddToCart}
            disabled={outOfStock}
            aria-busy={cartStatus === "adding"}
            className={`w-full h-9 text-sm cursor-pointer transition-colors disabled:bg-gray-200 disabled:text-gray-500 disabled:opacity-100 ${
              cartStatus === "added"
                ? "bg-[#e6f4ef] text-[#00684a] hover:bg-[#e6f4ef] ring-1 ring-inset ring-[#00684a]/30"
                : "bg-[#00684a] hover:bg-[#00593f] text-white"
            }`}
          >
            {outOfStock ? (
              "Out of Stock"
            ) : cartStatus === "adding" ? (
              <>
                <Loader2 className="size-4 animate-spin" />
                Adding…
              </>
            ) : cartStatus === "added" ? (
              <>
                <Check className="size-4" strokeWidth={3} />
                Added
              </>
            ) : (
              <>
                <ShoppingCart className="size-4" />
                Add to Cart
              </>
            )}
          </Button>
          {/* screen reader-কে জানায় যে cart-এ যোগ হয়েছে */}
          <span className="sr-only" aria-live="polite">
            {cartStatus === "added" ? `${product?.title} added to cart` : ""}
          </span>
        </div>
      </div>
    </div>
  );
};

export default ShoppingProductTile;
