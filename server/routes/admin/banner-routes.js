const express = require("express");
const {
  getAllBanners,
  createBanner,
  updateBanner,
  moveBanner,
  deleteBanner,
} = require("../../controllers/admin/banner-controller");
const { adminMiddleware } = require("../../controllers/auth/auth-controller");

const router = express.Router();

// এই ফাইলের সব route শুধু login করা admin-এর জন্য
router.use(adminMiddleware);

router.get("/get", getAllBanners);
router.post("/add", createBanner);
router.put("/update/:id", updateBanner);
router.put("/move/:id", moveBanner);
router.delete("/delete/:id", deleteBanner);

module.exports = router;
