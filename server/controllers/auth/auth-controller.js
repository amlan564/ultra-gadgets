const bcrypt = require("bcryptjs");
const crypto = require("crypto");
const {
  sendMail,
  passwordResetEmail,
  passwordChangedEmail,
} = require("../../helpers/mailer");
const { clientUrlFor } = require("../../helpers/origins");
const { waitUntil } = require("@vercel/functions");
const jwt = require("jsonwebtoken");
const { imageUploadUtil } = require("../../helpers/cloudinary");
const User = require("../../models/User");
const Address = require("../../models/Address");
const Cart = require("../../models/Cart");
const WishlistItem = require("../../models/Wishlist");
const ProductReview = require("../../models/Review");
const Order = require("../../models/Order");
const Subscriber = require("../../models/Subscriber");
const { normalizeBdPhone } = require("../../helpers/phone");

// login token-এর গোপন চাবি: .env-এর JWT_SECRET থেকে আসে।
// code-এ লেখা থাকলে যে কেউ সেটা দিয়ে যেকোনো user (এমনকি admin) হিসেবে token বানাতে পারত
const JWT_SECRET = process.env.JWT_SECRET;

// login কতদিন থাকে: ক্রেতা ৭ দিন, admin ১ দিন।
// ক্রেতা সাইটে এলেই (check-auth) নতুন token পায়, তাই নিয়মিত এলে login শেষ হয় না
const tokenLifetime = (role) => (role === "user" ? "7d" : "1d");

const signToken = (user) =>
  jwt.sign(
    {
      id: user._id,
      role: user.role,
      email: user.email,
      fullName: user.fullName,
      // password বদলালে এটা মেলে না, তখন token বাতিল (authMiddleware দেখে)
      tv: user.tokenVersion || 0,
    },
    JWT_SECRET,
    { expiresIn: tokenLifetime(user.role) },
  );

const SESSION_EXPIRED = "Your session has expired. Please log in again.";
if (!JWT_SECRET) {
  throw new Error("JWT_SECRET is missing. Add it to server/.env");
}

// password-এর সবচেয়ে ছোট দৈর্ঘ্য: account খোলা আর password বদলানো দুই জায়গাতেই
// (client-এর lib/password.js-এও একই সংখ্যা)
const MIN_PASSWORD_LENGTH = 6;
// নামের সবচেয়ে বড় দৈর্ঘ্য (client-এর lib/account-rules-এ একই সংখ্যা): লম্বা নাম header/receipt ভেঙে দেয়
const MAX_NAME_LENGTH = 50;
// সাধারণ email-এর আকার: কিছু@কিছু.কিছু, মাঝে ফাঁকা নেই
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

// নামের আগে-পরের আর মাঝের বাড়তি ফাঁকা সরায়
const cleanName = (name) =>
  String(name || "")
    .trim()
    .replace(/\s+/g, " ");

// browser-কে user-এর যে তথ্য পাঠানো হয় (login, check-auth, profile বদলানো: তিন জায়গায় একই)
const toClientUser = (user) => ({
  id: user._id,
  fullName: user.fullName,
  email: user.email,
  role: user.role,
  profileImage: user.profileImage,
  phone: user.phone || "",
});

const handleProfileImageUpload = async (req, res) => {
  if (!req.file) {
    return res
      .status(400)
      .json({ success: false, message: "Please choose an image to upload." });
  }
  try {
    const b64 = Buffer.from(req.file.buffer).toString("base64");
    const url = `data:${req.file.mimetype};base64,${b64}`;
    const result = await imageUploadUtil(url);

    res.json({
      success: true,
      result,
    });
  } catch (error) {
    console.log(error);
    res.json({
      success: false,
      message: "Image upload failed. Please try again.",
    });
  }
};

// register
// email-এ বড়/ছোট হাতের অক্ষর আর আগে-পরের ফাঁকা জায়গা বাদ: "Rahim@Gmail.com " = "rahim@gmail.com"
const normalizeEmail = (email) =>
  String(email || "")
    .trim()
    .toLowerCase();

const registerUser = async (req, res) => {
  const { password, agreePrivacy } = req.body || {};
  const fullName = cleanName(req.body?.fullName);
  const email = normalizeEmail(req.body?.email);

  // প্রতিটা ভুলের সাথে field: page সেটা ঠিক সেই ঘরের নিচে দেখায়
  const fail = (field, message) => res.json({ success: false, field, message });
  if (!fullName) return fail("fullName", "Please enter your name.");
  if (fullName.length > MAX_NAME_LENGTH) {
    return fail(
      "fullName",
      `Name must be ${MAX_NAME_LENGTH} characters or less.`,
    );
  }
  if (!email) return fail("email", "Please enter your email.");
  if (email.length > 254 || !EMAIL_PATTERN.test(email)) {
    return fail("email", "Please enter a valid email address.");
  }
  if (String(password || "").length < MIN_PASSWORD_LENGTH) {
    return res.json({
      success: false,
      field: "password",
      message: `Password must be at least ${MIN_PASSWORD_LENGTH} characters`,
    });
  }
  if (agreePrivacy !== true) {
    return fail(
      "agreePrivacy",
      "Please agree to the Privacy Policy to continue.",
    );
  }

  try {
    const checkUser = await User.findOne({ email });

    if (checkUser) {
      // field: page এই লেখাটা email ঘরের নিচে দেখায় (পাশে "Log in instead" link)
      return res.json({
        success: false,
        field: "email",
        message: "An account with this email already exists.",
      });
    }

    const hashPassword = await bcrypt.hash(password, 12);

    const newUser = new User({
      fullName,
      email,
      password: hashPassword,
      // কখন Privacy Policy-তে সম্মতি দিয়েছে (প্রমাণ হিসেবে)
      privacyAcceptedAt: new Date(),
    });

    await newUser.save();

    // account খোলার সাথে সাথেই login (আবার email/password লিখতে হয় না)
    res.status(200).json({
      success: true,
      message: "Account created successfully",
      token: signToken(newUser),
      user: toClientUser(newUser),
    });
  } catch (e) {
    console.log(e);
    res.status(500).json({
      success: false,
      message: "Something went wrong. Please try again.",
    });
  }
};

const loginUser = async (req, res) => {
  const { password } = req.body || {};
  const email = normalizeEmail(req.body?.email);

  // প্রতিটা ভুলের সাথে field: page সেটা ঠিক সেই ঘরের নিচে দেখায়
  const fail = (field, message) => res.json({ success: false, field, message });
  if (!email) return fail("email", "Please enter your email.");
  if (!EMAIL_PATTERN.test(email)) {
    return fail("email", "Please enter a valid email address.");
  }
  if (!password) return fail("password", "Please enter your password.");

  try {
    const checkUser = await User.findOne({ email });

    if (!checkUser) {
      return fail("email", "No account found with this email.");
    }

    const checkPasswordMatch = await bcrypt.compare(
      password,
      checkUser.password,
    );

    if (!checkPasswordMatch) {
      return fail("password", "Incorrect password. Please try again.");
    }

    const token = signToken(checkUser);

    res.status(200).json({
      success: true,
      message: "Logged in successfully",
      token,
      user: toClientUser(checkUser),
    });
  } catch (e) {
    console.log(e);
    res.status(500).json({
      success: false,
      message: "Something went wrong. Please try again.",
    });
  }
};

const logoutUser = async (req, res) => {
  res.clearCookie("token").json({
    success: true,
    message: "Logged out successfully",
  });
};

const updateProfile = async (req, res) => {
  const { fullName, profileImage, phone } = req.body || {};
  const userId = req.user.id;

  try {
    const user = await User.findById(userId);

    if (!user) {
      return res.status(404).json({
        success: false,
        message: "User not found",
      });
    }

    if (
      profileImage &&
      (typeof profileImage !== "string" || !/^https?:\/\//.test(profileImage))
    ) {
      return res.status(400).json({
        success: false,
        message: "Invalid profile image",
      });
    }

    // ফোন: "" পাঠালে মুছে যায়, না পাঠালে আগেরটাই থাকে
    let cleanPhone;
    if (typeof phone === "string") {
      cleanPhone = phone.trim() ? normalizeBdPhone(phone) : "";
      if (cleanPhone === null) {
        return res.status(400).json({
          success: false,
          field: "phone",
          message: "Enter a valid Bangladeshi mobile number (e.g. 01712345678)",
        });
      }
    }

    if (cleanName(fullName).length > MAX_NAME_LENGTH) {
      return res.status(400).json({
        success: false,
        field: "fullName",
        message: `Name must be ${MAX_NAME_LENGTH} characters or less.`,
      });
    }
    user.fullName = cleanName(fullName) || user.fullName;
    if (cleanPhone !== undefined) user.phone = cleanPhone;
    // "" পাঠালে ছবি সরে যায় (Remove), না পাঠালে আগেরটাই থাকে
    if (typeof profileImage === "string") user.profileImage = profileImage;

    await user.save();

    res.status(200).json({
      success: true,
      message: "Profile updated successfully",
      user: toClientUser(user),
    });
  } catch (e) {
    console.log(e);
    res.status(500).json({
      success: false,
      message: "Something went wrong. Please try again.",
    });
  }
};

// field: কোন ঘরের ভুল, যাতে Account পাতা ঠিক সেই ঘরের নিচে লেখাটা দেখাতে পারে
// password বদলালে মালিককে email-এ জানানো। Gmail-এ পাঠাতে কয়েক সেকেন্ড লাগে, তাই ক্রেতা
// অপেক্ষা করেন না: উত্তর আগে যায়, email পরে (Vercel-এ waitUntil থাকায় মাঝপথে থেমে যায় না)।
// email না গেলেও password বদল ঠিকই থাকে।
const notifyPasswordChanged = (req, user) => {
  const send = async () => {
    const mail = passwordChangedEmail({
      name: user.fullName,
      email: user.email,
      when: new Date(),
      resetLink: `${clientUrlFor(req)}/auth/forgot-password`,
    });
    await sendMail({ to: user.email, ...mail });
  };
  waitUntil(
    send().catch((e) =>
      console.log("Password-changed email failed:", e.message),
    ),
  );
};

const updatePassword = async (req, res) => {
  const {
    oldPassword = "",
    newPassword = "",
    confirmPassword = "",
  } = req.body || {};
  const userId = req.user.id;

  if (!oldPassword) {
    return res.json({
      success: false,
      field: "oldPassword",
      message: "Please enter your current password",
    });
  }
  if (String(newPassword).length < MIN_PASSWORD_LENGTH) {
    return res.json({
      success: false,
      field: "newPassword",
      message: `New password must be at least ${MIN_PASSWORD_LENGTH} characters`,
    });
  }
  if (newPassword === oldPassword) {
    return res.json({
      success: false,
      field: "newPassword",
      message: "New password must be different from your current password",
    });
  }
  if (newPassword !== confirmPassword) {
    return res.json({
      success: false,
      field: "confirmPassword",
      message: "Passwords do not match",
    });
  }

  try {
    const user = await User.findById(userId);

    if (!user) {
      return res.json({
        success: false,
        message: "User not found",
      });
    }

    const isOldPasswordValid = await bcrypt.compare(oldPassword, user.password);

    if (!isOldPasswordValid) {
      return res.json({
        success: false,
        field: "oldPassword",
        message: "Current password is incorrect",
      });
    }

    // Check if new password matches confirm password
    if (newPassword !== confirmPassword) {
      return res.json({
        success: false,
        message: "New password and confirm password do not match",
      });
    }

    if (!newPassword) {
      return res.json({
        success: false,
        message: "New password must be entered",
      });
    }

    const hashPassword = await bcrypt.hash(newPassword, 12);
    user.password = hashPassword;
    // অন্য সব device-এর login বাতিল; এই device নতুন token পায়, তাই এখানে login থাকে
    user.tokenVersion = (user.tokenVersion || 0) + 1;
    await user.save();
    notifyPasswordChanged(req, user);

    res.status(200).json({
      success: true,
      message: "Password updated successfully",
      token: signToken(user),
    });
  } catch (e) {
    console.log(e);
    res.status(500).json({
      success: false,
      message: "Something went wrong. Please try again.",
    });
  }
};

const checkAuth = async (req, res) => {
  try {
    const user = await User.findById(req.user.id).select("-password");

    if (!user) {
      return res.status(404).json({
        success: false,
        message: "User not found",
      });
    }

    // সাইটে এলেই নতুন token (আবার পুরো ৭ দিন): নিয়মিত আসা ক্রেতাকে log out হতে হয় না
    res.status(200).json({
      success: true,
      message: "Authenticated user",
      user: toClientUser(user),
      token: signToken(user),
    });
  } catch (e) {
    console.log(e);
    res.status(500).json({
      success: false,
      message: "Something went wrong. Please try again.",
    });
  }
};

const deleteAccount = async (req, res) => {
  try {
    const userId = req.user?.id;
    if (!userId) {
      return res.status(401).json({ success: false, message: "Please log in again." });
    }
    const user = await User.findById(userId);
    if (!user) {
      return res.status(404).json({ success: false, message: "User not found." });
    }
    if (user.role === "admin") {
      return res.status(403).json({
        success: false,
        message: "Admin accounts cannot be deleted from this page.",
      });
    }

    await Promise.all([
      Address.deleteMany({ userId }),
      Cart.deleteMany({ userId }),
      WishlistItem.deleteMany({ userId }),
      ProductReview.deleteMany({ userId }),
      Subscriber.deleteOne({ email: user.email }),
    ]);

    await Order.updateMany(
      { userId },
      {
        $set: {
          userId: "deleted",
          fullName: "Deleted Account",
          "addressInfo.name": "Deleted Account",
          "addressInfo.address": "",
          "addressInfo.postalCode": "",
          "addressInfo.phone": "",
          orderNote: "",
        },
      },
    );

    await User.deleteOne({ _id: userId });
    res.clearCookie("token").json({
      success: true,
      message: "Your account has been deleted.",
    });
  } catch (error) {
    console.log(error);
    res.status(500).json({
      success: false,
      message: "Could not delete your account. Please try again.",
    });
  }
};

const authMiddleware = async (req, res, next) => {
  const authHeader = req.headers["authorization"];
  const token = authHeader && authHeader.split(" ")[1];

  if (!token) {
    return res.status(401).json({
      success: false,
      message: "Please log in to continue.",
    });
  }

  let decoded;
  try {
    decoded = jwt.verify(token, JWT_SECRET);
  } catch {
    // মেয়াদ শেষ বা ভুল token: client এটা দেখে নিজে থেকে log out করে
    return res.status(401).json({ success: false, message: SESSION_EXPIRED });
  }

  try {
    // account এখনো আছে কিনা, আর password বদলের পরে পুরোনো token কিনা (tokenVersion মেলে না)।
    // role-ও database থেকে, তাই কাউকে admin থেকে সরালে সাথে সাথে কাজ করে
    const user = await User.findById(decoded.id)
      .select("role email fullName tokenVersion")
      .lean();
    if (!user || (user.tokenVersion || 0) !== (decoded.tv || 0)) {
      return res.status(401).json({ success: false, message: SESSION_EXPIRED });
    }
    req.user = {
      id: String(user._id),
      role: user.role,
      email: user.email,
      fullName: user.fullName,
    };
    next();
  } catch (error) {
    console.log(error);
    res.status(500).json({
      success: false,
      message: "Something went wrong. Please try again.",
    });
  }
};

// cart, address, order-এর জন্য: login করা user শুধু নিজের তথ্য ছুঁতে পারে।
// URL-এ অন্য কারও userId থাকলে আটকায়, আর body-র userId সবসময় token-এর user দিয়ে বদলে দেয়
// (তাই কারও id জানলেও তার cart/ঠিকানা/অর্ডার দেখা বা বদলানো যায় না)। authMiddleware-এর পরে বসে
const sameUserOnly = (req, res, next) => {
  const me = String(req.user?.id || "");
  if (req.params.userId && req.params.userId !== me) {
    return res.status(403).json({
      success: false,
      message: "You can only access your own account.",
    });
  }
  if (req.body && typeof req.body === "object") req.body.userId = me;
  next();
};

// admin-এর API-গুলোর পাহারাদার: login token লাগবে, আর user-কে database-এ admin হতে হবে।
// authMiddleware role database থেকেই আনে, তাই কাউকে admin থেকে সরালে সাথে সাথে আটকে যায়
const adminMiddleware = (req, res, next) => {
  authMiddleware(req, res, () => {
    if (req.user?.role !== "admin") {
      return res.status(403).json({
        success: false,
        message: "Admin access only.",
      });
    }
    next();
  });
};

// ---------------- password ভুলে গেলে ----------------
// email-এ একটা link যায় (৩০ মিনিট, একবারই চলে)। database-এ link-এর আসল চাবি থাকে না,
// শুধু তার hash: database কেউ দেখলেও link বানাতে পারবে না
const RESET_LINK_MINUTES = 30;
const hashResetToken = (token) =>
  crypto.createHash("sha256").update(String(token)).digest("hex");

// account থাকুক বা না থাকুক একই উত্তর, তাই কেউ অন্যের email আছে কিনা যাচাই করতে পারে না
const RESET_SENT_MESSAGE =
  "If an account exists for this email, we've sent a password reset link.";

const forgotPassword = async (req, res) => {
  const email = normalizeEmail(req.body?.email);
  if (!email) {
    return res.json({
      success: false,
      field: "email",
      message: "Please enter your email.",
    });
  }
  if (!EMAIL_PATTERN.test(email)) {
    return res.json({
      success: false,
      field: "email",
      message: "Please enter a valid email address.",
    });
  }

  try {
    const user = await User.findOne({ email });
    if (user) {
      const token = crypto.randomBytes(32).toString("hex");
      user.resetPasswordHash = hashResetToken(token);
      user.resetPasswordExpires = new Date(
        Date.now() + RESET_LINK_MINUTES * 60 * 1000,
      );
      await user.save();

      const link = `${clientUrlFor(req)}/auth/reset-password?token=${token}`;
      const mail = passwordResetEmail({
        name: user.fullName,
        link,
        minutes: RESET_LINK_MINUTES,
      });
      try {
        await sendMail({ to: user.email, ...mail });
      } catch (error) {
        console.log("reset email failed:", error?.message);
        return res.status(500).json({
          success: false,
          message:
            "We couldn't send the email right now. Please try again in a few minutes.",
        });
      }
    }

    res.status(200).json({ success: true, message: RESET_SENT_MESSAGE });
  } catch (e) {
    console.log(e);
    res.status(500).json({
      success: false,
      message: "Something went wrong. Please try again.",
    });
  }
};

// link এখনো চলে কিনা (reset পাতা খোলার সাথে সাথে জানাতে, যাতে আগে password লিখে পরে "মেয়াদ শেষ" না দেখে)
const findUserByResetToken = (token) =>
  typeof token === "string" && /^[a-f0-9]{64}$/.test(token)
    ? User.findOne({
        resetPasswordHash: hashResetToken(token),
        resetPasswordExpires: { $gt: new Date() },
      })
    : null;

const INVALID_RESET_LINK =
  "This reset link is invalid or has expired. Please request a new one.";

const checkResetToken = async (req, res) => {
  try {
    const user = await findUserByResetToken(req.body?.token);
    if (!user) {
      return res.json({
        success: false,
        code: "INVALID_RESET_LINK",
        message: INVALID_RESET_LINK,
      });
    }
    res.json({ success: true });
  } catch (e) {
    console.log(e);
    res.status(500).json({
      success: false,
      message: "Something went wrong. Please try again.",
    });
  }
};

// নতুন password: সফল হলে link বাতিল, অন্য সব device-এর login বাতিল, আর এখানে সাথে সাথে login
const resetPassword = async (req, res) => {
  const { token, password } = req.body || {};
  if (String(password || "").length < MIN_PASSWORD_LENGTH) {
    return res.json({
      success: false,
      field: "password",
      message: `Password must be at least ${MIN_PASSWORD_LENGTH} characters.`,
    });
  }

  try {
    const user = await findUserByResetToken(token);
    if (!user) {
      return res.json({
        success: false,
        code: "INVALID_RESET_LINK",
        message: INVALID_RESET_LINK,
      });
    }

    user.password = await bcrypt.hash(password, 12);
    user.resetPasswordHash = undefined;
    user.resetPasswordExpires = undefined;
    user.tokenVersion = (user.tokenVersion || 0) + 1;
    await user.save();
    notifyPasswordChanged(req, user);

    res.status(200).json({
      success: true,
      message: "Your password has been reset.",
      token: signToken(user),
      user: toClientUser(user),
    });
  } catch (e) {
    console.log(e);
    res.status(500).json({
      success: false,
      message: "Something went wrong. Please try again.",
    });
  }
};

module.exports = {
  forgotPassword,
  checkResetToken,
  resetPassword,
  handleProfileImageUpload,
  deleteAccount,
  registerUser,
  loginUser,
  logoutUser,
  updateProfile,
  updatePassword,
  checkAuth,
  authMiddleware,
  adminMiddleware,
  sameUserOnly,
};
