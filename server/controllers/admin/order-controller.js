const mongoose = require("mongoose");
const Order = require("../../models/Order");
const { VISIBLE_ORDER_FILTER } = require("../../helpers/stripe-orders");
const { CLOSED_STATUSES, closeOrder } = require("../../helpers/close-order");
const { escapeRegex } = require("../../helpers/search");

// অর্ডারের ধাপ, ক্রমানুসারে (ক্রেতার রসিদের ধাপের সাথে মেলানো)
const PROGRESS_STEPS = ["Pending", "In Process", "In Shipping", "Delivered"];

// admin যে অবস্থাগুলো বসাতে পারে
const ADMIN_STATUSES = [
  "Pending",
  "In Process",
  "In Shipping",
  "Delivered",
  "Rejected",
];

// তালিকার tab: "Cancelled" মানে বাতিল আর Rejected দুটোই
const STATUS_TABS = ["Pending", "In Process", "In Shipping", "Delivered"];

const PAGE_SIZE = 20;
const NOTE_MAX = 1000;
const COURIER_MAX = 40;
const TRACKING_MAX = 60;

// বাংলাদেশ সবসময় UTC+6
const DHAKA_OFFSET = 6 * 60 * 60 * 1000;
const DAY = 24 * 60 * 60 * 1000;

const serverError = (res, error) => {
  console.log(error);
  res.status(500).json({
    success: false,
    message: "Something went wrong. Please try again.",
  });
};

const notFound = (res) =>
  res.status(404).json({ success: false, message: "Order not found" });

// "2026-12-24" → ঢাকার সেই দিনের শুরু (UTC সময় হিসেবে); ভুল হলে null
const dhakaDay = (value) => {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(String(value || ""))) return null;
  const time = Date.parse(`${value}T00:00:00Z`);
  return Number.isNaN(time) ? null : new Date(time - DHAKA_OFFSET);
};

/**
 * তালিকা/CSV-এর filter: তারিখ, খোঁজা (অর্ডার নম্বর, নাম, ফোন) আর promo code।
 * অবস্থা (status) আলাদা, যাতে প্রতিটা tab-এর সংখ্যা একই filter-এ গোনা যায়
 */
const buildBaseFilter = ({ from, to, q, promo }) => {
  const and = [VISIBLE_ORDER_FILTER];

  // Promo Codes page-এর "View orders": শুধু এই code লাগানো অর্ডার
  const promoCode = String(promo || "")
    .trim()
    .toUpperCase()
    .slice(0, 20);
  if (promoCode) and.push({ promoCode });

  const start = dhakaDay(from);
  const end = dhakaDay(to);
  if (start || end) {
    and.push({
      orderDate: {
        ...(start ? { $gte: start } : {}),
        // শেষ দিনটাও পুরো ধরা হয়
        ...(end ? { $lt: new Date(end.getTime() + DAY) } : {}),
      },
    });
  }

  const text = String(q || "")
    .trim()
    .slice(0, 60);
  if (text) {
    const pattern = escapeRegex(text.replace(/^#/, ""));
    const digits = text.replace(/\D/g, "");
    const or = [
      { "addressInfo.name": { $regex: pattern, $options: "i" } },
      { fullName: { $regex: pattern, $options: "i" } },
      // অর্ডার নম্বরের যেকোনো অংশ (তালিকায় শেষ ৮ অক্ষর দেখায়)
      {
        $expr: {
          $regexMatch: {
            input: { $toString: "$_id" },
            regex: pattern,
            options: "i",
          },
        },
      },
    ];
    if (digits.length >= 3) {
      or.push({ "addressInfo.phone": { $regex: escapeRegex(digits) } });
    }
    and.push({ $or: or });
  }
  return { $and: and };
};

const statusFilter = (status) =>
  status === "Cancelled"
    ? { orderStatus: { $in: CLOSED_STATUSES } }
    : STATUS_TABS.includes(status)
      ? { orderStatus: status }
      : {};

// tab-এর সংখ্যা: All, প্রতিটা ধাপ, আর বাতিল/Rejected একসাথে
const countByStatus = async (baseFilter) => {
  const rows = await Order.aggregate([
    { $match: baseFilter },
    { $group: { _id: "$orderStatus", count: { $sum: 1 } } },
  ]);
  const counts = { all: 0, Cancelled: 0 };
  STATUS_TABS.forEach((status) => {
    counts[status] = 0;
  });
  rows.forEach(({ _id, count }) => {
    counts.all += count;
    if (CLOSED_STATUSES.includes(_id)) counts.Cancelled += count;
    else if (_id in counts) counts[_id] += count;
  });
  return counts;
};

// তালিকার সারিতে যা লাগে (পুরো অর্ডার না)
const LIST_FIELDS =
  "fullName addressInfo.name addressInfo.phone addressInfo.city orderStatus paymentMethod paymentStatus totalAmount orderDate courierName trackingNumber cartItems.quantity";

const getAllOrdersOfAllUsers = async (req, res) => {
  try {
    const baseFilter = buildBaseFilter(req.query);
    const filter = { $and: [baseFilter, statusFilter(req.query.status)] };
    const page = Math.max(1, Number.parseInt(req.query.page, 10) || 1);

    const [orders, total, counts] = await Promise.all([
      Order.find(filter)
        .sort({ orderDate: -1 })
        .skip((page - 1) * PAGE_SIZE)
        .limit(PAGE_SIZE)
        .select(LIST_FIELDS)
        .lean(),
      Order.countDocuments(filter),
      countByStatus(baseFilter),
    ]);

    res.status(200).json({
      success: true,
      data: orders,
      page,
      pageSize: PAGE_SIZE,
      total,
      pages: Math.max(1, Math.ceil(total / PAGE_SIZE)),
      counts,
    });
  } catch (error) {
    serverError(res, error);
  }
};

const findOrder = async (id, withNote = false) => {
  if (!mongoose.isValidObjectId(id)) return null;
  const query = Order.findById(id);
  return withNote ? query.select("+adminNote") : query;
};

const getOrderDetailsForAdmin = async (req, res) => {
  try {
    const order = await findOrder(req.params.id, true);
    if (!order) return notFound(res);
    res.status(200).json({ success: true, data: order });
  } catch (error) {
    serverError(res, error);
  }
};

/**
 * এই customer-এর আগের অর্ডার: একই account বা একই ফোন নম্বর থেকে।
 * COD-এ ভুয়া বা বারবার ফেরত দেওয়া অর্ডার আগেই চেনার জন্য
 */
const getCustomerHistory = async (req, res) => {
  try {
    const order = await findOrder(req.params.id);
    if (!order) return notFound(res);

    const or = [];
    if (order.userId) or.push({ userId: order.userId });
    const digits = String(order.addressInfo?.phone || "").replace(/\D/g, "");
    // শেষ ১০টা সংখ্যা মেলালে "+880…" আর "01…" দুই রকম লেখাই ধরে
    if (digits.length >= 10) {
      or.push({ "addressInfo.phone": { $regex: `${digits.slice(-10)}$` } });
    }

    const others = or.length
      ? await Order.find({
          ...VISIBLE_ORDER_FILTER,
          _id: { $ne: order._id },
          $or: or,
        })
          .sort({ orderDate: -1 })
          .select("orderStatus orderDate totalAmount paymentMethod cancelledBy")
          .lean()
      : [];

    const delivered = others.filter((o) => o.orderStatus === "Delivered");
    const closed = others.filter((o) =>
      CLOSED_STATUSES.includes(o.orderStatus),
    );
    res.status(200).json({
      success: true,
      data: {
        total: others.length,
        delivered: delivered.length,
        cancelled: closed.filter((o) => o.orderStatus === "Cancelled").length,
        rejected: closed.filter((o) => o.orderStatus === "Rejected").length,
        active: others.length - delivered.length - closed.length,
        deliveredAmount: delivered.reduce(
          (sum, o) => sum + (o.totalAmount || 0),
          0,
        ),
        orders: others.slice(0, 5),
      },
    });
  } catch (error) {
    serverError(res, error);
  }
};

// courier-এর নাম আর tracking নম্বর (না পাঠালে data থাকে না)
const readCourier = (body = {}) => {
  if (body.courierName === undefined && body.trackingNumber === undefined) {
    return {};
  }
  const courierName = String(body.courierName ?? "")
    .replace(/\s+/g, " ")
    .trim();
  const trackingNumber = String(body.trackingNumber ?? "")
    .replace(/\s+/g, "")
    .trim();
  if (courierName.length > COURIER_MAX) {
    return {
      field: "courierName",
      error: `Courier name can be at most ${COURIER_MAX} characters.`,
    };
  }
  if (trackingNumber.length > TRACKING_MAX) {
    return {
      field: "trackingNumber",
      error: `Tracking number can be at most ${TRACKING_MAX} characters.`,
    };
  }
  return { data: { courierName, trackingNumber } };
};

const courierError = (res, courier) =>
  res
    .status(400)
    .json({ success: false, field: courier.field, message: courier.error });

const updateOrderStatus = async (req, res) => {
  try {
    const { id } = req.params;
    const { orderStatus } = req.body;

    const order = await findOrder(id);
    if (!order) return notFound(res);

    if (!ADMIN_STATUSES.includes(orderStatus)) {
      return res
        .status(400)
        .json({ success: false, message: "Invalid order status" });
    }

    // বন্ধ অর্ডার (বাতিল বা Rejected: stock আর টাকা ফেরত হয়ে গেছে) আর বদলানো যায় না
    if (CLOSED_STATUSES.includes(order.orderStatus)) {
      return res.status(400).json({
        success: false,
        message: `This order was ${order.orderStatus.toLowerCase()} and can't be changed`,
      });
    }

    if (orderStatus === "Rejected") {
      // Reject: stock ফেরত, card-এ টাকা দেওয়া থাকলে refund (helpers/close-order.js)
      const result = await closeOrder({
        order,
        allowedFrom: ADMIN_STATUSES.filter((s) => s !== "Rejected"),
        status: "Rejected",
      });
      if (result.error === "conflict") {
        return res.status(409).json({
          success: false,
          message: "This order was changed in the meantime. Please refresh.",
        });
      }
      if (result.error === "refund") {
        return res.status(502).json({
          success: false,
          message:
            "Couldn't refund the card payment, so the order was not rejected. Please try again.",
        });
      }
      return res.status(200).json({
        success: true,
        message:
          result.order.paymentStatus === "Refunded"
            ? "Order rejected. Items returned to stock and the payment refunded."
            : "Order rejected. Items returned to stock.",
      });
    }

    // ship করার সময় courier-এর তথ্যও একসাথে আসতে পারে
    const courier = readCourier(req.body);
    if (courier.error) return courierError(res, courier);

    const changing = order.orderStatus !== orderStatus;
    // একই অবস্থা আবার বসালে ইতিহাসে নতুন লাইন যোগ হয় না
    // (এর মধ্যে অন্য কেউ বন্ধ করে দিলে বদলায় না)
    if (changing || courier.data) {
      const now = new Date();
      const set = { ...(courier.data || {}) };
      const update = { $set: set };
      if (changing) {
        // কয়েক ধাপ একসাথে এগোলে (যেমন Pending থেকে সোজা Delivered) মাঝের ধাপগুলোও একই সময়ে
        // ইতিহাসে যায়, যাতে ক্রেতার রসিদে প্রতিটা ধাপের নিচে তারিখ থাকে
        const from = PROGRESS_STEPS.indexOf(order.orderStatus);
        const to = PROGRESS_STEPS.indexOf(orderStatus);
        const steps =
          from >= 0 && to > from + 1
            ? PROGRESS_STEPS.slice(from + 1, to + 1)
            : [orderStatus];
        Object.assign(set, { orderStatus, orderUpdateDate: now });
        update.$push = {
          statusHistory: {
            $each: steps.map((status) => ({ status, date: now })),
          },
        };
        // ভুল করে Delivered দেওয়া COD অর্ডার পিছিয়ে নিলে টাকাও আর পাওয়া ধরা হয় না
        if (
          order.orderStatus === "Delivered" &&
          order.paymentMethod === "COD" &&
          order.paymentStatus === "Paid"
        ) {
          set.paymentStatus = "Pending";
          update.$unset = { paidAt: "" };
        }
        // COD: পৌঁছে দিলে টাকা হাতে এসেছে
        if (
          orderStatus === "Delivered" &&
          order.paymentMethod === "COD" &&
          order.paymentStatus !== "Paid"
        ) {
          Object.assign(set, { paymentStatus: "Paid", paidAt: now });
        }
      }
      await Order.updateOne(
        { _id: id, orderStatus: { $nin: CLOSED_STATUSES } },
        update,
      );
    }

    const codDelivered =
      changing &&
      orderStatus === "Delivered" &&
      order.paymentMethod === "COD" &&
      order.paymentStatus !== "Paid";
    res.status(200).json({
      success: true,
      message: codDelivered
        ? "Order delivered. Cash payment marked as received."
        : "Order status updated.",
    });
  } catch (error) {
    serverError(res, error);
  }
};

// courier-এর তথ্য আলাদা করে বদলানো (ship করার পরে নম্বর পেলে)
const updateCourier = async (req, res) => {
  try {
    const order = await findOrder(req.params.id);
    if (!order) return notFound(res);
    const courier = readCourier(req.body);
    if (courier.error) return courierError(res, courier);
    if (!courier.data) {
      return res
        .status(400)
        .json({ success: false, message: "Nothing to save." });
    }
    await Order.updateOne({ _id: order._id }, { $set: courier.data });
    res.status(200).json({
      success: true,
      message: "Courier details saved",
      data: courier.data,
    });
  } catch (error) {
    serverError(res, error);
  }
};

// শুধু admin-এর নোট (ক্রেতা দেখে না)
const updateAdminNote = async (req, res) => {
  try {
    const order = await findOrder(req.params.id);
    if (!order) return notFound(res);
    const note = String(req.body?.adminNote ?? "").trim();
    if (note.length > NOTE_MAX) {
      return res.status(400).json({
        success: false,
        message: `Note can be at most ${NOTE_MAX} characters.`,
      });
    }
    await Order.updateOne({ _id: order._id }, { $set: { adminNote: note } });
    res.status(200).json({
      success: true,
      message: "Note saved",
      data: { adminNote: note },
    });
  } catch (error) {
    serverError(res, error);
  }
};

// CSV-এ একটা ঘর: কমা, উদ্ধৃতি বা নতুন লাইন থাকলে উদ্ধৃতির ভেতরে।
// "=" "+" "-" "@" দিয়ে শুরু হলে সামনে ' দেয়, যাতে Excel সেটাকে formula ভেবে না চালায়
const csvCell = (value) => {
  let text = value === undefined || value === null ? "" : String(value);
  if (/^[=+\-@\t\r]/.test(text)) text = `'${text}`;
  return /[",\r\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
};

// "2026-12-24 15:45" (ঢাকার সময়)
const dhakaDateTime = (value) =>
  value
    ? new Date(new Date(value).getTime() + DHAKA_OFFSET)
        .toISOString()
        .slice(0, 16)
        .replace("T", " ")
    : "";

const EXPORT_LIMIT = 5000;

const exportOrders = async (req, res) => {
  try {
    const filter = {
      $and: [buildBaseFilter(req.query), statusFilter(req.query.status)],
    };
    const orders = await Order.find(filter)
      .sort({ orderDate: -1 })
      .limit(EXPORT_LIMIT)
      .lean();

    const header = [
      "Order ID",
      "Date (Dhaka)",
      "Status",
      "Customer",
      "Phone",
      "Address",
      "City",
      "Postal Code",
      "Items",
      "Quantity",
      "Subtotal",
      "Delivery",
      "Promo Code",
      "Discount",
      "Total",
      "Payment Method",
      "Payment Status",
      "Courier",
      "Tracking Number",
      "Delivery Note",
    ];
    const rows = orders.map((order) => {
      const items = order.cartItems || [];
      const subtotal = items.reduce(
        (sum, item) => sum + (Number(item.price) || 0) * (item.quantity || 0),
        0,
      );
      return [
        order._id,
        dhakaDateTime(order.orderDate),
        order.orderStatus,
        order.addressInfo?.name || order.fullName,
        order.addressInfo?.phone,
        order.addressInfo?.address,
        order.addressInfo?.city,
        order.addressInfo?.postalCode,
        items.map((item) => `${item.title} x${item.quantity}`).join("; "),
        items.reduce((sum, item) => sum + (item.quantity || 0), 0),
        subtotal,
        order.shippingCost ?? "",
        order.promoCode || "",
        order.promoDiscount || 0,
        order.totalAmount,
        order.paymentMethod,
        order.paymentStatus,
        order.courierName || "",
        order.trackingNumber || "",
        order.orderNote || "",
      ];
    });

    // শুরুর BOM থাকলে Excel বাংলা/বিশেষ অক্ষর ঠিকমতো দেখায়
    const csv =
      "\uFEFF" +
      [header, ...rows].map((row) => row.map(csvCell).join(",")).join("\r\n");
    const stamp = dhakaDateTime(Date.now()).slice(0, 10);
    res.setHeader("Content-Type", "text/csv; charset=utf-8");
    res.setHeader(
      "Content-Disposition",
      `attachment; filename="orders-${stamp}.csv"`,
    );
    res.status(200).send(csv);
  } catch (error) {
    serverError(res, error);
  }
};

module.exports = {
  getAllOrdersOfAllUsers,
  getOrderDetailsForAdmin,
  getCustomerHistory,
  updateOrderStatus,
  updateCourier,
  updateAdminNote,
  exportOrders,
};
