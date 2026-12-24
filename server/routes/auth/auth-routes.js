const express = require("express");
const {
  registerUser,
  loginUser,
  logoutUser,
  authMiddleware,
  updateProfile,
  updatePassword,
  checkAuth,
  forgotPassword,
  checkResetToken,
  resetPassword,
  handleProfileImageUpload,
  deleteAccount,
} = require("../../controllers/auth/auth-controller");
const { uploadProfileImage } = require("../../helpers/cloudinary");
const {
  loginLimiters,
  registerLimiters,
  updatePasswordLimiter,
  forgotPasswordLimiters,
  resetPasswordLimiters,
} = require("../../helpers/rate-limit");
const router = express.Router();

router.post(
  "/upload-image",
  authMiddleware,
  uploadProfileImage,
  handleProfileImageUpload,
);
router.post("/register", ...registerLimiters, registerUser);
router.post("/login", ...loginLimiters, loginUser);

router.post("/logout", logoutUser);
router.put("/update-profile", authMiddleware, updateProfile);
router.put(
  "/update-password",
  authMiddleware,
  updatePasswordLimiter,
  updatePassword,
);
router.delete("/account", authMiddleware, deleteAccount);
router.get("/check-auth", authMiddleware, checkAuth);

// password ভুলে গেলে: email-এ link, link যাচাই, নতুন password
router.post("/forgot-password", ...forgotPasswordLimiters, forgotPassword);
router.post("/reset-password/check", ...resetPasswordLimiters, checkResetToken);
router.post("/reset-password", ...resetPasswordLimiters, resetPassword);

module.exports = router;
