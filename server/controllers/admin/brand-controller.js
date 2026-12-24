const Brand = require("../../models/Brand");
const Product = require("../../models/Product");
const { escapeRegex } = require("../../helpers/search");

const slugify = (value) =>
  String(value || "")
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");

const cleanLogo = (value) => {
  const url = String(value || "").trim();
  return /^https:\/\//.test(url) ? url.slice(0, 500) : "";
};

const serverError = (res, error) => {
  console.log(error);
  res.status(500).json({
    success: false,
    message: "Something went wrong. Please try again.",
  });
};

const getAllBrands = async (req, res) => {
  try {
    const [brands, products] = await Promise.all([
      Brand.find({}).sort({ sortOrder: 1, name: 1 }).lean(),
      Product.aggregate([
        { $match: { brand: { $nin: ["", null] } } },
        {
          $group: {
            _id: { $toLower: "$brand" },
            name: { $first: "$brand" },
            productCount: { $sum: 1 },
          },
        },
      ]),
    ]);
    const counts = Object.fromEntries(
      products.map((row) => [row._id, row.productCount]),
    );
    res.status(200).json({
      success: true,
      data: brands.map((brand) => ({
        ...brand,
        productCount: counts[brand.slug] || counts[String(brand.name).toLowerCase()] || 0,
      })),
    });
  } catch (error) {
    serverError(res, error);
  }
};

const createBrand = async (req, res) => {
  try {
    const name = String(req.body?.name || "").trim().replace(/\s+/g, " ");
    if (!name) {
      return res.status(400).json({
        success: false,
        field: "name",
        message: "Please enter a brand name.",
      });
    }
    if (name.length > 50) {
      return res.status(400).json({
        success: false,
        field: "name",
        message: "Brand name can be at most 50 characters.",
      });
    }
    const duplicate = await Brand.findOne({
      name: new RegExp(`^${escapeRegex(name)}$`, "i"),
    }).lean();
    if (duplicate) {
      return res.status(400).json({
        success: false,
        field: "name",
        message: "A brand with this name already exists.",
      });
    }
    let slug = slugify(name);
    if (!slug) {
      return res.status(400).json({
        success: false,
        field: "name",
        message: "Please use letters or numbers in the brand name.",
      });
    }
    for (let n = 2; await Brand.exists({ slug }); n += 1) {
      slug = `${slugify(name)}-${n}`;
    }
    const last = await Brand.findOne({}).sort({ sortOrder: -1 }).lean();
    const brand = await Brand.create({
      name,
      slug,
      logo: cleanLogo(req.body?.logo),
      sortOrder: (last?.sortOrder || 0) + 1,
    });
    res.status(201).json({
      success: true,
      message: "Brand added",
      data: brand,
    });
  } catch (error) {
    serverError(res, error);
  }
};

const updateBrand = async (req, res) => {
  try {
    const brand = await Brand.findById(req.params.id);
    if (!brand) {
      return res.status(404).json({ success: false, message: "Brand not found." });
    }
    if (req.body?.name !== undefined) {
      const name = String(req.body.name).trim().replace(/\s+/g, " ");
      if (!name || name.length > 50) {
        return res.status(400).json({
          success: false,
          field: "name",
          message: name
            ? "Brand name can be at most 50 characters."
            : "Please enter a brand name.",
        });
      }
      const duplicate = await Brand.findOne({
        name: new RegExp(`^${escapeRegex(name)}$`, "i"),
        _id: { $ne: brand._id },
      }).lean();
      if (duplicate) {
        return res.status(400).json({
          success: false,
          field: "name",
          message: "A brand with this name already exists.",
        });
      }
      brand.name = name;
    }
    if (req.body?.logo !== undefined) brand.logo = cleanLogo(req.body.logo);
    await brand.save();
    res.status(200).json({ success: true, message: "Brand updated", data: brand });
  } catch (error) {
    serverError(res, error);
  }
};

const moveBrand = async (req, res) => {
  try {
    const direction = req.body?.direction === "up" ? -1 : 1;
    const brands = await Brand.find({}).sort({ sortOrder: 1, name: 1 });
    const index = brands.findIndex((brand) => String(brand._id) === req.params.id);
    if (index === -1) {
      return res
        .status(404)
        .json({ success: false, message: "Brand not found." });
    }
    const target = index + direction;
    if (target >= 0 && target < brands.length) {
      [brands[index], brands[target]] = [brands[target], brands[index]];
    }
    await Brand.bulkWrite(
      brands.map((brand, i) => ({
        updateOne: {
          filter: { _id: brand._id },
          update: { $set: { sortOrder: i + 1 } },
        },
      })),
    );
    res.status(200).json({ success: true });
  } catch (error) {
    serverError(res, error);
  }
};

const deleteBrand = async (req, res) => {
  try {
    const brand = await Brand.findById(req.params.id);
    if (!brand) {
      return res.status(404).json({ success: false, message: "Brand not found." });
    }
    const count = await Product.countDocuments({
      brand: new RegExp(`^${escapeRegex(brand.name)}$`, "i"),
    });
    if (count > 0) {
      return res.status(400).json({
        success: false,
        message: `This brand has ${count} ${count === 1 ? "product" : "products"}. Move ${count === 1 ? "it" : "them"} to another brand or delete ${count === 1 ? "it" : "them"} first.`,
      });
    }
    await brand.deleteOne();
    res.status(200).json({ success: true, message: "Brand deleted" });
  } catch (error) {
    serverError(res, error);
  }
};

module.exports = {
  getAllBrands,
  createBrand,
  updateBrand,
  moveBrand,
  deleteBrand,
};
