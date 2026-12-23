const express = require("express");

const {
  addAddress,
  fetchAllAddress,
  updateAddress,
  deleteAddress,
} = require("../../controllers/shop/address-controller");

const {
  authMiddleware,
  sameUserOnly,
} = require("../../controllers/auth/auth-controller");

const router = express.Router();

// login লাগবে, আর প্রত্যেকে শুধু নিজের তথ্য (URL বা body-র userId token-এর সাথে মিলতে হবে)
router.use(authMiddleware);

router.post("/add", sameUserOnly, addAddress);
router.get("/get/:userId", sameUserOnly, fetchAllAddress);
router.put("/update/:userId/:addressId", sameUserOnly, updateAddress);
router.delete("/delete/:userId/:addressId", sameUserOnly, deleteAddress);

module.exports = router;
