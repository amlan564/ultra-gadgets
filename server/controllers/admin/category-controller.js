const Category = require("../../models/Category");
const Product = require("../../models/Product");
const {
  MAX_NAME_LENGTH,
  slugify,
  cleanName,
  ensureDefaultCategories,
  categoryMatcher,
} = require("../../helpers/categories");
const { escapeRegex } = require("../../helpers/search");

const serverError = (res, error) => {
  console.log(error);
  res.status(500).json({
    success: false,
    message: "Something went wrong. Please try again.",
  });
};

// নাম যাচাই: ফাঁকা নয়, খুব লম্বা নয়, আর অন্য category-র সাথে একই নয়
const checkName = async (rawName, excludeId) => {
  const name = cleanName(rawName);
  if (!name) return { error: "Please enter a category name." };
  if (String(rawName).trim().length > MAX_NAME_LENGTH) {
    return {
      error: `Category name can be at most ${MAX_NAME_LENGTH} characters.`,
    };
  }
  if (!slugify(name)) {
    return { error: "Please use letters or numbers in the category name." };
  }
  const duplicate = await Category.findOne({
    name: new RegExp(`^${escapeRegex(name)}$`, "i"),
    ...(excludeId ? { _id: { $ne: excludeId } } : {}),
  }).lean();
  if (duplicate) return { error: "A category with this name already exists." };
  return { name };
};

const cleanImage = (image) => {
  const url = String(image || "").trim();
  return /^https:\/\//.test(url) ? url.slice(0, 500) : "";
};

// প্রতিটা category-তে কয়টা product (পুরোনো "Laptop" আর নতুন "laptop" একসাথে গোনা)
const productCounts = async () => {
  const rows = await Product.aggregate([
    { $group: { _id: { $toLower: "$category" }, count: { $sum: 1 } } },
  ]);
  return Object.fromEntries(rows.map((row) => [row._id, row.count]));
};

const getAllCategories = async (req, res) => {
  try {
    await ensureDefaultCategories();
    const [categories, counts] = await Promise.all([
      Category.find({}).sort({ sortOrder: 1, name: 1 }).lean(),
      productCounts(),
    ]);
    res.status(200).json({
      success: true,
      data: categories.map((category) => ({
        ...category,
        productCount: counts[category.slug] || 0,
      })),
    });
  } catch (error) {
    serverError(res, error);
  }
};

const createCategory = async (req, res) => {
  try {
    await ensureDefaultCategories();
    const { name, error } = await checkName(req.body?.name);
    if (error) {
      return res
        .status(400)
        .json({ success: false, field: "name", message: error });
    }
    // নামের slug আগে থেকে থাকলে (যেমন মোছা category-র পুরোনো product) শেষে সংখ্যা বসে
    const base = slugify(name);
    let slug = base;
    for (let n = 2; await Category.exists({ slug }); n += 1)
      slug = `${base}-${n}`;

    const last = await Category.findOne({}).sort({ sortOrder: -1 }).lean();
    const category = await Category.create({
      name,
      slug,
      image: cleanImage(req.body?.image),
      sortOrder: (last?.sortOrder || 0) + 1,
    });
    res.status(201).json({
      success: true,
      message: "Category added",
      data: { ...category.toObject(), productCount: 0 },
    });
  } catch (error) {
    serverError(res, error);
  }
};

// নাম আর ছবি বদলানো যায়; slug (ঠিকানা) একই থাকে
const updateCategory = async (req, res) => {
  try {
    const category = await Category.findById(req.params.id);
    if (!category) {
      return res
        .status(404)
        .json({ success: false, message: "Category not found." });
    }
    if (req.body?.name !== undefined) {
      const { name, error } = await checkName(req.body.name, category._id);
      if (error) {
        return res
          .status(400)
          .json({ success: false, field: "name", message: error });
      }
      category.name = name;
    }
    if (req.body?.image !== undefined)
      category.image = cleanImage(req.body.image);
    await category.save();
    res
      .status(200)
      .json({ success: true, message: "Category updated", data: category });
  } catch (error) {
    serverError(res, error);
  }
};

// menu-তে এক ধাপ উপরে/নিচে (পাশেরটার সাথে জায়গা বদল)
const moveCategory = async (req, res) => {
  try {
    const direction = req.body?.direction === "up" ? -1 : 1;
    const categories = await Category.find({}).sort({ sortOrder: 1, name: 1 });
    const index = categories.findIndex((c) => String(c._id) === req.params.id);
    if (index === -1) {
      return res
        .status(404)
        .json({ success: false, message: "Category not found." });
    }
    const target = index + direction;
    if (target >= 0 && target < categories.length) {
      [categories[index], categories[target]] = [
        categories[target],
        categories[index],
      ];
    }
    // ক্রম 1, 2, 3 … করে আবার লেখে (মাঝে ফাঁক বা একই সংখ্যা থাকলেও ঠিক হয়ে যায়)
    await Category.bulkWrite(
      categories.map((category, i) => ({
        updateOne: {
          filter: { _id: category._id },
          update: { $set: { sortOrder: i + 1 } },
        },
      })),
    );
    res.status(200).json({ success: true });
  } catch (error) {
    serverError(res, error);
  }
};

// product থাকলে মোছা যায় না (নাহলে সেগুলো কোনো category-তে দেখাত না)
const deleteCategory = async (req, res) => {
  try {
    const category = await Category.findById(req.params.id);
    if (!category) {
      return res
        .status(404)
        .json({ success: false, message: "Category not found." });
    }
    const count = await Product.countDocuments({
      category: categoryMatcher(category.slug),
    });
    if (count > 0) {
      return res.status(400).json({
        success: false,
        message: `This category has ${count} ${count === 1 ? "product" : "products"}. Move ${count === 1 ? "it" : "them"} to another category or delete ${count === 1 ? "it" : "them"} first.`,
      });
    }
    await category.deleteOne();
    res.status(200).json({ success: true, message: "Category deleted" });
  } catch (error) {
    serverError(res, error);
  }
};

module.exports = {
  getAllCategories,
  createCategory,
  updateCategory,
  moveCategory,
  deleteCategory,
};
