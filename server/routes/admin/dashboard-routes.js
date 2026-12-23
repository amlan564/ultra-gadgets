const express = require("express");
const {
  dashboardData,
} = require("../../controllers/admin/dashboard-controller");
const { adminMiddleware } = require("../../controllers/auth/auth-controller");
const router = express.Router();

// এই ফাইলের সব route শুধু login করা admin-এর জন্য
router.use(adminMiddleware);

router.get("/get", dashboardData);

module.exports = router;
