import { Button } from "@/components/ui/button";
import {
  ChevronLeft,
  ChevronRight,
  Send,
  Star,
} from "lucide-react";
import gadgets from "@/assets/gadgets.png";
import { useEffect, useRef, useState } from "react";
import axios from "axios";
import usePageTitle from "@/hooks/use-page-title";
import useCategories from "@/hooks/use-categories";
import { useDispatch, useSelector } from "react-redux";
import {
  fetchAllFilteredProducts,
  fetchProductDetails,
  fetchHomeSections,
} from "@/store/shop/products-slice";
import ShoppingProductTile from "./product-tile";
import FeatureBanner from "@/components/shopping-view/feature-banner";
import useCategoryNavigate from "@/hooks/use-category-navigate";
import RecentlyViewed from "@/components/shopping-view/recently-viewed";
import { useNavigate } from "react-router-dom";
import { addToCart, fetchCartItems } from "@/store/shop/cart-slice";
import { toast } from "sonner";
import { HomePageSkeleton } from "@/components/shopping-view/page-skeletons";

const ProductRow = ({
  title,
  products,
  handleGetProductDetails,
  handleAddToCart,
  background = "white",
}) => {
  const scrollerRef = useRef(null);
  const [canScrollLeft, setCanScrollLeft] = useState(false);
  const [canScrollRight, setCanScrollRight] = useState(false);

  const updateArrows = () => {
    const scroller = scrollerRef.current;
    if (!scroller) return;
    setCanScrollLeft(scroller.scrollLeft > 4);
    setCanScrollRight(
      scroller.scrollLeft + scroller.clientWidth < scroller.scrollWidth - 4,
    );
  };

  useEffect(() => {
    updateArrows();
    const scroller = scrollerRef.current;
    if (!scroller) return;
    scroller.addEventListener("scroll", updateArrows);
    window.addEventListener("resize", updateArrows);
    return () => {
      scroller.removeEventListener("scroll", updateArrows);
      window.removeEventListener("resize", updateArrows);
    };
  }, [products]);

  const scrollRow = (direction) => {
    const scroller = scrollerRef.current;
    if (!scroller) return;
    scroller.scrollBy({
      left: direction * scroller.clientWidth,
      behavior: "smooth",
    });
  };

  if (!products?.length) return null;

  return (
    <section
      className={`py-12 ${background === "gray" ? "bg-gray-50" : "bg-white"}`}
      aria-label={title}
    >
      <div className="px-6 xl:px-30">
        <div className="flex items-center justify-between gap-4 mb-8">
          <h2 className="text-xl lg:text-2xl font-bold">{title}</h2>
          <div className="hidden sm:flex items-center gap-2">
            {(canScrollLeft || canScrollRight) && (
              <>
                <Button
                  type="button"
                  variant="outline"
                  size="icon"
                  disabled={!canScrollLeft}
                  onClick={() => scrollRow(-1)}
                  aria-label={`Previous ${title}`}
                  className="size-9 rounded-full"
                >
                  <ChevronLeft className="size-5" />
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  size="icon"
                  disabled={!canScrollRight}
                  onClick={() => scrollRow(1)}
                  aria-label={`Next ${title}`}
                  className="size-9 rounded-full"
                >
                  <ChevronRight className="size-5" />
                </Button>
              </>
            )}
          </div>
        </div>
        <div
          ref={scrollerRef}
          className="-mx-6 px-6 sm:mx-0 sm:px-0 flex gap-4 sm:gap-6 overflow-x-auto scroll-smooth snap-x snap-mandatory pb-3 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
        >
          {products.map((product) => (
            <div
              key={product._id}
              className="w-[46%] sm:w-[31%] md:w-[23%] lg:w-[calc((100%-96px)/5)] 2xl:w-[calc((100%-96px)/5)] shrink-0 snap-start"
            >
              <ShoppingProductTile
                product={product}
                handleGetProductDetails={handleGetProductDetails}
                handleAddToCart={handleAddToCart}
              />
            </div>
          ))}
        </div>
      </div>
    </section>
  );
};

const ShoppingHome = () => {
  // admin panel-এর category (ক্রম আর ছবি সেখান থেকেই)
  const categoriesWithImage = useCategories();
  usePageTitle("UltraGadgets: Gadgets & Electronics Shop in Bangladesh", {
    full: true,
  });
  const { homeSections, homeSectionsLoading } = useSelector(
    (state) => state.shopProducts,
  );
  const [newsletterEmail, setNewsletterEmail] = useState("");
  const [newsletterStatus, setNewsletterStatus] = useState(null);
  const [subscribing, setSubscribing] = useState(false);
  const goToCategory = useCategoryNavigate();

  const { cartItems } = useSelector((state) => state.shopCart);
  const { user } = useSelector((state) => state.auth);
  const dispatch = useDispatch();
  const navigate = useNavigate();

  const handleNavigateToListingPage = (getCurrentItem, section) => {
    sessionStorage.removeItem("filters");

    const currentFilter = {
      [section]: [getCurrentItem.id],
    };

    sessionStorage.setItem("filters", JSON.stringify(currentFilter));
    navigate("/shop/listing");
  };

  const handleGetProductDetails = (getCurrentProductId) => {
    dispatch(fetchProductDetails(getCurrentProductId));
  };

  const handleAddToCart = (getCurrentProductId, getTotalStock) => {
    let getCartItems = cartItems.items || [];

    if (getCartItems.length) {
      const indexOfCurrentItem = getCartItems.findIndex(
        (item) => item.productId === getCurrentProductId,
      );

      if (indexOfCurrentItem > -1) {
        const getQuantity = getCartItems[indexOfCurrentItem].quantity;

        if (getQuantity + 1 > getTotalStock) {
          toast.error(
            `Only ${getQuantity} quantity can be added for this product`,
          );
          return Promise.resolve(false);
        }
      }
    }

    // card "Added ✓" দেখাবে কিনা তা জানতে সফল হলে true ফেরত দেয়
    return dispatch(
      addToCart({
        userId: user?.id,
        productId: getCurrentProductId,
        quantity: 1,
      }),
    ).then((data) => {
      if (data?.payload?.success) {
        dispatch(fetchCartItems(user?.id));
        toast.success("Added to cart");
        return true;
      }
      return false;
    });
  };

  useEffect(() => {
    dispatch(
      fetchAllFilteredProducts({
        filterParams: {},
        sortParams: "price-lowtohigh",
      }),
    );
  }, [dispatch]);

  useEffect(() => {
    dispatch(fetchHomeSections());
  }, [dispatch]);

  const handleNewsletterSubmit = async (event) => {
    event.preventDefault();
    if (subscribing) return;
    setSubscribing(true);
    setNewsletterStatus(null);
    try {
      const { data } = await axios.post(
        `${import.meta.env.VITE_API_URL}/api/shop/newsletter/subscribe`,
        { email: newsletterEmail },
      );
      setNewsletterStatus({
        type: "success",
        message: data?.welcomeCode
          ? `Welcome! Use ${data.welcomeCode} for ${data.welcomeDiscount}% off your first order.`
          : data?.message || "You're subscribed.",
      });
      setNewsletterEmail("");
    } catch (error) {
      setNewsletterStatus({
        type: "error",
        message:
          error?.response?.data?.message ||
          "Could not subscribe. Please try again.",
      });
    } finally {
      setSubscribing(false);
    }
  };

  if (homeSectionsLoading) {
    return <HomePageSkeleton />;
  }

  return (
    <div className="flex flex-col min-h-screen bg-gray-50">
      {/* feature banner section */}
      <FeatureBanner
        onShopNow={(slide) => goToCategory(slide.category, slide.brand)}
      />

      <ProductRow
        title="Featured Products"
        products={homeSections.featured}
        background="white"
        handleGetProductDetails={handleGetProductDetails}
        handleAddToCart={handleAddToCart}
      />
      <ProductRow
        title="New Arrivals"
        products={homeSections.newArrivals}
        background="gray"
        handleGetProductDetails={handleGetProductDetails}
        handleAddToCart={handleAddToCart}
      />
      {/* shop by category section */}
      <section className="py-12 lg:py-16 bg-white">
        <div className="px-6 xl:px-30">
          <div className="flex items-center justify-between gap-4 mb-8">
            <h2 className="text-xl lg:text-2xl font-bold">Shop By Category</h2>
          </div>

          {/* flex-wrap + justify-center: শেষ লাইনে category কম থাকলে সেগুলো মাঝখানে বসে */}
          <div className="flex flex-wrap justify-center gap-y-6">
            {categoriesWithImage.map((categoryItem) => (
              <button
                key={categoryItem.id}
                type="button"
                onClick={() =>
                  handleNavigateToListingPage(categoryItem, "category")
                }
                className="group w-1/3 md:w-1/5 flex flex-col items-center p-2 sm:p-4 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#00684a] rounded-lg"
              >
                <div className="size-16 sm:size-20 flex items-center justify-center mb-3 sm:mb-4">
                  {categoryItem.image ? (
                    <img
                      src={categoryItem.image}
                      alt={categoryItem.label}
                      className="w-full h-full object-contain transition-transform duration-300 group-hover:scale-110"
                    />
                  ) : (
                    // ছবি না থাকলে নামের প্রথম অক্ষর
                    <span className="grid size-full place-items-center rounded-full bg-[#e6f4ef] text-2xl font-bold text-[#00684a] transition-transform duration-300 group-hover:scale-110">
                      {categoryItem.label.charAt(0)}
                    </span>
                  )}
                </div>
                <span className="text-sm sm:text-base font-semibold text-gray-900 transition-colors duration-300 group-hover:text-[#00684a]">
                  {categoryItem.label}
                </span>
              </button>
            ))}
          </div>
        </div>
      </section>

      {homeSections.brands?.length > 0 && (
        <section className="py-12 bg-gray-50" aria-labelledby="top-brands">
          <div className="px-6 xl:px-30">
            <h2 id="top-brands" className="text-xl lg:text-2xl font-bold mb-8">
              Top Brands
            </h2>
            <div className="-mx-6 px-6 sm:mx-0 sm:px-0 grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-4">
              {homeSections.brands.slice(0, 12).map((brand) => (
                <button
                  type="button"
                  key={brand.name}
                  onClick={() =>
                    navigate(
                      `/shop/listing?brand=${encodeURIComponent(brand.name)}`,
                    )
                  }
                  className="h-24 rounded-lg border border-gray-200 bg-white p-3 flex flex-col items-center justify-center gap-2 hover:border-[#00684a] hover:shadow-sm cursor-pointer"
                >
                  {brand.image ? (
                    <img
                      src={brand.image}
                      alt={brand.name}
                      className="h-12 w-full object-contain"
                    />
                  ) : (
                    <span className="grid size-12 place-items-center rounded-full bg-[#e6f4ef] text-sm font-bold text-[#00684a]">
                      {brand.name.charAt(0).toUpperCase()}
                    </span>
                  )}
                  <span className="text-sm font-semibold">{brand.name}</span>
                </button>
              ))}
            </div>
          </div>
        </section>
      )}

      <ProductRow
        title="Best Sellers"
        products={homeSections.bestSellers}
        background="white"
        handleGetProductDetails={handleGetProductDetails}
        handleAddToCart={handleAddToCart}
      />

      {/* আগে দেখা product (ফিরে আসা ক্রেতার জন্য; প্রথমবার এলে লুকানো) */}
      <RecentlyViewed background="gray" />

      {homeSections.reviews?.length > 0 && (
        <section className="py-12 bg-white" aria-labelledby="customer-reviews">
          <div className="px-6 xl:px-30">
            <h2 id="customer-reviews" className="text-xl lg:text-2xl font-bold mb-8">
              Customer Reviews
            </h2>
            <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-5">
              {homeSections.reviews.slice(0, 3).map((review) => (
                <article
                  key={review._id}
                  className="rounded-lg border border-gray-200 bg-white p-5"
                >
                  <div className="flex items-center gap-1 text-amber-500" aria-label={`${review.rating} out of 5 stars`}>
                    {Array.from({ length: 5 }).map((_, index) => (
                      <Star
                        key={index}
                        className={`size-4 ${index < review.rating ? "fill-current" : "text-gray-300"}`}
                      />
                    ))}
                  </div>
                  <p className="mt-3 text-sm text-gray-700 line-clamp-4">
                    “{review.message}”
                  </p>
                  <p className="mt-4 text-sm font-bold">{review.name}</p>
                  <p className="mt-1 text-xs text-gray-500 line-clamp-1">
                    {review.productTitle}
                  </p>
                </article>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* newsletter section */}
      <section className="py-12 bg-white">
        <div className="px-6 xl:px-30">
          <div className="bg-[#d1ede4] flex items-center justify-between p-4 sm:p-10 lg:px-14 lg:py-20 rounded-lg relative">
            <div>
              <h2 className="text-2xl lg:text-3xl font-bold mb-4">
                Get exclusive tech deals
              </h2>
              <h4 className="text-muted-foreground text-sm mb-8">
                Get new arrivals and exclusive deals
              </h4>
              <form
                onSubmit={handleNewsletterSubmit}
                className="bg-white flex items-center w-full h-10 lg:h-12 rounded-full"
              >
                <Send className="size-7 mx-3 lg:mx-5 shrink-0 text-gray-500" />
                <input
                  type="email"
                  required
                  value={newsletterEmail}
                  onChange={(event) => setNewsletterEmail(event.target.value)}
                  placeholder="Enter your email"
                  className="w-full outline-none border-none pr-5 max-sm:text-sm"
                />
                <Button
                  type="submit"
                  disabled={subscribing}
                  className="rounded-full h-full shrink-0 sm:px-10 bg-[#00684a] hover:bg-[#00593f] cursor-pointer"
                >
                  {subscribing ? "Joining…" : "Subscribe"}
                </Button>
              </form>
              {newsletterStatus && (
                <p
                  role="status"
                  className={`mt-3 text-sm font-semibold ${
                    newsletterStatus.type === "success"
                      ? "text-[#00684a]"
                      : "text-red-700"
                  }`}
                >
                  {newsletterStatus.message}
                </p>
              )}
            </div>
            <div className="w-110 absolute bottom-0 right-0 rounded-lg overflow-hidden hidden lg:block">
              <img src={gadgets} alt="gadgets image" className="w-full" />
            </div>
          </div>
        </div>
      </section>
    </div>
  );
};

export default ShoppingHome;
