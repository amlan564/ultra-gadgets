const express = require("express");

const {
  getHomeSections,
  getFilteredProducts,
  getProductDetails,
  getRelatedProducts,
  getFeaturedProducts,
  getMenuBrands,
  getProductsByIds,
} = require("../../controllers/shop/products-controller");

const router = express.Router();

router.get("/home", getHomeSections);
router.get("/get", getFilteredProducts);
router.get("/by-ids", getProductsByIds);
router.get("/get/:id", getProductDetails);
router.get("/get/:id/related", getRelatedProducts);
router.get("/featured", getFeaturedProducts);
router.get("/menu-brands", getMenuBrands);

module.exports = router;
