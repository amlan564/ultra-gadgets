const mongoose = require("mongoose");
const Product = require("../../models/Product");
const { shopStock } = require("../../helpers/products");
const WishlistItem = require("../../models/Wishlist");

// একজনের wishlist-এ সর্বোচ্চ কয়টা জিনিস
const MAX_WISHLIST_ITEMS = 100;
const GENERIC = "Something went wrong. Please try again.";

// ক্রেতা যে দাম দেয় (ছাড় থাকলে ছাড়ের দাম): client-এর getPricing-এর একই নিয়ম
const finalPriceOf = (product) => {
  const sale = Number(product.salePrice) || 0;
  return sale > 0 ? sale : Number(product.price) || 0;
};

// পুরো wishlist (নতুন আগে), প্রতিটার এখনকার দাম/stock আর যোগ করার পরে কী বদলেছে
const getWishlist = async (req, res) => {
  try {
    const userId = String(req.user.id);
    const items = await WishlistItem.find({ userId })
      .sort({ createdAt: -1 })
      .populate(
        "productId",
        "title images price salePrice totalStock isHidden averageReview reviewCount",
      )
      .lean();

    // দোকান থেকে মুছে ফেলা পণ্য তালিকা থেকেও সরিয়ে দেয়
    const gone = items.filter((item) => !item.productId).map((i) => i._id);
    if (gone.length) await WishlistItem.deleteMany({ _id: { $in: gone } });

    const data = items
      .filter((item) => item.productId)
      .map((item) => {
        const product = item.productId;
        const finalPrice = finalPriceOf(product);
        const stock = shopStock(product);
        const inStock = stock > 0;
        return {
          productId: String(product._id),
          title: product.title,
          image: product.images?.[0] || "",
          price: product.price,
          salePrice: product.salePrice || 0,
          totalStock: stock,
          averageReview: product.averageReview || 0,
          reviewCount: product.reviewCount || 0,
          addedAt: item.createdAt,
          priceWhenAdded: item.priceWhenAdded,
          inStockWhenAdded: item.inStockWhenAdded,
          // যোগ করার পর কত টাকা কমেছে (বাড়লে 0)
          priceDrop: Math.max(0, item.priceWhenAdded - finalPrice),
          // যোগ করার সময় stock ছিল না, এখন আছে
          backInStock: !item.inStockWhenAdded && inStock,
        };
      });

    res.status(200).json({ success: true, data });
  } catch (error) {
    console.log(error);
    res.status(500).json({ success: false, message: GENERIC });
  }
};

// শুধু কোন কোন পণ্য আছে (card-এর ♡ ভরা দেখানো আর header-এর সংখ্যার জন্য, হালকা request)
const getWishlistIds = async (req, res) => {
  try {
    const ids = await WishlistItem.distinct("productId", {
      userId: String(req.user.id),
    });
    // দোকান থেকে মুছে ফেলা পণ্য গোনা হয় না (header-এর সংখ্যা তালিকার সাথে মেলে)
    const existing = await Product.distinct("_id", { _id: { $in: ids } });
    res.status(200).json({ success: true, data: existing.map(String) });
  } catch (error) {
    console.log(error);
    res.status(500).json({ success: false, message: GENERIC });
  }
};

// "Undo" (সরানোর পরে ফিরিয়ে আনা): আগের যোগ করার দাম, stock আর তারিখ ফেরত দেয়,
// যাতে "দাম কমেছে" চিহ্ন আর তালিকায় জায়গা আগের মতো থাকে। এগুলো শুধু ক্রেতার নিজের
// তালিকায় দেখানোর জন্য, তাই ভুল মান এলে সাধারণ যোগের মতো এখনকার মান নেয়
const restoredFields = (restore) => {
  if (!restore || typeof restore !== "object") return null;
  const price = Number(restore.priceWhenAdded);
  const addedAt = new Date(restore.addedAt);
  if (!Number.isFinite(price) || price <= 0) return null;
  if (Number.isNaN(addedAt.getTime()) || addedAt > new Date()) return null;
  return {
    priceWhenAdded: price,
    inStockWhenAdded: Boolean(restore.inStockWhenAdded),
    createdAt: addedAt,
  };
};

const addToWishlist = async (req, res) => {
  try {
    const userId = String(req.user.id);
    const { productId } = req.params;
    if (!mongoose.isValidObjectId(productId)) {
      return res
        .status(404)
        .json({ success: false, message: "Product not found." });
    }
    const product = await Product.findById(productId)
      .select("price salePrice totalStock isHidden")
      .lean();
    if (!product || product.isHidden) {
      return res
        .status(404)
        .json({ success: false, message: "Product not found." });
    }

    const already = await WishlistItem.exists({ userId, productId });
    if (!already) {
      const count = await WishlistItem.countDocuments({ userId });
      if (count >= MAX_WISHLIST_ITEMS) {
        return res.status(400).json({
          success: false,
          message: `Your wishlist can hold up to ${MAX_WISHLIST_ITEMS} items. Please remove some first.`,
        });
      }
      const now = new Date();
      const fields = restoredFields(req.body?.restore) || {
        priceWhenAdded: finalPriceOf(product),
        inStockWhenAdded: (product.totalStock || 0) > 0,
        createdAt: now,
      };
      // দুবার দ্রুত চাপলেও একটাই থাকে (unique index + upsert)।
      // তারিখ নিজে বসানো হয় (Undo-তে পুরোনো তারিখ ফেরাতে), তাই mongoose-এর timestamps বন্ধ
      await WishlistItem.updateOne(
        { userId, productId },
        { $setOnInsert: { ...fields, updatedAt: now } },
        { upsert: true, timestamps: false },
      );
    }
    res.status(200).json({ success: true, message: "Added to wishlist" });
  } catch (error) {
    // একসাথে দুটো request এলে একটা duplicate-key দিতে পারে: জিনিসটা তো আছেই
    if (error?.code === 11000) {
      return res
        .status(200)
        .json({ success: true, message: "Added to wishlist" });
    }
    console.log(error);
    res.status(500).json({ success: false, message: GENERIC });
  }
};

const removeFromWishlist = async (req, res) => {
  try {
    const { productId } = req.params;
    if (mongoose.isValidObjectId(productId)) {
      await WishlistItem.deleteOne({ userId: String(req.user.id), productId });
    }
    // আগে থেকেই না থাকলেও ঠিক আছে: ক্রেতা যা চেয়েছে (তালিকায় নেই) তাই হয়েছে
    res.status(200).json({ success: true, message: "Removed from wishlist" });
  } catch (error) {
    console.log(error);
    res.status(500).json({ success: false, message: GENERIC });
  }
};

module.exports = {
  getWishlist,
  getWishlistIds,
  addToWishlist,
  removeFromWishlist,
};
