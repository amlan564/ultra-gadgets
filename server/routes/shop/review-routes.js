const express = require("express");
const {
  addProductReview,
  getProductReviews,
  getReviewEligibility,
  getProductsToReview,
  getMyReviews,
  updateMyReview,
  deleteMyReview,
} = require("../../controllers/shop/product-review-controller");
const { authMiddleware } = require("../../controllers/auth/auth-controller");

const router = express.Router();

// review দেওয়া আর "দিতে পারবে কিনা" জানতে login লাগে; পড়তে লাগে না
router.post("/add", authMiddleware, addProductReview);
router.get("/eligibility/:productId", authMiddleware, getReviewEligibility);
// হাতে পেয়েছে কিন্তু review দেয়নি এমন পণ্য (":productId"-এর আগে, নইলে "to-review"-কে productId ধরে নেয়)
router.get("/to-review", authMiddleware, getProductsToReview);
// ক্রেতার নিজের review: দেখা, বদলানো, মোছা (শুধু নিজেরটা)
router.get("/mine", authMiddleware, getMyReviews);
router.put("/mine/:reviewId", authMiddleware, updateMyReview);
router.delete("/mine/:reviewId", authMiddleware, deleteMyReview);
router.get("/:productId", getProductReviews);

module.exports = router;
