const Banner = require("../../models/Banner");

const BANNER_FIELDS =
  "eyebrow titleLight titleBold description discount image theme imageLeft category brand";

// home-এর slider: চালু থাকা banner, admin-এর সাজানো ক্রমে
const getBanners = async (req, res) => {
  try {
    const banners = await Banner.find({ isActive: true })
      .sort({ sortOrder: 1, createdAt: 1 })
      .select(BANNER_FIELDS)
      .lean();
    res.set("Cache-Control", "public, max-age=60");
    res.status(200).json({ success: true, data: banners });
  } catch (error) {
    console.log(error);
    res.status(500).json({
      success: false,
      message: "Something went wrong. Please try again.",
    });
  }
};

module.exports = { getBanners };
