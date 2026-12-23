const express = require("express");
const {
  getAllOrdersOfAllUsers,
  getOrderDetailsForAdmin,
  getCustomerHistory,
  updateOrderStatus,
  updateCourier,
  updateAdminNote,
  exportOrders,
} = require("../../controllers/admin/order-controller");

const { adminMiddleware } = require("../../controllers/auth/auth-controller");

const router = express.Router();

// এই ফাইলের সব route শুধু login করা admin-এর জন্য
router.use(adminMiddleware);

router.get("/get", getAllOrdersOfAllUsers);
router.get("/export", exportOrders);
router.get("/details/:id", getOrderDetailsForAdmin);
router.get("/customer-history/:id", getCustomerHistory);
router.put("/update/:id", updateOrderStatus);
router.put("/courier/:id", updateCourier);
router.put("/note/:id", updateAdminNote);

module.exports = router;
