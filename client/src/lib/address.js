import { findDistrict } from "@/lib/districts";

// ঠিকানার নিয়ম: checkout আর Account-এর Addresses দুই জায়গায় একই

// একজন সর্বোচ্চ কয়টা ঠিকানা রাখতে পারে
export const MAX_ADDRESSES = 3;

export const EMPTY_ADDRESS = {
  name: "",
  address: "",
  city: "",
  postalCode: "",
  phone: "",
};

// নতুন ঠিকানার ফর্ম: ক্রেতার নিজের নাম আর Profile-এ রাখা মোবাইল নম্বর আগে থেকে বসানো
export const newAddressValues = (user) => ({
  ...EMPTY_ADDRESS,
  name: user?.fullName || "",
  phone: user?.phone || "",
});

// রাখা ঠিকানা থেকে ফর্মের শুরুর মান
export const toAddressFormValues = (addr, fallbackName = "") => ({
  // পুরনো address-এ নাম না থাকলে ক্রেতার নিজের নাম দিয়ে শুরু
  name: addr.name || fallbackName,
  address: addr.address || "",
  // পুরনো হাতে লেখা শহর তালিকায় না মিললে খালি থাকে, ক্রেতা জেলা বেছে নেয়
  city: findDistrict(addr.city),
  postalCode: addr.postalCode || "",
  phone: addr.phone || "",
});
