const express = require("express");
const {
  getWishlist,
  getWishlistIds,
  addToWishlist,
  removeFromWishlist,
} = require("../../controllers/shop/wishlist-controller");
const { authMiddleware } = require("../../controllers/auth/auth-controller");

const router = express.Router();

// সবকিছু login করা ক্রেতার নিজের তালিকা (কে, তা token থেকে; URL-এ userId নেই)
router.use(authMiddleware);

router.get("/", getWishlist);
router.get("/ids", getWishlistIds);
router.post("/:productId", addToWishlist);
router.delete("/:productId", removeFromWishlist);

module.exports = router;
