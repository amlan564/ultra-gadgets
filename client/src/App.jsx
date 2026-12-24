import { Routes, Route, useNavigate } from "react-router-dom";
import "./App.css";
import AuthLayout from "./components/auth/layout";
import AuthLogin from "./pages/auth/login";
import AuthRegister from "./pages/auth/register";
import ForgotPassword from "./pages/auth/forgot-password";
import ResetPassword from "./pages/auth/reset-password";
import ShoppingLayout from "./components/shopping-view/layout";
import NotFound from "./pages/not-found";
import ShoppingHome from "./pages/shopping-view/home";
import ShoppingListing from "./pages/shopping-view/listing";
import CheckAuth from "./components/common/check-auth";
import UnauthPage from "./pages/unauth-page";
import { useDispatch, useSelector } from "react-redux";
import { lazy, Suspense, useEffect } from "react";
import { checkAuth, resetTokenAndCredentials } from "./store/auth-slice";
import { setSessionNavigate } from "./lib/session-expiry";
import { TOKEN_STORAGE_KEY } from "./lib/auth-token";
import RequireLogin from "./components/common/require-login";
import { AdminLayoutSkeleton } from "./components/admin-view/skeletons";
import {
  AccountPageSkeleton,
  PaymentPageSkeleton,
} from "./components/shopping-view/page-skeletons";

// প্রথমবার সাইট খোলার সময় এগুলো লাগে না: আলাদা ফাইলে থাকে, পাতায় গেলে তবেই আসে।
// admin-এর পুরো অংশ আর payment (Stripe) সাধারণ ক্রেতার browser-এ আর আসেই না
const loadProductDetails = () =>
  import("./pages/shopping-view/product-details");
const loadCart = () => import("./pages/shopping-view/cart");
const AdminLayout = lazy(() => import("./components/admin-view/layout"));
const AdminDashboard = lazy(() => import("./pages/admin-view/dashboard"));
const AdminOrders = lazy(() => import("./pages/admin-view/orders"));
const AdminProducts = lazy(() => import("./pages/admin-view/products"));
const AdminBanners = lazy(() => import("./pages/admin-view/banners"));
const AdminPromoCodes = lazy(() => import("./pages/admin-view/promo-codes"));
const AdminCategories = lazy(() => import("./pages/admin-view/categories"));
const AdminBrands = lazy(() => import("./pages/admin-view/brands"));
const ShoppingCartPage = lazy(loadCart);
const ShoppingAccount = lazy(() => import("./pages/shopping-view/account"));
const Payment = lazy(() => import("./pages/shopping-view/payment"));
const OrderPlaced = lazy(() => import("./pages/shopping-view/order-placed"));
const ShoppingProductDetails = lazy(loadProductDetails);
const ShoppingCheckoutPage = lazy(
  () => import("./pages/shopping-view/checkout"),
);
const ShoppingPolicies = lazy(() => import("./pages/shopping-view/policies"));
const ShoppingWishlist = lazy(() => import("./pages/shopping-view/wishlist"));

function App() {
  const { isAuthenticated, user, isAuthChecking } = useSelector(
    (state) => state.auth,
  );
  const dispatch = useDispatch();

  useEffect(() => {
    dispatch(checkAuth());
  }, [dispatch]);

  // প্রথম পাতা খোলা হয়ে গেলে, browser ফাঁকা থাকলে product আর cart-এর পাতা আগেভাগে এনে রাখে,
  // যাতে ক্রেতা product-এ চাপলে অপেক্ষা করতে না হয়
  useEffect(() => {
    const prefetch = () => {
      loadProductDetails();
      loadCart();
    };
    if ("requestIdleCallback" in window) {
      const id = window.requestIdleCallback(prefetch, { timeout: 4000 });
      return () => window.cancelIdleCallback(id);
    }
    const timer = setTimeout(prefetch, 2500);
    return () => clearTimeout(timer);
  }, []);

  // মেয়াদ শেষ হলে login পাতায় নেওয়ার জন্য (lib/session-expiry)
  const navigate = useNavigate();
  useEffect(() => {
    setSessionNavigate(navigate);
  }, [navigate]);

  // অন্য tab-এ log out করলে এখানেও; অন্য tab-এ login করলে এখানেও login দেখায়।
  // token নবায়ন (দুটোই আছে, শুধু বদলেছে) উপেক্ষা করে, নইলে দুই tab একে অপরকে বারবার জাগাত
  useEffect(() => {
    const onStorage = (e) => {
      if (e.key !== TOKEN_STORAGE_KEY) return;
      if (!e.newValue) dispatch(resetTokenAndCredentials());
      else if (!e.oldValue) dispatch(checkAuth());
    };
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, [dispatch]);

  return (
    // overflow-x-clip: পাশে scroll আটকায়; overflow-hidden দিলে ভেতরের sticky জিনিস
    // (checkout-এর Order Summary, listing-এর filter) scroll-এর সময় আটকে থাকত না
    <div className="flex flex-col overflow-x-clip">
      {/* common components */}
      {/* admin-এর layout আলাদা ফাইলে: আসার সময় panel-এর আকারের ধূসর বাক্স।
          দোকানের পাতাগুলোর অপেক্ষা ShoppingLayout নিজে দেখায় (header/footer থেকে যায়) */}
      <Suspense fallback={<AdminLayoutSkeleton />}>
        <Routes>
          <Route
            path="/"
            element={
              <CheckAuth
                isAuthenticated={isAuthenticated}
                user={user}
                isAuthChecking={isAuthChecking}
              ></CheckAuth>
            }
          />
          <Route
            path="/auth"
            element={
              <CheckAuth
                isAuthenticated={isAuthenticated}
                user={user}
                isAuthChecking={isAuthChecking}
              >
                <AuthLayout />
              </CheckAuth>
            }
          >
            <Route path="login" element={<AuthLogin />} />
            <Route path="register" element={<AuthRegister />} />
            <Route path="forgot-password" element={<ForgotPassword />} />
            <Route path="reset-password" element={<ResetPassword />} />
          </Route>
          <Route
            path="/admin"
            element={
              <CheckAuth
                isAuthenticated={isAuthenticated}
                user={user}
                isAuthChecking={isAuthChecking}
              >
                <AdminLayout />
              </CheckAuth>
            }
          >
            <Route path="dashboard" element={<AdminDashboard />} />
            <Route path="banners" element={<AdminBanners />} />
            <Route path="orders" element={<AdminOrders />} />
            <Route path="products" element={<AdminProducts />} />
            <Route path="promo-codes" element={<AdminPromoCodes />} />
            <Route path="categories" element={<AdminCategories />} />
            <Route path="brands" element={<AdminBrands />} />
          </Route>
          <Route
            path="/shop"
            element={
              <CheckAuth
                isAuthenticated={isAuthenticated}
                user={user}
                isAuthChecking={isAuthChecking}
              >
                <ShoppingLayout />
              </CheckAuth>
            }
          >
            <Route path="home" element={<ShoppingHome />} />
            <Route path="listing" element={<ShoppingListing />} />
            <Route path="product/:id" element={<ShoppingProductDetails />} />
            <Route path="cart" element={<ShoppingCartPage />} />
            <Route
              path="checkout"
              element={
                <RequireLogin message="Log in to continue to checkout. Your cart is saved.">
                  <ShoppingCheckoutPage />
                </RequireLogin>
              }
            />
            <Route path="policies" element={<ShoppingPolicies />} />
            <Route
              path="wishlist"
              element={
                <RequireLogin message="Log in to see your wishlist.">
                  <ShoppingWishlist />
                </RequireLogin>
              }
            />
            <Route
              path="account"
              element={
                <RequireLogin
                  fallback={<AccountPageSkeleton />}
                  message="Log in to see your orders and account."
                >
                  <ShoppingAccount />
                </RequireLogin>
              }
            />
            <Route
              path="payment"
              element={
                <RequireLogin fallback={<PaymentPageSkeleton />}>
                  <Payment />
                </RequireLogin>
              }
            />
            <Route
              path="order-placed"
              element={
                <RequireLogin>
                  <OrderPlaced />
                </RequireLogin>
              }
            />
          </Route>
          <Route path="*" element={<NotFound />}></Route>
          <Route path="/unauth-page" element={<UnauthPage />}></Route>
        </Routes>
      </Suspense>
    </div>
  );
}

export default App;
