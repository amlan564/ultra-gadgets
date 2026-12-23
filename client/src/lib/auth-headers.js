import { getToken } from "./auth-token";

// login token (lib/auth-token-এ থাকে)। server এটা দেখে চেনে কে request পাঠাচ্ছে,
// আর admin-এর API-তে দেখে সে admin কিনা
export const authHeaders = () => {
  const token = getToken();
  return token ? { Authorization: `Bearer ${token}` } : {};
};
