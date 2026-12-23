const Category = require("../models/Category");
const { escapeRegex } = require("./search");

const MAX_NAME_LENGTH = 40;

// প্রথমবার (collection ফাঁকা থাকলে) দোকানের আগের category-গুলো বসে যায়;
// এদের ছবি client-এর নিজের (admin পরে নিজের ছবি দিতে পারে)
const DEFAULT_CATEGORIES = [
  { name: "Laptop", slug: "laptop" },
  { name: "Monitor", slug: "monitor" },
  { name: "Phone", slug: "phone" },
  { name: "Camera", slug: "camera" },
  { name: "Headphone", slug: "headphone" },
];

// "PC Components" → "pc-components", "Audio & Video" → "audio-and-video"
const slugify = (name) =>
  String(name || "")
    .toLowerCase()
    .replace(/&/g, " and ")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, MAX_NAME_LENGTH);

const cleanName = (name) =>
  String(name || "")
    .trim()
    .replace(/\s+/g, " ")
    .slice(0, MAX_NAME_LENGTH);

let defaultsChecked = false;
const ensureDefaultCategories = async () => {
  if (defaultsChecked) return;
  if ((await Category.estimatedDocumentCount()) === 0) {
    // একসাথে দুটো request এলেও একই category দুইবার হয় না (slug দিয়ে upsert)
    await Category.bulkWrite(
      DEFAULT_CATEGORIES.map((category, index) => ({
        updateOne: {
          filter: { slug: category.slug },
          update: { $setOnInsert: { ...category, sortOrder: index + 1 } },
          upsert: true,
        },
      })),
    );
  }
  defaultsChecked = true;
};

// product-এর category মেলানো: "laptop" দিলে "laptop" আর পুরোনো "Laptop" দুটোই মেলে
const categoryMatcher = (slug) => new RegExp(`^${escapeRegex(slug)}$`, "i");

module.exports = {
  MAX_NAME_LENGTH,
  slugify,
  cleanName,
  ensureDefaultCategories,
  categoryMatcher,
};
