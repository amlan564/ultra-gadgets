const express = require("express");
const {
  getAllCategories,
  createCategory,
  updateCategory,
  moveCategory,
  deleteCategory,
} = require("../../controllers/admin/category-controller");
const { adminMiddleware } = require("../../controllers/auth/auth-controller");

const router = express.Router();

// এই ফাইলের সব route শুধু login করা admin-এর জন্য
router.use(adminMiddleware);

router.get("/get", getAllCategories);
router.post("/add", createCategory);
router.put("/update/:id", updateCategory);
router.put("/move/:id", moveCategory);
router.delete("/delete/:id", deleteCategory);

module.exports = router;
