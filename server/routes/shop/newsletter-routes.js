const express = require("express");
const { subscribe } = require("../../controllers/shop/newsletter-controller");
const { rateLimit, clientIp } = require("../../helpers/rate-limit");

const router = express.Router();

// এক IP থেকে ঘণ্টায় ১০ বার (কেউ যেন হাজার হাজার email ঢোকাতে না পারে)
router.post(
  "/subscribe",
  rateLimit({
    name: "newsletter-ip",
    windowMinutes: 60,
    max: 10,
    key: clientIp,
  }),
  subscribe,
);

module.exports = router;
