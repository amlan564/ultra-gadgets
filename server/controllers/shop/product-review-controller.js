const mongoose = require("mongoose");
const Order = require("../../models/Order");
const Product = require("../../models/Product");
const ProductReview = require("../../models/Review");
const User = require("../../models/User");

const MAX_REVIEW_LENGTH = 1000;

// পণ্যের গড় rating আর review-সংখ্যা database থেকে নতুন করে হিসাব করে
const refreshProductRating = async (productId) => {
  const [stats] = await ProductReview.aggregate([
    { $match: { productId: String(productId) } },
    { $group: { _id: null, avg: { $avg: "$rating" }, count: { $sum: 1 } } },
  ]);
  await Product.findByIdAndUpdate(productId, {
    averageReview: stats?.avg || 0,
    reviewCount: stats?.count || 0,
  });
};

// rating (১-৫) আর লেখা ঠিক আছে কিনা; ভুল হলে বার্তা, ঠিক হলে null
const validateReview = (rating, reviewMessage) => {
  if (!reviewMessage) return "Please write a review and select a rating.";
  if (!Number.isInteger(rating) || rating < 1 || rating > 5)
    return "Rating must be between 1 and 5.";
  if (reviewMessage.length > MAX_REVIEW_LENGTH)
    return `Review must be under ${MAX_REVIEW_LENGTH} characters.`;
  return null;
};

const addProductReview = async (req, res) => {
  try {
    // কে review দিচ্ছে তা login token থেকে নেওয়া হয় (authMiddleware), browser-এর পাঠানো
    // userId/fullName বিশ্বাস করা হয় না। তাই একজনের নামে আরেকজন review দিতে পারে না
    const userId = req.user.id;
    const { productId } = req.body;
    const reviewMessage = String(req.body.reviewMessage || "").trim();
    const rating = Number(req.body.rating);

    if (!productId || !reviewMessage) {
      return res.status(400).json({
        success: false,
        message: "Please write a review and select a rating.",
      });
    }
    if (!Number.isInteger(rating) || rating < 1 || rating > 5) {
      return res.status(400).json({
        success: false,
        message: "Rating must be between 1 and 5.",
      });
    }
    if (reviewMessage.length > MAX_REVIEW_LENGTH) {
      return res.status(400).json({
        success: false,
        message: `Review must be under ${MAX_REVIEW_LENGTH} characters.`,
      });
    }

    // নাম database থেকে (profile-এ নাম বদলালে token-এ পুরনো নাম থেকে যায়)
    const user = await User.findById(userId).select("fullName").lean();
    if (!user) {
      return res
        .status(401)
        .json({ success: false, message: "Please log in to continue." });
    }
    const fullName = user.fullName;

    const order = await Order.findOne({
      userId,
      "cartItems.productId": productId,
      orderStatus: "Delivered",
    });

    if (!order) {
      return res.status(400).json({
        success: false,
        message: "You can only review products you have received.",
      });
    }

    const checkExistingReview = await ProductReview.findOne({
      productId,
      userId,
    });

    if (checkExistingReview) {
      return res.status(400).json({
        success: false,
        message: "You have already reviewed this product.",
      });
    }

    const newReview = new ProductReview({
      productId,
      userId,
      fullName,
      reviewMessage,
      rating,
    });

    await newReview.save();

    await refreshProductRating(productId);

    res.status(201).json({
      success: true,
      data: newReview,
    });
  } catch (error) {
    console.log(error);
    res.status(500).json({ success: false, message: "Something went wrong. Please try again." });
  }
};

// যেসব পণ্য হাতে পেয়েছে (Delivered) কিন্তু এখনো review দেয়নি: Account-এর My Orders-এ দেখায়।
// নতুন অর্ডারের পণ্য আগে; মুছে ফেলা পণ্য বাদ (তার পাতাই নেই)
const getProductsToReview = async (req, res) => {
  try {
    const userId = String(req.user.id);
    const [orders, reviewed] = await Promise.all([
      Order.find({ userId, orderStatus: "Delivered" })
        .sort({ orderDate: -1 })
        .select("cartItems.productId")
        .lean(),
      ProductReview.distinct("productId", { userId }),
    ]);

    const done = new Set(reviewed.map(String));
    const ids = [];
    for (const order of orders) {
      for (const item of order.cartItems || []) {
        const id = String(item.productId);
        if (!done.has(id) && !ids.includes(id)) ids.push(id);
      }
    }

    const products = await Product.find({ _id: { $in: ids } })
      .select("title images")
      .lean();
    const byId = new Map(products.map((p) => [String(p._id), p]));
    const data = ids
      .filter((id) => byId.has(id))
      .map((id) => ({
        productId: id,
        title: byId.get(id).title,
        image: byId.get(id).images?.[0] || "",
      }));

    res.status(200).json({ success: true, data });
  } catch (error) {
    console.log(error);
    res.status(500).json({ success: false, message: "Something went wrong. Please try again." });
  }
};

// ক্রেতার নিজের দেওয়া সব review (নতুন আগে), সাথে পণ্যের নাম আর ছবি: Account-এর "My reviews"।
// মুছে ফেলা পণ্যের review-ও দেখায় (মুছতে পারে), শুধু লিঙ্ক থাকে না
const getMyReviews = async (req, res) => {
  try {
    const reviews = await ProductReview.find({ userId: String(req.user.id) })
      .select("productId rating reviewMessage createdAt updatedAt")
      .sort({ createdAt: -1 })
      .lean();
    const ids = reviews
      .map((r) => r.productId)
      .filter((id) => mongoose.isValidObjectId(id));
    const products = await Product.find({ _id: { $in: ids } })
      .select("title images")
      .lean();
    const byId = new Map(products.map((p) => [String(p._id), p]));

    res.status(200).json({
      success: true,
      data: reviews.map((r) => {
        const product = byId.get(String(r.productId));
        return {
          ...r,
          product: product
            ? { title: product.title, image: product.images?.[0] || "" }
            : null,
        };
      }),
    });
  } catch (error) {
    console.log(error);
    res.status(500).json({ success: false, message: "Something went wrong. Please try again." });
  }
};

// নিজের review খোঁজে (অন্যের review বদলানো/মোছা যায় না: না পেলে 404)
const findOwnReview = (req) =>
  mongoose.isValidObjectId(req.params.reviewId)
    ? ProductReview.findOne({
        _id: req.params.reviewId,
        userId: String(req.user.id),
      })
    : null;

const updateMyReview = async (req, res) => {
  try {
    const reviewMessage = String(req.body.reviewMessage || "").trim();
    const rating = Number(req.body.rating);
    const invalid = validateReview(rating, reviewMessage);
    if (invalid) {
      return res.status(400).json({ success: false, message: invalid });
    }

    const review = await findOwnReview(req);
    if (!review) {
      return res
        .status(404)
        .json({ success: false, message: "Review not found." });
    }
    review.rating = rating;
    review.reviewMessage = reviewMessage;
    await review.save();
    await refreshProductRating(review.productId);

    res.status(200).json({
      success: true,
      data: {
        _id: review._id,
        productId: review.productId,
        rating: review.rating,
        reviewMessage: review.reviewMessage,
        createdAt: review.createdAt,
        updatedAt: review.updatedAt,
      },
    });
  } catch (error) {
    console.log(error);
    res.status(500).json({ success: false, message: "Something went wrong. Please try again." });
  }
};

const deleteMyReview = async (req, res) => {
  try {
    const review = await findOwnReview(req);
    if (!review) {
      return res
        .status(404)
        .json({ success: false, message: "Review not found." });
    }
    await review.deleteOne();
    await refreshProductRating(review.productId);
    res.status(200).json({ success: true, message: "Review deleted." });
  } catch (error) {
    console.log(error);
    res.status(500).json({ success: false, message: "Something went wrong. Please try again." });
  }
};

// এই ক্রেতা review দিতে পারবে কিনা, form দেখানোর আগেই জানায়
// (addProductReview-এর নিয়মই: product-টা "Delivered" অর্ডারে থাকতে হবে, আগে review দেওয়া যাবে না)
//   canReview: true | false, reason: "ok" | "not-delivered" | "already-reviewed"
const getReviewEligibility = async (req, res) => {
  try {
    const { productId } = req.params;
    // login token থেকে (authMiddleware)
    const userId = req.user.id;

    const [order, existingReview] = await Promise.all([
      Order.exists({
        userId,
        "cartItems.productId": productId,
        orderStatus: "Delivered",
      }),
      ProductReview.exists({ productId, userId }),
    ]);

    const reason = existingReview
      ? "already-reviewed"
      : order
        ? "ok"
        : "not-delivered";

    res.status(200).json({
      success: true,
      data: { canReview: reason === "ok", reason },
    });
  } catch (error) {
    console.log(error);
    res.status(500).json({ success: false, message: "Something went wrong. Please try again." });
  }
};

const getProductReviews = async (req, res) => {
  try {
    const { productId } = req.params;
    // নতুন review আগে
    // userId বাইরে পাঠানো হয় না (সবার জন্য খোলা API; id ফাঁস হলে অন্যের তথ্য খোঁজার চেষ্টা করা যেত)
    const reviews = await ProductReview.find({ productId })
      .select("-userId")
      .sort({ createdAt: -1 });

    res.status(200).json({ success: true, data: reviews });
  } catch (error) {
    console.log(error);
    res.status(500).json({ success: false, message: "Something went wrong. Please try again." });
  }
};

module.exports = {
  getMyReviews,
  updateMyReview,
  deleteMyReview,
  getProductsToReview,
  addProductReview,
  getProductReviews,
  getReviewEligibility,
};
