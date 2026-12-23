const mongoose = require("mongoose");

// admin panel থেকে বানানো promo code (নিয়মগুলো helpers/promo.js-এ যাচাই হয়)
const PromoSchema = new mongoose.Schema(
  {
    // সবসময় বড় হাতের অক্ষরে রাখা হয় (ক্রেতা ছোট হাতে লিখলেও মেলে)
    code: {
      type: String,
      required: true,
      unique: true,
      uppercase: true,
      trim: true,
    },
    // fixed: নির্দিষ্ট টাকা ছাড় · percent: শতাংশ ছাড় · freeShipping: delivery খরচ মাফ
    type: {
      type: String,
      enum: ["fixed", "percent", "freeShipping"],
      default: "fixed",
    },
    // fixed-এ টাকা, percent-এ শতাংশ (1–90); freeShipping-এ লাগে না
    discount: { type: Number, default: 0, min: 0 },
    // percent-এ সর্বোচ্চ কত টাকা ছাড় (null = সীমা নেই)
    maxDiscount: { type: Number, default: null },
    // অন্তত এত টাকার জিনিস কিনলে চলে (0 = সীমা নেই)
    minSpend: { type: Number, default: 0 },
    // এই সময়ের আগে চলে না; null হলে এখনই চালু
    startsAt: { type: Date, default: null },
    // এই সময়ের পরে আর চলে না; null হলে মেয়াদ নেই
    expiresAt: { type: Date, default: null },
    // মোট কতবার ব্যবহার করা যাবে (null = যতবার খুশি)
    usageLimit: { type: Number, default: null },
    // একজন ক্রেতা কতবার (null = যতবার খুশি)
    perUserLimit: { type: Number, default: null },
    // শুধু ক্রেতার প্রথম অর্ডারে
    firstOrderOnly: { type: Boolean, default: false },
    // শুধু এই category/brand-এর জিনিসে (খালি = সব জিনিসে)
    categories: { type: [String], default: [] },
    brands: { type: [String], default: [] },
    // admin বন্ধ করে রাখতে পারে (মুছে না ফেলেও)
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true },
);

module.exports = mongoose.model("Promo", PromoSchema);
