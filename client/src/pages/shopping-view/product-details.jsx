import {
  Link,
  useNavigate,
  useParams,
  useSearchParams,
} from "react-router-dom";
import { useEffect, useRef, useState } from "react";
import usePageTitle from "@/hooks/use-page-title";
import { useCategoryLabel } from "@/hooks/use-categories";
import { useDispatch, useSelector } from "react-redux";
import { fetchProductDetails } from "@/store/shop/products-slice";
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from "@/components/ui/breadcrumb";
import {
  BadgeCheck,
  Check,
  ChevronLeft,
  ChevronRight,
  Loader2,
  Maximize2,
  Minus,
  PackageX,
  Plus,
  Share2,
  ShoppingCart,
  Star,
  Zap,
} from "lucide-react";
import axios from "axios";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from "@/components/ui/dialog";
import { getKeySpecs } from "@/lib/specs";
import RelatedProducts from "@/components/shopping-view/related-products";
import { addRecentlyViewed } from "@/lib/recently-viewed";
import { addReview, getReviews } from "@/store/shop/review-slice";
import { authHeaders } from "@/lib/auth-headers";
import { rememberCurrentPage } from "@/lib/auth-token";
import StarRating from "@/components/common/star-rating";
import WishlistButton from "@/components/shopping-view/wishlist-button";
import InnerImageZoom from "react-inner-image-zoom";
import "react-inner-image-zoom/lib/styles.min.css";
import {
  addToCart,
  fetchCartItems,
  updateCartQuantity,
} from "@/store/shop/cart-slice";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Skeleton } from "@/components/ui/skeleton";
import { formatPrice, getPricing, LOW_STOCK_LIMIT } from "@/lib/product";

// উপরের অংশে description-এর কত অক্ষর পর্যন্ত পুরোটা দেখায়; বেশি হলে "Read more"
const SHORT_DESCRIPTION_LENGTH = 220;

// দামের নিচের "Quick Overview"-এ specifications-এর কয়টা সারি দেখায়
const QUICK_OVERVIEW_COUNT = 6;

const formatTime = (time) => {
  const date = new Date(time);
  const month = date.toLocaleString("en-US", { month: "long" });
  let hours = date.getHours();
  const minutes = String(date.getMinutes()).padStart(2, "0");
  const ampm = hours >= 12 ? "pm" : "am";
  hours = hours % 12 || 12;
  return `${month} ${date.getDate()}, ${date.getFullYear()} at ${hours}:${minutes} ${ampm}`;
};

/* ------------------------------ ছোট অংশগুলো ------------------------------ */

// stock-এর অবস্থা: In stock / Only 2 left / Out of stock
const StockStatus = ({ stock }) => {
  if (stock <= 0) {
    return (
      <p className="flex items-center gap-2 text-sm font-medium text-gray-600">
        <span className="size-2 rounded-full bg-gray-400" />
        Out of stock
      </p>
    );
  }
  if (stock <= LOW_STOCK_LIMIT) {
    return (
      <p className="flex items-center gap-2 text-sm font-medium text-red-600">
        <span className="size-2 rounded-full bg-red-500" />
        Only {stock} left in stock — order soon
      </p>
    );
  }
  return (
    <p className="flex items-center gap-2 text-sm font-medium text-[#00684a]">
      <span className="size-2 rounded-full bg-[#00a36c]" />
      In stock
    </p>
  );
};

// Specifications টেবিল: বাম পাশে নাম, ডানে মান
const SpecsTable = ({ specs }) => (
  <div className="overflow-hidden rounded-lg border border-gray-200">
    <table className="w-full text-sm">
      <tbody>
        {specs.map((row, i) => (
          <tr
            key={`${row.label}-${i}`}
            className={i % 2 === 0 ? "bg-gray-50" : "bg-white"}
          >
            <th
              scope="row"
              className="w-2/5 sm:w-1/3 px-4 py-3 text-left align-top font-medium text-gray-600"
            >
              {row.label}
            </th>
            <td className="px-4 py-3 text-gray-900 break-words">{row.value}</td>
          </tr>
        ))}
      </tbody>
    </table>
  </div>
);

// ছবি বড় করে দেখা: ← → বোতাম, keyboard আর mobile-এ আঙুল দিয়ে সরানো যায়
const ImageLightbox = ({
  open,
  onOpenChange,
  images,
  index,
  onIndexChange,
  title,
}) => {
  const touchStartX = useRef(null);
  const count = images.length;
  const go = (step) => onIndexChange((index + step + count) % count);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        className="w-[95vw] sm:max-w-4xl bg-white p-4 sm:p-6"
        onKeyDown={(e) => {
          if (count < 2) return;
          if (e.key === "ArrowRight") go(1);
          if (e.key === "ArrowLeft") go(-1);
        }}
      >
        <DialogTitle className="sr-only">{title}</DialogTitle>
        <DialogDescription className="sr-only">
          Image {index + 1} of {count}
        </DialogDescription>
        <div
          className="relative flex items-center justify-center h-[60vh] sm:h-[70vh] select-none"
          onTouchStart={(e) => {
            touchStartX.current = e.touches[0].clientX;
          }}
          onTouchEnd={(e) => {
            if (touchStartX.current === null || count < 2) return;
            const dx = e.changedTouches[0].clientX - touchStartX.current;
            if (Math.abs(dx) > 50) go(dx < 0 ? 1 : -1);
            touchStartX.current = null;
          }}
        >
          <img
            src={images[index]}
            alt={`${title} – image ${index + 1}`}
            className="max-h-full max-w-full object-contain"
            draggable={false}
          />
          {count > 1 && (
            <>
              <button
                type="button"
                onClick={() => go(-1)}
                className="absolute left-0 top-1/2 -translate-y-1/2 grid place-items-center size-10 rounded-full bg-white/90 shadow border border-gray-200 hover:bg-white cursor-pointer"
              >
                <ChevronLeft className="size-5" />
                <span className="sr-only">Previous image</span>
              </button>
              <button
                type="button"
                onClick={() => go(1)}
                className="absolute right-0 top-1/2 -translate-y-1/2 grid place-items-center size-10 rounded-full bg-white/90 shadow border border-gray-200 hover:bg-white cursor-pointer"
              >
                <ChevronRight className="size-5" />
                <span className="sr-only">Next image</span>
              </button>
            </>
          )}
        </div>
        {count > 1 && (
          <div className="flex justify-center gap-2 overflow-x-auto pt-2">
            {images.map((image, i) => (
              <button
                type="button"
                key={image + i}
                onClick={() => onIndexChange(i)}
                className={`size-14 shrink-0 rounded-md border-2 overflow-hidden bg-white cursor-pointer ${
                  i === index
                    ? "border-[#00684a]"
                    : "border-gray-200 opacity-60 hover:opacity-100"
                }`}
              >
                <img src={image} alt="" className="size-full object-contain" />
                <span className="sr-only">Show image {i + 1}</span>
              </button>
            ))}
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
};

// load হওয়ার সময় page-এর আকারের ধূসর বাক্স
const DetailsSkeleton = () => (
  <div className="grid lg:grid-cols-2 gap-8 lg:gap-12">
    <div className="flex flex-col-reverse sm:flex-row gap-4">
      <div className="flex sm:flex-col gap-2">
        {[0, 1, 2].map((i) => (
          <Skeleton key={i} className="size-18 sm:size-22 bg-gray-100" />
        ))}
      </div>
      <Skeleton className="aspect-square w-full bg-gray-100" />
    </div>
    <div className="space-y-4">
      <Skeleton className="h-4 w-24 bg-gray-100" />
      <Skeleton className="h-8 w-full bg-gray-100" />
      <Skeleton className="h-8 w-2/3 bg-gray-100" />
      <Skeleton className="h-10 w-40 bg-gray-100 mt-6" />
      <Skeleton className="h-4 w-full bg-gray-100" />
      <Skeleton className="h-4 w-5/6 bg-gray-100" />
      <Skeleton className="h-11 w-full sm:w-64 bg-gray-100 mt-6" />
    </div>
  </div>
);

/* -------------------------------- page -------------------------------- */

const ShoppingProductDetails = () => {
  const { id } = useParams();
  const dispatch = useDispatch();
  const categoryLabel = useCategoryLabel();

  const { productDetails } = useSelector((state) => state.shopProducts);
  const { user } = useSelector((state) => state.auth);
  const { cartItems } = useSelector((state) => state.shopCart);
  const { reviews } = useSelector((state) => state.shopReview);

  // আগের product-এর তথ্য store-এ থেকে গেলেও দেখায় না; শুধু এই id-এর product
  const product = productDetails?._id === id ? productDetails : null;
  const [loadError, setLoadError] = useState(false);

  const [selectedImage, setSelectedImage] = useState(null);
  const [activeTab, setActiveTab] = useState(null);
  const [reviewMsg, setReviewMsg] = useState("");
  const [rating, setRating] = useState(0);
  const [submittingReview, setSubmittingReview] = useState(false);
  // এই ক্রেতা review দিতে পারবে কিনা: null = এখনো জানা নেই
  const [reviewEligibility, setReviewEligibility] = useState(null);
  const tabsRef = useRef(null);
  const navigate = useNavigate();

  // Add to Cart বোতাম: "idle" → "adding" → "added" (✓) → আবার "idle"
  const [cartStatus, setCartStatus] = useState("idle");
  const [buyingNow, setBuyingNow] = useState(false);
  const cartStatusTimer = useRef(null);
  useEffect(() => () => clearTimeout(cartStatusTimer.current), []);

  const [lightboxOpen, setLightboxOpen] = useState(false);
  // mobile-এ বড় ছবিতে আঙুল দিয়ে সরানো (swipe) ধরার জন্য
  const swipeStart = useRef(null);

  const currentCartItem = cartItems?.items?.find(
    (item) => item.productId === id,
  );
  const totalStock = product?.totalStock || 0;
  const [localQuantity, setLocalQuantity] = useState(
    currentCartItem?.quantity || 1,
  );

  /* ---------- data আনা ---------- */

  useEffect(() => {
    setLoadError(false);
    setActiveTab(null);
    dispatch(fetchProductDetails(id)).then((action) => {
      if (
        action.meta.requestStatus !== "fulfilled" ||
        !action.payload?.success
      ) {
        setLoadError(true);
      }
    });
  }, [dispatch, id]);

  useEffect(() => {
    if (product?._id) dispatch(getReviews(product._id));
  }, [dispatch, product?._id]);

  // ?tab=reviews (যেমন রসিদের "Write a review" থেকে): সোজা Reviews অংশ খুলে সেখানে নিয়ে যায়
  const [searchParams, setSearchParams] = useSearchParams();
  const openReviews = searchParams.get("tab") === "reviews";
  useEffect(() => {
    if (!product?._id || !openReviews) return;
    setActiveTab("reviews");
    setSearchParams({}, { replace: true });
    requestAnimationFrame(() =>
      tabsRef.current?.scrollIntoView({ behavior: "smooth", block: "start" }),
    );
  }, [product?._id, openReviews, setSearchParams]);

  // home page-এর "Recently Viewed"-এর জন্য মনে রাখে (খুঁজে পাওয়া product হলে তবেই)
  useEffect(() => {
    addRecentlyViewed(product?._id);
  }, [product?._id]);

  // form দেখানোর আগেই জেনে নেয় review দিতে পারবে কিনা
  // (শুধু যারা product-টা হাতে পেয়েছে, আর আগে review দেয়নি)
  useEffect(() => {
    setReviewEligibility(null);
    if (!user?.id || !product?._id) return;
    let ignore = false;
    axios
      .get(
        `${import.meta.env.VITE_API_URL}/api/shop/review/eligibility/${product._id}`,
        { headers: authHeaders() },
      )
      .then(({ data }) => {
        if (!ignore) setReviewEligibility(data?.data || null);
      })
      .catch(() => {
        // জানা না গেলে form-ই দেখায়; server submit-এর সময় আবার যাচাই করে
        if (!ignore) setReviewEligibility({ canReview: true, reason: "ok" });
      });
    return () => {
      ignore = true;
    };
  }, [user?.id, product?._id]);

  // browser tab-এ product-এর নাম (দেশের ক্রেতারা "… price in Bangladesh" লিখে খোঁজেন)
  usePageTitle(
    product?.title
      ? `${product.title} Price in Bangladesh`
      : loadError
        ? "Product Not Found"
        : null,
  );

  // cart-এ আগে থেকে থাকলে সেই পরিমাণ দিয়ে শুরু
  useEffect(() => {
    setLocalQuantity(currentCartItem?.quantity || 1);
  }, [currentCartItem]);

  /* ---------- হিসাব ---------- */

  // store-এ আগের product-এর review থাকলে বাদ দেয়
  const productReviews = (reviews || []).filter(
    (review) => review.productId === id,
  );
  const averageReview =
    productReviews.length > 0
      ? productReviews.reduce((sum, review) => sum + review.rating, 0) /
        productReviews.length
      : 0;
  // কোন star কতজন দিয়েছে (5 → 1)
  const ratingCounts = [5, 4, 3, 2, 1].map((star) => ({
    star,
    count: productReviews.filter((review) => review.rating === star).length,
  }));

  const { price, finalPrice, hasDiscount, saved } = getPricing(product);
  const images = product?.images || [];
  const mainImage =
    selectedImage && images.includes(selectedImage) ? selectedImage : images[0];

  const description = product?.description || "";
  const isLongDescription = description.length > SHORT_DESCRIPTION_LENGTH;
  const categoryId = product?.category?.toLowerCase();
  // breadcrumb-এ admin panel-এর দেওয়া নাম ("pc-components" → "PC Components")
  const categoryName = categoryLabel(product?.category);
  // admin দিলে তবেই Specifications tab দেখায়
  const specs = (product?.specifications || []).filter(
    (row) => row?.label && row?.value,
  );
  // admin নিজে Quick Overview লিখলে হুবহু সেটা; না লিখলে Specifications থেকে
  // category অনুযায়ী দরকারি specs আগে রেখে প্রথম কয়েকটা
  const customOverview = (product?.quickOverview || []).filter(
    (row) => row?.label && row?.value,
  );
  const quickOverview =
    customOverview.length > 0
      ? customOverview
      : getKeySpecs(categoryId, specs, QUICK_OVERVIEW_COUNT);
  // কোনো tab বেছে না নিলে: specs থাকলে Specifications, না থাকলে Description
  const currentTab =
    activeTab === "specifications" && specs.length === 0
      ? "description"
      : activeTab || (specs.length > 0 ? "specifications" : "description");
  const mainImageIndex = Math.max(images.indexOf(mainImage), 0);

  // আগের/পরের ছবি (শেষে গেলে আবার প্রথমটায়)
  const showImage = (step) => {
    if (images.length < 2) return;
    setSelectedImage(
      images[(mainImageIndex + step + images.length) % images.length],
    );
  };

  // পাশাপাশি অন্তত 50px সরালে ছবি বদলায়; উপর-নিচে সরালে (page scroll) কিছু করে না
  const handleSwipeStart = (e) => {
    const touch = e.touches[0];
    swipeStart.current = { x: touch.clientX, y: touch.clientY };
  };
  const handleSwipeEnd = (e) => {
    const start = swipeStart.current;
    swipeStart.current = null;
    if (!start) return;
    const touch = e.changedTouches[0];
    const dx = touch.clientX - start.x;
    const dy = touch.clientY - start.y;
    if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy) * 1.5) {
      showImage(dx < 0 ? 1 : -1);
    }
  };

  /* ---------- কাজগুলো ---------- */

  const handleQuantity = (action) => {
    if (action === "plus" && localQuantity < totalStock) {
      setLocalQuantity(localQuantity + 1);
    } else if (action === "minus" && localQuantity > 1) {
      setLocalQuantity(localQuantity - 1);
    }
  };

  // cart-এ বাছাই করা পরিমাণ রাখে (আগে থেকে থাকলে পরিমাণ বদলায়)। সফল হলে true
  const saveToCart = () => {
    // login না থাকলে browser-এর cart-এ যায় (login করলে account-এ মিশে যায়)
    const request = currentCartItem
      ? updateCartQuantity({
          productId: product?._id,
          quantity: localQuantity,
        })
      : addToCart({
          productId: product?._id,
          quantity: localQuantity,
        });

    return dispatch(request).then((data) => {
      if (data?.payload?.success) {
        dispatch(fetchCartItems());
        return true;
      }
      toast.error(data?.payload?.message || "Could not update your cart");
      return false;
    });
  };

  const handleAddToCart = async () => {
    if (cartStatus !== "idle") return;
    const wasInCart = Boolean(currentCartItem);
    setCartStatus("adding");
    const ok = await saveToCart();
    if (!ok) {
      setCartStatus("idle");
      return;
    }
    toast.success(wasInCart ? "Cart item updated" : "Added to cart");
    setCartStatus("added");
    clearTimeout(cartStatusTimer.current);
    cartStatusTimer.current = setTimeout(() => setCartStatus("idle"), 1800);
  };

  // Buy Now: cart-এ রেখে সরাসরি checkout
  const handleBuyNow = async () => {
    if (buyingNow) return;
    setBuyingNow(true);
    const ok = await saveToCart();
    setBuyingNow(false);
    if (ok) navigate("/shop/checkout");
  };

  // mobile-এ share-এর তালিকা খোলে; computer-এ link copy করে
  const handleShare = async () => {
    const url = window.location.href;
    if (navigator.share) {
      try {
        await navigator.share({ title: product?.title, url });
      } catch {
        // ক্রেতা share বন্ধ করে দিলে কিছু করার নেই
      }
      return;
    }
    try {
      await navigator.clipboard.writeText(url);
      toast.success("Link copied");
    } catch {
      toast.error("Could not copy the link");
    }
  };

  const handleAddReview = () => {
    if (rating === 0 || !reviewMsg.trim()) return;
    setSubmittingReview(true);
    dispatch(
      addReview({
        // কে দিচ্ছে তা server login token থেকে নেয়
        productId: product?._id,
        reviewMessage: reviewMsg.trim(),
        rating,
      }),
    ).then((action) => {
      setSubmittingReview(false);
      if (action.payload?.success) {
        dispatch(getReviews(product?._id));
        setRating(0);
        setReviewMsg("");
        setReviewEligibility({ canReview: false, reason: "already-reviewed" });
        toast.success("Thanks! Your review has been posted");
      } else {
        // যেমন: "You can only review products you have received it."
        toast.error(action.payload?.message || "Could not add your review");
      }
    });
  };

  // "Read more": নিচের Description অংশে নিয়ে যায়
  const showFullDescription = () => {
    setActiveTab("description");
    tabsRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  // "View full specifications": নিচের Specifications অংশে নিয়ে যায়
  const showAllSpecifications = () => {
    setActiveTab("specifications");
    tabsRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  /* ---------- দেখানো ---------- */

  if (loadError && !product) {
    return (
      <div className="px-4 py-20 flex flex-col items-center text-center min-h-[60vh]">
        <PackageX className="size-12 text-gray-300" />
        <h1 className="mt-4 text-lg font-semibold text-gray-800">
          Product not found
        </h1>
        <p className="mt-1 text-sm text-gray-500">
          It may have been removed or the link is wrong.
        </p>
        <Link
          to="/shop/listing"
          className="mt-5 inline-flex items-center rounded-md border border-[#00684a] px-4 py-2 text-sm font-medium text-[#00684a] hover:bg-[#00684a] hover:text-white transition-colors"
        >
          Browse all products
        </Link>
      </div>
    );
  }

  const tabClass = (tab) =>
    `px-4 py-3 -mb-px border-b-2 text-sm sm:text-base font-semibold transition-colors cursor-pointer ${
      currentTab === tab
        ? "border-[#00684a] text-[#00684a]"
        : "border-transparent text-gray-500 hover:text-gray-900"
    }`;

  return (
    <div className="px-4 sm:px-6 xl:px-30 py-5 lg:py-8">
      {/* breadcrumb: listing page-এর মতো */}
      <Breadcrumb className="mb-5 lg:mb-6">
        <BreadcrumbList className="text-xs sm:text-sm">
          <BreadcrumbItem>
            <BreadcrumbLink asChild>
              <Link to="/shop/home" className="hover:text-[#00684a]">
                Home
              </Link>
            </BreadcrumbLink>
          </BreadcrumbItem>
          <BreadcrumbSeparator />
          <BreadcrumbItem>
            <BreadcrumbLink asChild>
              <Link
                to="/shop/listing"
                onClick={() => sessionStorage.removeItem("filters")}
                className="hover:text-[#00684a]"
              >
                Products
              </Link>
            </BreadcrumbLink>
          </BreadcrumbItem>
          {product?.category && (
            <>
              <BreadcrumbSeparator />
              <BreadcrumbItem>
                <BreadcrumbLink asChild>
                  <Link
                    to={`/shop/listing?category=${encodeURIComponent(categoryId)}`}
                    onClick={() => sessionStorage.removeItem("filters")}
                    className="hover:text-[#00684a]"
                  >
                    {categoryName}
                  </Link>
                </BreadcrumbLink>
              </BreadcrumbItem>
            </>
          )}
          {product && (
            <>
              <BreadcrumbSeparator />
              <BreadcrumbItem className="min-w-0">
                <BreadcrumbPage className="font-medium text-gray-900 truncate max-w-[14rem] sm:max-w-md">
                  {product.title}
                </BreadcrumbPage>
              </BreadcrumbItem>
            </>
          )}
        </BreadcrumbList>
      </Breadcrumb>

      {!product ? (
        <DetailsSkeleton />
      ) : (
        <>
          <div className="grid lg:grid-cols-2 2xl:grid-cols-7 gap-8 lg:gap-12 pb-10">
            {/* ছবি */}
            <div className="2xl:col-span-3 flex flex-col-reverse sm:flex-row gap-4">
              <div className="flex sm:flex-col gap-2">
                {images.map((image, index) => (
                  <button
                    type="button"
                    key={image + index}
                    onClick={() => setSelectedImage(image)}
                    className={`border-2 size-18 sm:size-22 md:size-26 shrink-0 rounded-lg overflow-hidden bg-white cursor-pointer transition ${
                      mainImage === image
                        ? "border-[#00684a]"
                        : "border-gray-200 opacity-60 hover:opacity-100"
                    }`}
                  >
                    <img
                      src={image}
                      alt={`${product.title} – image ${index + 1}`}
                      className="size-full object-contain"
                    />
                  </button>
                ))}
              </div>
              <div
                className="relative border border-gray-200 rounded-lg overflow-hidden bg-white w-full flex items-center justify-center"
                onTouchStart={handleSwipeStart}
                onTouchEnd={handleSwipeEnd}
              >
                <InnerImageZoom
                  src={mainImage}
                  zoomType="hover"
                  zoomScale={1}
                  className="w-full object-cover"
                />
                {/* ছবি বড় করে দেখা (mobile-এ hover zoom কাজ করে না, তাই এটা) */}
                <button
                  type="button"
                  onClick={() => setLightboxOpen(true)}
                  className="absolute top-3 right-3 z-10 grid place-items-center size-9 rounded-full bg-white/90 border border-gray-200 shadow-sm text-gray-700 hover:bg-white hover:text-[#00684a] cursor-pointer"
                >
                  <Maximize2 className="size-4" />
                  <span className="sr-only">View full size</span>
                </button>
                {/* mobile: কয়টা ছবি আছে আর কোনটা দেখছে (swipe করা যায় বোঝাতে) */}
                {images.length > 1 && (
                  <div
                    className="sm:hidden absolute bottom-3 left-1/2 -translate-x-1/2 z-10 flex gap-1.5"
                    aria-hidden="true"
                  >
                    {images.map((image, index) => (
                      <span
                        key={image + index}
                        className={`h-1.5 rounded-full transition-all ${
                          index === mainImageIndex
                            ? "w-4 bg-[#00684a]"
                            : "w-1.5 bg-gray-300"
                        }`}
                      />
                    ))}
                  </div>
                )}
              </div>
            </div>
            <ImageLightbox
              open={lightboxOpen}
              onOpenChange={setLightboxOpen}
              images={images}
              index={mainImageIndex}
              onIndexChange={(i) => setSelectedImage(images[i])}
              title={product.title}
            />

            {/* তথ্য */}
            <div className="2xl:col-span-4">
              {/* brand বাম পাশে, Wishlist আর Share ডান পাশে */}
              <div className="mb-1.5 flex items-center justify-between gap-3">
                {product.brand ? (
                  // শুধু brand-এর নাম (যেমন "HP"); চাপলে ওই brand-এর সব product
                  <Link
                    to={`/shop/listing?brand=${encodeURIComponent(product.brand)}`}
                    title={`More from ${product.brand}`}
                    className="text-sm font-semibold text-[#00684a] hover:underline"
                  >
                    {product.brand}
                  </Link>
                ) : (
                  <span />
                )}
                <div className="flex items-center gap-1">
                  {/* stock শেষ হলেও রাখা যায়: পরে wishlist-এ "Back in stock" দেখায় */}
                  <WishlistButton
                    productId={product._id}
                    title={product.title}
                    variant="text"
                  />
                  <button
                    type="button"
                    onClick={handleShare}
                    className="inline-flex items-center gap-1.5 rounded-md px-2 py-1 text-sm text-gray-500 hover:bg-gray-100 hover:text-[#00684a] cursor-pointer"
                  >
                    <Share2 className="size-4" />
                    Share
                  </button>
                </div>
              </div>
              <h1 className="text-xl lg:text-2xl xl:text-3xl font-semibold text-gray-900 leading-snug">
                {product.title}
              </h1>

              {/* rating: review না থাকলে সেটাই বলে */}
              <div className="mt-2 flex items-center gap-2 text-sm">
                {productReviews.length > 0 ? (
                  <>
                    <span className="flex items-center gap-0.5">
                      <StarRating rating={averageReview} />
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        setActiveTab("reviews");
                        tabsRef.current?.scrollIntoView({
                          behavior: "smooth",
                          block: "start",
                        });
                      }}
                      className="text-gray-500 hover:text-[#00684a] hover:underline cursor-pointer"
                    >
                      {averageReview.toFixed(1)} ({productReviews.length}{" "}
                      {productReviews.length === 1 ? "review" : "reviews"})
                    </button>
                  </>
                ) : (
                  <span className="text-gray-500">No reviews yet</span>
                )}
              </div>

              {/* দাম: listing-এর card-এর মতো */}
              <div className="mt-5">
                <p className="text-2xl lg:text-3xl font-bold text-[#00684a]">
                  Tk {formatPrice(finalPrice)}
                </p>
                {hasDiscount && (
                  <p className="mt-2 flex flex-wrap items-center gap-2 text-sm">
                    <span className="text-gray-400 line-through">
                      Tk {formatPrice(price)}
                    </span>
                    <span className="rounded bg-[#e6f4ef] px-2 py-0.5 font-semibold text-[#00684a]">
                      Save Tk {formatPrice(saved)}
                    </span>
                  </p>
                )}
              </div>

              <div className="mt-4">
                <StockStatus stock={totalStock} />
              </div>

              {/* Quick Overview (admin-এর লেখা, নয়তো specs থেকে বেছে নেওয়া);
                  দুটোই না থাকলে ছোট description, পুরোটা নিচের tab-এ */}
              {quickOverview.length > 0 ? (
                <div className="mt-5">
                  <h2 className="text-sm font-semibold text-gray-900">
                    Quick Overview
                  </h2>
                  <ul className="mt-2 space-y-1.5 text-sm">
                    {quickOverview.map((row, i) => (
                      <li
                        key={`${row.label}-${i}`}
                        className="flex gap-2 text-gray-600"
                      >
                        <span
                          className="mt-[7px] size-1.5 shrink-0 rounded-full bg-[#00684a]"
                          aria-hidden="true"
                        />
                        <span>
                          <span className="text-gray-500">{row.label}:</span>{" "}
                          <span className="font-medium text-gray-900">
                            {row.value}
                          </span>
                        </span>
                      </li>
                    ))}
                  </ul>
                  {specs.length > 0 && (
                    <button
                      type="button"
                      onClick={showAllSpecifications}
                      className="mt-2.5 text-sm font-medium text-[#00684a] hover:underline cursor-pointer"
                    >
                      View full specifications →
                    </button>
                  )}
                </div>
              ) : (
                description && (
                  <p className="mt-5 text-sm leading-relaxed text-gray-600 xl:pr-30">
                    {isLongDescription
                      ? `${description.slice(0, SHORT_DESCRIPTION_LENGTH).trimEnd()}… `
                      : description}
                    {isLongDescription && (
                      <button
                        type="button"
                        onClick={showFullDescription}
                        className="font-medium text-[#00684a] hover:underline cursor-pointer"
                      >
                        Read more
                      </button>
                    )}
                  </p>
                )
              )}

              {totalStock > 0 && (
                <div className="mt-6">
                  <h2 className="text-sm font-semibold text-gray-900">
                    Quantity
                  </h2>
                  <div className="mt-2 inline-flex items-center rounded-lg border border-gray-200 bg-white">
                    <button
                      type="button"
                      onClick={() => handleQuantity("minus")}
                      disabled={localQuantity <= 1}
                      className="grid place-items-center size-10 text-gray-700 hover:bg-gray-50 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer rounded-l-lg"
                    >
                      <Minus className="size-4" />
                      <span className="sr-only">Decrease quantity</span>
                    </button>
                    <span
                      className="w-12 text-center text-sm font-semibold"
                      aria-live="polite"
                    >
                      {localQuantity}
                    </span>
                    <button
                      type="button"
                      onClick={() => handleQuantity("plus")}
                      disabled={localQuantity >= totalStock}
                      className="grid place-items-center size-10 text-gray-700 hover:bg-gray-50 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer rounded-r-lg"
                    >
                      <Plus className="size-4" />
                      <span className="sr-only">Increase quantity</span>
                    </button>
                  </div>
                  {/* + বোতাম কেন বন্ধ হলো তা বোঝা যায় */}
                  {localQuantity >= totalStock && (
                    <p className="mt-1.5 text-xs text-gray-500">
                      Maximum available quantity
                    </p>
                  )}
                </div>
              )}

              <div className="mt-6">
                {totalStock === 0 ? (
                  <Button
                    disabled
                    size="lg"
                    className="w-full sm:w-64 bg-gray-200 text-gray-500 disabled:opacity-100"
                  >
                    Out of Stock
                  </Button>
                ) : (
                  <div className="flex flex-col sm:flex-row gap-3">
                    <Button
                      onClick={handleAddToCart}
                      size="lg"
                      aria-busy={cartStatus === "adding"}
                      className={`sm:w-56 cursor-pointer transition ${
                        cartStatus === "added"
                          ? "bg-[#e6f4ef] text-[#00684a] hover:bg-[#e6f4ef] ring-1 ring-inset ring-[#00684a]/30"
                          : "bg-[#00684a] hover:bg-[#00593f] text-white"
                      }`}
                    >
                      {cartStatus === "adding" ? (
                        <>
                          <Loader2 className="animate-spin" />
                          {currentCartItem ? "Updating…" : "Adding…"}
                        </>
                      ) : cartStatus === "added" ? (
                        <>
                          <Check strokeWidth={3} />
                          Added to Cart
                        </>
                      ) : (
                        <>
                          <ShoppingCart />
                          {currentCartItem ? "Update Cart" : "Add to Cart"}
                        </>
                      )}
                    </Button>
                    <Button
                      onClick={handleBuyNow}
                      disabled={buyingNow}
                      size="lg"
                      className="sm:w-56 bg-[#ffc53d] hover:bg-[#ffb703] text-[#003d2b] font-semibold cursor-pointer transition"
                    >
                      {buyingNow ? (
                        <Loader2 className="animate-spin" />
                      ) : (
                        <Zap />
                      )}
                      Buy Now
                    </Button>
                  </div>
                )}

                {/* cart-এ আগে থেকে থাকলে জানায় */}
                {currentCartItem && (
                  <p className="mt-3 text-sm text-gray-600">
                    <span className="font-semibold text-gray-900">
                      {currentCartItem.quantity}
                    </span>{" "}
                    already in your cart ·{" "}
                    <Link
                      to="/shop/cart"
                      className="font-medium text-[#00684a] hover:underline"
                    >
                      View cart
                    </Link>
                  </p>
                )}
                <span className="sr-only" aria-live="polite">
                  {cartStatus === "added" ? "Added to cart" : ""}
                </span>
              </div>
            </div>
          </div>

          {/* description আর review */}
          <div
            ref={tabsRef}
            className="scroll-mt-[140px] rounded-lg border border-gray-200 bg-white"
          >
            <div
              role="tablist"
              className="flex gap-2 px-4 sm:px-6 border-b border-gray-200"
            >
              {specs.length > 0 && (
                <button
                  type="button"
                  role="tab"
                  aria-selected={currentTab === "specifications"}
                  onClick={() => setActiveTab("specifications")}
                  className={tabClass("specifications")}
                >
                  Specifications
                </button>
              )}
              <button
                type="button"
                role="tab"
                aria-selected={currentTab === "description"}
                onClick={() => setActiveTab("description")}
                className={tabClass("description")}
              >
                Description
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={currentTab === "reviews"}
                onClick={() => setActiveTab("reviews")}
                className={tabClass("reviews")}
              >
                Reviews ({productReviews.length})
              </button>
            </div>

            <div className="p-4 sm:p-6 lg:p-8">
              {currentTab === "specifications" && specs.length > 0 && (
                <SpecsTable specs={specs} />
              )}

              {currentTab === "description" && (
                <p className="whitespace-pre-line text-sm sm:text-base leading-relaxed text-gray-700">
                  {description || "No description available."}
                </p>
              )}

              {currentTab === "reviews" && (
                <div className="grid lg:grid-cols-5 gap-10 lg:gap-12">
                  {/* review-গুলো */}
                  <div className="lg:col-span-3">
                    <h2 className="font-bold text-lg mb-5">Customer Reviews</h2>
                    <div className="flex flex-col gap-4">
                      {productReviews.length > 0 ? (
                        productReviews.map((review) => (
                          <div
                            key={review._id}
                            className="flex gap-4 p-4 border border-gray-200 rounded-lg"
                          >
                            <Avatar className="size-8">
                              <AvatarFallback className="bg-[#00684a] text-white">
                                {review?.fullName?.[0]?.toUpperCase() || "?"}
                              </AvatarFallback>
                            </Avatar>
                            <div className="w-full min-w-0">
                              <div className="flex flex-wrap items-center justify-between gap-2">
                                <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
                                  <h3 className="font-bold">
                                    {review?.fullName}
                                  </h3>
                                  {/* review শুধু তারাই দিতে পারে যাদের অর্ডার Delivered হয়েছে */}
                                  <span className="inline-flex items-center gap-1 text-xs font-medium text-[#00684a]">
                                    <BadgeCheck className="size-3.5" />
                                    Verified Purchase
                                  </span>
                                  <span className="text-muted-foreground text-sm">
                                    {formatTime(review?.updatedAt)}
                                  </span>
                                </div>
                                <div className="flex items-center gap-0.5">
                                  <StarRating rating={review?.rating} />
                                </div>
                              </div>
                              <p className="mt-2 text-gray-600 break-words">
                                {review?.reviewMessage}
                              </p>
                            </div>
                          </div>
                        ))
                      ) : (
                        <p className="text-sm text-gray-500">
                          No reviews yet. Customers who bought this product can
                          share their experience here.
                        </p>
                      )}
                    </div>

                    {/* review লেখা: login ছাড়া শুধু বার্তা */}
                    <div className="mt-10">
                      <Label className="font-bold text-lg">
                        Write a review
                      </Label>
                      {!user ? (
                        <p className="mt-2 text-sm text-gray-600">
                          Please{" "}
                          <Link
                            to="/auth/login"
                            // login-এর পরে এই product-এ ফিরে review লেখা যায়
                            onClick={rememberCurrentPage}
                            state={{ reason: "Log in to write a review." }}
                            className="font-medium text-[#00684a] hover:underline"
                          >
                            log in
                          </Link>{" "}
                          to write a review.
                        </p>
                      ) : !reviewEligibility ? (
                        <div className="mt-3 space-y-2">
                          <Skeleton className="h-5 w-40" />
                          <Skeleton className="h-24 w-full" />
                        </div>
                      ) : reviewEligibility.reason === "already-reviewed" ? (
                        <p className="mt-3 flex items-start gap-2 rounded-lg bg-[#e6f4ef] px-4 py-3 text-sm text-[#00593f]">
                          <BadgeCheck className="size-4 mt-0.5 shrink-0" />
                          <span>
                            You have already reviewed this product. Thank you
                            for sharing your experience!{" "}
                            <Link
                              to="/shop/account?tab=reviews"
                              className="font-medium underline underline-offset-2 hover:text-[#00684a]"
                            >
                              Edit your review
                            </Link>
                          </span>
                        </p>
                      ) : !reviewEligibility.canReview ? (
                        <p className="mt-3 rounded-lg border border-gray-200 bg-gray-50 px-4 py-3 text-sm text-gray-600">
                          Only customers who have received this product can
                          review it. Once your order is delivered, you can share
                          your experience here.
                        </p>
                      ) : (
                        <div className="mt-3 flex flex-col items-start gap-2">
                          <div className="flex items-center gap-1">
                            <StarRating
                              rating={rating}
                              handleChangeRating={setRating}
                            />
                            <span className="ml-2 text-sm text-gray-500">
                              {rating > 0 ? `${rating} / 5` : "Select a rating"}
                            </span>
                          </div>
                          <Textarea
                            name="reviewMsg"
                            value={reviewMsg}
                            onChange={(e) => setReviewMsg(e.target.value)}
                            placeholder="What did you like or dislike?"
                            className="min-h-30 mt-2"
                          />
                          <Button
                            onClick={handleAddReview}
                            disabled={
                              rating === 0 ||
                              reviewMsg.trim() === "" ||
                              submittingReview
                            }
                            size="lg"
                            className="mt-2 bg-[#00684a] hover:bg-[#00593f] text-white transition cursor-pointer"
                          >
                            {submittingReview ? "Submitting…" : "Submit Review"}
                          </Button>
                        </div>
                      )}
                    </div>
                  </div>

                  {/* rating-এর ভাগ: বড় করে গড়, তারপর কোন star কতজন */}
                  <div className="lg:col-span-2">
                    <h2 className="font-bold text-lg mb-4">
                      Ratings & Reviews
                    </h2>
                    <div className="flex items-center gap-4 mb-6">
                      <span className="text-4xl font-bold text-gray-900">
                        {averageReview.toFixed(1)}
                      </span>
                      <div>
                        <div className="flex items-center gap-0.5">
                          <StarRating rating={averageReview} />
                        </div>
                        <p className="mt-1 text-sm text-gray-500">
                          {productReviews.length === 0
                            ? "No reviews yet"
                            : `Based on ${productReviews.length} ${
                                productReviews.length === 1
                                  ? "review"
                                  : "reviews"
                              }`}
                        </p>
                      </div>
                    </div>
                    <div className="flex flex-col gap-2.5">
                      {ratingCounts.map(({ star, count }) => {
                        const percent =
                          productReviews.length > 0
                            ? (count / productReviews.length) * 100
                            : 0;
                        return (
                          <div key={star} className="flex items-center gap-3">
                            <span className="flex items-center gap-1 w-8 shrink-0 text-sm text-gray-600">
                              {star}
                              <Star className="size-3.5 fill-[#ffc53d] text-[#ffc53d]" />
                            </span>
                            <div className="flex-1 h-2 rounded-full bg-gray-200 overflow-hidden">
                              <div
                                className="h-full rounded-full bg-[#00684a] transition-all duration-500"
                                style={{ width: `${percent}%` }}
                              />
                            </div>
                            <span className="w-8 shrink-0 text-right text-sm text-gray-500">
                              {count}
                            </span>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* একই category/brand-এর অন্য product (কিছু না মিললে লুকানো) */}
          <RelatedProducts productId={id} />
        </>
      )}
    </div>
  );
};

export default ShoppingProductDetails;
