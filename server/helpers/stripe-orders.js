/**
 * Card (Stripe) অর্ডারের জীবনচক্র:
 * - অর্ডার নেওয়ার সময় stock আটকে রাখা হয় (createOrder), যাতে টাকা দিতে দিতে অন্য কেউ শেষটা কিনে না ফেলে
 * - টাকা কাটা সফল হলে markStripeOrderPaid অর্ডার পাকা করে আর cart খালি করে
 * - ক্রেতা টাকা না দিয়ে চলে গেলে UNPAID_HOLD_MINUTES পরে অর্ডার বাতিল হয়, আটকানো stock ফেরত যায়
 * টাকা না দেওয়া card অর্ডার ক্রেতা বা admin কারও তালিকায় দেখায় না (VISIBLE_ORDER_FILTER)
 */
const stripe = require("stripe")(process.env.STRIPE_SECRET_KEY);
const Order = require("../models/Order");
const Cart = require("../models/Cart");
const Product = require("../models/Product");

// টাকা দেওয়ার জন্য কতক্ষণ stock আটকে থাকবে
const UNPAID_HOLD_MINUTES = 30;
// কত পর পর পুরনো unpaid অর্ডার খোঁজা হবে
const SWEEP_INTERVAL_MS = 5 * 60 * 1000;

// তালিকা আর হিসাবে শুধু আসল অর্ডার: COD, আর যেসব card অর্ডারের টাকা এসেছে
const VISIBLE_ORDER_FILTER = {
  $nor: [{ paymentMethod: "Stripe", paymentStatus: { $ne: "Paid" } }],
};

// অর্ডারটা কখন বাতিল হবে (ms); Payment পাতা এটা দেখে সময় গোনে
const getHoldExpiresAt = (order) =>
  new Date(order.orderDate).getTime() + UNPAID_HOLD_MINUTES * 60 * 1000;

// Stripe-এ টাকার অঙ্ক সবচেয়ে ছোট এককে (পয়সা): Tk 17,560 -> 1756000
const toStripeAmount = (taka) => Math.round(Number(taka) * 100);

// টাকা এসেছে: অর্ডার পাকা করে, cart খালি করে। দুবার ডাকলেও একবারই হয় (Pending থাকলে তবেই বদলায়)
const markStripeOrderPaid = async (order) => {
  const updated = await Order.findOneAndUpdate(
    { _id: order._id, paymentStatus: "Pending" },
    { paymentStatus: "Paid", paidAt: new Date(), orderUpdateDate: new Date() },
    { new: true },
  );
  if (updated) {
    await Cart.findByIdAndDelete(updated.cartId).catch(() => {});
    return updated;
  }
  return Order.findById(order._id);
};

// unpaid অর্ডার বাতিল: Stripe-এর payment বন্ধ করে, আটকানো stock ফেরত দেয়।
// এর মধ্যে টাকা এসে গিয়ে থাকলে বাতিল না করে পাকা করে। ফল: "paid" / "cancelled" / "processing"
const releaseUnpaidStripeOrder = async (order) => {
  let intent = null;
  try {
    intent = await stripe.paymentIntents.retrieve(order.paymentId);
  } catch (error) {
    console.log("Stripe retrieve failed", order._id, error?.message);
  }
  if (intent?.status === "succeeded") {
    await markStripeOrderPaid(order);
    return "paid";
  }
  // ব্যাংক এখনো টাকা যাচাই করছে: এখন হাত দেয় না, পরের বার দেখবে
  if (intent?.status === "processing") return "processing";
  if (intent && intent.status !== "canceled") {
    try {
      await stripe.paymentIntents.cancel(order.paymentId);
    } catch (error) {
      // বাতিলের মুহূর্তে টাকা এসে গেলে বাতিল হয় না: আবার দেখে নেয়
      const again = await stripe.paymentIntents
        .retrieve(order.paymentId)
        .catch(() => null);
      if (again?.status === "succeeded") {
        await markStripeOrderPaid(order);
        return "paid";
      }
      if (again?.status === "processing") return "processing";
    }
  }
  // Pending থাকলে তবেই বাতিল করে stock ফেরত দেয় (দুবার ডাকলে দুবার ফেরত যায় না)
  const cancelled = await Order.findOneAndUpdate(
    { _id: order._id, paymentStatus: "Pending" },
    {
      paymentStatus: "Expired",
      orderStatus: "Cancelled",
      orderUpdateDate: new Date(),
    },
  );
  if (cancelled) {
    await Promise.all(
      cancelled.cartItems.map((item) =>
        Product.updateOne(
          { _id: item.productId },
          { $inc: { totalStock: item.quantity } },
        ),
      ),
    );
  }
  return "cancelled";
};

const unpaidStripeFilter = (extra = {}) => ({
  paymentMethod: "Stripe",
  paymentStatus: "Pending",
  ...extra,
});

// একই ক্রেতার আগের unpaid card অর্ডার (Payment পাতা থেকে ফিরে এসে আবার Place Order চাপলে)।
// কোনোটার টাকা এসে গিয়ে থাকলে true দেয়, যাতে নতুন অর্ডার না হয়
const releaseUserUnpaidStripeOrders = async (userId) => {
  const orders = await Order.find(unpaidStripeFilter({ userId }));
  let anyPaid = false;
  for (const order of orders) {
    if ((await releaseUnpaidStripeOrder(order)) === "paid") anyPaid = true;
  }
  return anyPaid;
};

// সময় পেরোনো unpaid অর্ডার বাতিল। ফল: কয়টা পাওয়া গেল আর কোনটার কী হলো
// (একই অর্ডারে দুই জায়গা থেকে একসাথে চললেও stock একবারই ফেরত যায়: releaseUnpaidStripeOrder দেখুন)
const sweepExpiredStripeOrders = async () => {
  const cutoff = new Date(Date.now() - UNPAID_HOLD_MINUTES * 60 * 1000);
  const orders = await Order.find(
    unpaidStripeFilter({ orderDate: { $lt: cutoff } }),
  );
  const result = { found: orders.length, cancelled: 0, paid: 0, skipped: 0 };
  for (const order of orders) {
    const outcome = await releaseUnpaidStripeOrder(order).catch((error) => {
      console.log("Could not release order", order._id, error?.message);
      return "skipped";
    });
    if (outcome === "cancelled") result.cancelled++;
    else if (outcome === "paid") result.paid++;
    else result.skipped++;
  }
  return result;
};

// Vercel-এর মতো জায়গায় server সবসময় চালু থাকে না, তাই setInterval ভরসার নয়।
// তার বদলে request এলে মাঝে মাঝে (SWEEP_EVERY_REQUEST_MS-এ একবার) পরিষ্কার করে।
const SWEEP_EVERY_REQUEST_MS = 2 * 60 * 1000;
// পরিষ্কার করতে দেরি হলে request এর বেশি অপেক্ষা করে না (বাকিটা পরের বার হয়)
const SWEEP_WAIT_LIMIT_MS = 3000;
let lastSweepAt = 0;
let runningSweep = null;

const sweepIfDue = () => {
  if (runningSweep) return runningSweep;
  if (Date.now() - lastSweepAt < SWEEP_EVERY_REQUEST_MS) return null;
  lastSweepAt = Date.now();
  runningSweep = sweepExpiredStripeOrders()
    .catch((error) => console.log("Stripe order sweep failed", error?.message))
    .finally(() => {
      runningSweep = null;
    });
  return runningSweep;
};

// express middleware: সময় হলে পরিষ্কারের কাজ সেরে (বড়জোর ৩ সেকেন্ড অপেক্ষা) তারপর আসল কাজ
const sweepOnRequest = async (req, res, next) => {
  const sweep = sweepIfDue();
  if (sweep) {
    let timer;
    await Promise.race([
      sweep,
      new Promise((resolve) => {
        timer = setTimeout(resolve, SWEEP_WAIT_LIMIT_MS);
      }),
    ]);
    clearTimeout(timer);
  }
  next();
};

const startStripeOrderSweeper = () => {
  const run = () =>
    sweepExpiredStripeOrders().catch((error) =>
      console.log("Stripe order sweep failed", error?.message),
    );
  run();
  setInterval(run, SWEEP_INTERVAL_MS).unref();
};

module.exports = {
  stripe,
  UNPAID_HOLD_MINUTES,
  VISIBLE_ORDER_FILTER,
  toStripeAmount,
  getHoldExpiresAt,
  markStripeOrderPaid,
  releaseUnpaidStripeOrder,
  releaseUserUnpaidStripeOrders,
  sweepExpiredStripeOrders,
  sweepOnRequest,
  startStripeOrderSweeper,
};
