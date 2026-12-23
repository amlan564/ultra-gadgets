import usePageTitle from "@/hooks/use-page-title";
import { Link, Outlet, useLocation } from "react-router-dom";
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from "@/components/ui/breadcrumb";
import ShoppingHeader from "../shopping-view/header";
import ShoppingFooter from "../shopping-view/footer";

// login আর sign up: দোকানের একই header আর footer, উপরে breadcrumb, মাঝখানে form
// (ক্রেতা search, category, cart সব জায়গায় যেতে পারে, পাতাটা সাইটেরই অংশ মনে হয়)
const AuthLayout = () => {
  const { pathname } = useLocation();
  const pageLabel = pathname.includes("/register")
    ? "Register"
    : pathname.includes("/forgot-password")
      ? "Forgot Password"
      : pathname.includes("/reset-password")
        ? "Reset Password"
        : "Login";

  // browser tab-এ page-এর নাম (যেমন "Login | UltraGadgets")
  usePageTitle(pageLabel);

  return (
    <div className="flex min-h-screen flex-col overflow-x-clip bg-gray-50">
      <ShoppingHeader />
      {/* header-এর উচ্চতা shop-এর layout-এর মতোই */}
      <main className="mt-[108px] flex w-full flex-1 flex-col lg:mt-[116px]">
        {/* breadcrumb: cart page-এর মতো একই জায়গায় */}
        <div className="px-4 sm:px-6 xl:px-30 pt-5 lg:pt-6">
          <Breadcrumb>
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
                <BreadcrumbPage>{pageLabel}</BreadcrumbPage>
              </BreadcrumbItem>
            </BreadcrumbList>
          </Breadcrumb>
        </div>
        <div className="flex flex-1 items-center justify-center px-4 py-8 sm:py-12">
          <Outlet />
        </div>
      </main>
      <ShoppingFooter />
    </div>
  );
};

export default AuthLayout;
