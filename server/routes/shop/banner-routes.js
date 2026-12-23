const express = require("express");
const { getBanners } = require("../../controllers/shop/banner-controller");

const router = express.Router();

router.get("/get", getBanners);

module.exports = router;
