import { useEffect, useState } from "react";
import usePageTitle from "@/hooks/use-page-title";
import axios from "axios";
import { toast } from "sonner";
import { useDispatch } from "react-redux";
import { Link } from "react-router-dom";
import { Heart, PackageCheck, TrendingDown } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import useAddToCart from "@/hooks/use-add-to-cart";
import { authHeaders } from "@/lib/auth-headers";
import { formatPrice } from "@/lib/product";
import ShoppingProductTile from "./product-tile";
import {
  addToWishlist,
  fetchWishlistIds,
  removeFromWishlist,
} from "@/store/shop/wishlist-slice";

/**
 * Wishlist পাতা: জমিয়ে রাখা জিনিস, নতুন আগে, listing-এর মতো একই card-এ। যোগ করার পরে
 * দাম কমলে বা আবার stock-এ এলে সবুজ চিহ্ন (email ছাড়াই ক্রেতা ফিরে এসে দেখে)।
 * route-এর RequireLogin login ছাড়া এখানে আসতে দেয় না
 */
const ShoppingWishlist = () => {
  usePageTitle("My Wishlist");
  const dispatch = useDispatch();
  const addToCart = useAddToCart();
  const [items, setItems] = useState(null);
  const [error, setError] = useState(false);
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    let ignore = false;
    setError(false);
    axios
      .get(`${import.meta.env.VITE_API_URL}/api/shop/wishlist`, {
        headers: authHeaders(),
      })
      .then(({ data }) => {
        if (ignore) return;
        setItems(data?.data || []);
        // অন্য device-এ বদলালে header-এর সংখ্যাও মিলিয়ে নেয়
        dispatch(fetchWishlistIds());
      })
      .catch(() => {
        if (!ignore) setError(true);
      });
    return () => {
      ignore = true;
    };
  }, [dispatch, reloadKey]);

  const handleRemove = async (item) => {
    setItems((list) => list.filter((i) => i.productId !== item.productId));
    const result = await dispatch(removeFromWishlist(item.productId));
    if (!result?.payload?.success) {
      toast.error(result?.payload?.message || "Could not remove the item");
      setReloadKey((k) => k + 1);
      return;
    }
    toast("Removed from wishlist", {
      action: {
        label: "Undo",
        onClick: async () => {
          // আগের দাম/stock/তারিখসহ ফেরায় ("দাম কমেছে" চিহ্ন আর তালিকার জায়গা আগের মতো)
          const undo = await dispatch(
            addToWishlist({
              productId: item.productId,
              restore: {
                priceWhenAdded: item.priceWhenAdded,
                inStockWhenAdded: item.inStockWhenAdded,
                addedAt: item.addedAt,
              },
            }),
          );
          if (undo?.payload?.success) setReloadKey((k) => k + 1);
          else toast.error(undo?.payload?.message || "Could not undo");
        },
      },
    });
  };

  const cheaper = (items || []).filter((i) => i.priceDrop > 0).length;

  return (
    <div className="mx-4 sm:mx-6 xl:mx-30 py-8 lg:py-10">
      <div className="flex flex-wrap items-end justify-between gap-2">
        <div>
          <h1 className="text-2xl lg:text-3xl font-bold text-gray-900">
            My Wishlist
          </h1>
          {items?.length > 0 && (
            <p className="mt-1 text-sm text-gray-600">
              {items.length} {items.length === 1 ? "item" : "items"} saved
            </p>
          )}
        </div>
      </div>

      {/* যোগ করার পরে দাম কমেছে এমন জিনিস থাকলে উপরে একবার বলে */}
      {cheaper > 0 && (
        <p className="mt-4 flex items-center gap-2 rounded-lg bg-[#e6f4ef] px-4 py-3 text-sm font-medium text-[#00593f]">
          <TrendingDown className="size-4 shrink-0" />
          {cheaper === 1
            ? "1 item is cheaper now than when you saved it."
            : `${cheaper} items are cheaper now than when you saved them.`}
        </p>
      )}

      <div className="mt-6">
        {error ? (
          <div className="rounded-xl border border-gray-200 bg-white py-12 text-center">
            <p className="text-gray-700">
              We couldn&apos;t load your wishlist.
            </p>
            <Button
              variant="outline"
              className="mt-4"
              onClick={() => setReloadKey((k) => k + 1)}
            >
              Try again
            </Button>
          </div>
        ) : !items ? (
          <WishlistSkeleton />
        ) : items.length === 0 ? (
          <div className="flex flex-col items-center rounded-xl border border-gray-200 bg-white py-14 text-center">
            <span className="grid size-14 place-items-center rounded-full bg-[#00684a]/10">
              <Heart className="size-7 text-[#00684a]" />
            </span>
            <p className="mt-4 font-semibold text-gray-900">
              Your wishlist is empty
            </p>
            <p className="mt-1 max-w-sm text-sm text-gray-500">
              Tap the heart on any product to save it here for later. We&apos;ll
              show you when its price drops.
            </p>
            <Button asChild className="mt-5 bg-[#00684a] hover:bg-[#00593f]">
              <Link to="/shop/listing">Browse products</Link>
            </Button>
          </div>
        ) : (
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-3 sm:gap-4">
            {items.map((item) => (
              <ShoppingProductTile
                key={item.productId}
                product={toProduct(item)}
                handleAddToCart={addToCart}
                note={<WishlistNote item={item} />}
                // ভরা ♥ চাপলে Undo-সহ সরায়
                onWishlistRemove={() => handleRemove(item)}
              />
            ))}
          </div>
        )}
      </div>
    </div>
  );
};

// server-এর wishlist জিনিস → product card যে আকারে product চায়
const toProduct = (item) => ({
  _id: item.productId,
  title: item.title,
  images: [item.image],
  price: item.price,
  salePrice: item.salePrice,
  totalStock: item.totalStock,
  averageReview: item.averageReview,
  reviewCount: item.reviewCount,
});

// card-এ দামের নিচে: যোগ করার পরে দাম কমেছে বা আবার stock-এ এসেছে
const WishlistNote = ({ item }) => {
  if (!item.priceDrop && !item.backInStock) return null;
  return (
    <div className="mt-2 flex flex-col items-start gap-1.5 text-xs font-medium text-[#00684a]">
      {item.priceDrop > 0 && (
        <span className="inline-flex items-center gap-1 rounded-full bg-[#e6f4ef] px-2 py-0.5">
          <TrendingDown className="size-3.5 shrink-0" />
          Tk {formatPrice(item.priceDrop)} cheaper since saved
        </span>
      )}
      {item.backInStock && (
        <span className="inline-flex items-center gap-1 rounded-full bg-[#e6f4ef] px-2 py-0.5">
          <PackageCheck className="size-3.5 shrink-0" />
          Back in stock
        </span>
      )}
    </div>
  );
};

// load হওয়ার সময় card-এর আকারের ধূসর বাক্স (listing-এর মতো)
const WishlistSkeleton = () => (
  <div
    className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-3 sm:gap-4"
    aria-label="Loading wishlist"
  >
    {[0, 1, 2, 3, 4].map((i) => (
      <div
        key={i}
        className="flex flex-col rounded-lg border border-gray-200 bg-white overflow-hidden"
      >
        <Skeleton className="aspect-square rounded-none bg-gray-100" />
        <div className="p-3 sm:p-4 space-y-2.5">
          <Skeleton className="h-4 w-full bg-gray-100" />
          <Skeleton className="h-4 w-2/3 bg-gray-100" />
          <Skeleton className="h-5 w-24 bg-gray-100" />
          <Skeleton className="h-9 w-full bg-gray-100 mt-3" />
        </div>
      </div>
    ))}
  </div>
);

export default ShoppingWishlist;
