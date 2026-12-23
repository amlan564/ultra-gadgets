import { DashboardSkeleton } from "@/components/admin-view/skeletons";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { authHeaders } from "@/lib/auth-headers";
import { getOrderStatusStyle } from "@/lib/order-status";
import { formatPrice } from "@/lib/product";
import usePageTitle from "@/hooks/use-page-title";
import axios from "axios";
import {
  AlertTriangle,
  ArrowDownRight,
  ArrowUpRight,
  ChevronRight,
  ClipboardCheck,
  PackageX,
  RefreshCw,
  Truck,
  PackageCheck,
} from "lucide-react";
import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";

const TIME_ZONE = "Asia/Dhaka";
const BRAND = "#00684a";

const tk = (value) => `Tk ${formatPrice(value)}`;

// "24 Dec" / "24 Dec 2026"
const formatDay = (value, withYear = false) =>
  new Date(value).toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
    ...(withYear ? { year: "numeric" } : {}),
    timeZone: TIME_ZONE,
  });

// chart-এর "2026-12-24" (ঢাকার দিন) → "Thu, 24 Dec"
const formatChartDay = (key) =>
  new Date(`${key}T00:00:00Z`).toLocaleDateString("en-GB", {
    weekday: "short",
    day: "numeric",
    month: "short",
    timeZone: "UTC",
  });

const PAYMENT_LABELS = { COD: "Cash on Delivery", Stripe: "Card (Stripe)" };

// আগের সময়ের তুলনায় কত % বাড়ল/কমল
const Change = ({ now, before, label }) => {
  if (!before) {
    return <p className="mt-1 text-xs text-gray-500">No sales {label}</p>;
  }
  const percent = Math.round(((now - before) / before) * 100);
  const up = percent >= 0;
  const Icon = up ? ArrowUpRight : ArrowDownRight;
  return (
    <p className="mt-1 flex items-center gap-1 text-xs text-gray-500">
      <span
        className={`inline-flex items-center gap-0.5 rounded px-1 py-0.5 font-semibold ${
          up ? "bg-[#e6f4ef] text-[#00684a]" : "bg-red-50 text-red-700"
        }`}
      >
        <Icon className="size-3" />
        {Math.abs(percent)}%
      </span>
      vs {label}
    </p>
  );
};

const SalesTile = ({ title, value, orders, children }) => (
  <Card className="border border-gray-200 shadow-sm gap-0 py-3 sm:py-4">
    <CardContent className="px-3 sm:px-4">
      <p className="text-xs sm:text-sm font-medium text-gray-500">{title}</p>
      <p className="mt-1 sm:mt-2 text-lg sm:text-2xl font-bold tracking-tight tabular-nums">
        {value}
      </p>
      {orders !== undefined && (
        <p className="text-xs text-gray-500">
          {orders} {orders === 1 ? "order" : "orders"}
        </p>
      )}
      {children}
    </CardContent>
  </Card>
);

const Section = ({ title, action, children, className = "" }) => (
  <Card className={`border border-gray-200 shadow-sm gap-4 ${className}`}>
    <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-2">
      <CardTitle className="text-base">{title}</CardTitle>
      {action}
    </CardHeader>
    <CardContent>{children}</CardContent>
  </Card>
);

const ViewAll = ({ to, children = "View all" }) => (
  <Link
    to={to}
    className="inline-flex items-center gap-0.5 text-sm font-medium text-[#00684a] hover:underline"
  >
    {children}
    <ChevronRight className="size-4" />
  </Link>
);

// ছোট বোতামের দল (7 days / 30 days …)
const RangeToggle = ({ options, value, onChange, label }) => (
  <div
    role="group"
    aria-label={label}
    className="inline-flex rounded-md border border-gray-200 p-0.5"
  >
    {options.map((option) => (
      <button
        key={option.value}
        type="button"
        aria-pressed={value === option.value}
        onClick={() => onChange(option.value)}
        className={`whitespace-nowrap rounded px-2.5 py-1 text-xs font-medium cursor-pointer transition-colors ${
          value === option.value
            ? "bg-[#00684a] text-white"
            : "text-gray-600 hover:bg-gray-100"
        }`}
      >
        {option.label}
      </button>
    ))}
  </div>
);

// প্রতিদিনের বিক্রির bar chart (একটাই রং, bar-এ mouse রাখলে বিস্তারিত)
const SalesChart = ({ days }) => {
  const [hover, setHover] = useState(null);
  const max = Math.max(...days.map((d) => d.revenue), 0);
  // উপরের সীমা গোল সংখ্যায় (যেমন 58,620 → 60,000)
  const step = max ? 10 ** Math.floor(Math.log10(max)) : 1;
  const top = max ? Math.ceil(max / step) * step : 1000;
  const total = days.reduce((sum, d) => sum + d.revenue, 0);
  const orders = days.reduce((sum, d) => sum + d.orders, 0);
  const labelEvery = days.length > 10 ? 5 : 1;
  // ধারের লেবেল/tooltip chart-এর বাইরে না যায়
  const edgeShift = (index) => {
    const position = (index + 0.5) / days.length;
    if (position < 0.12) return "";
    if (position > 0.88) return "-translate-x-full";
    return "-translate-x-1/2";
  };
  const active = hover !== null ? days[hover] : null;

  return (
    <div>
      <p className="text-2xl font-bold tracking-tight">{tk(total)}</p>
      <p className="text-xs text-gray-500">
        {orders} {orders === 1 ? "order" : "orders"} in the last {days.length}{" "}
        days
      </p>

      <div className="relative mt-4 flex gap-2">
        {/* y-axis */}
        <div className="flex h-48 flex-col justify-between text-right text-[11px] text-gray-400 tabular-nums">
          <span>{formatPrice(top)}</span>
          <span>{formatPrice(top / 2)}</span>
          <span>0</span>
        </div>
        <div className="relative flex-1">
          {/* হালকা grid লাইন */}
          <div className="pointer-events-none absolute inset-x-0 top-0 h-48 flex flex-col justify-between">
            <div className="border-t border-dashed border-gray-200" />
            <div className="border-t border-dashed border-gray-200" />
            <div className="border-t border-gray-300" />
          </div>
          <div
            className="relative flex h-48 items-end gap-[2px]"
            onMouseLeave={() => setHover(null)}
          >
            {days.map((day, index) => (
              <button
                key={day.date}
                type="button"
                aria-label={`${formatChartDay(day.date)}: ${tk(day.revenue)}, ${day.orders} orders`}
                onMouseEnter={() => setHover(index)}
                onFocus={() => setHover(index)}
                onBlur={() => setHover(null)}
                className="group relative flex h-full flex-1 items-end outline-none cursor-default"
              >
                <span
                  className={`w-full rounded-t-[4px] transition-opacity ${
                    hover !== null && hover !== index ? "opacity-50" : ""
                  }`}
                  style={{
                    height: day.revenue
                      ? `${Math.max((day.revenue / top) * 100, 2)}%`
                      : 0,
                    backgroundColor: BRAND,
                  }}
                />
              </button>
            ))}
          </div>
          {/* tooltip */}
          {active && (
            <div
              className={`pointer-events-none absolute -top-2 z-10 -translate-y-full whitespace-nowrap rounded-md bg-gray-900 px-2.5 py-1.5 text-xs text-white shadow-lg ${edgeShift(hover)}`}
              style={{ left: `${((hover + 0.5) / days.length) * 100}%` }}
            >
              <p className="font-medium">{formatChartDay(active.date)}</p>
              <p className="tabular-nums">
                {tk(active.revenue)} · {active.orders}{" "}
                {active.orders === 1 ? "order" : "orders"}
              </p>
            </div>
          )}
          {/* x-axis তারিখ */}
          {/* x-axis তারিখ: ছোট পর্দায় অর্ধেক লেবেল, যাতে গায়ে গায়ে না লাগে */}
          <div className="relative mt-1.5 h-4 text-[11px] text-gray-400">
            {days.map((day, index) => {
              const fromEnd = days.length - 1 - index;
              if (fromEnd % labelEvery !== 0) return null;
              const minor = fromEnd % (labelEvery * 2) !== 0;
              return (
                <span
                  key={day.date}
                  className={`absolute top-0 whitespace-nowrap ${edgeShift(index)} ${minor ? "hidden sm:block" : ""}`}
                  style={{ left: `${((index + 0.5) / days.length) * 100}%` }}
                >
                  {formatDay(`${day.date}T00:00:00+06:00`)}
                </span>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
};

const ACTION_ROWS = [
  {
    status: "Pending",
    label: "To confirm",
    hint: "New orders waiting for you",
    icon: ClipboardCheck,
  },
  {
    status: "In Process",
    label: "To ship",
    hint: "Confirmed, not shipped yet",
    icon: PackageCheck,
  },
  {
    status: "In Shipping",
    label: "On the way",
    hint: "Shipped, not delivered yet",
    icon: Truck,
  },
];

const ordersLink = (params) =>
  `/admin/orders?${new URLSearchParams(params).toString()}`;

const AdminDashboard = () => {
  usePageTitle("Dashboard", { suffix: "UltraGadgets Admin" });
  const navigate = useNavigate();
  const [data, setData] = useState(null);
  const [failed, setFailed] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [chartRange, setChartRange] = useState(30);
  const [topRange, setTopRange] = useState("month");

  const load = async () => {
    setRefreshing(true);
    try {
      const response = await axios.get(
        `${import.meta.env.VITE_API_URL}/api/admin/dashboard/get`,
        { headers: authHeaders() },
      );
      if (response.data?.success) {
        setData(response.data);
        setFailed(false);
      }
    } catch {
      setFailed(true);
    } finally {
      setRefreshing(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  if (!data) {
    if (failed) {
      return (
        <div className="lg:ml-[260px] mt-[60px] py-20 text-center">
          <p className="text-gray-600">Could not load the dashboard.</p>
          <button
            type="button"
            onClick={load}
            className="mt-3 text-sm font-medium text-[#00684a] hover:underline cursor-pointer"
          >
            Try again
          </button>
        </div>
      );
    }
    return <DashboardSkeleton />;
  }

  const {
    sales,
    daily,
    statusCounts,
    totalOrders,
    payments,
    recentOrders,
    stock,
    customers,
    totalProducts,
    topSelling,
  } = data;

  const average = sales.month.orders
    ? sales.month.revenue / sales.month.orders
    : sales.allTime.orders
      ? sales.allTime.revenue / sales.allTime.orders
      : 0;
  const chartDays = daily.slice(-chartRange);
  const topList = topSelling[topRange] || [];
  const paymentTotal = payments.reduce((sum, p) => sum + p.orders, 0);
  const cancelledTotal = payments.reduce((sum, p) => sum + p.cancelled, 0);
  const stockItems = [
    ...stock.out.map((p) => ({ ...p, out: true })),
    ...stock.low,
  ];

  return (
    <div className="lg:ml-[260px] mt-[60px] flex flex-col gap-4">
      <div className="flex items-center justify-between gap-3">
        <h1 className="text-xl font-bold">Dashboard</h1>
        <button
          type="button"
          onClick={load}
          disabled={refreshing}
          className="inline-flex items-center gap-1.5 rounded-md border border-gray-200 bg-white px-3 py-1.5 text-sm text-gray-600 hover:bg-gray-50 cursor-pointer disabled:opacity-60"
        >
          <RefreshCw className={`size-4 ${refreshing ? "animate-spin" : ""}`} />
          Refresh
        </button>
      </div>

      {/* ১. বিক্রির টাকা */}
      <div className="grid grid-cols-2 xl:grid-cols-4 gap-3 sm:gap-4">
        <SalesTile
          title="Today"
          value={tk(sales.today.revenue)}
          orders={sales.today.orders}
        >
          <Change
            now={sales.today.revenue}
            before={sales.yesterday.revenue}
            label="yesterday"
          />
        </SalesTile>
        <SalesTile
          title="Last 7 days"
          value={tk(sales.week.revenue)}
          orders={sales.week.orders}
        >
          <Change
            now={sales.week.revenue}
            before={sales.prevWeek.revenue}
            label="previous 7 days"
          />
        </SalesTile>
        <SalesTile
          title="This month"
          value={tk(sales.month.revenue)}
          orders={sales.month.orders}
        >
          <Change
            now={sales.month.revenue}
            before={sales.prevMonth.revenue}
            label="same days last month"
          />
        </SalesTile>
        <SalesTile title="Average order value" value={tk(average)}>
          <p className="mt-1 text-xs text-gray-500">
            {sales.month.orders ? "This month" : "All time"} · cancelled orders
            not counted
          </p>
        </SalesTile>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-3 gap-4">
        {/* ২. বিক্রির chart */}
        <Section
          title="Sales"
          className="xl:col-span-2"
          action={
            <RangeToggle
              label="Chart range"
              value={chartRange}
              onChange={setChartRange}
              options={[
                { value: 7, label: "7 days" },
                { value: 30, label: "30 days" },
              ]}
            />
          }
        >
          <SalesChart days={chartDays} />
        </Section>

        {/* ৩. এখনই কাজ লাগবে */}
        <Section title="Needs your attention">
          <ul className="flex flex-col gap-2">
            {ACTION_ROWS.map(({ status, label, hint, icon }) => {
              const Icon = icon;
              const count = statusCounts[status] || 0;
              return (
                <li key={status}>
                  <Link
                    to={ordersLink({ status })}
                    className="flex items-center gap-3 rounded-lg border border-gray-100 p-3 hover:bg-gray-50"
                  >
                    <span
                      className={`grid size-9 shrink-0 place-items-center rounded-full ${
                        count
                          ? getOrderStatusStyle(status)
                          : "bg-gray-100 text-gray-400"
                      }`}
                    >
                      <Icon className="size-4" />
                    </span>
                    <span className="flex-1 min-w-0">
                      <span className="block text-sm font-medium">{label}</span>
                      <span className="block text-xs text-gray-500">
                        {hint}
                      </span>
                    </span>
                    <span className="text-xl font-bold tabular-nums">
                      {count}
                    </span>
                    <ChevronRight className="size-4 text-gray-400" />
                  </Link>
                </li>
              );
            })}
          </ul>
        </Section>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-3 gap-4">
        {/* ৫. সাম্প্রতিক অর্ডার */}
        <Section
          title="Recent orders"
          className="xl:col-span-2"
          action={<ViewAll to="/admin/orders" />}
        >
          {recentOrders.length === 0 ? (
            <p className="py-6 text-center text-sm text-gray-500">
              No orders yet.
            </p>
          ) : (
            <ul className="divide-y divide-gray-100">
              {recentOrders.map((order) => (
                <li key={order._id}>
                  <button
                    type="button"
                    onClick={() => navigate(ordersLink({ order: order._id }))}
                    className="w-full flex flex-wrap items-center gap-x-4 gap-y-1 py-2.5 text-left hover:bg-gray-50 rounded-md px-2 -mx-2 cursor-pointer"
                  >
                    <span className="flex-1 min-w-0 sm:min-w-40">
                      <span className="block text-sm font-medium">
                        {order.customer}
                      </span>
                      <span className="block text-xs text-gray-500">
                        #{order._id.slice(-8).toUpperCase()} ·{" "}
                        {formatDay(order.orderDate, true)} ·{" "}
                        {PAYMENT_LABELS[order.paymentMethod] ||
                          order.paymentMethod}
                      </span>
                    </span>
                    <span className="flex w-full sm:w-auto items-center justify-between sm:justify-end gap-3">
                      <span
                        className={`rounded-full px-2 py-0.5 text-xs font-medium ${getOrderStatusStyle(order.orderStatus)}`}
                      >
                        {order.orderStatus}
                      </span>
                      <span className="sm:w-24 text-right text-sm font-semibold tabular-nums">
                        {tk(order.totalAmount)}
                      </span>
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </Section>

        {/* ৪. stock-এর সতর্কতা */}
        <Section title="Stock alerts" action={<ViewAll to="/admin/products" />}>
          {stockItems.length === 0 ? (
            <p className="py-6 text-center text-sm text-gray-500">
              Every product has more than {stock.lowLimit} in stock.
            </p>
          ) : (
            <>
              <p className="mb-2 text-xs text-gray-500">
                {stock.outCount} out of stock · {stock.lowCount} running low (
                {stock.lowLimit} or fewer)
              </p>
              <ul className="flex flex-col gap-1">
                {stockItems.map((product) => (
                  <li key={product._id}>
                    <Link
                      to={`/admin/products?edit=${product._id}`}
                      className="flex items-center gap-3 rounded-md p-1.5 hover:bg-gray-50"
                    >
                      <img
                        src={product.image}
                        alt=""
                        className="size-10 shrink-0 rounded object-contain bg-gray-50"
                      />
                      <span className="flex-1 min-w-0 line-clamp-2 text-sm">
                        {product.title}
                      </span>
                      <span
                        className={`inline-flex shrink-0 items-center gap-1 rounded px-1.5 py-0.5 text-xs font-semibold ${
                          product.out
                            ? "bg-red-50 text-red-700"
                            : "bg-amber-50 text-amber-800"
                        }`}
                      >
                        {product.out ? (
                          <PackageX className="size-3" />
                        ) : (
                          <AlertTriangle className="size-3" />
                        )}
                        {product.out ? "Out" : `${product.totalStock} left`}
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            </>
          )}
        </Section>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-3 gap-4">
        {/* ৮. সবচেয়ে বেশি বিক্রি */}
        <Section
          title="Top selling products"
          className="xl:col-span-2"
          action={
            <RangeToggle
              label="Top selling range"
              value={topRange}
              onChange={setTopRange}
              options={[
                { value: "week", label: "7 days" },
                { value: "month", label: "30 days" },
                { value: "all", label: "All time" },
              ]}
            />
          }
        >
          {topList.length === 0 ? (
            <p className="py-6 text-center text-sm text-gray-500">
              No sales in this period.
            </p>
          ) : (
            <ol className="flex flex-col gap-1">
              {topList.map((product, index) => (
                <li
                  key={product.productId}
                  className="flex items-center gap-3 rounded-md p-1.5"
                >
                  <span className="w-5 text-center text-sm font-semibold text-gray-400">
                    {index + 1}
                  </span>
                  <img
                    src={product.productImage}
                    alt=""
                    className="size-11 shrink-0 rounded object-contain bg-gray-50"
                  />
                  <span className="flex-1 min-w-0">
                    <span className="line-clamp-2 text-sm font-medium">
                      {product.productName}
                    </span>
                    <span className="block text-xs text-gray-500">
                      {product.totalQuantity}{" "}
                      {product.totalQuantity === 1 ? "unit" : "units"} sold
                      {/* ছোট পর্দায় টাকা নামের নিচে */}
                      <span className="sm:hidden font-semibold text-gray-800">
                        {" "}
                        · {tk(product.revenue)}
                      </span>
                    </span>
                  </span>
                  <span className="hidden sm:block text-sm font-semibold tabular-nums">
                    {tk(product.revenue)}
                  </span>
                </li>
              ))}
            </ol>
          )}
        </Section>

        <div className="flex flex-col gap-4">
          {/* ৬. COD বনাম card */}
          <Section title="Payment methods">
            {paymentTotal === 0 ? (
              <p className="py-4 text-center text-sm text-gray-500">
                No orders yet.
              </p>
            ) : (
              <>
                <ul className="flex flex-col gap-3">
                  {payments.map((payment) => {
                    const share = Math.round(
                      (payment.orders / paymentTotal) * 100,
                    );
                    return (
                      <li key={payment.method}>
                        <div className="flex items-baseline justify-between gap-2 text-sm">
                          <span className="font-medium">
                            {PAYMENT_LABELS[payment.method] || payment.method}
                          </span>
                          <span className="tabular-nums text-gray-600">
                            {payment.orders} · {share}%
                          </span>
                        </div>
                        <div className="mt-1 h-2 rounded-full bg-gray-100">
                          <div
                            className="h-2 rounded-full"
                            style={{
                              width: `${share}%`,
                              backgroundColor: BRAND,
                            }}
                          />
                        </div>
                        <p className="mt-1 text-xs text-gray-500">
                          {tk(payment.revenue)} sold
                          {payment.cancelled
                            ? ` · ${payment.cancelled} cancelled`
                            : ""}
                        </p>
                      </li>
                    );
                  })}
                </ul>
                <p className="mt-3 border-t border-gray-100 pt-3 text-xs text-gray-500">
                  Cancel rate:{" "}
                  <span className="font-semibold text-gray-700">
                    {Math.round((cancelledTotal / paymentTotal) * 100)}%
                  </span>{" "}
                  ({cancelledTotal} of {paymentTotal} orders, all time)
                </p>
              </>
            )}
          </Section>

          {/* ৭. customer আর দোকানের মোট হিসাব */}
          <Section title="Shop at a glance">
            <dl className="grid grid-cols-2 gap-3 text-sm">
              <div>
                <dt className="text-gray-500">Customers</dt>
                <dd className="text-lg font-bold">{customers.total}</dd>
                <dd className="text-xs text-gray-500">
                  {customers.thisMonth} new this month
                  {customers.lastMonth
                    ? ` (${customers.lastMonth} last month)`
                    : ""}
                </dd>
              </div>
              <div>
                <dt className="text-gray-500">Products</dt>
                <dd className="text-lg font-bold">{totalProducts}</dd>
              </div>
              <div>
                <dt className="text-gray-500">Orders</dt>
                <dd className="text-lg font-bold">{totalOrders}</dd>
                <dd className="text-xs text-gray-500">All time</dd>
              </div>
              <div>
                <dt className="text-gray-500">Total sales</dt>
                <dd className="text-lg font-bold">
                  {tk(sales.allTime.revenue)}
                </dd>
                <dd className="text-xs text-gray-500">All time</dd>
              </div>
            </dl>
          </Section>
        </div>
      </div>
    </div>
  );
};

export default AdminDashboard;
