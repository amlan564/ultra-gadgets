// ক্রেতা অর্ডার বাতিলের সময় যে কারণগুলো থেকে বাছে
// (server-এর controllers/shop/order-controller.js-এ CANCEL_REASONS-এ একই তালিকা, দুটো মিলিয়ে রাখতে হবে)
export const CANCEL_REASONS = [
  "Ordered by mistake",
  "Found a better price elsewhere",
  "Want to change the delivery address",
  "Want to change items or quantity",
  "Delivery is taking too long",
  "Other",
];

export const MAX_CANCEL_NOTE_LENGTH = 200;
