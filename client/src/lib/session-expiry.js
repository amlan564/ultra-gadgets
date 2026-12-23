import axios from "axios";
import { toast } from "sonner";
import { rememberRedirect } from "./auth-token";

/**
 * login-এর মেয়াদ শেষ হলে (বা অন্য device-এ password বদলালে) server 401 দেয়।
 * তখন পাতা নিজে থেকে log out করে, একবার বার্তা দেখায়, আর login পাতায় নেয়;
 * login-এর পরে ক্রেতা যেখানে ছিল সেখানেই ফেরে।
 * আগে পাতা টের পেত না: header-এ নাম থাকত, কিন্তু cart/order সব চুপচাপ ব্যর্থ হতো
 */

// React Router-এর navigate (App বসিয়ে দেয়), যাতে পুরো পাতা reload না করে login-এ নেওয়া যায়
let navigateTo = null;
export const setSessionNavigate = (fn) => {
  navigateTo = fn;
};

const SESSION_EXPIRED = "Your session has expired. Please log in again.";

// একসাথে কয়েকটা request 401 পেলেও একবারই log out আর একটাই বার্তা
let handling = false;
// কখন মেয়াদ শেষ হলো: সেই মুহূর্তে পাতার নিজের "login করুন" বার্তার বদলে এই কারণটাই দেখায়
let expiredAt = 0;

// site খোলার সময় (check-auth) পুরোনো login বাতিল পেলে auth-slice এটা ডাকে
export const markSessionExpired = () => {
  expiredAt = Date.now();
};

export const recentExpiryReason = () =>
  Date.now() - expiredAt < 5000 ? SESSION_EXPIRED : "";

export const installSessionExpiryHandler = (onExpired) => {
  axios.interceptors.response.use(
    (response) => response,
    (error) => {
      const status = error?.response?.status;
      const headers = error?.config?.headers;
      const sentToken = Boolean(
        headers?.Authorization || headers?.get?.("Authorization"),
      );
      const url = String(error?.config?.url || "");
      // check-auth-এর 401 (সাইট খোলার সময়) auth-slice নিজেই সামলায়: চুপচাপ log out
      if (
        status === 401 &&
        sentToken &&
        !url.includes("/api/auth/check-auth") &&
        !handling
      ) {
        handling = true;
        expiredAt = Date.now();
        const { pathname, search } = window.location;
        onExpired();
        rememberRedirect(pathname + search);
        // কারণটা login পাতার heading-এর নিচে দেখায়
        if (navigateTo) {
          navigateTo("/auth/login", { state: { reason: SESSION_EXPIRED } });
        } else {
          toast.error(SESSION_EXPIRED, { id: "session-expired" });
          window.location.assign("/auth/login");
        }
        setTimeout(() => {
          handling = false;
        }, 2000);
      }
      return Promise.reject(error);
    },
  );
};
