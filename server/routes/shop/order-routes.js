const express = require("express");
const {
  createOrder,
  capturePayment,
  getAllOrdersByUserId,
  getOrderDetails,
  cancelOrder,
  validatePromo,
  getPromoStatus,
} = require("../../controllers/shop/order-controller");

const {
  authMiddleware,
  sameUserOnly,
} = require("../../controllers/auth/auth-controller");

const router = express.Router();

// login লাগবে, আর প্রত্যেকে শুধু নিজের তথ্য (URL বা body-র userId token-এর সাথে মিলতে হবে)
router.use(authMiddleware);

router.post("/create", sameUserOnly, createOrder);
// capture আর details-এ controller নিজে দেখে অর্ডারটা এই user-এর কিনা
router.post("/capture", sameUserOnly, capturePayment);
router.get("/list/:userId", sameUserOnly, getAllOrdersByUserId);
router.get("/details/:id", getOrderDetails);
// ক্রেতা নিজে বাতিল (Shipped হওয়ার আগে পর্যন্ত); অর্ডারটা নিজের কিনা controller দেখে
router.post("/cancel/:id", cancelOrder);
// promo code ঠিক কিনা (কারো নিজস্ব তথ্য নেই, তাই শুধু login লাগে)
router.post("/validate-promo", validatePromo);
// কোনো promo চালু আছে কিনা
router.get("/promo-status", getPromoStatus);

module.exports = router;
