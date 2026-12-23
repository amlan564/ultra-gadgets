const User = require("../../models/User");
const Order = require("../../models/Order");
const Product = require("../../models/Product");
const { VISIBLE_ORDER_FILTER } = require("../../helpers/stripe-orders");

const TIME_ZONE = "Asia/Dhaka";
// বাংলাদেশ সবসময় UTC+6 (daylight saving নেই)
const DHAKA_OFFSET = 6 * 60 * 60 * 1000;
const DAY = 24 * 60 * 60 * 1000;
const CHART_DAYS = 30;
// এর সমান বা কম stock থাকলে "কমে আসছে"
const LOW_STOCK_LIMIT = 5;
const CLOSED = ["Cancelled", "Rejected"];

// আসল বিক্রি: টাকা না দেওয়া card অর্ডার আর বাতিল/Rejected অর্ডার বাদ
const SOLD_FILTER = { ...VISIBLE_ORDER_FILTER, orderStatus: { $nin: CLOSED } };

// ঢাকার দিনের শুরু (UTC সময় হিসেবে)
const startOfDhakaDay = (time) =>
  new Date(Math.floor((time + DHAKA_OFFSET) / DAY) * DAY - DHAKA_OFFSET);

// ঢাকার মাসের শুরু; monthsBack = 1 মানে আগের মাস
const startOfDhakaMonth = (time, monthsBack = 0) => {
  const local = new Date(time + DHAKA_OFFSET);
  return new Date(
    Date.UTC(local.getUTCFullYear(), local.getUTCMonth() - monthsBack, 1) -
      DHAKA_OFFSET,
  );
};

const between = (from, to) => ({
  $match: { orderDate: { $gte: from, $lt: to } },
});
const sumGroup = {
  $group: { _id: null, revenue: { $sum: "$totalAmount" }, orders: { $sum: 1 } },
};
const readSum = (rows) => ({
  revenue: rows?.[0]?.revenue || 0,
  orders: rows?.[0]?.orders || 0,
});

// সবচেয়ে বেশি বিক্রি (কয়টা আর কত টাকার); from না দিলে সব সময়ের
const topSellingPipeline = (from) => [
  ...(from ? [{ $match: { orderDate: { $gte: from } } }] : []),
  { $unwind: "$cartItems" },
  {
    $group: {
      _id: "$cartItems.productId",
      totalQuantity: { $sum: "$cartItems.quantity" },
      revenue: {
        $sum: {
          $multiply: [
            {
              $convert: {
                input: "$cartItems.price",
                to: "double",
                onError: 0,
                onNull: 0,
              },
            },
            "$cartItems.quantity",
          ],
        },
      },
      productTitle: { $first: "$cartItems.title" },
      productImage: { $first: "$cartItems.image" },
    },
  },
  { $sort: { totalQuantity: -1, revenue: -1 } },
  { $limit: 5 },
];

const stockProject = { title: 1, totalStock: 1, image: { $first: "$images" } };

const dashboardData = async (req, res) => {
  try {
    const now = Date.now();
    const today = startOfDhakaDay(now);
    const tomorrow = new Date(today.getTime() + DAY);
    const yesterday = new Date(today.getTime() - DAY);
    const weekStart = new Date(today.getTime() - 6 * DAY);
    const prevWeekStart = new Date(weekStart.getTime() - 7 * DAY);
    const monthStart = startOfDhakaMonth(now);
    const prevMonthStart = startOfDhakaMonth(now, 1);
    // আগের মাসের একই দিন পর্যন্ত (যেমন এ মাসের ১-২৪ বনাম আগের মাসের ১-২৪), যাতে তুলনা ন্যায্য হয়
    const prevMonthSameDay = new Date(
      Math.min(
        prevMonthStart.getTime() + (tomorrow.getTime() - monthStart.getTime()),
        monthStart.getTime(),
      ),
    );
    const chartStart = new Date(today.getTime() - (CHART_DAYS - 1) * DAY);

    const [
      [sales],
      statusRows,
      paymentRows,
      recentOrders,
      [stock],
      [customers],
      [top],
      totalProducts,
    ] = await Promise.all([
      Order.aggregate([
        { $match: SOLD_FILTER },
        {
          $facet: {
            today: [between(today, tomorrow), sumGroup],
            yesterday: [between(yesterday, today), sumGroup],
            week: [between(weekStart, tomorrow), sumGroup],
            prevWeek: [between(prevWeekStart, weekStart), sumGroup],
            month: [between(monthStart, tomorrow), sumGroup],
            prevMonth: [between(prevMonthStart, prevMonthSameDay), sumGroup],
            allTime: [sumGroup],
            daily: [
              { $match: { orderDate: { $gte: chartStart } } },
              {
                $group: {
                  _id: {
                    $dateToString: {
                      format: "%Y-%m-%d",
                      date: "$orderDate",
                      timezone: TIME_ZONE,
                    },
                  },
                  revenue: { $sum: "$totalAmount" },
                  orders: { $sum: 1 },
                },
              },
            ],
          },
        },
      ]),
      // প্রতিটা অবস্থায় কয়টা অর্ডার
      Order.aggregate([
        { $match: VISIBLE_ORDER_FILTER },
        { $group: { _id: "$orderStatus", count: { $sum: 1 } } },
      ]),
      // COD বনাম card: মোট, বাতিল, আর আসল বিক্রির টাকা
      Order.aggregate([
        { $match: VISIBLE_ORDER_FILTER },
        {
          $group: {
            _id: "$paymentMethod",
            orders: { $sum: 1 },
            cancelled: {
              $sum: { $cond: [{ $in: ["$orderStatus", CLOSED] }, 1, 0] },
            },
            revenue: {
              $sum: {
                $cond: [{ $in: ["$orderStatus", CLOSED] }, 0, "$totalAmount"],
              },
            },
          },
        },
      ]),
      Order.find(VISIBLE_ORDER_FILTER)
        .sort({ orderDate: -1 })
        .limit(6)
        .select(
          "fullName addressInfo.name totalAmount orderStatus orderDate paymentMethod cartItems.quantity",
        )
        .lean(),
      Product.aggregate([
        {
          $facet: {
            out: [
              { $match: { totalStock: { $lte: 0 } } },
              { $sort: { title: 1 } },
              { $limit: 8 },
              { $project: stockProject },
            ],
            low: [
              { $match: { totalStock: { $gt: 0, $lte: LOW_STOCK_LIMIT } } },
              { $sort: { totalStock: 1, title: 1 } },
              { $limit: 8 },
              { $project: stockProject },
            ],
            counts: [
              {
                $group: {
                  _id: null,
                  out: {
                    $sum: { $cond: [{ $lte: ["$totalStock", 0] }, 1, 0] },
                  },
                  low: {
                    $sum: {
                      $cond: [
                        {
                          $and: [
                            { $gt: ["$totalStock", 0] },
                            { $lte: ["$totalStock", LOW_STOCK_LIMIT] },
                          ],
                        },
                        1,
                        0,
                      ],
                    },
                  },
                },
              },
            ],
          },
        },
      ]),
      // নতুন customer: user-এর _id-তেই account খোলার সময় লেখা থাকে
      User.aggregate([
        { $match: { role: "user" } },
        { $project: { joined: { $toDate: "$_id" } } },
        {
          $group: {
            _id: null,
            total: { $sum: 1 },
            thisMonth: {
              $sum: { $cond: [{ $gte: ["$joined", monthStart] }, 1, 0] },
            },
            lastMonth: {
              $sum: {
                $cond: [
                  {
                    $and: [
                      { $gte: ["$joined", prevMonthStart] },
                      { $lt: ["$joined", monthStart] },
                    ],
                  },
                  1,
                  0,
                ],
              },
            },
          },
        },
      ]),
      Order.aggregate([
        { $match: SOLD_FILTER },
        {
          $facet: {
            week: topSellingPipeline(weekStart),
            month: topSellingPipeline(new Date(today.getTime() - 29 * DAY)),
            all: topSellingPipeline(null),
          },
        },
      ]),
      Product.countDocuments(),
    ]);

    // ৩০ দিনের প্রতিটা দিন (বিক্রি না থাকলেও 0 দিয়ে)
    const dailyMap = Object.fromEntries(sales.daily.map((d) => [d._id, d]));
    const daily = Array.from({ length: CHART_DAYS }, (_, i) => {
      const key = new Date(chartStart.getTime() + i * DAY + DHAKA_OFFSET)
        .toISOString()
        .slice(0, 10);
      return {
        date: key,
        revenue: dailyMap[key]?.revenue || 0,
        orders: dailyMap[key]?.orders || 0,
      };
    });

    const statusCounts = Object.fromEntries(
      statusRows.map((row) => [row._id || "Unknown", row.count]),
    );
    const totalOrders = statusRows.reduce((sum, row) => sum + row.count, 0);

    // top selling-এ এখনকার নাম/ছবি (product মুছে গেলে অর্ডারের সময়েরটা)
    const topIds = [
      ...new Set(
        [...top.week, ...top.month, ...top.all]
          .map((row) => String(row._id))
          .filter((id) => /^[a-f0-9]{24}$/i.test(id)),
      ),
    ];
    const products = await Product.find({ _id: { $in: topIds } })
      .select("title images")
      .lean();
    const productMap = Object.fromEntries(
      products.map((p) => [String(p._id), p]),
    );
    const shapeTop = (rows) =>
      rows.map((row) => {
        const product = productMap[String(row._id)];
        return {
          productId: row._id,
          productName: product?.title || row.productTitle,
          productImage: product?.images?.[0] || row.productImage,
          totalQuantity: row.totalQuantity,
          revenue: Math.round(row.revenue),
          exists: !!product,
        };
      });

    res.status(200).json({
      success: true,
      sales: {
        today: readSum(sales.today),
        yesterday: readSum(sales.yesterday),
        week: readSum(sales.week),
        prevWeek: readSum(sales.prevWeek),
        month: readSum(sales.month),
        prevMonth: readSum(sales.prevMonth),
        allTime: readSum(sales.allTime),
      },
      daily,
      statusCounts,
      totalOrders,
      payments: paymentRows.map((row) => ({
        method: row._id || "Unknown",
        orders: row.orders,
        cancelled: row.cancelled,
        revenue: row.revenue,
      })),
      recentOrders: recentOrders.map((order) => ({
        _id: order._id,
        customer: order.addressInfo?.name || order.fullName || "Customer",
        totalAmount: order.totalAmount,
        orderStatus: order.orderStatus,
        orderDate: order.orderDate,
        paymentMethod: order.paymentMethod,
        items: (order.cartItems || []).reduce(
          (sum, item) => sum + (item.quantity || 0),
          0,
        ),
      })),
      stock: {
        lowLimit: LOW_STOCK_LIMIT,
        outCount: stock.counts[0]?.out || 0,
        lowCount: stock.counts[0]?.low || 0,
        out: stock.out,
        low: stock.low,
      },
      customers: {
        total: customers?.total || 0,
        thisMonth: customers?.thisMonth || 0,
        lastMonth: customers?.lastMonth || 0,
      },
      totalProducts,
      topSelling: {
        week: shapeTop(top.week),
        month: shapeTop(top.month),
        all: shapeTop(top.all),
      },
    });
  } catch (error) {
    console.log(error);
    res.status(500).json({
      success: false,
      message: "Something went wrong. Please try again.",
    });
  }
};

module.exports = { dashboardData };
