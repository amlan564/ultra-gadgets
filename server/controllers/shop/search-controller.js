const Product = require("../../models/Product");
const {
  buildKeywordFilter,
  getSearchWords,
  wordStartRegex,
} = require("../../helpers/search");
const { SHOP_VISIBLE } = require("../../helpers/products");

// search box-এ টাইপ করার সময় নিচের suggestion তালিকার জন্য
// GET /api/shop/search/suggest?q=lap  →  সর্বোচ্চ ৮টা product, শুধু দরকারি field
const SUGGESTION_LIMIT = 8;

const suggestProducts = async (req, res) => {
  try {
    // listing page-এর সাথে একই নিয়মে খোঁজে (helpers/search.js)
    const filter = buildKeywordFilter(req.query.q);
    if (!filter) {
      return res.status(200).json({ success: true, data: [] });
    }

    const products = await Product.find({ ...filter, ...SHOP_VISIBLE })
      .select("title images")
      .limit(30)
      .lean();

    // সাজানো: নাম টাইপ করা শব্দ দিয়ে শুরু → আগে,
    // নামের কোনো শব্দ মিললে → তারপর, শুধু category/description-এ মিললে → শেষে
    const words = getSearchWords(req.query.q);
    const first = words[0];
    const rank = (title = "") => {
      if (title.toLowerCase().startsWith(first.toLowerCase())) return 0;
      if (words.every((w) => wordStartRegex(w).test(title))) return 1;
      if (words.some((w) => wordStartRegex(w).test(title))) return 2;
      return 3;
    };

    const data = products
      .sort((a, b) => rank(a.title) - rank(b.title))
      .slice(0, SUGGESTION_LIMIT)
      .map((p) => ({
        _id: p._id,
        title: p.title,
        image: p.images?.[0] || "",
      }));

    res.status(200).json({ success: true, data });
  } catch (error) {
    console.log(error);
    res.status(500).json({ success: false, message: "Something went wrong. Please try again." });
  }
};

module.exports = { suggestProducts };
