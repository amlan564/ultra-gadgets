const cloudinary = require("cloudinary").v2;
const multer = require("multer");

cloudinary.config({
  cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
  api_key: process.env.CLOUDINARY_API_KEY,
  api_secret: process.env.CLOUDINARY_API_SECRET,
});

const storage = new multer.memoryStorage();

// শুধু এই ধরনের ছবি নেওয়া হয় (SVG নয়, কারণ তার ভেতরে script থাকতে পারে)
const ALLOWED_IMAGE_TYPES = [
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/gif",
  "image/avif",
];

const imageUploadUtil = async (file) => {
  try {
    const result = await cloudinary.uploader.upload(file, {
      resource_type: "image",
    });

    return result;
  } catch (error) {
    console.error("Cloudinary upload error:", error);
    throw error;
  }
};

const MB = 1024 * 1024;

// multer চালায়, আর ভুল হলে (বড় ফাইল, ভুল ধরন, বেশি ফাইল) পরিষ্কার 400 JSON ফেরত দেয়
const makeImageUploader = ({ field, maxFiles, maxFileMb }) => {
  const parser = multer({
    storage,
    limits: { fileSize: maxFileMb * MB, files: maxFiles },
    fileFilter: (req, file, cb) => {
      if (ALLOWED_IMAGE_TYPES.includes(file.mimetype)) return cb(null, true);
      const error = new Error(
        "Only JPG, PNG, WEBP, GIF or AVIF images are allowed.",
      );
      error.code = "INVALID_FILE_TYPE";
      cb(error);
    },
  });
  const handler =
    maxFiles === 1 ? parser.single(field) : parser.array(field, maxFiles);

  return (req, res, next) => {
    handler(req, res, (error) => {
      if (!error) return next();

      let message = "Image upload failed. Please try again.";
      if (error.code === "INVALID_FILE_TYPE") message = error.message;
      else if (error.code === "LIMIT_FILE_SIZE")
        message = `Each image must be smaller than ${maxFileMb} MB.`;
      else if (
        error.code === "LIMIT_FILE_COUNT" ||
        error.code === "LIMIT_UNEXPECTED_FILE"
      )
        message =
          maxFiles === 1
            ? "Please upload one image."
            : `You can upload up to ${maxFiles} images.`;

      return res.status(400).json({ success: false, message });
    });
  };
};

// profile-এর ছবি: একটা, 2 MB পর্যন্ত
const uploadProfileImage = makeImageUploader({
  field: "my_file",
  maxFiles: 1,
  maxFileMb: 2,
});

// product-এর ছবি (admin): 5টা পর্যন্ত, প্রতিটা 5 MB পর্যন্ত
const uploadProductImages = makeImageUploader({
  field: "my_files",
  maxFiles: 5,
  maxFileMb: 5,
});

module.exports = { uploadProfileImage, uploadProductImages, imageUploadUtil };
