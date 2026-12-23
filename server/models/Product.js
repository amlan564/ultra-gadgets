const mongoose = require("mongoose");

const ProductSchema = new mongoose.Schema(
  {
    images: {
      type: [String],
      required: true,
    },
    title: {
      type: String,
      required: true,
    },
    description: {
      type: String,
      required: true,
    },
    category: {
      type: String,
      required: true,
    },
    // কোম্পানির নাম (HP, ASUS, Canon …)। না থাকলে "" — সেই product Brand filter-এ আসে না
    brand: {
      type: String,
      trim: true,
      default: "",
    },
    price: {
      type: Number,
      required: true,
    },
    salePrice: {
      type: Number,
      required: false,
    },
    totalStock: {
      type: Number,
      required: true,
    },
    // product page-এ দামের নিচের "Quick Overview": admin নিজে লেখে, যেমন "RAM: 8GB LPDDR5-5500"।
    // ফাঁকা থাকলে Specifications থেকে নিজে থেকে বেছে দেখায়
    quickOverview: {
      type: [
        {
          _id: false,
          label: { type: String, trim: true },
          value: { type: String, trim: true },
        },
      ],
      default: [],
    },
    // product page-এর "Specifications" টেবিল: [{ label: "RAM", value: "8GB DDR4" }, …]
    specifications: {
      type: [
        {
          _id: false,
          label: { type: String, trim: true },
          value: { type: String, trim: true },
        },
      ],
      default: [],
    },
    featured: {
      type: Boolean,
      default: false,
    },
    // admin "Hide" করলে দোকানে দেখায় না, কিন্তু মুছে যায় না (helpers/products.js)
    isHidden: {
      type: Boolean,
      default: false,
    },
    // গড় rating (0–5)। review যোগ হলে review controller এটা হিসাব করে রাখে।
    // আগে schema-তে এই ঘর ছিল না, তাই হিসাবটা database-এ জমা হতো না
    averageReview: {
      type: Number,
      default: 0,
    },
    // কয়টা review আছে (card-এ "★ 4.5 (23)" দেখানোর জন্য)
    reviewCount: {
      type: Number,
      default: 0,
    },
  },
  {
    timestamps: true,
  },
);

const Product = mongoose.model("Product", ProductSchema);
module.exports = Product;
