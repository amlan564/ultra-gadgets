// header-এর search box-এ আগে খোঁজা শব্দ (শুধু এই browser-এ থাকে; logout করলে মুছে যায়)
const KEY = "recentSearches";
const MAX_ITEMS = 6;
const MAX_LENGTH = 80;

export const getRecentSearches = () => {
  try {
    const list = JSON.parse(localStorage.getItem(KEY));
    return Array.isArray(list)
      ? list.filter((item) => typeof item === "string").slice(0, MAX_ITEMS)
      : [];
  } catch {
    return [];
  }
};

const save = (list) => {
  try {
    if (list.length) localStorage.setItem(KEY, JSON.stringify(list));
    else localStorage.removeItem(KEY);
  } catch {
    // private mode বা জায়গা না থাকলে মনে রাখা হয় না, search ঠিকই চলে
  }
  return list;
};

const same = (a, b) => a.toLowerCase() === b.toLowerCase();

/** নতুনটা সবার উপরে; একই শব্দ আবার খুঁজলে পুরোনোটা সরে উপরে আসে */
export const addRecentSearch = (text) => {
  const term = String(text || "")
    .trim()
    .replace(/\s+/g, " ")
    .slice(0, MAX_LENGTH);
  if (!term) return getRecentSearches();
  return save(
    [term, ...getRecentSearches().filter((item) => !same(item, term))].slice(
      0,
      MAX_ITEMS,
    ),
  );
};

export const removeRecentSearch = (text) =>
  save(getRecentSearches().filter((item) => !same(item, text)));

export const clearRecentSearches = () => save([]);
