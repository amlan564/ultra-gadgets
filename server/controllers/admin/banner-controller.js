const mongoose = require("mongoose");
const Banner = require("../../models/Banner");
const Category = require("../../models/Category");
const {
  categoryMatcher,
  ensureDefaultCategories,
} = require("../../helpers/categories");
const { BANNER_THEMES, LIMITS } = require("../../helpers/banners");

const serverError = (res, error) => {
  console.log(error);
  res.status(500).json({
    success: false,
    message: "Something went wrong. Please try again.",
  });
};

const LABELS = {
  eyebrow: "Small text",
  titleLight: "Title (light)",
  titleBold: "Title (bold)",
  description: "Description",
  discount: "Discount",
  brand: "Brand",
};

// Cloudinary-র https ছবি, বা client-এর নিজের /banners/… ছবি
const cleanImage = (image) => {
  const url = String(image || "").trim();
  if (/^https:\/\//.test(url) || /^\/banners\/[\w.-]+$/.test(url)) {
    return url.slice(0, 500);
  }
  return "";
};

/**
 * body থেকে banner-এর ঘরগুলো যাচাই করে।
 * partial: update-এ শুধু পাঠানো ঘরগুলো দেখা হয়
 */
const readBanner = async (body = {}, partial = false) => {
  const data = {};
  const has = (key) => !partial || body[key] !== undefined;

  for (const key of Object.keys(LIMITS)) {
    if (!has(key)) continue;
    const value = String(body[key] ?? "")
      .replace(/\s+/g, " ")
      .trim();
    if (value.length > LIMITS[key]) {
      return {
        field: key,
        error: `${LABELS[key]} can be at most ${LIMITS[key]} characters.`,
      };
    }
    data[key] = value;
  }
  if (has("titleBold") && !data.titleBold) {
    return { field: "titleBold", error: "Please enter the bold title." };
  }
  if (has("image")) {
    data.image = cleanImage(body.image);
    if (!data.image)
      return { field: "image", error: "Please upload an image." };
  }
  if (has("theme")) {
    if (!BANNER_THEMES.includes(body.theme)) {
      return { field: "theme", error: "Please choose a color." };
    }
    data.theme = body.theme;
  }
  if (has("category")) {
    await ensureDefaultCategories();
    const category = await Category.findOne({
      slug: categoryMatcher(String(body.category || "").trim()),
    })
      .select("slug")
      .lean();
    if (!category) {
      return { field: "category", error: "Please choose a category." };
    }
    data.category = category.slug;
  }
  if (body.imageLeft !== undefined) data.imageLeft = body.imageLeft === true;
  if (body.isActive !== undefined) data.isActive = body.isActive === true;
  return { data };
};

const badRequest = (res, { field, error }) =>
  res.status(400).json({ success: false, field, message: error });

const notFound = (res) =>
  res.status(404).json({ success: false, message: "Banner not found." });

const getAllBanners = async (req, res) => {
  try {
    const banners = await Banner.find({})
      .sort({ sortOrder: 1, createdAt: 1 })
      .lean();
    res.status(200).json({ success: true, data: banners });
  } catch (error) {
    serverError(res, error);
  }
};

const createBanner = async (req, res) => {
  try {
    const result = await readBanner(req.body);
    if (result.error) return badRequest(res, result);
    const last = await Banner.findOne({}).sort({ sortOrder: -1 }).lean();
    const banner = await Banner.create({
      ...result.data,
      sortOrder: (last?.sortOrder || 0) + 1,
    });
    res
      .status(201)
      .json({ success: true, message: "Banner added", data: banner });
  } catch (error) {
    serverError(res, error);
  }
};

const updateBanner = async (req, res) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) return notFound(res);
    const banner = await Banner.findById(req.params.id);
    if (!banner) return notFound(res);
    const result = await readBanner(req.body, true);
    if (result.error) return badRequest(res, result);
    banner.set(result.data);
    await banner.save();
    res
      .status(200)
      .json({ success: true, message: "Banner updated", data: banner });
  } catch (error) {
    serverError(res, error);
  }
};

// এক ধাপ আগে/পরে (পাশেরটার সাথে জায়গা বদল)
const moveBanner = async (req, res) => {
  try {
    const direction = req.body?.direction === "up" ? -1 : 1;
    const banners = await Banner.find({}).sort({ sortOrder: 1, createdAt: 1 });
    const index = banners.findIndex((b) => String(b._id) === req.params.id);
    if (index === -1) return notFound(res);
    const target = index + direction;
    if (target >= 0 && target < banners.length) {
      [banners[index], banners[target]] = [banners[target], banners[index]];
    }
    await Banner.bulkWrite(
      banners.map((banner, i) => ({
        updateOne: {
          filter: { _id: banner._id },
          update: { $set: { sortOrder: i + 1 } },
        },
      })),
    );
    res.status(200).json({ success: true });
  } catch (error) {
    serverError(res, error);
  }
};

const deleteBanner = async (req, res) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) return notFound(res);
    const banner = await Banner.findByIdAndDelete(req.params.id);
    if (!banner) return notFound(res);
    res.status(200).json({ success: true, message: "Banner deleted" });
  } catch (error) {
    serverError(res, error);
  }
};

module.exports = {
  getAllBanners,
  createBanner,
  updateBanner,
  moveBanner,
  deleteBanner,
};
