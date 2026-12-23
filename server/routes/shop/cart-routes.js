const express = require("express");

const {
  addToCart,
  fetchCartItems,
  updateCartItemQuantity,
  deleteCartItem,
  previewCart,
  mergeCart,
} = require("../../controllers/shop/cart-controller");

const {
  authMiddleware,
  sameUserOnly,
} = require("../../controllers/auth/auth-controller");

const router = express.Router();

// login ছাড়া cart: browser-এর তালিকার এখনকার দাম/ছবি/stock (login লাগে না)
router.post("/preview", previewCart);

// বাকিগুলোতে login লাগবে, আর প্রত্যেকে শুধু নিজের তথ্য (URL বা body-র userId token-এর সাথে মিলতে হবে)
router.use(authMiddleware);

router.post("/merge", sameUserOnly, mergeCart);

router.post("/add", sameUserOnly, addToCart);
router.get("/get/:userId", sameUserOnly, fetchCartItems);
router.put("/update-cart", sameUserOnly, updateCartItemQuantity);
router.delete("/:userId/:productId", sameUserOnly, deleteCartItem);

module.exports = router;
