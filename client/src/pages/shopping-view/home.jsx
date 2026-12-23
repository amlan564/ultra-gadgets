import { Button } from "@/components/ui/button";
import {
  ChevronRight,
  Handshake,
  RotateCcw,
  Send,
  Shield,
  Truck,
} from "lucide-react";
import gadgets from "@/assets/gadgets.png";
import { useEffect } from "react";
import usePageTitle from "@/hooks/use-page-title";
import useCategories from "@/hooks/use-categories";
import { useDispatch, useSelector } from "react-redux";
import {
  fetchAllFilteredProducts,
  fetchProductDetails,
  fetchFeaturedProducts,
} from "@/store/shop/products-slice";
import ShoppingProductTile from "./product-tile";
import FeatureBanner from "@/components/shopping-view/feature-banner";
import useCategoryNavigate from "@/hooks/use-category-navigate";
import RecentlyViewed from "@/components/shopping-view/recently-viewed";
import { useNavigate } from "react-router-dom";
import { addToCart, fetchCartItems } from "@/store/shop/cart-slice";
import { toast } from "sonner";

const serviceHighlights = [
  {
    id: "free-delivery",
    title: "Free Delivery",
    description: "On orders Tk 5000+",
    icon: <Truck className="size-14 text-blue-500" />,
  },
  {
    id: "easy-returns",
    title: "Easy Returns",
    description: "7 day policy",
    icon: <RotateCcw className="size-14 text-[#00684a]" />,
  },
  {
    id: "warranty",
    title: "Warranty",
    description: "Official warranty",
    icon: <Shield className="size-14 text-violet-700" />,
  },
  {
    id: "support",
    title: "24/7 Support",
    description: "Always here",
    icon: <Handshake className="size-14 text-orange-700" />,
  },
];

const ShoppingHome = () => {
  // admin panel-এর category (ক্রম আর ছবি সেখান থেকেই)
  const categoriesWithImage = useCategories();
  usePageTitle("UltraGadgets: Gadgets & Electronics Shop in Bangladesh", {
    full: true,
  });
  const { featuredProducts } = useSelector((state) => state.shopProducts);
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
    dispatch(fetchFeaturedProducts());
  }, [dispatch]);

  return (
    <div className="flex flex-col min-h-screen bg-gray-50">
      {/* feature banner section */}
      <FeatureBanner
        onShopNow={(slide) => goToCategory(slide.category, slide.brand)}
      />

      {/* feature products section */}
      <section className="py-12">
        <div className="px-6 xl:px-30">
          <div className="flex items-center justify-between mb-8">
            <h2 className="text-xl lg:text-2xl font-bold">Featured Products</h2>
            <Button
              variant="outline"
              className="flex items-center shrink-0 border-[#00684a] text-[#00684a] hover:bg-[#00684a] hover:text-white cursor-pointer transition-colors"
              onClick={() => navigate("/shop/listing")}
            >
              View All
              <ChevronRight className="w-4 h-4" />
            </Button>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 2xl:grid-cols-5 gap-6">
            {featuredProducts && featuredProducts.length > 0
              ? featuredProducts.map((productItem, index) => (
                  <ShoppingProductTile
                    key={index}
                    product={productItem}
                    handleGetProductDetails={handleGetProductDetails}
                    handleAddToCart={handleAddToCart}
                  />
                ))
              : null}
          </div>
        </div>
      </section>

      {/* shop by category section */}
      <section className="py-12 lg:py-16 bg-white">
        <div className="px-6 xl:px-30">
          <div className="flex items-center justify-between gap-4 mb-8">
            <h2 className="text-xl lg:text-2xl font-bold">Shop By Category</h2>
            <Button
              variant="outline"
              className="flex items-center shrink-0 border-[#00684a] text-[#00684a] hover:bg-[#00684a] hover:text-white cursor-pointer transition-colors"
              onClick={() => navigate("/shop/listing")}
            >
              View All
              <ChevronRight className="w-4 h-4" />
            </Button>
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

      {/* আগে দেখা product (ফিরে আসা ক্রেতার জন্য; প্রথমবার এলে লুকানো) */}
      <RecentlyViewed />

      {/* service highlights section */}
      <section className="py-12">
        <div className="px-6 xl:px-30">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {serviceHighlights.map((serviceItem) => (
              <div
                key={serviceItem.id}
                className="bg-gray-200 flex items-center gap-4 p-4 rounded-lg"
              >
                {serviceItem.icon}
                <div>
                  <h2 className="font-bold mb-1">{serviceItem.title}</h2>
                  <h4 className="text-sm text-muted-foreground">
                    {serviceItem.description}
                  </h4>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* newsletter section */}
      <section className="py-12">
        <div className="px-6 xl:px-30">
          <div className="bg-[#d1ede4] flex items-center justify-between p-4 sm:p-10 lg:px-14 lg:py-20 rounded-lg relative">
            <div>
              <h2 className="text-2xl lg:text-3xl font-bold mb-4">
                Get exclusive tech deals
              </h2>
              <h4 className="text-muted-foreground text-sm mb-8">
                Subscribe and get 10% off your first order
              </h4>
              <div className="bg-white flex items-center w-full h-10 lg:h-12 rounded-full">
                <Send className="size-7 mx-3 lg:mx-5 text-gray-500" />
                <input
                  type="email"
                  placeholder="Enter your email"
                  className="w-full outline-none border-none pr-5 max-sm:text-sm"
                />
                <Button className="rounded-full h-full sm:px-10 bg-[#00684a] hover:bg-[#00593f] cursor-pointer">
                  Subscribe
                </Button>
              </div>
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
