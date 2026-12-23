const mongoose = require("mongoose");

const AddressSchema = new mongoose.Schema(
  {
    userId: String,
    // প্রাপকের নাম (উপহার বা অন্য কারো ঠিকানায় পাঠাতে)। পুরনো address-এ এটা নেই
    name: String,
    address: String,
    city: String,
    postalCode: String,
    phone: String,
    // checkout-এ এটাই আগে থেকে বাছাই থাকে (একজনের একটাই default)
    isDefault: { type: Boolean, default: false },
  },
  { timestamps: true },
);

module.exports = mongoose.model("Address", AddressSchema);
