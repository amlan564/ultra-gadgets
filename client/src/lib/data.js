import { Clock, Headset, MapPin, Send } from "lucide-react";

// দোকানের যোগাযোগ: footer আর রসিদের "Need help?" একই নম্বর দেখায়
export const SHOP_PHONE = "+880 1234-567891";
export const SHOP_PHONE_LINK = "tel:+8801234567891";

export const shopInfoData = [
  {
    id: 1,
    title: "Address",
    desc: " Block-B, Banasree R/A, Dhaka 1219, Bangladesh",
    icon: MapPin,
  },
  {
    id: 2,
    title: "Call Us",
    desc: ` ${SHOP_PHONE}`,
    icon: Headset,
  },
  {
    id: 3,
    title: "Email",
    desc: " contact@ultragadgets.com",
    icon: Send,
  },

  {
    id: 4,
    title: "Hours",
    desc: " 10:00 - 19:00, Mon - Sat",
    icon: Clock,
  },
];

// footer-এর "Account" লিঙ্ক (প্রথমটা login থাকলে "My Account" হয়ে যায়, footer নিজে ঠিক করে)
export const footerAccountData = [
  { id: 1, label: "Sign in", to: "/auth/login" },
  { id: 2, label: "View Cart", to: "/shop/cart" },
  { id: 6, label: "My Wishlist", to: "/shop/wishlist" },
  { id: 3, label: "Track My Order", to: "/shop/account" },
  { id: 4, label: "My Reviews", to: "/shop/account?tab=reviews" },
  { id: 5, label: "Saved Addresses", to: "/shop/account?tab=addresses" },
];

// footer-এর "Policy" লিঙ্ক: সব একই Policies পাতার আলাদা অংশে যায়
export const footerPolicyData = [
  { id: 1, label: "Delivery Policy", to: "/shop/policies#delivery" },
  { id: 2, label: "Payment Policy", to: "/shop/policies#payment" },
  { id: 3, label: "Cancellation Policy", to: "/shop/policies#cancellation" },
  { id: 4, label: "Refund Policy", to: "/shop/policies#refund" },
  { id: 5, label: "Privacy Policy", to: "/shop/policies#privacy" },
];
