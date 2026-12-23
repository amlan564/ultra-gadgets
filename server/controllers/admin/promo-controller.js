const mongoose = require("mongoose");
const Promo = require("../../models/Promo");
const Order = require("../../models/Order");
const {
  normalizePromoCode,
  USED_ORDER_FILTER,
} = require("../../helpers/promo");

const CODE_PATTERN = /^[A-Z0-9]{3,20}$/;
const MAX_AMOUNT = 1000000;
const MAX_USES = 1000000;
const TYPES = ["fixed", "percent", "freeShipping"];

// "2026-12-31" → সেই দিনের শুরু/শেষ মুহূর্ত, বাংলাদেশের সময়ে
const dhakaDate = (dateText, end) => {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dateText)) return undefined;
  const date = new Date(
    `${dateText}T${end ? "23:59:59.999" : "00:00:00.000"}+06:00`,
  );
  return Number.isNaN(date.getTime()) ? undefined : date;
};

// খালি = null; নইলে 1 বা তার বেশি পূর্ণ সংখ্যা (ভুল হলে undefined)
const readLimit = (value, max = MAX_USES) => {
  if (value === null || value === "" || value === undefined) return null;
  const number = Number(value);
  return Number.isInteger(number) && number >= 1 && number <= max
    ? number
    : undefined;
};

const readList = (value, maxLength) =>
  Array.isArray(value)
    ? [
        ...new Set(
          value
            .map((item) =>
              String(item || "")
                .trim()
                .slice(0, maxLength),
            )
            .filter(Boolean),
        ),
      ].slice(0, 50)
    : undefined;

// form থেকে আসা ঘরগুলো যাচাই করে; ভুল থাকলে { error }, নইলে { data }
// partial = true হলে শুধু পাঠানো ঘরগুলোই দেখে (চালু-বন্ধের জন্য)
const readPromoFields = (body, partial = false, current = {}) => {
  const data = {};
  const has = (key) => !partial || body[key] !== undefined;

  if (has("code")) {
    const code = normalizePromoCode(body.code);
    if (!CODE_PATTERN.test(code)) {
      return { error: "Code must be 3-20 letters or numbers (no spaces)." };
    }
    data.code = code;
  }

  if (has("type")) {
    const type = body.type === undefined ? "fixed" : body.type;
    if (!TYPES.includes(type))
      return { error: "Please choose a discount type." };
    data.type = type;
  }
  const type = data.type || current.type || "fixed";

  // ধরন বদলালে ছাড়ের অঙ্কও আবার দেখতে হয়
  if (has("discount") || data.type) {
    if (type === "freeShipping") {
      data.discount = 0;
    } else {
      const discount = Number(body.discount ?? current.discount);
      if (type === "percent") {
        if (!Number.isInteger(discount) || discount < 1 || discount > 90) {
          return { error: "Percent off must be a whole number from 1 to 90." };
        }
      } else if (
        !Number.isInteger(discount) ||
        discount < 1 ||
        discount > MAX_AMOUNT
      ) {
        return { error: "Discount must be a whole number of Tk (at least 1)." };
      }
      data.discount = discount;
    }
  }

  if (has("maxDiscount") || data.type) {
    const max =
      type === "percent"
        ? readLimit(body.maxDiscount ?? current.maxDiscount, MAX_AMOUNT)
        : null;
    if (max === undefined) {
      return { error: "Maximum discount must be a whole number of Tk." };
    }
    data.maxDiscount = max;
  }

  if (has("minSpend")) {
    const min =
      body.minSpend === "" || body.minSpend == null ? 0 : Number(body.minSpend);
    if (!Number.isInteger(min) || min < 0 || min > MAX_AMOUNT) {
      return { error: "Minimum order must be a whole number of Tk." };
    }
    data.minSpend = min;
  }

  for (const [key, end, label] of [
    ["startsAt", false, "start"],
    ["expiresAt", true, "expiry"],
  ]) {
    if (body[key] === undefined) continue;
    if (body[key] === null || body[key] === "") {
      data[key] = null;
    } else {
      const date = dhakaDate(String(body[key]), end);
      if (!date) return { error: `Please choose a valid ${label} date.` };
      data[key] = date;
    }
  }
  const startsAt =
    data.startsAt !== undefined ? data.startsAt : current.startsAt;
  const expiresAt =
    data.expiresAt !== undefined ? data.expiresAt : current.expiresAt;
  if (startsAt && expiresAt && new Date(startsAt) > new Date(expiresAt)) {
    return { error: "The start date must be before the expiry date." };
  }

  for (const key of ["usageLimit", "perUserLimit"]) {
    if (!has(key)) continue;
    const limit = readLimit(body[key]);
    if (limit === undefined) {
      return { error: "Usage limits must be whole numbers (1 or more)." };
    }
    data[key] = limit;
  }

  if (has("firstOrderOnly")) data.firstOrderOnly = body.firstOrderOnly === true;

  if (has("categories")) {
    const list = readList(body.categories ?? [], 60);
    if (!list) return { error: "Please choose valid categories." };
    data.categories = list.map((c) => c.toLowerCase());
  }
  if (has("brands")) {
    const list = readList(body.brands ?? [], 50);
    if (!list) return { error: "Please choose valid brands." };
    data.brands = list;
  }

  if (body.isActive !== undefined) data.isActive = Boolean(body.isActive);

  return { data };
};

// প্রতিটা code কতবার ব্যবহার হয়েছে, কত টাকা ছাড় গেছে, সেই অর্ডারগুলোর মোট বিক্রি
const promoStats = async () => {
  const rows = await Order.aggregate([
    { $match: { ...USED_ORDER_FILTER, promoCode: { $nin: ["", null] } } },
    {
      $group: {
        _id: "$promoCode",
        uses: { $sum: 1 },
        discount: { $sum: { $ifNull: ["$promoDiscount", 0] } },
        sales: { $sum: { $ifNull: ["$totalAmount", 0] } },
        lastUsed: { $max: "$orderDate" },
      },
    },
  ]);
  return new Map(rows.map((row) => [row._id, row]));
};

const DUPLICATE = "A promo code with this name already exists.";

const getAllPromos = async (req, res) => {
  try {
    const [promos, stats] = await Promise.all([
      Promo.find().sort({ createdAt: -1 }).lean(),
      promoStats(),
    ]);
    res.status(200).json({
      success: true,
      data: promos.map((promo) => {
        const row = stats.get(promo.code);
        return {
          ...promo,
          stats: {
            uses: row?.uses || 0,
            discount: row?.discount || 0,
            sales: row?.sales || 0,
            lastUsed: row?.lastUsed || null,
          },
        };
      }),
    });
  } catch (error) {
    console.log(error);
    res
      .status(500)
      .json({
        success: false,
        message: "Something went wrong. Please try again.",
      });
  }
};

const createPromo = async (req, res) => {
  try {
    const { error, data } = readPromoFields(req.body || {});
    if (error) return res.status(400).json({ success: false, message: error });

    const promo = await Promo.create(data);
    res.status(201).json({ success: true, data: promo });
  } catch (error) {
    if (error?.code === 11000) {
      return res.status(409).json({ success: false, message: DUPLICATE });
    }
    console.log(error);
    res
      .status(500)
      .json({
        success: false,
        message: "Something went wrong. Please try again.",
      });
  }
};

const updatePromo = async (req, res) => {
  try {
    const { id } = req.params;
    if (!mongoose.isValidObjectId(id)) {
      return res
        .status(404)
        .json({ success: false, message: "Promo not found" });
    }
    const current = await Promo.findById(id).lean();
    if (!current) {
      return res
        .status(404)
        .json({ success: false, message: "Promo not found" });
    }
    const { error, data } = readPromoFields(req.body || {}, true, current);
    if (error) return res.status(400).json({ success: false, message: error });

    const promo = await Promo.findByIdAndUpdate(id, data, {
      new: true,
      runValidators: true,
    });
    res.status(200).json({ success: true, data: promo });
  } catch (error) {
    if (error?.code === 11000) {
      return res.status(409).json({ success: false, message: DUPLICATE });
    }
    console.log(error);
    res
      .status(500)
      .json({
        success: false,
        message: "Something went wrong. Please try again.",
      });
  }
};

const deletePromo = async (req, res) => {
  try {
    const { id } = req.params;
    const promo = mongoose.isValidObjectId(id)
      ? await Promo.findByIdAndDelete(id)
      : null;
    if (!promo) {
      return res
        .status(404)
        .json({ success: false, message: "Promo not found" });
    }
    res.status(200).json({ success: true, message: "Promo deleted" });
  } catch (error) {
    console.log(error);
    res
      .status(500)
      .json({
        success: false,
        message: "Something went wrong. Please try again.",
      });
  }
};

module.exports = { getAllPromos, createPromo, updatePromo, deletePromo };
