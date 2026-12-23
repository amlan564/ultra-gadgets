const express = require("express");
const {
  getAllPromos,
  createPromo,
  updatePromo,
  deletePromo,
} = require("../../controllers/admin/promo-controller");

const { adminMiddleware } = require("../../controllers/auth/auth-controller");

const router = express.Router();

// এই ফাইলের সব route শুধু login করা admin-এর জন্য
router.use(adminMiddleware);

router.get("/get", getAllPromos);
router.post("/add", createPromo);
router.put("/update/:id", updatePromo);
router.delete("/delete/:id", deletePromo);

module.exports = router;
