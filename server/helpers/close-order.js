/**
 * অর্ডার বন্ধ করা: ক্রেতা নিজে বাতিল করলে ("Cancelled") বা admin Reject করলে ("Rejected")।
 * - card-এ টাকা দেওয়া থাকলে পুরো টাকা Stripe-এ ফেরত যায়
 * - stock ফেরত আসে
 * বন্ধ অর্ডার আর খোলা যায় না, তাই stock বা টাকা কখনো দুবার ফেরত যায় না।
 */
const { stripe } = require("./stripe-orders");
const Order = require("../models/Order");
const Product = require("../models/Product");

// যে অবস্থার পর অর্ডার বন্ধ: আর বদলানো যায় না
const CLOSED_STATUSES = ["Cancelled", "Rejected"];

/**
 * order: এখনকার অর্ডার; allowedFrom: কোন কোন অবস্থা থেকে বন্ধ করা যায়;
 * status: "Cancelled" বা "Rejected"; extra: সাথে আর কী বসবে (যেমন cancelledBy)।
 * ফল: { order } সফল হলে, { error: "conflict" } এর মধ্যে অবস্থা বদলে গেলে,
 * { error: "refund" } টাকা ফেরত না গেলে (তখন অর্ডার আগের অবস্থায় ফিরে যায়)
 */
const closeOrder = async ({ order, allowedFrom, status, extra = {} }) => {
  // আগে অর্ডারটা নিজের করে নেয়: এর মধ্যে কেউ অবস্থা বদলে থাকলে কিছুই করে না
  const now = new Date();
  const closed = await Order.findOneAndUpdate(
    { _id: order._id, orderStatus: { $in: allowedFrom } },
    {
      $set: { orderStatus: status, orderUpdateDate: now, ...extra },
      $push: { statusHistory: { status, date: now } },
    },
    { new: true },
  );
  if (!closed) return { error: "conflict" };

  // card-এ টাকা দেওয়া: টাকা ফেরত। না হলে বন্ধ করা উল্টে দেয়, যাতে টাকা না ফিরিয়ে অর্ডার বন্ধ না থাকে
  if (closed.paymentMethod === "Stripe" && closed.paymentStatus === "Paid") {
    try {
      await stripe.refunds.create(
        { payment_intent: closed.paymentId },
        // দুবার চাপলেও একবারই টাকা ফেরত যায়
        { idempotencyKey: `close-order-${closed._id}` },
      );
      closed.paymentStatus = "Refunded";
      closed.refundedAt = new Date();
      await Order.updateOne(
        { _id: closed._id },
        { $set: { paymentStatus: "Refunded", refundedAt: closed.refundedAt } },
      );
    } catch (error) {
      console.log("Stripe refund failed", closed._id, error?.message);
      const unset = Object.fromEntries(Object.keys(extra).map((k) => [k, ""]));
      await Order.updateOne(
        { _id: closed._id, orderStatus: status },
        {
          $set: {
            orderStatus: order.orderStatus,
            orderUpdateDate: order.orderUpdateDate,
          },
          ...(Object.keys(unset).length ? { $unset: unset } : {}),
          $pop: { statusHistory: 1 },
        },
      );
      return { error: "refund" };
    }
  }

  // stock ফেরত (যোগ করে, যাতে এর মধ্যে অন্য কেনাবেচা হারিয়ে না যায়)
  await Promise.all(
    closed.cartItems.map((item) =>
      Product.updateOne(
        { _id: item.productId },
        { $inc: { totalStock: item.quantity } },
      ),
    ),
  );
  return { order: closed };
};

module.exports = { CLOSED_STATUSES, closeOrder };
