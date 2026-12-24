const express = require("express");
const {
  getAllBrands,
  createBrand,
  updateBrand,
  moveBrand,
  deleteBrand,
} = require("../../controllers/admin/brand-controller");
const { adminMiddleware } = require("../../controllers/auth/auth-controller");

const router = express.Router();
router.use(adminMiddleware);

router.get("/get", getAllBrands);
router.post("/add", createBrand);
router.put("/update/:id", updateBrand);
router.put("/move/:id", moveBrand);
router.delete("/delete/:id", deleteBrand);

module.exports = router;
