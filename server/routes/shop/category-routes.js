const express = require("express");
const { getCategories } = require("../../controllers/shop/category-controller");

const router = express.Router();

router.get("/get", getCategories);

module.exports = router;
