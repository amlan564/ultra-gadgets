/**
 * বাংলাদেশি মোবাইল নম্বর যাচাই।
 * "01712-345678", "+8801712345678", "8801712345678" সব মেনে নেয়, আর "01712345678" আকারে ফেরত দেয়।
 * ঠিক না হলে null। (client/src/lib/phone.js-এও একই নিয়ম, দুটো মিলিয়ে রাখতে হবে)
 */
const normalizeBdPhone = (raw) => {
  let digits = String(raw || "").replace(/[\s-]/g, "");
  if (digits.startsWith("+880")) digits = "0" + digits.slice(4);
  else if (digits.startsWith("880")) digits = "0" + digits.slice(3);
  return /^01[3-9]\d{8}$/.test(digits) ? digits : null;
};

module.exports = { normalizeBdPhone };
