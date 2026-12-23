import { useEffect, useRef, useState } from "react";
import axios from "axios";
import { useSelector } from "react-redux";
import { Link, useSearchParams } from "react-router-dom";
import {
  ChevronLeft,
  ChevronRight,
  CircleX,
  CreditCard,
  Loader2,
  Package,
  RotateCcw,
  Search,
  Wallet,
  X,
} from "lucide-react";
import { Button } from "../ui/button";
import { Skeleton } from "../ui/skeleton";
import CancelOrderDialog from "./cancel-order-dialog";
import ReviewsToWrite from "./reviews-to-write";
import useBuyAgain from "@/hooks/use-buy-again";
import { authHeaders } from "@/lib/auth-headers";
import { formatPrice } from "@/lib/product";
import {
  formatOrderDate,
  getOrderStatusLabel,
  getOrderStatusStyle,
} from "@/lib/order-status";

// tab-গুলো (server-এর ORDER_LIST_FILTERS-এর সাথে মেলানো)
const FILTERS = [
  { key: "all", label: "All" },
  { key: "active", label: "Active" },
  { key: "delivered", label: "Delivered" },
  { key: "cancelled", label: "Cancelled" },
];

const ShoppingOrders = () => {
  const { user } = useSelector((state) => state.auth);
  // tab আর পাতা ঠিকানায় থাকে (?status=delivered&page=2): অর্ডার দেখে Back চাপলে একই জায়গায় ফেরে
  const [params, setParams] = useSearchParams();
  const filter = FILTERS.some((f) => f.key === params.get("status"))
    ? params.get("status")
    : "all";
  const page = Math.max(1, parseInt(params.get("page"), 10) || 1);
  // খোঁজা (পণ্যের নাম বা Order ID), এটাও ঠিকানায় থাকে (?q=monitor)
  const query = params.get("q") || "";
  const [searchInput, setSearchInput] = useState(query);
  const [cancelTarget, setCancelTarget] = useState(null);
  const { buyAgain, busyOrderId } = useBuyAgain();

  const [result, setResult] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [reloadKey, setReloadKey] = useState(0);
  const listTopRef = useRef(null);

  useEffect(() => {
    if (!user?.id) return;
    let ignore = false;
    setLoading(true);
    setError(false);
    axios
      .get(`${import.meta.env.VITE_API_URL}/api/shop/order/list/${user.id}`, {
        params: { status: filter, page, ...(query && { q: query }) },
        headers: authHeaders(),
      })
      .then(({ data }) => {
        if (!ignore) setResult(data);
      })
      .catch(() => {
        if (!ignore) setError(true);
      })
      .finally(() => {
        if (!ignore) setLoading(false);
      });
    return () => {
      ignore = true;
    };
  }, [user?.id, filter, page, query, reloadKey]);

  const update = (next) => {
    const merged = { status: filter, page: String(page), q: query, ...next };
    if (merged.status === "all") delete merged.status;
    if (merged.page === "1") delete merged.page;
    if (!merged.q) delete merged.q;
    setParams(merged, { replace: true });
  };

  // লেখা থামার একটু পরে খোঁজে (প্রতিটা অক্ষরে server-এ যায় না)
  useEffect(() => {
    const next = searchInput.trim();
    if (next === query) return;
    const timer = setTimeout(() => update({ q: next, page: "1" }), 400);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchInput, query]);

  const clearSearch = () => {
    setSearchInput("");
    update({ q: "", page: "1" });
  };

  const goToPage = (nextPage) => {
    update({ page: String(nextPage) });
    listTopRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  const counts = result?.counts;
  const orders = result?.data || [];
  const { totalPages = 1 } = result?.pagination || {};

  return (
    <div className="flex flex-col gap-5">
      <ReviewsToWrite />
      <section
        ref={listTopRef}
        className="scroll-mt-[124px] lg:scroll-mt-[132px] rounded-xl border border-gray-200 bg-white shadow-sm"
      >
        <div className="border-b border-gray-100 px-4 sm:px-6 pt-5">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
            <h2 className="text-lg font-bold text-gray-900">My Orders</h2>
            {/* একটাও অর্ডার না থাকলে খোঁজার ঘর দরকার নেই */}
            {(counts?.all > 0 || query) && (
              <div className="relative sm:w-72">
                <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-gray-400" />
                <input
                  type="search"
                  value={searchInput}
                  onChange={(e) => setSearchInput(e.target.value)}
                  placeholder="Search by product or order ID"
                  aria-label="Search orders"
                  maxLength={60}
                  className="h-9 w-full rounded-md border border-gray-200 pl-9 pr-8 text-sm outline-none focus:border-[#00684a] focus:ring-2 focus:ring-[#00684a]/15 [&::-webkit-search-cancel-button]:hidden"
                />
                {searchInput && (
                  <button
                    type="button"
                    onClick={clearSearch}
                    aria-label="Clear search"
                    className="absolute right-2 top-1/2 grid size-6 -translate-y-1/2 place-items-center rounded text-gray-400 hover:text-gray-600 cursor-pointer"
                  >
                    <X className="size-4" />
                  </button>
                )}
              </div>
            )}
          </div>
          {/* tab: ছোট পর্দায় পাশে সরিয়ে দেখা যায় */}
          <div
            role="tablist"
            aria-label="Filter orders"
            className="mt-3 -mb-px flex gap-1 overflow-x-auto"
          >
            {FILTERS.map((f) => {
              const selected = f.key === filter;
              return (
                <button
                  key={f.key}
                  type="button"
                  role="tab"
                  aria-selected={selected}
                  onClick={() => update({ status: f.key, page: "1" })}
                  className={`shrink-0 border-b-2 px-3 pb-2.5 pt-1 text-sm font-medium cursor-pointer transition-colors ${
                    selected
                      ? "border-[#00684a] text-[#00684a]"
                      : "border-transparent text-gray-500 hover:text-gray-800"
                  }`}
                >
                  {f.label}
                  {counts && (
                    <span
                      className={`ml-1.5 rounded-full px-1.5 py-0.5 text-xs ${
                        selected
                          ? "bg-[#00684a]/10 text-[#00684a]"
                          : "bg-gray-100 text-gray-500"
                      }`}
                    >
                      {counts[f.key]}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </div>

        <div className="p-4 sm:p-6">
          {loading ? (
            <OrdersSkeleton />
          ) : error ? (
            <div className="py-10 text-center">
              <p className="text-gray-700">
                We couldn&apos;t load your orders.
              </p>
              <Button
                variant="outline"
                className="mt-4"
                onClick={() => setReloadKey((k) => k + 1)}
              >
                Try again
              </Button>
            </div>
          ) : counts?.all === 0 && !query ? (
            // একটাও অর্ডার নেই
            <div className="flex flex-col items-center py-12 text-center">
              <span className="grid size-14 place-items-center rounded-full bg-[#00684a]/10">
                <Package className="size-7 text-[#00684a]" />
              </span>
              <p className="mt-4 font-semibold text-gray-900">
                You haven&apos;t placed any orders yet
              </p>
              <p className="mt-1 text-sm text-gray-500">
                When you place an order, it will appear here.
              </p>
              <Button asChild className="mt-5 bg-[#00684a] hover:bg-[#00593f]">
                <Link to="/shop/listing">Start shopping</Link>
              </Button>
            </div>
          ) : orders.length === 0 && query ? (
            // খোঁজায় কিছু মেলেনি
            <div className="py-12 text-center">
              <p className="text-sm text-gray-700">
                No orders match &ldquo;{query}&rdquo;
                {filter !== "all" &&
                  ` in ${FILTERS.find((f) => f.key === filter).label}`}
                .
              </p>
              <Button variant="outline" className="mt-4" onClick={clearSearch}>
                Clear search
              </Button>
            </div>
          ) : orders.length === 0 ? (
            // এই tab-এ কোনো অর্ডার নেই
            <p className="py-12 text-center text-sm text-gray-500">
              No {FILTERS.find((f) => f.key === filter).label.toLowerCase()}{" "}
              orders.
            </p>
          ) : (
            <>
              <ul className="flex flex-col gap-4">
                {orders.map((order) => (
                  <OrderCard
                    key={order._id}
                    order={order}
                    onCancel={() => setCancelTarget(order)}
                    onBuyAgain={() => buyAgain(order)}
                    buyingAgain={busyOrderId === order._id}
                    buyAgainLocked={Boolean(busyOrderId)}
                  />
                ))}
              </ul>

              {totalPages > 1 && (
                <nav
                  aria-label="Order pages"
                  className="mt-6 flex items-center justify-between gap-3"
                >
                  <Button
                    variant="outline"
                    size="sm"
                    disabled={page <= 1}
                    onClick={() => goToPage(page - 1)}
                  >
                    <ChevronLeft className="size-4" /> Previous
                  </Button>
                  <span className="text-sm text-gray-600">
                    Page {Math.min(page, totalPages)} of {totalPages}
                  </span>
                  <Button
                    variant="outline"
                    size="sm"
                    disabled={page >= totalPages}
                    onClick={() => goToPage(page + 1)}
                  >
                    Next <ChevronRight className="size-4" />
                  </Button>
                </nav>
              )}
            </>
          )}
        </div>
      </section>
      <CancelOrderDialog
        order={cancelTarget}
        onClose={() => setCancelTarget(null)}
        // বাতিল হলে বা না হলে (এর মধ্যে Shipped হয়ে গেছে) তালিকা নতুন করে আনে
        onCancelled={() => setReloadKey((k) => k + 1)}
        onFailed={() => setReloadKey((k) => k + 1)}
      />
    </div>
  );
};

// একটা অর্ডার: উপরে নম্বর/তারিখ/দাম/অবস্থা, নিচে কী কেনা হয়েছে আর কীভাবে টাকা
// এই অবস্থার অর্ডারে "Buy again" দেখায় (চলতি অর্ডারে নয়: সেটা তো এখনো আসছে)
const BUY_AGAIN_STATUSES = ["Delivered", "Cancelled", "Rejected"];

const OrderCard = ({
  order,
  onCancel,
  onBuyAgain,
  buyingAgain,
  buyAgainLocked,
}) => {
  const items = order.cartItems || [];
  const first = items[0];
  const isCard = order.paymentMethod === "Stripe";
  const paymentText = isCard
    ? order.paymentStatus === "Refunded"
      ? "Refunded to card"
      : "Paid by card"
    : order.orderStatus === "Delivered"
      ? "Paid in cash"
      : "Cash on Delivery";

  return (
    <li className="overflow-hidden rounded-lg border border-gray-200">
      <div className="flex flex-wrap items-center gap-x-6 gap-y-2 bg-gray-50 px-4 py-3 text-sm">
        <div className="min-w-0">
          <p className="text-xs text-gray-500">Order ID</p>
          <p className="font-mono text-xs sm:text-sm text-gray-800 break-all">
            {order._id}
          </p>
        </div>
        <div>
          <p className="text-xs text-gray-500">Placed on</p>
          <p className="text-gray-800">{formatOrderDate(order.orderDate)}</p>
        </div>
        <div>
          <p className="text-xs text-gray-500">Total</p>
          <p className="font-semibold text-gray-900">
            Tk {formatPrice(order.totalAmount)}
          </p>
        </div>
        <span
          className={`ml-auto rounded-full px-2.5 py-1 text-xs font-medium ${getOrderStatusStyle(
            order.orderStatus,
          )}`}
        >
          {getOrderStatusLabel(order.orderStatus)}
        </span>
      </div>

      <div className="flex flex-col sm:flex-row sm:items-center gap-4 px-4 py-4">
        <div className="flex min-w-0 flex-1 items-center gap-3">
          {/* প্রথম পণ্যের একটাই ছবি; আরো পণ্য থাকলে কোণে "+N" (সব কার্ড একই মাপে থাকে) */}
          <div className="relative shrink-0">
            <img
              src={first?.image}
              alt=""
              loading="lazy"
              decoding="async"
              className="size-14 rounded-md bg-white object-contain"
            />
            {items.length > 1 && (
              <span className="absolute -right-1.5 -top-1.5 rounded-full bg-[#00684a] px-1.5 py-0.5 text-[10px] font-semibold leading-none text-white ring-2 ring-white">
                +{items.length - 1}
              </span>
            )}
          </div>
          <div className="min-w-0">
            <p className="text-sm text-gray-800 line-clamp-2">
              {first?.title}
              {items.length > 1 && (
                <span className="text-gray-500">
                  {" "}
                  + {items.length - 1} more
                </span>
              )}
            </p>
            <p className="mt-1 flex items-center gap-1.5 text-xs text-gray-500">
              {isCard ? (
                <CreditCard className="size-3.5" />
              ) : (
                <Wallet className="size-3.5" />
              )}
              {paymentText}
            </p>
          </div>
        </div>
        <div className="flex flex-col sm:flex-row gap-2">
          {/* Shipped হওয়ার আগে পর্যন্ত (server বলে দেয়) */}
          {order.canCancel && (
            <Button
              variant="outline"
              onClick={onCancel}
              className="w-full sm:w-auto border-red-200 text-red-600 hover:bg-red-50 hover:text-red-700"
            >
              <CircleX className="size-4" /> Cancel order
            </Button>
          )}
          {BUY_AGAIN_STATUSES.includes(order.orderStatus) && (
            <Button
              variant="outline"
              onClick={onBuyAgain}
              disabled={buyAgainLocked}
              className="w-full sm:w-auto border-[#00684a]/30 text-[#00684a] hover:bg-[#e6f4ef] hover:text-[#00593f]"
            >
              {buyingAgain ? (
                <Loader2 className="size-4 animate-spin" />
              ) : (
                <RotateCcw className="size-4" />
              )}
              Buy again
            </Button>
          )}
          <Button
            asChild
            className="w-full sm:w-auto bg-[#00684a] hover:bg-[#00593f]"
          >
            <Link to={`/shop/order-placed?order=${order._id}`}>View order</Link>
          </Button>
        </div>
      </div>
    </li>
  );
};

const OrdersSkeleton = () => (
  <div className="flex flex-col gap-4" aria-label="Loading orders">
    {[0, 1, 2].map((i) => (
      <div key={i} className="rounded-lg border border-gray-200">
        <Skeleton className="h-14 w-full rounded-b-none" />
        <div className="flex items-center gap-3 p-4">
          <Skeleton className="size-12" />
          <div className="flex-1 space-y-2">
            <Skeleton className="h-4 w-2/3" />
            <Skeleton className="h-3 w-1/3" />
          </div>
          <Skeleton className="hidden sm:block h-9 w-28" />
        </div>
      </div>
    ))}
  </div>
);

export default ShoppingOrders;
