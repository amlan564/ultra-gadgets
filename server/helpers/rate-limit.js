const RateLimit = require("../models/RateLimit");

const MINUTE = 60 * 1000;

// ক্রেতার আসল IP। Vercel নিজে এই header বসায় (ক্রেতা বদলাতে পারে না); local-এ req.ip
const clientIp = (req) =>
  String(
    req.headers["x-real-ip"] ||
      String(req.headers["x-forwarded-for"] || "").split(",")[0] ||
      req.ip ||
      "unknown",
  ).trim();

const emailOf = (req) =>
  String(req.body?.email || "")
    .trim()
    .toLowerCase();

// এক চেষ্টা গোনে; চলতি সময়সীমা না থাকলে নতুন শুরু করে। গোনা আর শেষ হওয়ার সময় ফেরত দেয়
const hit = async (key, windowMs) => {
  const now = new Date();
  for (let attempt = 0; attempt < 3; attempt++) {
    const current = await RateLimit.findOneAndUpdate(
      { key, expiresAt: { $gt: now } },
      { $inc: { count: 1 } },
      { new: true },
    ).lean();
    if (current) return current;
    try {
      // নেই বা মেয়াদ পেরিয়েছে: ১ থেকে আবার শুরু
      return await RateLimit.findOneAndUpdate(
        { key, expiresAt: { $lte: now } },
        { $set: { count: 1, expiresAt: new Date(now.getTime() + windowMs) } },
        { new: true, upsert: true },
      ).lean();
    } catch (error) {
      // একই সময়ে আরেকটা request বানিয়ে ফেলেছে: আবার চেষ্টা করলে সেটাই বাড়বে
      if (error?.code !== 11000) throw error;
    }
  }
  return null;
};

const minutesLeft = (expiresAt) =>
  Math.max(1, Math.ceil((new Date(expiresAt).getTime() - Date.now()) / MINUTE));

/**
 * একটা কাজ নির্দিষ্ট সময়ে কতবার করা যাবে তার সীমা।
 * name: আলাদা গোনার নাম; key(req): কার জন্য গোনা (IP, email...), খালি হলে গোনে না;
 * resetOnSuccess: কাজ সফল হলে ({ success: true }) গোনা মুছে যায়, তাই শুধু ব্যর্থ চেষ্টাই জমে
 */
const rateLimit = ({
  name,
  windowMinutes,
  max,
  key,
  resetOnSuccess = false,
}) => {
  const windowMs = windowMinutes * MINUTE;

  return async (req, res, next) => {
    const id = key(req);
    if (!id) return next();
    const fullKey = `${name}:${id}`;

    let record;
    try {
      record = await hit(fullKey, windowMs);
    } catch (error) {
      // database-এর সমস্যায় ক্রেতাকে আটকানো হয় না
      console.log("rate limit error:", error?.message);
      return next();
    }

    if (record && record.count > max) {
      const minutes = minutesLeft(record.expiresAt);
      res.set("Retry-After", String(minutes * 60));
      return res.status(429).json({
        success: false,
        message: `Too many attempts. Please try again in ${minutes} minute${minutes === 1 ? "" : "s"}.`,
      });
    }

    if (resetOnSuccess) {
      const json = res.json.bind(res);
      res.json = (body) => {
        if (body?.success === true) {
          RateLimit.deleteOne({ key: fullKey }).catch(() => {});
        }
        return json(body);
      };
    }

    next();
  };
};

// login: এক IP থেকে এক email-এ ৮টা ভুল চেষ্টা, যেকোনো IP থেকে এক email-এ ঘণ্টায় ২০টা ভুল চেষ্টা,
// এক IP থেকে মোট ১০০টা চেষ্টা (অনেক মানুষ একই mobile IP ব্যবহার করে, তাই এটা ঢিলা)
const loginLimiters = [
  rateLimit({ name: "auth-ip", windowMinutes: 15, max: 100, key: clientIp }),
  rateLimit({
    name: "login-email-ip",
    windowMinutes: 15,
    max: 8,
    key: (req) => emailOf(req) && `${emailOf(req)}|${clientIp(req)}`,
    resetOnSuccess: true,
  }),
  rateLimit({
    name: "login-email",
    windowMinutes: 60,
    max: 20,
    key: emailOf,
    resetOnSuccess: true,
  }),
];

// নতুন account: এক IP থেকে ঘণ্টায় ১০টা
const registerLimiters = [
  rateLimit({ name: "auth-ip", windowMinutes: 15, max: 100, key: clientIp }),
  rateLimit({ name: "register-ip", windowMinutes: 60, max: 10, key: clientIp }),
];

// password ভুলে গেলে email: এক email-এ ঘণ্টায় ৩টা, এক IP থেকে ঘণ্টায় ১০টা
// (কেউ যেন কারও inbox ভরিয়ে দিতে বা Gmail-এর দৈনিক সীমা শেষ করতে না পারে)
const forgotPasswordLimiters = [
  rateLimit({ name: "auth-ip", windowMinutes: 15, max: 100, key: clientIp }),
  rateLimit({ name: "forgot-ip", windowMinutes: 60, max: 10, key: clientIp }),
  rateLimit({ name: "forgot-email", windowMinutes: 60, max: 3, key: emailOf }),
];

// reset link দিয়ে নতুন password: এক IP থেকে ১৫ মিনিটে ২০ বার
const resetPasswordLimiters = [
  rateLimit({ name: "auth-ip", windowMinutes: 15, max: 100, key: clientIp }),
  rateLimit({ name: "reset-ip", windowMinutes: 15, max: 20, key: clientIp }),
];

// password বদল: এক account-এ ১৫ মিনিটে ৫টা ভুল চেষ্টা (চুরি হওয়া login দিয়ে পুরোনো password আন্দাজ ঠেকায়)
const updatePasswordLimiter = rateLimit({
  name: "update-password",
  windowMinutes: 15,
  max: 5,
  key: (req) => req.user?.id,
  resetOnSuccess: true,
});

module.exports = {
  rateLimit,
  clientIp,
  loginLimiters,
  registerLimiters,
  updatePasswordLimiter,
  forgotPasswordLimiters,
  resetPasswordLimiters,
};
