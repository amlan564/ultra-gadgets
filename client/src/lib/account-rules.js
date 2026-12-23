// account-এর নিয়ম (server-এর auth-controller-এ একই সংখ্যা আর নিয়ম)

// নামের সবচেয়ে বড় দৈর্ঘ্য: লম্বা নাম header, receipt আর অর্ডারের লেআউট ভেঙে দেয়
export const MAX_NAME_LENGTH = 50;

// আগে-পরের আর মাঝের বাড়তি ফাঁকা বাদ দিয়ে নাম
export const cleanName = (name) =>
  String(name || "")
    .trim()
    .replace(/\s+/g, " ");

// সাধারণ email-এর আকার: কিছু@কিছু.কিছু, মাঝে ফাঁকা নেই
export const isValidEmail = (email) =>
  /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(email || "").trim());
