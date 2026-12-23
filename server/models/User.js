const mongoose = require("mongoose");

const UserSchema = new mongoose.Schema({
  fullName: {
    type: String,
    required: true,
  },
  email: {
    type: String,
    required: true,
    unique: true,
    // "Rahim@Gmail.com" আর "rahim@gmail.com" একই account (সবসময় ছোট হাতের অক্ষরে জমা হয়)
    lowercase: true,
    trim: true,
  },
  password: {
    type: String,
    required: true,
  },
  profileImage: {
    type: String,
    required: false,
  },
  // নিজের মোবাইল নম্বর (01XXXXXXXXX): নতুন ঠিকানা বানালে আগে থেকে বসানো থাকে
  phone: {
    type: String,
    default: "",
  },
  // login token-এর "সংস্করণ": password বদলালে ১ বাড়ে, তখন আগের সব token (অন্য device-এর login) বাতিল
  tokenVersion: {
    type: Number,
    default: 0,
  },
  role: {
    type: String,
    default: "user",
  },
  // password ভুলে গেলে: email-এর link-এর চাবির hash আর মেয়াদ (link ব্যবহার হলে মুছে যায়)
  resetPasswordHash: {
    type: String,
  },
  resetPasswordExpires: {
    type: Date,
  },
  // account খোলার সময় Privacy Policy-তে সম্মতি দেওয়ার সময় (পুরোনো account-এ নেই)
  privacyAcceptedAt: {
    type: Date,
  },
});

const User = mongoose.model("User", UserSchema);
module.exports = User;
