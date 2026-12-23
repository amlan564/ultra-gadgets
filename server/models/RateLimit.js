const mongoose = require("mongoose");

// কতবার চেষ্টা হলো তার গোনা (যেমন একটা email-এ ভুল password)।
// database-এ রাখা, তাই Vercel-এর আলাদা আলাদা server-এও একই গোনা থাকে।
// সময় পেরোলে MongoDB নিজেই মুছে দেয় (TTL index)
const RateLimitSchema = new mongoose.Schema(
  {
    key: { type: String, required: true, unique: true },
    count: { type: Number, required: true, default: 0 },
    expiresAt: { type: Date, required: true },
  },
  { versionKey: false },
);

RateLimitSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

module.exports = mongoose.model("RateLimit", RateLimitSchema);
