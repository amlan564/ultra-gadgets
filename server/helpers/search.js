/**
 * Product খোঁজার একটাই নিয়ম: suggestion তালিকা আর listing page দুটোই এটা ব্যবহার করে,
 * তাই দুই জায়গায় একই ফলাফল আসে।
 *
 * নিয়ম:
 *  - শুধু শব্দের শুরু থেকে মেলে: "lap" → "Laptop" মেলে, কিন্তু "ert" → "entertainment" মেলে না
 *  - একাধিক শব্দ দিলে প্রতিটা শব্দই কোথাও না কোথাও মিলতে হবে: "hp monitor" → HP-র monitor
 *  - নাম, brand, category আর description-এ খোঁজে
 */

const MAX_KEYWORD_LENGTH = 100;
const MAX_WORDS = 6;
const SEARCH_FIELDS = ["title", "brand", "category", "description"];

// user-এর লেখা regex-এ বসানোর আগে বিশেষ চিহ্ন escape করে,
// যাতে "(" টাইপ করলে server error না দেয় বা ভারী pattern দিয়ে server আটকে না যায়
const escapeRegex = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

// "  HP   Monitor " → ["HP", "Monitor"]
const getSearchWords = (keyword) =>
  typeof keyword === "string"
    ? keyword
        .trim()
        .slice(0, MAX_KEYWORD_LENGTH)
        .split(/\s+/)
        .filter(Boolean)
        .slice(0, MAX_WORDS)
    : [];

// শব্দের শুরুতে মেলার regex
const wordStartRegex = (word) => new RegExp(`\\b${escapeRegex(word)}`, "i");

// MongoDB filter বানায়; খোঁজার মতো কিছু না থাকলে null
const buildKeywordFilter = (keyword) => {
  const words = getSearchWords(keyword);
  if (words.length === 0) return null;

  const perWord = words.map((word) => {
    const regex = wordStartRegex(word);
    return { $or: SEARCH_FIELDS.map((field) => ({ [field]: regex })) };
  });

  return perWord.length === 1 ? perWord[0] : { $and: perWord };
};

module.exports = {
  escapeRegex,
  getSearchWords,
  wordStartRegex,
  buildKeywordFilter,
};
