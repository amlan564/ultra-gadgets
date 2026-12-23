const Address = require("../../models/Address");
const { normalizeBdPhone } = require("../../helpers/phone");
const { findDistrict } = require("../../helpers/districts");

const MAX_NAME_LENGTH = 60;

const INVALID_DISTRICT = "Please select a valid district.";

// বাংলাদেশের postal code সবসময় ৪ অঙ্কের
const isValidPostalCode = (code) => /^\d{4}$/.test(String(code || "").trim());
const INVALID_POSTAL_CODE = "Please enter a valid 4-digit postal code.";

const INVALID_PHONE =
  "Please enter a valid Bangladeshi mobile number (e.g. 01712345678).";

const addAddress = async (req, res) => {
  try {
    const { userId, name, address, city, postalCode, phone } = req.body;
    const cleanName = String(name || "").trim();

    if (!userId || !cleanName || !address || !city || !postalCode || !phone) {
      return res.status(400).json({
        success: false,
        message: "Invalid data provided",
      });
    }

    const cleanPhone = normalizeBdPhone(phone);
    if (!cleanPhone) {
      return res.status(400).json({ success: false, message: INVALID_PHONE });
    }

    if (!isValidPostalCode(postalCode)) {
      return res
        .status(400)
        .json({ success: false, message: INVALID_POSTAL_CODE });
    }

    // জেলা তালিকা থেকেই হতে হবে (delivery খরচ এর ওপর ঠিক হয়)
    const district = findDistrict(city);
    if (!district) {
      return res
        .status(400)
        .json({ success: false, message: INVALID_DISTRICT });
    }

    const newlyCreatedAddress = new Address({
      userId,
      name: cleanName.slice(0, MAX_NAME_LENGTH),
      address: String(address).trim(),
      city: district,
      postalCode: String(postalCode).trim(),
      phone: cleanPhone,
      // প্রথম address নিজে থেকেই default
      isDefault: (await Address.countDocuments({ userId })) === 0,
    });

    await newlyCreatedAddress.save();

    res.status(200).json({
      success: true,
      data: newlyCreatedAddress,
    });
  } catch (error) {
    console.log(error);
    res.status(500).json({
      success: false,
      message: "Something went wrong. Please try again.",
    });
  }
};

const fetchAllAddress = async (req, res) => {
  try {
    const { userId } = req.params;

    if (!userId) {
      return res.status(400).json({
        success: false,
        message: "User ID is required.",
      });
    }

    const addressList = await Address.find({ userId });

    res.status(200).json({
      success: true,
      data: addressList,
    });
  } catch (error) {
    console.log(error);
    res.status(500).json({
      success: false,
      message: "Something went wrong. Please try again.",
    });
  }
};

const updateAddress = async (req, res) => {
  try {
    const { userId, addressId } = req.params;
    // শুধু ঠিকানার ঘরগুলোই বদলানো যায় (body-তে userId ইত্যাদি পাঠিয়ে অন্য কিছু বদলানো যায় না)
    const formData = {};
    for (const field of ["address", "postalCode"]) {
      if (req.body?.[field] !== undefined) {
        formData[field] = String(req.body[field]).trim();
      }
    }
    if (
      formData.postalCode !== undefined &&
      !isValidPostalCode(formData.postalCode)
    ) {
      return res
        .status(400)
        .json({ success: false, message: INVALID_POSTAL_CODE });
    }
    // default করা যায়, কিন্তু সরাসরি "default না" করা যায় না (অন্যটাকে default করলে এটা সরে যায়)
    const makeDefault = req.body?.isDefault === true;
    if (makeDefault) formData.isDefault = true;
    if (req.body?.city !== undefined) {
      const district = findDistrict(req.body.city);
      if (!district) {
        return res
          .status(400)
          .json({ success: false, message: INVALID_DISTRICT });
      }
      formData.city = district;
    }
    if (req.body?.name !== undefined) {
      const cleanName = String(req.body.name).trim();
      if (!cleanName) {
        return res.status(400).json({
          success: false,
          message: "Please enter the recipient's name.",
        });
      }
      formData.name = cleanName.slice(0, MAX_NAME_LENGTH);
    }
    if (req.body?.phone !== undefined) {
      const cleanPhone = normalizeBdPhone(req.body.phone);
      if (!cleanPhone) {
        return res.status(400).json({ success: false, message: INVALID_PHONE });
      }
      formData.phone = cleanPhone;
    }

    if (!userId || !addressId) {
      return res.status(400).json({
        success: false,
        message: "User and address ID are required.",
      });
    }

    const address = await Address.findOneAndUpdate(
      {
        _id: addressId,
        userId,
      },
      formData,
      { new: true },
    );

    if (!address) {
      return res.status(404).json({
        success: false,
        message: "Address not found",
      });
    }

    // একজনের একটাই default: বাকিগুলো থেকে সরিয়ে দেয়
    if (makeDefault) {
      await Address.updateMany(
        { userId, _id: { $ne: address._id } },
        { isDefault: false },
      );
    }

    res.status(200).json({
      success: true,
      data: address,
    });
  } catch (error) {
    console.log(error);
    res.status(500).json({
      success: false,
      message: "Something went wrong. Please try again.",
    });
  }
};

const deleteAddress = async (req, res) => {
  try {
    const { userId, addressId } = req.params;

    if (!userId || !addressId) {
      return res.status(400).json({
        success: false,
        message: "User and address ID are required.",
      });
    }

    const address = await Address.findOneAndDelete({
      _id: addressId,
      userId,
    });

    if (!address) {
      return res.status(404).json({
        success: false,
        message: "Address not found",
      });
    }

    res.status(200).json({
      success: true,
      message: "Address deleted successfully",
    });
  } catch (error) {
    console.log(error);
    res.status(500).json({
      success: false,
      message: "Something went wrong. Please try again.",
    });
  }
};

module.exports = { addAddress, fetchAllAddress, updateAddress, deleteAddress };
