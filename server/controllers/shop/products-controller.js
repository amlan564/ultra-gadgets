const mongoose = require("mongoose");
const Product = require("../../models/Product");

const { buildKeywordFilter, escapeRegex } = require("../../helpers/search");
const { categoryMatcher } = require("../../helpers/categories");
const { SHOP_VISIBLE } = require("../../helpers/products");
const Order = require("../../models/Order");
const ProductReview = require("../../models/Review");
const Brand = require("../../models/Brand");
const { VISIBLE_ORDER_FILTER } = require("../../helpers/stripe-orders");

const MAX_PAGE_SIZE = 60;

// product card-এ যা লাগে, শুধু সেটুকু (related, recently viewed)
const CARD_FIELDS = {
  title: 1,
  price: 1,
  salePrice: 1,
  images: 1,
  category: 1,
  brand: 1,
  totalStock: 1,
  averageReview: 1,
  reviewCount: 1,
};

// ক্রেতা আসলে যে দাম দেয়: ছাড় থাকলে salePrice, না থাকলে price।
// দামের filter আর sort এটা দিয়েই হয়, যাতে card-এ দেখানো দামের সাথে মেলে।
const EFFECTIVE_PRICE = {
  $cond: [{ $gt: [{ $ifNull: ["$salePrice", 0] }, 0] }, "$salePrice", "$price"],
};

const SORTS = {
  "price-lowtohigh": { effectivePrice: 1 },
  "price-hightolow": { effectivePrice: -1 },
  newest: { createdAt: -1 },
};

// "laptop,pc-components" → মেলানোর নিয়ম; পুরোনো product-এ "Laptop" থাকলেও মেলে
// (বড়-ছোট হাত দেখা হয় না)। বেশি হলে প্রথম 30টা
const parseCategories = (category) =>
  typeof category === "string" && category
    ? category
        .split(",")
        .map((cat) => cat.trim())
        .filter(Boolean)
        .slice(0, 30)
        .map(categoryMatcher)
    : [];

// "HP,ASUS" → ["HP", "ASUS"] (বেশি হলে প্রথম 30টা)
const parseBrands = (brand) =>
  typeof brand === "string" && brand
    ? brand
        .split(",")
        .map((b) => b.trim())
        .filter(Boolean)
        .slice(0, 30)
    : [];

// "1000,50000" → { $gte: 1000, $lte: 50000 }
const parsePriceRange = (price) => {
  if (typeof price !== "string" || !price) return null;
  const [min, max] = price.split(",").map(Number);
  if (isNaN(min) || isNaN(max)) return null;
  return { $gte: min, $lte: max };
};

const getFilteredProducts = async (req, res) => {
  try {
    const {
      category = "",
      brand = "",
      price = "",
      sortBy = "price-lowtohigh",
      keyword = "",
      availability = "",
      rating = "",
      page,
      limit,
    } = req.query;

    // search box থেকে আসা শব্দ (নিয়ম helpers/search.js-এ, suggestion-এর সাথে একই)
    const keywordMatch = buildKeywordFilter(keyword) || {};
    const categories = parseCategories(category);
    const priceRange = parsePriceRange(price);
    // rating filter: "4" → গড় rating 4 বা তার বেশি
    const minRating = Math.min(Math.max(parseInt(rating, 10) || 0, 0), 5);

    // "Exclude Out of Stock": শুধু stock থাকা product
    const inStockOnly =
      typeof availability === "string" &&
      availability.split(",").includes("in-stock");

    // keyword → ক্রেতার দাম হিসাব → দামের filter
    const basePipeline = [
      { $match: { ...SHOP_VISIBLE, ...keywordMatch } },
      ...(inStockOnly ? [{ $match: { totalStock: { $gt: 0 } } }] : []),
      ...(minRating > 0
        ? [{ $match: { averageReview: { $gte: minRating } } }]
        : []),
      {
        $addFields: {
          effectivePrice: EFFECTIVE_PRICE,
        },
      },
      ...(priceRange ? [{ $match: { effectivePrice: priceRange } }] : []),
    ];

    // category আর brand: দুটোই বাছলে দুটোই মিলতে হবে (Laptop-এর মধ্যে HP)
    const brands = parseBrands(brand);
    const categoryMatch = [
      ...(categories.length
        ? [{ $match: { category: { $in: categories } } }]
        : []),
      ...(brands.length
        ? [
            {
              $match: {
                brand: {
                  $in: brands.map(
                    (b) => new RegExp(`^${escapeRegex(b)}$`, "i"),
                  ),
                },
              },
            },
          ]
        : []),
    ];

    const sort = { ...(SORTS[sortBy] || SORTS["price-lowtohigh"]), _id: 1 };

    // page না পাঠালে আগের মতো সব product দেয় (home page এভাবে ব্যবহার করে)
    if (page === undefined) {
      const products = await Product.aggregate([
        ...basePipeline,
        ...categoryMatch,
        { $sort: sort },
      ]);
      return res.status(200).json({ success: true, data: products });
    }

    // pagination: একবারে শুধু এক পাতার product
    const pageSize = Math.min(
      Math.max(parseInt(limit, 10) || 24, 1),
      MAX_PAGE_SIZE,
    );
    const requestedPage = Math.max(parseInt(page, 10) || 1, 1);

    const [result] = await Product.aggregate([
      ...basePipeline,
      {
        $facet: {
          total: [...categoryMatch, { $count: "count" }],
          data: [
            ...categoryMatch,
            { $sort: sort },
            { $skip: (requestedPage - 1) * pageSize },
            { $limit: pageSize },
          ],
        },
      },
    ]);

    // দামের slider-এর সর্বোচ্চ সীমা: সবচেয়ে দামি product-এর (ক্রেতার দেওয়া) দাম,
    // উপরের দিকে 1000-এ গোল করা। filter-এর উপর নির্ভর করে না, তাই slider স্থির থাকে
    const [priceStats] = await Product.aggregate([
      { $match: SHOP_VISIBLE },
      { $group: { _id: null, max: { $max: EFFECTIVE_PRICE } } },
    ]);
    const priceMax = Math.max(
      Math.ceil((priceStats?.max || 0) / 1000) * 1000,
      1000,
    );

    // কোনো product-এ review আছে কিনা: না থাকলে filter-এ rating অংশ লুকানো থাকে
    const hasRatings = Boolean(
      await Product.exists({ ...SHOP_VISIBLE, averageReview: { $gt: 0 } }),
    );

    // Brand filter-এর তালিকা: এই search আর বাছা category-র মধ্যে যে brand-গুলো আছে
    // (Monitor বাছলে শুধু monitor-এর brand)। দাম/stock/rating filter-এ বদলায় না, তাই তালিকা স্থির থাকে
    const brandRows = await Product.aggregate([
      { $match: { ...SHOP_VISIBLE, ...keywordMatch } },
      ...(categories.length
        ? [{ $match: { category: { $in: categories } } }]
        : []),
      { $match: { brand: { $nin: ["", null] } } },
      { $group: { _id: "$brand" } },
      { $sort: { _id: 1 } },
      { $limit: 100 },
    ]);
    const availableBrands = brandRows.map((row) => row._id);

    const total = result.total[0]?.count || 0;
    const totalPages = Math.max(Math.ceil(total / pageSize), 1);

    // শেষ পাতার পরের পাতা চাইলে শেষ পাতাটা দেয়
    let products = result.data;
    let currentPage = requestedPage;
    if (requestedPage > totalPages) {
      currentPage = totalPages;
      products = await Product.aggregate([
        ...basePipeline,
        ...categoryMatch,
        { $sort: sort },
        { $skip: (currentPage - 1) * pageSize },
        { $limit: pageSize },
      ]);
    }

    res.status(200).json({
      success: true,
      data: products,
      priceMax,
      hasRatings,
      brands: availableBrands,
      pagination: {
        total,
        page: currentPage,
        limit: pageSize,
        totalPages,
      },
    });
  } catch (error) {
    console.log(error);
    res.status(500).json({
      success: false,
      message: "Something went wrong. Please try again.",
    });
  }
};

const getProductDetails = async (req, res) => {
  try {
    const { id } = req.params;

    const product = mongoose.isValidObjectId(id)
      ? await Product.findOne({ _id: id, ...SHOP_VISIBLE })
      : null;

    if (!product) {
      return res.status(404).json({
        success: false,
        message: "Product not found.",
      });
    }

    res.status(200).json({
      success: true,
      data: product,
    });
  } catch (error) {
    console.log(error);
    res.status(500).json({
      success: false,
      message: "Something went wrong. Please try again.",
    });
  }
};

const getRelatedProducts = async (req, res) => {
  try {
    const { id } = req.params;

    const product = await Product.findById(id);

    if (!product) {
      return res.status(404).json({
        success: false,
        message: "Product not found.",
      });
    }

    // একই category-র product আগে (দামে যত কাছাকাছি তত আগে);
    // কম পড়লে একই brand-এর অন্য product দিয়ে ভরে। stock শেষ হলে দেখায় না
    const RELATED_LIMIT = 8;
    const myPrice =
      product.salePrice > 0 && product.salePrice < product.price
        ? product.salePrice
        : product.price;

    const sameCategory = await Product.aggregate([
      {
        $match: {
          _id: { $ne: product._id },
          ...SHOP_VISIBLE,
          category: product.category,
          totalStock: { $gt: 0 },
        },
      },
      { $addFields: { effectivePrice: EFFECTIVE_PRICE } },
      {
        $addFields: {
          priceGap: { $abs: { $subtract: ["$effectivePrice", myPrice] } },
        },
      },
      { $sort: { priceGap: 1, _id: 1 } },
      { $limit: RELATED_LIMIT },
      { $project: CARD_FIELDS },
    ]);

    let relatedProducts = sameCategory;
    if (relatedProducts.length < RELATED_LIMIT && product.brand) {
      const sameBrand = await Product.find({
        _id: { $nin: [product._id, ...sameCategory.map((p) => p._id)] },
        brand: product.brand,
        ...SHOP_VISIBLE,
        totalStock: { $gt: 0 },
      })
        .sort({ createdAt: -1 })
        .limit(RELATED_LIMIT - relatedProducts.length)
        .select(CARD_FIELDS)
        .lean();
      relatedProducts = [...relatedProducts, ...sameBrand];
    }

    res.status(200).json({
      success: true,
      data: relatedProducts,
    });
  } catch (error) {
    console.log(error);
    res.status(500).json({
      success: false,
      message: "Something went wrong. Please try again.",
    });
  }
};

// "Recently Viewed": browser শুধু id মনে রাখে, দাম/stock এখান থেকে সবসময় নতুন আসে।
// ?ids=a,b,c → সেই ক্রমেই ফেরত দেয়; মুছে ফেলা product বাদ যায়
const MAX_IDS = 20;
const getProductsByIds = async (req, res) => {
  try {
    const ids = String(req.query.ids || "")
      .split(",")
      .map((id) => id.trim())
      .filter((id) => mongoose.isValidObjectId(id))
      .slice(0, MAX_IDS);

    if (ids.length === 0) {
      return res.status(200).json({ success: true, data: [] });
    }

    const products = await Product.find({ _id: { $in: ids }, ...SHOP_VISIBLE })
      .select(CARD_FIELDS)
      .lean();
    const byId = new Map(products.map((p) => [String(p._id), p]));

    res.status(200).json({
      success: true,
      data: ids.map((id) => byId.get(id)).filter(Boolean),
    });
  } catch (error) {
    console.log(error);
    res.status(500).json({
      success: false,
      message: "Something went wrong. Please try again.",
    });
  }
};

// header menu: প্রতিটা category-তে কোন কোন brand আছে ({ laptop: ["Asus", "Lenovo"], ... })।
// "HP" আর "hp" একই brand ধরা হয়
const getMenuBrands = async (req, res) => {
  try {
    const rows = await Product.aggregate([
      {
        $match: {
          ...SHOP_VISIBLE,
          brand: { $nin: ["", null] },
          category: { $nin: ["", null] },
        },
      },
      {
        $group: {
          _id: {
            category: { $toLower: "$category" },
            brand: { $toLower: "$brand" },
          },
          brand: { $first: "$brand" },
        },
      },
      { $sort: { "_id.category": 1, "_id.brand": 1 } },
    ]);
    const data = {};
    for (const row of rows) {
      (data[row._id.category] ||= []).push(row.brand);
    }
    // ব্রাউজার ৫ মিনিট মনে রাখে; নতুন brand যোগ হলে কয়েক মিনিটের মধ্যে menu-তে আসে
    res.set("Cache-Control", "public, max-age=300");
    res.status(200).json({ success: true, data });
  } catch (error) {
    console.log(error);
    res.status(500).json({
      success: false,
      message: "Something went wrong. Please try again.",
    });
  }
};

const getFeaturedProducts = async (req, res) => {
  try {
    const featuredProducts = await Product.find({
      featured: true,
      ...SHOP_VISIBLE,
    })
      .sort({ createdAt: -1 })
      .select("title price salePrice images category totalStock featured");

    res.status(200).json({
      success: true,
      data: featuredProducts,
    });
  } catch (error) {
    console.log(error);
    res.status(500).json({
      success: false,
      message: "Something went wrong. Please try again.",
    });
  }
};

// home page-এর সব সারি একবারে: Featured, New Arrivals, On Sale, Best Sellers,
// Shop by Brand আর customer-দের ভালো review। খালি সারি page নিজেই লুকায়
const HOME_ROW_LIMIT = 12;
const BEST_SELLER_DAYS = 30;
const getHomeSections = async (req, res) => {
  try {
    const card = (filter, sort) =>
      Product.find({ ...SHOP_VISIBLE, ...filter })
        .sort(sort)
        .limit(HOME_ROW_LIMIT)
        .select(CARD_FIELDS)
        .lean();

    const since = new Date(Date.now() - BEST_SELLER_DAYS * 24 * 60 * 60 * 1000);
    const [
      featured,
      newArrivals,
      onSaleRaw,
      soldRows,
      brandRows,
      brandLogos,
      reviewRows,
    ] =
      await Promise.all([
        card({ featured: true }, { createdAt: -1 }),
        card({}, { createdAt: -1 }),
        Product.find({ ...SHOP_VISIBLE, salePrice: { $gt: 0 } })
          .select(CARD_FIELDS)
          .lean(),
        // গত ৩০ দিনে আসলে বিক্রি হয়েছে (বাতিল আর টাকা না দেওয়া card অর্ডার বাদ)
        Order.aggregate([
          {
            $match: {
              ...VISIBLE_ORDER_FILTER,
              orderStatus: { $nin: ["Cancelled", "Rejected"] },
              orderDate: { $gte: since },
            },
          },
          { $unwind: "$cartItems" },
          {
            $group: {
              _id: "$cartItems.productId",
              sold: { $sum: { $ifNull: ["$cartItems.quantity", 0] } },
            },
          },
          { $sort: { sold: -1 } },
          { $limit: 30 },
        ]),
        Product.aggregate([
          { $match: { ...SHOP_VISIBLE, brand: { $nin: ["", null] } } },
          {
            $group: {
              _id: { $toLower: "$brand" },
              name: { $first: "$brand" },
              count: { $sum: 1 },
              image: { $first: { $arrayElemAt: ["$images", 0] } },
            },
          },
          { $sort: { count: -1, name: 1 } },
          { $limit: 12 },
        ]),
        Brand.find({}).sort({ sortOrder: 1, name: 1 }).lean(),
        // ৪ বা ৫ তারার, লেখা আছে এমন সবশেষ review
        ProductReview.find({
          rating: { $gte: 4 },
          reviewMessage: { $exists: true, $ne: "" },
        })
          .sort({ createdAt: -1 })
          .limit(20)
          .lean(),
      ]);

    // ছাড় বেশি (টাকায়) আগে
    const onSale = onSaleRaw
      .filter((p) => p.salePrice < p.price)
      .sort((a, b) => b.price - b.salePrice - (a.price - a.salePrice))
      .slice(0, HOME_ROW_LIMIT);

    const soldIds = soldRows
      .map((row) => row._id)
      .filter((id) => mongoose.isValidObjectId(id));
    const soldProducts = await Product.find({
      _id: { $in: soldIds },
      ...SHOP_VISIBLE,
    })
      .select(CARD_FIELDS)
      .lean();
    const soldById = new Map(soldProducts.map((p) => [String(p._id), p]));
    const bestSellers = soldIds
      .map((id) => soldById.get(String(id)))
      .filter(Boolean)
      .slice(0, HOME_ROW_LIMIT);

    // review-এর সাথে product-এর নাম; লুকানো/মুছে যাওয়া product-এর review বাদ
    const reviewProducts = await Product.find({
      _id: {
        $in: reviewRows
          .map((r) => r.productId)
          .filter((id) => mongoose.isValidObjectId(id)),
      },
      ...SHOP_VISIBLE,
    })
      .select("title images")
      .lean();
    const reviewProductById = new Map(
      reviewProducts.map((p) => [String(p._id), p]),
    );
    // নামের প্রথম অংশ আর পরের অংশের প্রথম অক্ষর ("Amlan C.")
    const shortName = (name = "") => {
      const parts = String(name).trim().split(/\s+/).filter(Boolean);
      if (!parts.length) return "Customer";
      return parts.length > 1
        ? `${parts[0]} ${parts[parts.length - 1].charAt(0).toUpperCase()}.`
        : parts[0];
    };
    const reviews = reviewRows
      .filter((r) => reviewProductById.has(String(r.productId)))
      .slice(0, 6)
      .map((r) => {
        const product = reviewProductById.get(String(r.productId));
        return {
          _id: r._id,
          name: shortName(r.fullName),
          rating: r.rating,
          message: String(r.reviewMessage).slice(0, 300),
          date: r.createdAt,
          productId: String(product._id),
          productTitle: product.title,
          productImage: product.images?.[0] || "",
        };
      });

    // ব্রাউজার ১ মিনিট মনে রাখে
    res.set("Cache-Control", "public, max-age=60");
    res.status(200).json({
      success: true,
      data: {
        featured,
        newArrivals,
        onSale,
        bestSellers,
        brands: brandLogos
          .map((brand) => {
            const productRow = brandRows.find(
              (row) =>
                String(row.name).trim().toLowerCase() ===
                String(brand.name).trim().toLowerCase(),
            );
            return productRow
              ? {
                  name: brand.name,
                  count: productRow.count,
                  image: brand.logo || "",
                }
              : null;
          })
          .filter(Boolean),
        reviews,
      },
    });
  } catch (error) {
    console.log(error);
    res.status(500).json({
      success: false,
      message: "Something went wrong. Please try again.",
    });
  }
};

module.exports = {
  getHomeSections,
  getFilteredProducts,
  getProductDetails,
  getRelatedProducts,
  getFeaturedProducts,
  getProductsByIds,
  getMenuBrands,
};
