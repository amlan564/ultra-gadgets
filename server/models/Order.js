const mongoose = require("mongoose");

const OrderSchema = new mongoose.Schema({
  userId: String,
  fullName: String,
  cartId: String,
  cartItems: [
    {
      productId: String,
      title: String,
      image: String,
      price: String,
      quantity: Number,
    },
  ],
  addressInfo: {
    addressId: String,
    name: String, // প্রাপকের নাম
    address: String,
    city: String,
    postalCode: String,
    phone: String,
  },
  orderStatus: String,
  paymentMethod: String,
  shippingMethod: String,
  shippingCost: Number,
  promoCode: String,
  promoDiscount: Number,
  // ডেলিভারির জন্য ক্রেতার ছোট নোট (যেমন "বিকেলে দিবেন")
  orderNote: String,
  paymentId: String,
  paymentStatus: String,
  totalAmount: Number,
  orderDate: Date,
  orderUpdateDate: Date,
  // admin অবস্থা বদলালে কবে কোন অবস্থা হলো (ক্রেতার রসিদে ধাপের নিচে তারিখ দেখাতে)
  statusHistory: [{ _id: false, status: String, date: Date }],
  // বাতিল হলে কে করেছে: "customer" (ক্রেতা নিজে)। টাকা না দেওয়া card অর্ডার নিজে থেকে বাতিল হলে খালি থাকে
  cancelledBy: String,
  // ক্রেতা বাতিল করলে কেন (তালিকা থেকে বাছা), আর "Other" বাছলে নিজের লেখা
  cancelReason: String,
  cancelNote: String,
  // card-এর টাকা কবে ফেরত গেছে
  refundedAt: Date,
  // টাকা কবে পাওয়া গেল (COD: deliver হলে; card: টাকা দেওয়ার সময়)
  paidAt: Date,
  // কোন courier দিয়ে পাঠানো হলো আর তাদের tracking নম্বর (ক্রেতাও দেখে)
  courierName: String,
  trackingNumber: String,
  // শুধু admin-এর নোট: ক্রেতাকে কখনো পাঠানো হয় না (চাইলে তবেই database থেকে আসে)
  adminNote: { type: String, select: false },
});

// ক্রেতার অর্ডারের তালিকা (নতুনটা আগে) দ্রুত আনার জন্য
OrderSchema.index({ userId: 1, orderDate: -1 });
// admin-এর তালিকা (নতুনটা আগে, অবস্থা অনুযায়ী) আর ফোন দিয়ে customer-এর ইতিহাস
OrderSchema.index({ orderDate: -1 });
OrderSchema.index({ "addressInfo.phone": 1 });

module.exports = mongoose.model("Order", OrderSchema);
