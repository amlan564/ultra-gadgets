const { imageUploadUtil } = require("../../helpers/cloudinary");
const Category = require("../../models/Category");
const {
  categoryMatcher,
  ensureDefaultCategories,
} = require("../../helpers/categories");
const Product = require("../../models/Product");
const Order = require("../../models/Order");
const mongoose = require("mongoose");
const { VISIBLE_ORDER_FILTER } = require("../../helpers/stripe-orders");
const { escapeRegex } = require("../../helpers/search");

const MAX_BRAND_LENGTH = 50;

// admin-এর লেখা brand ঠিক করে: বাড়তি space বাদ, আর আগে থেকে একই brand থাকলে
// (বড়/ছোট হাতের অক্ষর আলাদা হলেও) সেটার বানানই নেয়, যাতে "hp" আর "HP" দুটো আলাদা brand না হয়।
// excludeId: edit করার সময় product নিজেকে বাদ দেয় (নিজের বানান নিজে ঠিক করা যায়)
const resolveBrand = async (rawBrand, excludeId) => {
  if (typeof rawBrand !== "string") return "";
  const brand = rawBrand.trim().replace(/\s+/g, " ").slice(0, MAX_BRAND_LENGTH);
  if (!brand) return "";

  const existing = await Product.findOne({
    brand: new RegExp(`^${escapeRegex(brand)}$`, "i"),
    ...(excludeId ? { _id: { $ne: excludeId } } : {}),
  })
    .select("brand")
    .lean();

  return existing?.brand || brand;
};

// admin-এর বাছা category: আসলেই আছে কিনা দেখে slug ফেরত দেয় (না থাকলে null)
const resolveCategory = async (raw) => {
  const value = String(raw || "").trim();
  if (!value) return null;
  await ensureDefaultCategories();
  // form নাম পাঠায় ("Smart Watch"); পুরোনো/API ডাকে slug ("smart-watch") আসতে পারে
  const category = await Category.findOne({
    $or: [
      { slug: categoryMatcher(value) },
      { name: new RegExp(`^${escapeRegex(value)}$`, "i") },
    ],
  })
    .select("slug")
    .lean();
  return category?.slug || null;
};

const INVALID_CATEGORY = "Please choose a valid category.";

const handleImageUpload = async (req, res) => {
  if (!req.files?.length) {
    return res
      .status(400)
      .json({ success: false, message: "Please choose an image to upload." });
  }
  try {
    // const b64 = Buffer.from(req.file.buffer).toString("base64");
    // const url = `data:${req.file.mimetype};base64,${b64}`;
    // const result = await imageUploadUtil(url);

    const uploadPromises = req.files.map(async (file) => {
      const b64 = Buffer.from(file.buffer).toString("base64");
      const url = `data:${file.mimetype};base64,${b64}`;
      const result = await imageUploadUtil(url);
      return result.secure_url || result.url;
    });

    const urls = await Promise.all(uploadPromises);

    res.json({
      success: true,
      urls,
    });
  } catch (error) {
    console.log(error);
    res.json({
      success: false,
      message: "Image upload failed. Please try again.",
    });
  }
};

// ছাড়ের দাম আসল দামের চেয়ে কম হতে হবে (না দিলে বা 0 দিলে ছাড় নেই, সেটা ঠিক আছে)।
// ভুল হলে বার্তা ফেরত দেয়, ঠিক থাকলে null
const SALE_PRICE_ERROR = "Sale price must be lower than the regular price";
const checkSalePrice = (price, salePrice) => {
  const sale = Number(salePrice) || 0;
  return sale > 0 && sale >= (Number(price) || 0) ? SALE_PRICE_ERROR : null;
};

// form থেকে আসা sale price পড়ে:
//  - পাঠানোই হয়নি → undefined (update-এ আগেরটা থাকে)
//  - খালি, 0 বা ভুল লেখা → null (ছাড় নেই; database-এ ঘরটাই রাখা হয় না)
//  - অন্যথায় সংখ্যা
const readSalePrice = (salePrice) => {
  if (salePrice === undefined) return undefined;
  const sale = Number(salePrice);
  return salePrice === null || salePrice === "" || !(sale > 0) ? null : sale;
};

// specifications পড়ে: admin form থেকে লেখা আসে, প্রতি লাইনে "নাম: মান" (বা "নাম - মান")
//   "Processor: Intel Core i5\nRAM: 8GB" → [{ label: "Processor", value: "Intel Core i5" }, …]
// array পাঠালেও চলে। পাঠানোই না হলে undefined (update-এ আগেরটা থাকে)
// quickOverview-ও একই ধরনে লেখা হয়, শুধু সারি কম
const MAX_SPEC_ROWS = 40;
const MAX_QUICK_OVERVIEW_ROWS = 10;
const readSpecifications = (input, maxRows = MAX_SPEC_ROWS) => {
  if (input === undefined) return undefined;
  let rows = [];
  if (typeof input === "string") {
    // "নাম: মান" বা "নাম - মান" দুটোই চলে
    rows = input.split(/\r?\n/).map((line) => {
      const colon = line.indexOf(":");
      if (colon !== -1) {
        return { label: line.slice(0, colon), value: line.slice(colon + 1) };
      }
      const dash = line.indexOf(" - ");
      if (dash !== -1) {
        return { label: line.slice(0, dash), value: line.slice(dash + 3) };
      }
      return { label: "", value: line };
    });
  } else if (Array.isArray(input)) {
    rows = input;
  }
  return rows
    .map((row) => ({
      label: String(row?.label ?? "")
        .trim()
        .slice(0, 60),
      value: String(row?.value ?? "")
        .trim()
        .slice(0, 300),
    }))
    .filter((row) => row.label && row.value)
    .slice(0, maxRows);
};

// stock: 0 বা তার বেশি পূর্ণ সংখ্যা (ভুল হলে null)
const MAX_STOCK = 100000;
const MAX_PRICE = 10000000;
const STOCK_ERROR = "Stock must be a whole number, 0 or more.";
const readStock = (value) => {
  const stock = Number(value);
  return value === "" ||
    value === null ||
    !Number.isInteger(stock) ||
    stock < 0 ||
    stock > MAX_STOCK
    ? null
    : stock;
};

const addProduct = async (req, res) => {
  try {
    const {
      images,
      title,
      description,
      category,
      brand,
      price,
      salePrice,
      totalStock,
      featured,
      specifications,
      quickOverview,
      isHidden,
    } = req.body;

    const priceError = checkSalePrice(price, salePrice);
    if (priceError) {
      return res.status(400).json({ success: false, message: priceError });
    }
    const categorySlug = await resolveCategory(category);
    if (!categorySlug) {
      return res
        .status(400)
        .json({ success: false, field: "category", message: INVALID_CATEGORY });
    }
    const stock = readStock(totalStock);
    if (stock === null) {
      return res.status(400).json({ success: false, message: STOCK_ERROR });
    }

    const newlyCreatedProduct = new Product({
      images,
      title,
      description,
      category: categorySlug,
      brand: await resolveBrand(brand),
      price,
      // ছাড় না থাকলে ঘরটাই রাখা হয় না
      salePrice: readSalePrice(salePrice) ?? undefined,
      totalStock: stock,
      featured: featured === "true" || featured === true,
      isHidden: isHidden === true,
      specifications: readSpecifications(specifications) || [],
      quickOverview:
        readSpecifications(quickOverview, MAX_QUICK_OVERVIEW_ROWS) || [],
    });

    await newlyCreatedProduct.save();

    res.status(201).json({
      success: true,
      data: newlyCreatedProduct,
    });
  } catch (error) {
    console.log(error);
    res.status(500).json({
      success: false,
      message: "Failed to add product",
    });
  }
};

// "Sold (30 days)": গত ৩০ দিনে আসলে কয়টা বিক্রি হয়েছে
// (টাকা না দেওয়া card অর্ডার আর বাতিল/Rejected অর্ডার বাদ, dashboard-এর মতো)
const SOLD_DAYS = 30;
const soldByProduct = async () => {
  const since = new Date(Date.now() - SOLD_DAYS * 24 * 60 * 60 * 1000);
  const rows = await Order.aggregate([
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
        qty: { $sum: { $ifNull: ["$cartItems.quantity", 0] } },
      },
    },
  ]);
  return new Map(rows.map((row) => [String(row._id), row.qty]));
};

const fetchAllProducts = async (req, res) => {
  try {
    const [listOfProducts, sold] = await Promise.all([
      Product.find({}).sort({ createdAt: -1 }).lean(),
      soldByProduct(),
    ]);
    res.status(200).json({
      success: true,
      data: listOfProducts.map((product) => ({
        ...product,
        sold30: sold.get(String(product._id)) || 0,
      })),
    });
  } catch (error) {
    console.log(error);
    res.status(500).json({
      success: false,
      message: "Failed to fetch products",
    });
  }
};

const updateProduct = async (req, res) => {
  try {
    const { id } = req.params;
    const {
      images,
      title,
      description,
      category,
      brand,
      price,
      salePrice,
      totalStock,
      featured,
      specifications,
      quickOverview,
      isHidden,
    } = req.body;

    let findProduct = await Product.findById(id);

    if (!findProduct) {
      return res.status(404).json({
        success: false,
        message: "Product not found",
      });
    }

    findProduct.images = images?.length ? images : findProduct.images;
    findProduct.title = title || findProduct.title;
    findProduct.description = description || findProduct.description;
    // category পাঠালে যাচাই করে slug বসে; না পাঠালে আগেরটা থাকে
    if (category) {
      const categorySlug = await resolveCategory(category);
      if (!categorySlug) {
        return res.status(400).json({
          success: false,
          field: "category",
          message: INVALID_CATEGORY,
        });
      }
      findProduct.category = categorySlug;
    }
    // brand পাঠালে বদলায় (খালি পাঠালে মুছে যায়), না পাঠালে আগেরটা থাকে
    if (brand !== undefined) {
      findProduct.brand = await resolveBrand(brand, findProduct._id);
    }
    findProduct.price = price === "" ? 0 : price || findProduct.price;
    // খালি পাঠালে ছাড় মুছে যায় (database থেকে ঘরটাই সরে যায়), না পাঠালে আগেরটা থাকে
    const nextSalePrice = readSalePrice(salePrice);
    if (nextSalePrice !== undefined) {
      findProduct.salePrice = nextSalePrice ?? undefined;
    }
    // আগে "totalStock || আগেরটা" ছিল, তাই stock 0 বসানো যেত না
    if (totalStock !== undefined && totalStock !== "") {
      const stock = readStock(totalStock);
      if (stock === null) {
        return res.status(400).json({ success: false, message: STOCK_ERROR });
      }
      findProduct.totalStock = stock;
    }
    if (typeof isHidden === "boolean") findProduct.isHidden = isHidden;
    findProduct.featured = featured === "true" || featured === true;
    // specifications পাঠালে বদলায় (খালি পাঠালে মুছে যায়), না পাঠালে আগেরটা থাকে
    const nextSpecifications = readSpecifications(specifications);
    if (nextSpecifications !== undefined) {
      findProduct.specifications = nextSpecifications;
    }
    // quickOverview-ও একই নিয়মে
    const nextQuickOverview = readSpecifications(
      quickOverview,
      MAX_QUICK_OVERVIEW_ROWS,
    );
    if (nextQuickOverview !== undefined) {
      findProduct.quickOverview = nextQuickOverview;
    }

    // নতুন দাম বসানোর পরে মিলিয়ে দেখে (শুধু একটা দাম বদলালেও ধরা পড়ে)
    const priceError = checkSalePrice(findProduct.price, findProduct.salePrice);
    if (priceError) {
      return res.status(400).json({ success: false, message: priceError });
    }

    await findProduct.save();
    res.status(200).json({
      success: true,
      data: findProduct,
    });
  } catch (error) {
    console.log(error);
    res.status(500).json({
      success: false,
      message: "Failed to update product",
    });
  }
};

// table থেকে দ্রুত বদলানো: stock, দাম, ছাড়ের দাম আর দোকানে দেখানো/লুকানো।
// যা পাঠানো হয় শুধু সেটাই বদলায়
const quickUpdateProduct = async (req, res) => {
  try {
    const { id } = req.params;
    if (!mongoose.isValidObjectId(id)) {
      return res
        .status(404)
        .json({ success: false, message: "Product not found" });
    }
    const product = await Product.findById(id);
    if (!product) {
      return res
        .status(404)
        .json({ success: false, message: "Product not found" });
    }

    const { totalStock, price, salePrice, isHidden } = req.body || {};
    if (totalStock !== undefined) {
      const stock = readStock(totalStock);
      if (stock === null) {
        return res.status(400).json({ success: false, message: STOCK_ERROR });
      }
      product.totalStock = stock;
    }
    if (price !== undefined) {
      const value = Number(price);
      if (!Number.isFinite(value) || value <= 0 || value > MAX_PRICE) {
        return res
          .status(400)
          .json({ success: false, message: "Please enter a valid price." });
      }
      product.price = Math.round(value);
    }
    const nextSalePrice = readSalePrice(salePrice);
    if (nextSalePrice !== undefined) {
      product.salePrice = nextSalePrice ?? undefined;
    }
    if (isHidden !== undefined) product.isHidden = isHidden === true;

    const priceError = checkSalePrice(product.price, product.salePrice);
    if (priceError) {
      return res.status(400).json({ success: false, message: priceError });
    }

    await product.save();
    res.status(200).json({ success: true, data: product });
  } catch (error) {
    console.log(error);
    res
      .status(500)
      .json({ success: false, message: "Failed to update product" });
  }
};

const deleteProduct = async (req, res) => {
  try {
    const { id } = req.params;

    const product = await Product.findByIdAndDelete(id);

    if (!product) {
      return res.status(404).json({
        success: false,
        message: "Product not found",
      });
    }

    res.status(200).json({
      success: true,
      message: "Product deleted successfully",
    });
  } catch (error) {
    console.log(error);
    res.status(500).json({
      success: false,
      message: "Failed to delete product",
    });
  }
};

module.exports = {
  handleImageUpload,
  addProduct,
  fetchAllProducts,
  updateProduct,
  quickUpdateProduct,
  deleteProduct,
};
