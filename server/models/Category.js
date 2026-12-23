const mongoose = require("mongoose");

// দোকানের category (Laptop, Monitor …): admin panel থেকে যোগ/বদল/মোছা হয়।
// product-এ category-র slug জমা থাকে (যেমন "laptop", "pc-components");
// পুরোনো product-এ "Laptop"-এর মতো বড় হাতের অক্ষরে থাকলেও মেলে (বড়-ছোট হাত দেখা হয় না)
const CategorySchema = new mongoose.Schema(
  {
    // দোকানে যা দেখায়, যেমন "PC Components"
    name: { type: String, required: true, trim: true, maxlength: 40 },
    // ঠিকানায় যা থাকে (?category=pc-components); একবার বানানোর পরে বদলায় না,
    // যাতে পুরোনো link আর product ঠিক থাকে
    slug: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
    },
    // Cloudinary-র ছবি (home page-এর "Shop By Category" আর menu-তে)
    image: { type: String, default: "" },
    // menu-তে কোনটা আগে (ছোট সংখ্যা আগে)
    sortOrder: { type: Number, default: 0 },
  },
  { timestamps: true },
);

module.exports = mongoose.model("Category", CategorySchema);
