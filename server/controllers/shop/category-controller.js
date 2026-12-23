const Category = require("../../models/Category");
const { ensureDefaultCategories } = require("../../helpers/categories");

// দোকানের সব category, menu-র ক্রমে (header, home, filter সবাই এটা ব্যবহার করে)
const getCategories = async (req, res) => {
  try {
    await ensureDefaultCategories();
    const categories = await Category.find({})
      .sort({ sortOrder: 1, name: 1 })
      .select("name slug image -_id")
      .lean();
    // admin বদলালে এক মিনিটের মধ্যে দোকানে দেখায়
    res.set("Cache-Control", "public, max-age=60");
    res.status(200).json({ success: true, data: categories });
  } catch (error) {
    console.log(error);
    res.status(500).json({
      success: false,
      message: "Something went wrong. Please try again.",
    });
  }
};

module.exports = { getCategories };
