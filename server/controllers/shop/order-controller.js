const mongoose = require("mongoose");
const Order = require("../../models/Order");
const {
  stripe,
  VISIBLE_ORDER_FILTER,
  toStripeAmount,
  getHoldExpiresAt,
  markStripeOrderPaid,
  releaseUserUnpaidStripeOrders,
} = require("../../helpers/stripe-orders");
const Cart = require("../../models/Cart");
const Product = require("../../models/Product");
const { closeOrder } = require("../../helpers/close-order");
const { escapeRegex } = require("../../helpers/search");
const Address = require("../../models/Address");
const User = require("../../models/User");
const {
  COD_MAX_AMOUNT,
  getShippingCost,
  getShippingZone,
  getFinalPrice,
} = require("../../helpers/pricing");
const {
  normalizePromoCode,
  findValidPromo,
  hasActivePromo,
  evaluatePromo,
} = require("../../helpers/promo");

const INVALID_PROMO = "Invalid or expired promo code.";

// stock কমায়, শুধু যদি তখনো যথেষ্ট থাকে (একসাথে দুজন শেষ জিনিসটা কিনলেও stock মাইনাসে যায় না)।
// কোনো একটা না পারলে আগে যেগুলো কমানো হয়েছিল ফিরিয়ে দিয়ে সেই product-টা ফেরত দেয়
const reserveStock = async (items) => {
  const done = [];
  for (const item of items) {
    const result = await Product.updateOne(
      { _id: item.productId, totalStock: { $gte: item.quantity } },
      { $inc: { totalStock: -item.quantity } },
    );
    if (result.modifiedCount !== 1) {
      await Promise.all(
        done.map((d) =>
          Product.updateOne(
            { _id: d.productId },
            { $inc: { totalStock: d.quantity } },
          ),
        ),
      );
      return item;
    }
    done.push(item);
  }
  return null;
};

// অর্ডার না হলে "দখল" করা cart ফিরিয়ে দেয়
const restoreCart = async (claimedCart) => {
  try {
    await Cart.create(claimedCart.toObject());
  } catch (error) {
    // এর মধ্যে ক্রেতা নতুন কিছু cart-এ রাখলে (নতুন cart তৈরি হয়ে গেলে) পুরনোটা আর ফেরানো যায় না
    console.log("Could not restore cart", error?.message);
  }
};

const MAX_ORDER_NOTE_LENGTH = 300;

const createOrder = async (req, res) => {
  try {
    // দাম, মোট টাকা, shipping আর ছাড় সব server নিজে হিসাব করে (database-এর দাম দিয়ে)।
    // browser থেকে শুধু নেওয়া হয়: কোন ঠিকানা, কোন shipping, কোন promo code, কীভাবে payment
    const userId = String(req.user.id);
    // delivery খরচ browser থেকে নেওয়া হয় না: ঠিকানার শহর দেখে server ঠিক করে
    // expectedTotal: ক্রেতা পাতায় যে মোট টাকা দেখেছে (শুধু মিলিয়ে দেখার জন্য, দাম ঠিক করতে না)
    const { addressInfo, paymentMethod, promoCode, orderNote, expectedTotal } =
      req.body;

    // cart database থেকে (browser-এর পাঠানো তালিকা না)
    const cart = await Cart.findOne({ userId });
    if (!cart || cart.items.length === 0) {
      return res
        .status(400)
        .json({ success: false, message: "Your cart is empty." });
    }

    const products = await Product.find({
      _id: { $in: cart.items.map((item) => item.productId) },
    }).lean();
    const productById = new Map(products.map((p) => [String(p._id), p]));

    const cartItems = [];
    // promo-র নিয়ম দেখার জন্য (category/brand), অর্ডারে রাখা হয় না
    const promoItems = [];
    for (const item of cart.items) {
      const product = productById.get(String(item.productId));
      if (!product) {
        return res.status(400).json({
          success: false,
          message: "A product in your cart is no longer available.",
        });
      }
      // admin লুকিয়ে রাখা product কেনা যায় না
      if (product.isHidden) {
        return res.status(400).json({
          success: false,
          message: `${product.title} is not available right now. Please remove it from your cart.`,
        });
      }
      if (product.totalStock < item.quantity) {
        return res.status(400).json({
          success: false,
          message:
            product.totalStock > 0
              ? `Only ${product.totalStock} left of ${product.title}.`
              : `${product.title} is out of stock.`,
        });
      }
      cartItems.push({
        productId: String(product._id),
        title: product.title,
        image: product.images?.[0] || "",
        price: getFinalPrice(product),
        quantity: item.quantity,
      });
      promoItems.push({
        price: getFinalPrice(product),
        quantity: item.quantity,
        category: product.category,
        brand: product.brand,
      });
    }

    const subtotal = cartItems.reduce(
      (sum, item) => sum + item.price * item.quantity,
      0,
    );

    // promo database থেকে যাচাই (admin panel-এ বানানো; বন্ধ বা মেয়াদ শেষ হলে চলে না)
    const code = normalizePromoCode(promoCode);
    const promo = code ? await findValidPromo(code) : null;
    if (code && !promo) {
      // code: পাতা এটা দেখে লাগানো promo সরিয়ে নতুন মোট দেখায়
      return res.status(400).json({
        success: false,
        code: "PROMO_INVALID",
        message: INVALID_PROMO,
      });
    }

    // ঠিকানা এই user-এর কিনা database থেকে দেখে, সেখানের তথ্যই নেয়
    const address = mongoose.isValidObjectId(addressInfo?.addressId)
      ? await Address.findOne({ _id: addressInfo.addressId, userId }).lean()
      : null;
    if (!address) {
      return res.status(400).json({
        success: false,
        message: "Please select a delivery address.",
      });
    }

    // ঢাকার ভেতরে না বাইরে, ঠিকানার শহর দেখে
    const shipping = getShippingZone(address.city);
    // বড় অর্ডারে delivery free (সীমা helpers/pricing.js-এ)
    const shippingCost = getShippingCost(shipping, subtotal);

    // promo-র নিয়ম (সর্বনিম্ন কেনাকাটা, ব্যবহারের সীমা, প্রথম অর্ডার, category/brand) আর ছাড়ের অঙ্ক।
    // free delivery code-এ ছাড় = delivery খরচ
    let promoDiscount = 0;
    if (promo) {
      const result = await evaluatePromo({
        promo,
        userId,
        items: promoItems,
        shippingCost,
      });
      if (result.error) {
        return res.status(400).json({
          success: false,
          code: "PROMO_INVALID",
          message: result.error,
        });
      }
      promoDiscount = Math.min(result.discount, subtotal + shippingCost);
    }
    const totalAmount = subtotal + shippingCost - promoDiscount;

    // ক্রেতা checkout খোলার পর দাম বদলালে: পাতায় দেখা মোট আর এখনকার মোট মেলে না।
    // না জানিয়ে অন্য দামে অর্ডার নেয় না (cart দখলের আগেই থামে, cart যেমন ছিল থাকে)
    const shownTotal = Number(expectedTotal);
    if (
      expectedTotal !== undefined &&
      Number.isFinite(shownTotal) &&
      Math.round(shownTotal) !== Math.round(totalAmount)
    ) {
      return res.status(409).json({
        success: false,
        code: "PRICE_CHANGED",
        message:
          "Prices in your cart have changed. Please review your new total and place the order again.",
        totalAmount,
      });
    }

    // বড় অর্ডারে COD চলে না (cart দখলের আগেই আটকায়, তাই cart যেমন ছিল থাকে)
    if (paymentMethod === "COD" && totalAmount > COD_MAX_AMOUNT) {
      return res.status(400).json({
        success: false,
        message: `Cash on Delivery is available for orders up to Tk ${COD_MAX_AMOUNT.toLocaleString("en-IN")}. Please pay by card.`,
      });
    }

    const user = await User.findById(userId).select("fullName").lean();
    const now = new Date();
    const orderFields = {
      userId,
      fullName: user?.fullName || "",
      cartId: String(cart._id),
      cartItems,
      addressInfo: {
        addressId: String(address._id),
        // পুরনো address-এ নাম না থাকলে ক্রেতার নিজের নাম
        name: address.name || user?.fullName || "",
        address: address.address,
        city: address.city,
        postalCode: address.postalCode,
        phone: address.phone,
      },
      shippingMethod: shipping,
      shippingCost,
      promoCode: code || "",
      promoDiscount,
      orderNote: String(orderNote || "")
        .trim()
        .slice(0, MAX_ORDER_NOTE_LENGTH),
      totalAmount,
      orderDate: now,
      orderUpdateDate: now,
    };

    if (paymentMethod === "COD") {
      // একই cart থেকে দুটো অর্ডার যেন না হয় (দ্রুত দুবার চাপলে দুটো request একসাথে আসে):
      // cart-টা এক ধাপে "দখল" করে মুছে নেয়। দ্বিতীয় request cart পায় না, তাই অর্ডারও হয় না।
      // updatedAt মেলানো হয়, যাতে পড়ার পরে cart বদলে গেলে পুরনো তালিকায় অর্ডার না হয়
      const claimedCart = await Cart.findOneAndDelete({
        _id: cart._id,
        updatedAt: cart.updatedAt,
      });
      if (!claimedCart) {
        return res.status(409).json({
          success: false,
          message:
            "Your order is already being placed, or your cart just changed. Please check your orders and cart.",
        });
      }

      // COD-তে payment পরে হয়, তাই অর্ডার নেওয়ার সময়েই stock আটকে রাখা হয়
      // (Stripe-এ payment সফল হলে capturePayment-এ কমে)
      const shortItem = await reserveStock(cartItems);
      if (shortItem) {
        await restoreCart(claimedCart);
        return res.status(400).json({
          success: false,
          message: `Sorry, ${shortItem.title} just went out of stock.`,
        });
      }

      const newlyCreatedOrder = new Order({
        ...orderFields,
        orderStatus: "Pending",
        paymentMethod: "COD",
        paymentStatus: "Pending",
        paymentId: "",
      });

      try {
        await newlyCreatedOrder.save();
      } catch (error) {
        // অর্ডার save না হলে আটকানো stock আর cart ফিরিয়ে দেয়
        await Promise.all(
          cartItems.map((item) =>
            Product.updateOne(
              { _id: item.productId },
              { $inc: { totalStock: item.quantity } },
            ),
          ),
        );
        await restoreCart(claimedCart);
        throw error;
      }

      return res.status(200).json({
        success: true,
        orderId: newlyCreatedOrder._id,
      });
    }

    // ---- Card (Stripe) ----
    // Payment পাতা থেকে ফিরে এসে আবার চাপলে: আগের unpaid অর্ডার বাতিল করে তার আটকানো stock ফেরত দেয়
    const alreadyPaid = await releaseUserUnpaidStripeOrders(userId);
    if (alreadyPaid) {
      return res.status(409).json({
        success: false,
        message:
          "We received payment for your previous order. Please check your orders before ordering again.",
      });
    }

    // টাকা দিতে দিতে অন্য কেউ শেষ জিনিসটা যেন কিনে না ফেলে: এখনই stock আটকে রাখে।
    // টাকা না দিলে কিছুক্ষণ পরে নিজে থেকে ফেরত যায় (helpers/stripe-orders.js)
    const shortItem = await reserveStock(cartItems);
    if (shortItem) {
      return res.status(400).json({
        success: false,
        message: `Sorry, ${shortItem.title} just went out of stock.`,
      });
    }
    const releaseStock = () =>
      Promise.all(
        cartItems.map((item) =>
          Product.updateOne(
            { _id: item.productId },
            { $inc: { totalStock: item.quantity } },
          ),
        ),
      );

    let paymentIntent;
    try {
      // টাকা সরাসরি টাকায় (BDT) কাটা হয়, পাতায় যত দেখায় ঠিক ততই
      paymentIntent = await stripe.paymentIntents.create({
        amount: toStripeAmount(totalAmount),
        currency: "bdt",
        payment_method_types: ["card"],
        description: "UltraGadgets order",
        metadata: { userId, cartId: orderFields.cartId },
      });
    } catch (error) {
      await releaseStock();
      throw error;
    }

    const newlyCreatedOrder = new Order({
      ...orderFields,
      orderStatus: "Pending",
      paymentMethod: "Stripe",
      paymentStatus: "Pending",
      paymentId: paymentIntent.id,
    });

    try {
      await newlyCreatedOrder.save();
    } catch (error) {
      await releaseStock();
      await stripe.paymentIntents.cancel(paymentIntent.id).catch(() => {});
      throw error;
    }

    res.status(200).json({
      success: true,
      clientSecret: paymentIntent.client_secret,
      orderId: newlyCreatedOrder._id,
      totalAmount,
    });
  } catch (error) {
    console.log(error);
    res.status(500).json({
      success: false,
      message: "Couldn't start the card payment. Please try again.",
    });
  }
};

const capturePayment = async (req, res) => {
  try {
    // browser-এর পাঠানো paymentId নেওয়া হয় না: অর্ডারের নিজের payment-টাই দেখা হয়।
    // (নইলে কম দামের অর্ডারের payment দেখিয়ে বেশি দামের অর্ডার "Paid" করা যেত)
    const { orderId } = req.body;

    // ভুল id হলে error না দিয়ে "পাওয়া যায়নি"
    let order = mongoose.isValidObjectId(orderId)
      ? await Order.findById(orderId)
      : null;

    // অন্য কারও অর্ডার হলে "পাওয়া যায়নি" বলে (অর্ডারটা আছে কিনা সেটাও জানায় না)
    if (!order || order.userId !== String(req.user.id)) {
      return res.status(404).json({
        success: false,
        message: "Order could not be confirmed.",
      });
    }

    // আগেই পাকা হয়ে গেলে (দুবার ডাকা, বা নিয়মিত খোঁজে আগেই ধরা পড়েছে) আবার কিছু করে না
    if (order.paymentStatus === "Paid") {
      return res
        .status(200)
        .json({ success: true, message: "Order confirmed", data: order });
    }
    if (order.paymentMethod !== "Stripe" || order.paymentStatus !== "Pending") {
      return res.status(400).json({
        success: false,
        message:
          "This order is no longer waiting for payment. Please place a new order.",
      });
    }

    const paymentIntent = await stripe.paymentIntents.retrieve(order.paymentId);

    // টাকা সত্যিই এসেছে, আর পুরো অঙ্কটাই
    if (
      paymentIntent.status !== "succeeded" ||
      paymentIntent.amount_received !== toStripeAmount(order.totalAmount)
    ) {
      return res.status(400).json({
        success: false,
        message: "Payment not successful",
      });
    }

    // stock অর্ডার নেওয়ার সময়েই আটকানো হয়েছিল, তাই এখানে আর কমে না; শুধু অর্ডার পাকা আর cart খালি
    const paidOrder = await markStripeOrderPaid(order);

    res.status(200).json({
      success: true,
      message: "Order confirmed",
      data: paidOrder,
    });
  } catch (error) {
    console.log(error);
    res.status(500).json({
      success: false,
      message: "Something went wrong. Please try again.",
    });
  }
};

// My Orders-এর tab: কোন tab-এ কোন অবস্থার অর্ডার
const ORDER_LIST_FILTERS = {
  all: {},
  active: { orderStatus: { $in: ["Pending", "In Process", "In Shipping"] } },
  delivered: { orderStatus: "Delivered" },
  cancelled: { orderStatus: { $in: ["Rejected", "Cancelled"] } },
};
const ORDERS_PER_PAGE = 10;
const MAX_ORDER_SEARCH_LENGTH = 60;

// My Orders-এ খোঁজা: পণ্যের নাম বা Order ID-র অংশ (ছোট/বড় হাতের অক্ষর যাই হোক)
const orderSearchFilter = (raw) => {
  const q = String(raw || "")
    .trim()
    .slice(0, MAX_ORDER_SEARCH_LENGTH);
  if (!q) return {};
  const pattern = escapeRegex(q);
  return {
    $or: [
      { "cartItems.title": { $regex: pattern, $options: "i" } },
      {
        $expr: {
          $regexMatch: {
            input: { $toString: "$_id" },
            regex: pattern,
            options: "i",
          },
        },
      },
    ],
  };
};

// ক্রেতার অর্ডার: নতুনটা আগে, tab অনুযায়ী, পাতায় পাতায় (?status=active&page=2)।
// সাথে প্রতিটা tab-এ কয়টা অর্ডার, আর তালিকায় যা লাগে শুধু ততটুকু তথ্য
const getAllOrdersByUserId = async (req, res) => {
  try {
    const { userId } = req.params;
    const status = ORDER_LIST_FILTERS[req.query.status]
      ? req.query.status
      : "all";

    // টাকা না দেওয়া card অর্ডার দেখায় না (ওগুলো আসল অর্ডার না)
    // খোঁজা থাকলে tab-এর সংখ্যাও খোঁজার ফল অনুযায়ী
    const search = orderSearchFilter(req.query.q);
    const base = { userId, ...VISIBLE_ORDER_FILTER };
    const where = (filter) =>
      search.$or ? { $and: [base, filter, search] } : { ...base, ...filter };
    const countEntries = await Promise.all(
      Object.entries(ORDER_LIST_FILTERS).map(async ([key, filter]) => [
        key,
        await Order.countDocuments(where(filter)),
      ]),
    );
    const counts = Object.fromEntries(countEntries);

    const totalPages = Math.max(1, Math.ceil(counts[status] / ORDERS_PER_PAGE));
    const page = Math.min(
      Math.max(1, parseInt(req.query.page, 10) || 1),
      totalPages,
    );

    const orders = await Order.find(where(ORDER_LIST_FILTERS[status]))
      .sort({ orderDate: -1, _id: -1 })
      .skip((page - 1) * ORDERS_PER_PAGE)
      .limit(ORDERS_PER_PAGE)
      .select(
        "orderDate orderStatus paymentMethod paymentStatus totalAmount cartItems",
      )
      .lean();

    // অর্ডার না থাকলেও 200: খালি তালিকা মানে "এখনো কোনো অর্ডার নেই", কোনো ভুল নয়
    res.status(200).json({
      success: true,
      // প্রতিটা অর্ডার ক্রেতা এখন নিজে বাতিল করতে পারবে কিনা (তালিকায় "Cancel order" বোতামের জন্য)
      data: orders.map((order) => ({
        ...order,
        canCancel: canCustomerCancel(order),
      })),
      counts,
      pagination: { page, totalPages, perPage: ORDERS_PER_PAGE },
    });
  } catch (error) {
    console.log(error);
    res.status(500).json({
      success: false,
      message: "Something went wrong. Please try again.",
    });
  }
};

// ক্রেতা নিজে কখন বাতিল করতে পারে: অর্ডার courier-এ দেওয়ার (Shipped) আগে পর্যন্ত
// (টাকা না দেওয়া card অর্ডার এখানে আসে না, সেটা Payment পাতার নিয়মে চলে)
const CUSTOMER_CANCELLABLE_STATUSES = ["Pending", "In Process"];
// বাতিলের কারণ (client-এর lib/cancel-reasons.js-এ একই তালিকা)
const CANCEL_REASONS = [
  "Ordered by mistake",
  "Found a better price elsewhere",
  "Want to change the delivery address",
  "Want to change items or quantity",
  "Delivery is taking too long",
  "Other",
];
const MAX_CANCEL_NOTE_LENGTH = 200;
const canCustomerCancel = (order) =>
  CUSTOMER_CANCELLABLE_STATUSES.includes(order.orderStatus) &&
  (order.paymentMethod !== "Stripe" || order.paymentStatus === "Paid");

const getOrderDetails = async (req, res) => {
  try {
    const { id } = req.params;

    // ভুল id হলে error না দিয়ে "পাওয়া যায়নি"
    const order = mongoose.isValidObjectId(id)
      ? await Order.findById(id)
      : null;

    // অন্য কারও অর্ডার হলে "পাওয়া যায়নি" বলে (অর্ডারটা আছে কিনা সেটাও জানায় না)
    if (!order || order.userId !== String(req.user.id)) {
      return res.status(404).json({
        success: false,
        message: "Order not found",
      });
    }

    res.status(200).json({
      success: true,
      data: order,
      // ক্রেতা এখন নিজে বাতিল করতে পারবে কিনা (নিয়মটা শুধু server-এ)
      canCancel: canCustomerCancel(order),
      // Payment পাতার সময় গোনার জন্য: server-এর ঘড়ি, আর টাকার অপেক্ষায় থাকা card অর্ডার কখন বাতিল হবে।
      // (পাতা ক্রেতার ঘড়ির ভুল এই দিয়ে মিলিয়ে নেয়; ৩০ মিনিট সংখ্যাটা শুধু server-এ থাকে)
      serverTime: Date.now(),
      holdExpiresAt:
        order.paymentMethod === "Stripe" && order.paymentStatus === "Pending"
          ? getHoldExpiresAt(order)
          : null,
    });
  } catch (error) {
    console.log(error);
    res.status(500).json({
      success: false,
      message: "Something went wrong. Please try again.",
    });
  }
};

// checkout page-এ "Apply" চাপলে code ঠিক কিনা জানায়।
// code-এর তালিকা শুধু server-এ (database-এ) থাকে, তাই browser-এর কোড দেখে কেউ code জানতে পারে না।
// (অর্ডারের সময় createOrder আবার যাচাই করে, তাই এখানের উত্তর বদলে কোনো লাভ নেই)
// cart database থেকে নিয়ে নিয়মগুলো দেখে (কত টাকার জিনিস, কোন category, আগে ব্যবহার করেছে কিনা)
const validatePromo = async (req, res) => {
  try {
    const promo = await findValidPromo(req.body?.code);
    if (!promo) {
      return res.status(400).json({ success: false, message: INVALID_PROMO });
    }
    const userId = String(req.user.id);
    const cart = await Cart.findOne({ userId }).lean();
    const products = cart?.items?.length
      ? await Product.find({
          _id: { $in: cart.items.map((item) => item.productId) },
        })
          .select("price salePrice category brand")
          .lean()
      : [];
    const productById = new Map(products.map((p) => [String(p._id), p]));
    const items = (cart?.items || [])
      .map((item) => {
        const product = productById.get(String(item.productId));
        return product
          ? {
              price: getFinalPrice(product),
              quantity: item.quantity,
              category: product.category,
              brand: product.brand,
            }
          : null;
      })
      .filter(Boolean);
    if (!items.length) {
      return res
        .status(400)
        .json({ success: false, message: "Your cart is empty." });
    }
    const result = await evaluatePromo({ promo, userId, items });
    if (result.error) {
      return res.status(400).json({ success: false, message: result.error });
    }
    // freeShipping: ছাড়ের অঙ্ক পাতা নিজে delivery খরচ থেকে নেয় (ঠিকানা বদলালে বদলায়)
    res.status(200).json({
      success: true,
      code: promo.code,
      discount: result.discount,
      freeShipping: result.freeShipping,
    });
  } catch (error) {
    console.log(error);
    res.status(500).json({
      success: false,
      message: "Something went wrong. Please try again.",
    });
  }
};

// এখন কোনো promo code চালু আছে কিনা (কোনটা, তা বলে না); না থাকলে checkout-এ promo অংশ দেখায় না
const getPromoStatus = async (req, res) => {
  try {
    res.status(200).json({ success: true, active: await hasActivePromo() });
  } catch (error) {
    console.log(error);
    res.status(200).json({ success: true, active: false });
  }
};

// ক্রেতা নিজে অর্ডার বাতিল করে। card-এ টাকা দেওয়া থাকলে পুরো টাকা Stripe-এ ফেরত যায়,
// তারপর stock ফেরত আসে। admin একই সময়ে অবস্থা বদলালে দুটো একসাথে হয় না (Shipped-এর আগের অবস্থায় থাকলে তবেই বাতিল হয়)
const cancelOrder = async (req, res) => {
  const notCancellable = (order) =>
    res.status(409).json({
      success: false,
      message:
        "This order can no longer be cancelled. Please contact us for help.",
      orderStatus: order?.orderStatus,
    });

  try {
    const { id } = req.params;
    const order = mongoose.isValidObjectId(id)
      ? await Order.findById(id)
      : null;
    if (!order || order.userId !== String(req.user.id)) {
      return res
        .status(404)
        .json({ success: false, message: "Order not found" });
    }
    if (!canCustomerCancel(order)) return notCancellable(order);

    const reason = req.body?.reason;
    if (!CANCEL_REASONS.includes(reason)) {
      return res.status(400).json({
        success: false,
        message: "Please choose a reason for cancelling.",
      });
    }
    const note =
      reason === "Other"
        ? String(req.body?.note || "")
            .trim()
            .slice(0, MAX_CANCEL_NOTE_LENGTH)
        : "";

    // stock আর (card হলে) টাকা ফেরত: helpers/close-order.js
    const result = await closeOrder({
      order,
      allowedFrom: CUSTOMER_CANCELLABLE_STATUSES,
      status: "Cancelled",
      extra: {
        cancelledBy: "customer",
        cancelReason: reason,
        ...(note ? { cancelNote: note } : {}),
      },
    });
    if (result.error === "conflict")
      return notCancellable(await Order.findById(order._id));
    if (result.error === "refund") {
      return res.status(502).json({
        success: false,
        message:
          "We couldn't refund your payment right now, so the order was not cancelled. Please try again in a few minutes.",
      });
    }
    const cancelled = result.order;

    res.status(200).json({
      success: true,
      message: "Your order has been cancelled",
      data: cancelled,
    });
  } catch (error) {
    console.log(error);
    res.status(500).json({
      success: false,
      message: "Something went wrong. Please try again.",
    });
  }
};

module.exports = {
  cancelOrder,
  validatePromo,
  getPromoStatus,
  createOrder,
  capturePayment,
  getAllOrdersByUserId,
  getOrderDetails,
};
