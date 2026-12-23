/**
 * login token কোথায় থাকে: localStorage-এ, তাই tab বা browser বন্ধ করলেও login থাকে
 * (আগে sessionStorage-এ ছিল, tab বন্ধ করলেই log out হতো)।
 * পুরোনো sessionStorage-এর token একবার এখানে সরিয়ে আনে, যাতে update-এর পরে কাউকে আবার login করতে না হয়
 */
const KEY = "token";

export const getToken = () => {
  try {
    const legacy = sessionStorage.getItem(KEY);
    if (legacy && !localStorage.getItem(KEY)) localStorage.setItem(KEY, legacy);
    if (legacy) sessionStorage.removeItem(KEY);
    return JSON.parse(localStorage.getItem(KEY)) || null;
  } catch {
    return null;
  }
};

export const setToken = (token) => {
  try {
    if (token) localStorage.setItem(KEY, JSON.stringify(token));
  } catch {
    // private mode-এ storage বন্ধ থাকলে এই tab-এর জন্যই login থাকে
  }
};

export const clearToken = () => {
  try {
    localStorage.removeItem(KEY);
    sessionStorage.removeItem(KEY);
  } catch {
    // কিছু করার নেই
  }
};

// অন্য tab-এ log in/out হলে জানার জন্য (window-এর "storage" event-এ এই key আসে)
export const TOKEN_STORAGE_KEY = KEY;

// মেয়াদ শেষ হওয়ায় login পাতায় পাঠালে, login-এর পরে কোথায় ফিরবে
const REDIRECT_KEY = "redirectAfterLogin";

export const rememberRedirect = (path) => {
  try {
    if (path && path.startsWith("/shop"))
      sessionStorage.setItem(REDIRECT_KEY, path);
  } catch {
    // কিছু করার নেই
  }
};

// header/footer-এর Login বা Register চাপলে: login-এর পরে এই পাতাতেই ফেরে
// (shop-এর বাইরের পাতা, যেমন login পাতা নিজে, মনে রাখা হয় না)
export const rememberCurrentPage = () =>
  rememberRedirect(window.location.pathname + window.location.search);

// login-এর পরে যেখানে ফিরবে (না থাকলে null)
export const peekRedirect = () => {
  try {
    const path = sessionStorage.getItem(REDIRECT_KEY);
    return path && path.startsWith("/shop") ? path : null;
  } catch {
    return null;
  }
};

export const clearRedirect = () => {
  try {
    sessionStorage.removeItem(REDIRECT_KEY);
  } catch {
    // কিছু করার নেই
  }
};
