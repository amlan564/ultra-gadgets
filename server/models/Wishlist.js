const mongoose = require("mongoose");

// wishlist-এর একটা জিনিস (প্রতি ক্রেতা-পণ্যে একটাই)।
// যোগ করার সময়ের দাম আর stock জমা থাকে, তাই পরে "দাম কমেছে" বা "আবার stock-এ এসেছে" দেখানো যায়
const WishlistItemSchema = new mongoose.Schema(
  {
    userId: { type: String, required: true },
    productId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Product",
      required: true,
    },
    priceWhenAdded: { type: Number, required: true },
    inStockWhenAdded: { type: Boolean, required: true },
  },
  { timestamps: true },
);

// একই জিনিস দুবার যোগ হয় না; নিজের তালিকা নতুন আগে সাজিয়ে আনা দ্রুত হয়
WishlistItemSchema.index({ userId: 1, productId: 1 }, { unique: true });
WishlistItemSchema.index({ userId: 1, createdAt: -1 });

module.exports = mongoose.model("WishlistItem", WishlistItemSchema);
