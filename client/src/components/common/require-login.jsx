import { useSelector } from "react-redux";
import { Navigate, useLocation } from "react-router-dom";
import { rememberRedirect } from "@/lib/auth-token";
import { recentExpiryReason } from "@/lib/session-expiry";

// account লাগে এমন পাতা (Checkout, Account, Wishlist, Payment, Order Placed)।
// login না থাকলে login পাতায় পাঠায়, আর login-এর পরে এই পাতাতেই ফেরে।
// message: login পাতার heading-এর নিচে যা দেখায় (যেমন "checkout করতে login করুন")।
// fallback: reload দিলে login যাচাই শেষ না হওয়া পর্যন্ত যা দেখায় (পাতার নিজের আকারের skeleton)
const RequireLogin = ({ children, fallback = null, message }) => {
  const { user, isAuthChecking } = useSelector((state) => state.auth);
  const location = useLocation();
  if (isAuthChecking) return fallback;

  if (!user) {
    rememberRedirect(location.pathname + location.search);
    // এইমাত্র login-এর মেয়াদ শেষ হলে সেটাই আসল কারণ
    const reason = recentExpiryReason() || message;
    return (
      <Navigate
        to="/auth/login"
        replace
        state={reason ? { reason } : undefined}
      />
    );
  }

  return children;
};

export default RequireLogin;
