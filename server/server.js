require("dotenv").config();
const express = require("express");
const mongoose = require("mongoose");
const cookieParser = require("cookie-parser");
const cors = require("cors");
const { allowedOrigins } = require("./helpers/origins");
const helmet = require("helmet");
const authRouter = require("./routes/auth/auth-routes");
const adminDashboardRouter = require("./routes/admin/dashboard-routes");
const adminProductsRouter = require("./routes/admin/products-routes");
const adminOrderRouter = require("./routes/admin/order-routes");
const adminPromoRouter = require("./routes/admin/promo-routes");
const adminCategoryRouter = require("./routes/admin/category-routes");
const adminBrandRouter = require("./routes/admin/brand-routes");
const shopCategoryRouter = require("./routes/shop/category-routes");
const adminBannerRouter = require("./routes/admin/banner-routes");
const shopBannerRouter = require("./routes/shop/banner-routes");
const shopProductsRouter = require("./routes/shop/products-routes");
const shopCartRouter = require("./routes/shop/cart-routes");
const shopAddressRouter = require("./routes/shop/address-routes");
const shopOrderRouter = require("./routes/shop/order-routes");
const crypto = require("crypto");
const {
  startStripeOrderSweeper,
  sweepExpiredStripeOrders,
  sweepOnRequest,
} = require("./helpers/stripe-orders");
const shopSearchRouter = require("./routes/shop/search-routes");
const shopReviewRouter = require("./routes/shop/review-routes");
const shopWishlistRouter = require("./routes/shop/wishlist-routes");
const shopNewsletterRouter = require("./routes/shop/newsletter-routes");

// creating database connection
const dburl = process.env.MONGODB_URL;

mongoose
  .connect(dburl)
  .then(() => console.log("Database Connected"))
  .catch((err) => console.log(err));

const app = express();

// নিরাপত্তার header (clickjacking, MIME sniffing ইত্যাদি ঠেকায়) আর "X-Powered-By: Express" লুকায়।
// client অন্য domain থেকে API ডাকে, তাই cross-origin অনুমতি রাখা
app.use(helmet({ crossOriginResourcePolicy: { policy: "cross-origin" } }));
const PORT = process.env.PORT || 5000;

app.use(
  cors({
    origin: function (origin, callback) {
      // Allow requests with no origin (e.g., non-browser clients like Postman)
      if (!origin) return callback(null, true);

      // Check if the origin is allowed
      if (allowedOrigins.includes(origin)) {
        callback(null, origin);
      } else {
        callback(new Error("CORS policy: Origin not allowed"));
      }
    },
    methods: ["GET", "POST", "PUT", "DELETE"],
    allowedHeaders: [
      "Content-Type",
      "Authorization",
      "Cache-Control",
      "Expires",
      "Pragma",
    ],
    credentials: true, // Required for cookies/auth headers
  }),
);

app.use(cookieParser());
app.use(express.json());

// Vercel Cron (vercel.json-এ দিনে একবার): সাইটে কেউ না এলেও টাকা না দেওয়া card অর্ডারের stock ফেরত যায়।
// Vercel নিজে CRON_SECRET দিয়ে ডাকে; secret ছাড়া কেউ ডাকতে পারে না
app.get("/api/cron/sweep-stripe-orders", async (req, res) => {
  const secret = process.env.CRON_SECRET;
  const expected = Buffer.from(`Bearer ${secret}`);
  const given = Buffer.from(req.headers.authorization || "");
  if (
    !secret ||
    given.length !== expected.length ||
    !crypto.timingSafeEqual(given, expected)
  ) {
    return res.status(401).json({ success: false, message: "Unauthorized" });
  }
  try {
    const result = await sweepExpiredStripeOrders();
    res.status(200).json({ success: true, ...result });
  } catch (error) {
    console.log(error);
    res.status(500).json({ success: false, message: "Sweep failed" });
  }
});

// প্রতিটা API request-এর আগে, সময় হলে, মেয়াদ পেরোনো card অর্ডার পরিষ্কার (Vercel-এ এটাই মূল ব্যবস্থা)
app.use("/api", sweepOnRequest);

app.use("/api/auth", authRouter);
app.use("/api/admin/dashboard", adminDashboardRouter);
app.use("/api/admin/products", adminProductsRouter);
app.use("/api/admin/orders", adminOrderRouter);
app.use("/api/admin/promos", adminPromoRouter);
app.use("/api/admin/categories", adminCategoryRouter);
app.use("/api/admin/brands", adminBrandRouter);
app.use("/api/admin/banners", adminBannerRouter);

app.use("/api/shop/products", shopProductsRouter);
app.use("/api/shop/categories", shopCategoryRouter);
app.use("/api/shop/banners", shopBannerRouter);
app.use("/api/shop/cart", shopCartRouter);
app.use("/api/shop/address", shopAddressRouter);
app.use("/api/shop/order", shopOrderRouter);
app.use("/api/shop/search", shopSearchRouter);
app.use("/api/shop/review", shopReviewRouter);
app.use("/api/shop/wishlist", shopWishlistRouter);
app.use("/api/shop/newsletter", shopNewsletterRouter);

app.listen(PORT, () => {
  console.log(`Server is running on port ${PORT}`);
  // টাকা না দেওয়া card অর্ডার কিছুক্ষণ পরে বাতিল করে আটকানো stock ফেরত দেয়
  // (সবসময় চালু server-এ, যেমন local; Vercel-এ উপরের sweepOnRequest আর Cron কাজটা করে)
  startStripeOrderSweeper();
});
