const express = require("express");
const router = express.Router();
const {
  handleImageUpload,
  addProduct,
  fetchAllProducts,
  updateProduct,
  quickUpdateProduct,
  deleteProduct,
} = require("../../controllers/admin/products-controller");
const { uploadProductImages } = require("../../helpers/cloudinary");
const { adminMiddleware } = require("../../controllers/auth/auth-controller");

// এই ফাইলের সব route শুধু login করা admin-এর জন্য
// (ছবি upload-এর আগেই যাচাই হয়, তাই অন্য কেউ ছবি তুলতে পারে না)
router.use(adminMiddleware);

router.post("/upload-image", uploadProductImages, handleImageUpload);
router.post("/add", addProduct);
router.get("/get", fetchAllProducts);
router.put("/update/:id", updateProduct);
router.put("/quick/:id", quickUpdateProduct);
router.delete("/delete/:id", deleteProduct);

module.exports = router;
