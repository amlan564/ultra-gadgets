import { useEffect } from "react";
import { Navigate, useLocation } from "react-router-dom";
import { clearRedirect, peekRedirect } from "@/lib/auth-token";
import { AdminLayoutSkeleton } from "../admin-view/skeletons";

const CheckAuth = ({ isAuthenticated, user, isAuthChecking, children }) => {
  const location = useLocation();

  // login হয়ে গেলে "login-এর পরে কোথায় ফিরবে" মুছে দেয় (Navigate সেখানে নিয়ে যাওয়ার পরে)
  useEffect(() => {
    if (isAuthenticated) clearRedirect();
  }, [isAuthenticated]);

  // "login করা আছে কিনা" যাচাই চলার সময়
  if (isAuthChecking) {
    // shop login ছাড়াও দেখা যায়, তাই অপেক্ষা না করে সাথে সাথে দেখায়;
    // যাচাই শেষ হলে header-এ নাম আসে
    // login/sign up-ও সাথে সাথে দেখায় (দোকানের header সহ); login করা থাকলে যাচাই শেষে সরিয়ে দেয়
    if (
      location.pathname.includes("/shop") ||
      location.pathname.startsWith("/auth")
    )
      return <>{children}</>;
    // admin-এর তথ্য যাচাইয়ের আগে দেখানো যায় না: panel-এর আকারের ধূসর বাক্স
    if (location.pathname.includes("/admin")) return <AdminLayoutSkeleton />;
    // "/": মুহূর্তের জন্য ফাঁকা, তারপর ঠিক জায়গায় যায়
    return null;
  }

  if (location.pathname === "/") {
    if (!isAuthenticated) {
      // return <Navigate to="/auth/login" />;
      // allow unauthenticated users to access the shop
      return <Navigate to="/shop/home" />;
    } else {
      if (user?.role === "admin") {
        return <Navigate to="/admin/dashboard" />;
      } else {
        return <Navigate to="/shop/home" />;
      }
    }
  }

  if (
    !isAuthenticated &&
    !(
      location.pathname.includes("/login") ||
      location.pathname.includes("/register") ||
      // password ভুলে গেলে: login ছাড়াই খোলা যায়
      location.pathname.startsWith("/auth/") ||
      // added shop path to allow unauthenticated users to access the shop
      location.pathname.includes("/shop")
    )
  ) {
    return <Navigate to="/auth/login" />;
  }
  if (
    isAuthenticated &&
    (location.pathname.includes("/login") ||
      location.pathname.includes("/register") ||
      // নতুন password দিয়ে login হয়ে গেলে reset পাতা থেকেও সরে যায়
      location.pathname.startsWith("/auth/"))
  ) {
    if (user?.role === "admin") {
      return <Navigate to="/admin/dashboard" />;
    } else {
      // মেয়াদ শেষ হওয়ায় login করতে হলে, যেখানে ছিল সেখানেই ফেরে
      return <Navigate to={peekRedirect() || "/shop/home"} replace />;
    }
  }

  if (
    isAuthenticated &&
    user?.role !== "admin" &&
    location.pathname.includes("admin")
  ) {
    return <Navigate to="/unauth-page" />;
  }

  if (
    isAuthenticated &&
    user?.role === "admin" &&
    location.pathname.includes("shop")
  ) {
    return <Navigate to="/admin/dashboard" />;
  }

  return <>{children}</>;
};

export default CheckAuth;
