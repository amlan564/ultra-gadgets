const express = require("express");

const { suggestProducts } = require("../../controllers/shop/search-controller");

const router = express.Router();

// search box-এ টাইপ করার সময় suggestion তালিকা।
// পুরো ফলাফল এখন listing page দেখায়: GET /api/shop/products/get?keyword=...
router.get("/suggest", suggestProducts);

module.exports = router;
