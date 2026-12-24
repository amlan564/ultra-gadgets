const mongoose = require("mongoose");

// home page-এর newsletter-এ email দেওয়া মানুষ (নতুন জিনিস আর ছাড়ের খবর পাঠানোর জন্য)
const SubscriberSchema = new mongoose.Schema(
  {
    email: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
    },
  },
  { timestamps: true },
);

module.exports = mongoose.model("Subscriber", SubscriberSchema);
