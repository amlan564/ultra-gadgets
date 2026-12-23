const mongoose = require("mongoose");

// home page-এর বড় slider-এর একেকটা slide (design client-এ, এখানে শুধু লেখা/ছবি/রং/link)
const BannerSchema = new mongoose.Schema(
  {
    eyebrow: { type: String, default: "", maxlength: 30 },
    titleLight: { type: String, default: "", maxlength: 30 },
    titleBold: { type: String, required: true, maxlength: 30 },
    description: { type: String, default: "", maxlength: 120 },
    // "25%" বা "Tk 5000"; ফাঁকা হলে badge দেখায় না
    discount: { type: String, default: "", maxlength: 10 },
    image: { type: String, required: true, maxlength: 500 },
    theme: { type: String, default: "purple" },
    imageLeft: { type: Boolean, default: false },
    // "Shop Now" চাপলে কোথায় যাবে
    category: { type: String, required: true },
    brand: { type: String, default: "", maxlength: 40 },
    isActive: { type: Boolean, default: true },
    sortOrder: { type: Number, default: 0 },
  },
  { timestamps: true },
);

module.exports = mongoose.model("Banner", BannerSchema);
