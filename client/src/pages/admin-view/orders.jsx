import AdminOrderDetailsView from "@/components/admin-view/order-details";
import { OrdersSkeleton } from "@/components/admin-view/skeletons";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  downloadOrdersCsv,
  fetchOrders,
  NEXT_STEP,
  onOrdersChanged,
  PAYMENT_LABELS,
  setOrderStatus,
  shortOrderId,
} from "@/lib/admin-orders";
import { getOrderStatusStyle } from "@/lib/order-status";
import { formatPrice } from "@/lib/product";
import usePageTitle from "@/hooks/use-page-title";
import {
  ChevronLeft,
  ChevronRight,
  Download,
  Loader2,
  Search,
  Truck,
  X,
} from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { toast } from "sonner";

// tab: কোন অবস্থার অর্ডার দেখাবে ("" = সব)
const STATUS_TABS = [
  { value: "", key: "all", label: "All" },
  { value: "Pending", key: "Pending", label: "Pending" },
  { value: "In Process", key: "In Process", label: "In Process" },
  { value: "In Shipping", key: "In Shipping", label: "In Shipping" },
  { value: "Delivered", key: "Delivered", label: "Delivered" },
  { value: "Cancelled", key: "Cancelled", label: "Cancelled / Rejected" },
];

const TIME_ZONE = "Asia/Dhaka";
// "2026-12-24" (ঢাকার দিন)
const dhakaDate = (offsetDays = 0) =>
  new Date(Date.now() + offsetDays * 86400000).toLocaleDateString("en-CA", {
    timeZone: TIME_ZONE,
  });
const monthStart = () => `${dhakaDate().slice(0, 8)}01`;

// তারিখের তৈরি বাছাই
const DATE_PRESETS = [
  { value: "all", label: "All time" },
  { value: "today", label: "Today" },
  { value: "7d", label: "Last 7 days" },
  { value: "30d", label: "Last 30 days" },
  { value: "month", label: "This month" },
  { value: "custom", label: "Custom range" },
];
const presetRange = (preset) => {
  switch (preset) {
    case "today":
      return { from: dhakaDate(), to: dhakaDate() };
    case "7d":
      return { from: dhakaDate(-6), to: dhakaDate() };
    case "30d":
      return { from: dhakaDate(-29), to: dhakaDate() };
    case "month":
      return { from: monthStart(), to: dhakaDate() };
    default:
      return { from: "", to: "" };
  }
};
// URL-এর তারিখ দেখে কোন বাছাই
const presetOf = (from, to) => {
  if (!from && !to) return "all";
  const match = DATE_PRESETS.find(({ value }) => {
    if (value === "all" || value === "custom") return false;
    const range = presetRange(value);
    return range.from === from && range.to === to;
  });
  return match ? match.value : "custom";
};

const formatDate = (value) =>
  value
    ? new Date(value).toLocaleDateString("en-GB", {
        day: "numeric",
        month: "short",
        year: "numeric",
        timeZone: TIME_ZONE,
      })
    : "";

const AdminOrders = () => {
  usePageTitle("Orders", { suffix: "UltraGadgets Admin" });
  const [searchParams, setSearchParams] = useSearchParams();
  const [result, setResult] = useState(null);
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [busyId, setBusyId] = useState(null);
  const [detailsId, setDetailsId] = useState(null);
  const [customDates, setCustomDates] = useState(false);

  // সব filter URL-এ থাকে, তাই reload বা dashboard-এর link-এ একই তালিকা খোলে
  const statusParam = searchParams.get("status") || "";
  const status = STATUS_TABS.some((tab) => tab.value === statusParam)
    ? statusParam
    : "";
  const page = Math.max(1, Number(searchParams.get("page")) || 1);
  const q = searchParams.get("q") || "";
  const from = searchParams.get("from") || "";
  const to = searchParams.get("to") || "";
  // Promo Codes page-এর "View orders" থেকে: শুধু এই code লাগানো অর্ডার
  const promo = (searchParams.get("promo") || "").toUpperCase();
  const orderParam = searchParams.get("order");
  const preset = customDates ? "custom" : presetOf(from, to);

  const [query, setQuery] = useState(q);

  const updateParams = useCallback(
    (changes, { keepPage = false } = {}) => {
      setSearchParams(
        (prev) => {
          const next = new URLSearchParams(prev);
          Object.entries(changes).forEach(([key, value]) => {
            if (value) next.set(key, value);
            else next.delete(key);
          });
          // filter বদলালে প্রথম পাতায়
          if (!keepPage) next.delete("page");
          return next;
        },
        { replace: true },
      );
    },
    [setSearchParams],
  );

  // লেখা থামলে খোঁজে (প্রতি অক্ষরে server-এ যায় না)
  useEffect(() => {
    if (query.trim() === q) return undefined;
    const timer = setTimeout(() => updateParams({ q: query.trim() }), 350);
    return () => clearTimeout(timer);
  }, [query, q, updateParams]);

  const filters = { status, page, q, from, to, promo };
  const filtersKey = JSON.stringify(filters);
  const requestId = useRef(0);

  const load = useCallback(async () => {
    const id = ++requestId.current;
    try {
      const res = await fetchOrders(JSON.parse(filtersKey));
      // পুরোনো উত্তর দেরিতে এলে নতুনটাকে ঢেকে দেয় না
      if (id !== requestId.current) return;
      setResult(res);
      setFailed(false);
    } catch {
      if (id === requestId.current) setFailed(true);
    } finally {
      if (id === requestId.current) setLoading(false);
    }
  }, [filtersKey]);

  useEffect(() => {
    load();
  }, [load]);

  // অন্য জায়গায় (dialog) অর্ডার বদলালে তালিকা নতুন করে
  useEffect(() => onOrdersChanged(load), [load]);

  // ?order=<id> হলে সেই অর্ডারের বিস্তারিত সরাসরি খোলে (dashboard থেকে)
  useEffect(() => {
    if (!orderParam) return;
    setDetailsId(orderParam);
    updateParams({ order: "" }, { keepPage: true });
  }, [orderParam, updateParams]);

  const quickAction = async (order) => {
    const next = NEXT_STEP[order.orderStatus];
    if (!next) return;
    // ship করার সময় courier-এর তথ্য দেওয়া যায়, তাই বিস্তারিত খোলে
    if (next.status === "In Shipping") {
      setDetailsId(order._id);
      return;
    }
    setBusyId(order._id);
    try {
      const res = await setOrderStatus(order._id, {
        orderStatus: next.status,
      });
      toast.success(res.message || "Order updated");
    } catch (error) {
      toast.error(
        error?.response?.data?.message || "Could not update the order",
      );
    } finally {
      setBusyId(null);
    }
  };

  const handleExport = async () => {
    setExporting(true);
    try {
      await downloadOrdersCsv({ status, q, from, to, promo });
    } catch {
      toast.error("Could not download the orders");
    } finally {
      setExporting(false);
    }
  };

  const choosePreset = (value) => {
    if (value === "custom") {
      setCustomDates(true);
      return;
    }
    setCustomDates(false);
    updateParams(presetRange(value));
  };

  if (loading && !result) {
    // load হওয়ার সময় page-এর আকারের ধূসর বাক্স
    return <OrdersSkeleton />;
  }

  const orders = result?.data || [];
  const counts = result?.counts || {};
  const total = result?.total || 0;
  const pages = result?.pages || 1;
  const pageSize = result?.pageSize || 20;
  const hasFilter = q || from || to || promo;

  return (
    <div className="lg:ml-[260px] mt-[60px]">
      <Card className="border border-gray-200 shadow-sm grid grid-cols-1">
        <CardHeader className="gap-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <CardTitle>Orders</CardTitle>
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={exporting || total === 0}
              onClick={handleExport}
            >
              {exporting ? (
                <Loader2 className="size-4 animate-spin" />
              ) : (
                <Download className="size-4" />
              )}
              Export CSV
            </Button>
          </div>

          {/* অবস্থা অনুযায়ী tab, প্রতিটায় কয়টা (খোঁজা/তারিখ মেনে) */}
          <div
            role="tablist"
            aria-label="Order status"
            className="flex gap-1 overflow-x-auto overflow-y-hidden [scrollbar-width:none] border-b border-gray-200 -mx-1 px-1"
          >
            {STATUS_TABS.map((tab) => {
              const active = status === tab.value;
              return (
                <button
                  key={tab.key}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => updateParams({ status: tab.value })}
                  className={`shrink-0 -mb-px border-b-2 px-3 py-2 text-sm cursor-pointer transition-colors ${
                    active
                      ? "border-[#00684a] font-semibold text-[#00684a]"
                      : "border-transparent text-gray-600 hover:text-black"
                  }`}
                >
                  {tab.label}
                  <span
                    className={`ml-1.5 rounded-full px-1.5 py-0.5 text-xs tabular-nums ${
                      active
                        ? "bg-[#e6f4ef] text-[#00684a]"
                        : "bg-gray-100 text-gray-600"
                    }`}
                  >
                    {counts[tab.key] ?? 0}
                  </span>
                </button>
              );
            })}
          </div>

          {/* খোঁজা আর তারিখ */}
          <div className="flex flex-col gap-2 md:flex-row md:flex-wrap md:items-center">
            <div className="relative w-full md:max-w-xs">
              <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-gray-400" />
              <Input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search order ID, name or phone"
                aria-label="Search orders"
                className="pl-9 pr-9"
              />
              {query && (
                <button
                  type="button"
                  aria-label="Clear search"
                  onClick={() => {
                    setQuery("");
                    updateParams({ q: "" });
                  }}
                  className="absolute right-2 top-1/2 -translate-y-1/2 rounded p-1 text-gray-400 hover:text-gray-700 cursor-pointer"
                >
                  <X className="size-4" />
                </button>
              )}
            </div>
            <Select value={preset} onValueChange={choosePreset}>
              <SelectTrigger className="w-full md:w-44" aria-label="Date">
                <SelectValue />
              </SelectTrigger>
              <SelectContent className="bg-white">
                {DATE_PRESETS.map((option) => (
                  <SelectItem key={option.value} value={option.value}>
                    {option.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            {preset === "custom" && (
              <div className="flex items-center gap-2">
                <Input
                  type="date"
                  aria-label="From date"
                  value={from}
                  max={to || dhakaDate()}
                  onChange={(e) => updateParams({ from: e.target.value })}
                  className="w-full md:w-40"
                />
                <span className="text-sm text-gray-500">to</span>
                <Input
                  type="date"
                  aria-label="To date"
                  value={to}
                  min={from || undefined}
                  max={dhakaDate()}
                  onChange={(e) => updateParams({ to: e.target.value })}
                  className="w-full md:w-40"
                />
              </div>
            )}
            {promo && (
              <span className="inline-flex items-center gap-1 self-start rounded-full bg-[#e6f4ef] py-1 pl-3 pr-1 text-sm font-medium text-[#00684a] md:self-auto">
                Promo: {promo}
                <button
                  type="button"
                  aria-label="Remove promo filter"
                  onClick={() => updateParams({ promo: "" })}
                  className="grid size-5 place-items-center rounded-full hover:bg-[#00684a]/10 cursor-pointer"
                >
                  <X className="size-3.5" />
                </button>
              </span>
            )}
            {hasFilter && (
              <button
                type="button"
                onClick={() => {
                  setQuery("");
                  setCustomDates(false);
                  updateParams({ q: "", from: "", to: "", promo: "" });
                }}
                className="self-start text-sm font-medium text-[#00684a] hover:underline cursor-pointer md:self-auto"
              >
                Clear filters
              </button>
            )}
          </div>
        </CardHeader>

        <CardContent>
          {failed ? (
            <p className="py-10 text-center text-sm text-gray-600">
              Could not load the orders.{" "}
              <button
                type="button"
                onClick={load}
                className="font-medium text-[#00684a] hover:underline cursor-pointer"
              >
                Try again
              </button>
            </p>
          ) : orders.length === 0 ? (
            <p className="py-10 text-center text-sm text-gray-500">
              {hasFilter
                ? "No orders match these filters."
                : counts.all
                  ? "No orders with this status."
                  : "No orders yet."}
            </p>
          ) : (
            <>
              <Table className={loading ? "opacity-60" : ""}>
                <TableHeader>
                  <TableRow>
                    <TableHead>Order</TableHead>
                    <TableHead>Customer</TableHead>
                    <TableHead>Date</TableHead>
                    <TableHead>Payment</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead className="text-right">Total</TableHead>
                    <TableHead className="text-right">
                      <span className="sr-only">Actions</span>
                    </TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {orders.map((order) => {
                    const next = NEXT_STEP[order.orderStatus];
                    const busy = busyId === order._id;
                    return (
                      <TableRow key={order._id}>
                        <TableCell
                          className="font-medium"
                          title={String(order._id)}
                        >
                          {shortOrderId(order._id)}
                        </TableCell>
                        <TableCell>
                          <span className="block">
                            {order.addressInfo?.name || order.fullName}
                          </span>
                          {order.addressInfo?.phone && (
                            <span className="block text-xs text-gray-500">
                              {order.addressInfo.phone}
                            </span>
                          )}
                        </TableCell>
                        <TableCell>{formatDate(order.orderDate)}</TableCell>
                        <TableCell>
                          <span className="block">
                            {PAYMENT_LABELS[order.paymentMethod] ||
                              order.paymentMethod}
                          </span>
                          <span
                            className={`block text-xs ${
                              order.paymentStatus === "Paid"
                                ? "text-[#00684a]"
                                : "text-gray-500"
                            }`}
                          >
                            {order.paymentStatus === "Paid"
                              ? "Paid"
                              : order.paymentStatus === "Refunded"
                                ? "Refunded"
                                : "Not paid"}
                          </span>
                        </TableCell>
                        <TableCell>
                          <span
                            className={`rounded-full px-2 py-0.5 text-xs font-medium ${getOrderStatusStyle(order.orderStatus)}`}
                          >
                            {order.orderStatus}
                          </span>
                          {order.courierName && (
                            <span className="mt-1 flex items-center gap-1 text-xs text-gray-500">
                              <Truck className="size-3" />
                              {order.courierName}
                            </span>
                          )}
                        </TableCell>
                        <TableCell className="text-right tabular-nums">
                          Tk {formatPrice(order.totalAmount)}
                        </TableCell>
                        <TableCell>
                          <div className="flex items-center justify-end gap-2">
                            {next && (
                              <Button
                                size="sm"
                                disabled={busy}
                                onClick={() => quickAction(order)}
                                className="bg-[#00684a] hover:bg-[#00593f] text-white"
                              >
                                {busy && (
                                  <Loader2 className="size-4 animate-spin" />
                                )}
                                {next.short}
                              </Button>
                            )}
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() => setDetailsId(order._id)}
                            >
                              Details
                            </Button>
                          </div>
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>

              {/* পাতা */}
              <div className="mt-4 flex flex-wrap items-center justify-between gap-3 text-sm text-gray-600">
                <span>
                  Showing {(page - 1) * pageSize + 1}–
                  {Math.min(page * pageSize, total)} of {total}
                </span>
                {pages > 1 && (
                  <div className="flex items-center gap-2">
                    <Button
                      size="sm"
                      variant="outline"
                      disabled={page <= 1}
                      onClick={() =>
                        updateParams(
                          { page: page > 2 ? String(page - 1) : "" },
                          { keepPage: true },
                        )
                      }
                    >
                      <ChevronLeft className="size-4" />
                      Previous
                    </Button>
                    <span className="tabular-nums">
                      Page {page} of {pages}
                    </span>
                    <Button
                      size="sm"
                      variant="outline"
                      disabled={page >= pages}
                      onClick={() =>
                        updateParams(
                          { page: String(page + 1) },
                          { keepPage: true },
                        )
                      }
                    >
                      Next
                      <ChevronRight className="size-4" />
                    </Button>
                  </div>
                )}
              </div>
            </>
          )}
        </CardContent>
      </Card>

      <AdminOrderDetailsView
        orderId={detailsId}
        open={!!detailsId}
        onOpenChange={(open) => {
          if (!open) setDetailsId(null);
        }}
      />
    </div>
  );
};

export default AdminOrders;
