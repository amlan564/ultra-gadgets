import { useCallback, useEffect, useState } from "react";
import {
  Check,
  ChevronDown,
  Copy,
  FileText,
  Loader2,
  Package,
  Phone,
  Printer,
  StickyNote,
  Truck,
  UserRound,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "../ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from "../ui/dialog";
import { Input } from "../ui/input";
import { Skeleton } from "../ui/skeleton";
import { Textarea } from "../ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "../ui/select";
import ConfirmDialog from "../common/confirm-dialog";
import {
  COURIERS,
  fetchCustomerHistory,
  fetchOrder,
  NEXT_STEP,
  orderSubtotal,
  PAYMENT_LABELS,
  saveAdminNote,
  saveCourier,
  setOrderStatus,
  shortOrderId,
} from "@/lib/admin-orders";
import { getOrderStatusStyle } from "@/lib/order-status";
import { printInvoice, printPackingSlip } from "@/lib/print-order";
import { formatPrice } from "@/lib/product";
import { SHIPPING_ZONES } from "@/lib/shipping";

const CLOSED = ["Cancelled", "Rejected"];
const PROGRESS = ["Pending", "In Process", "In Shipping", "Delivered"];
const NOTE_MAX = 1000;
const EMPTY_HISTORY = {
  total: 0,
  delivered: 0,
  cancelled: 0,
  rejected: 0,
  orders: [],
};

const tk = (value) => `Tk ${formatPrice(value)}`;

// যেমন "24 Dec 2026, 3:45 pm"
const formatDateTime = (value) =>
  value
    ? new Date(value).toLocaleString("en-GB", {
        day: "numeric",
        month: "short",
        year: "numeric",
        hour: "numeric",
        minute: "2-digit",
        hour12: true,
        timeZone: "Asia/Dhaka",
      })
    : "";

const formatDay = (value) =>
  new Date(value).toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "Asia/Dhaka",
  });

const StatusPill = ({ status }) => (
  <span
    className={`rounded-full px-2 py-0.5 text-xs font-medium ${getOrderStatusStyle(status)}`}
  >
    {status}
  </span>
);

const Block = ({ title, icon, action, children }) => {
  const Icon = icon;
  return (
    <section className="rounded-lg border border-gray-200 p-4">
      <div className="mb-3 flex items-center justify-between gap-2">
        <h3 className="flex items-center gap-2 text-sm font-semibold">
          {Icon && <Icon className="size-4 text-gray-500" />}
          {title}
        </h3>
        {action}
      </div>
      {children}
    </section>
  );
};

const copyText = async (text, label) => {
  try {
    await navigator.clipboard.writeText(text);
    toast.success(`${label} copied`);
  } catch {
    toast.error("Could not copy");
  }
};

// অবস্থার ধাপ আর কবে কোনটা হলো
const Timeline = ({ order }) => {
  const history = order.statusHistory || [];
  // ইতিহাস রাখা শুরুর আগের অর্ডারে এখনকার ধাপের তারিখ = শেষ কবে বদলেছিল (ক্রেতার পেজের মতো)
  const dateOf = (status) =>
    [...history].reverse().find((entry) => entry.status === status)?.date ||
    (status === order.orderStatus ? order.orderUpdateDate : null);
  const closed = CLOSED.includes(order.orderStatus);
  const current = PROGRESS.indexOf(order.orderStatus);
  const steps = [
    { label: "Placed", date: order.orderDate, done: true },
    { label: "Confirmed", status: "In Process" },
    { label: "Shipped", status: "In Shipping" },
    { label: "Delivered", status: "Delivered" },
  ].map((step, index) => ({
    ...step,
    date:
      step.date || (current >= index || closed ? dateOf(step.status) : null),
    done: step.done || (!closed && current >= index),
  }));
  // বন্ধ অর্ডারে শুধু যে ধাপগুলো হয়েছিল, তারপর বাতিল/Rejected
  const visible = closed
    ? steps.filter((s) => s.date).map((s) => ({ ...s, done: true }))
    : steps;
  if (closed) {
    visible.push({
      label: order.orderStatus,
      date: dateOf(order.orderStatus) || order.orderUpdateDate,
      done: true,
      closed: true,
    });
  }

  return (
    <ol className="relative flex flex-col gap-3">
      {visible.map((step, index) => (
        <li key={step.label} className="relative flex gap-3">
          {index < visible.length - 1 && (
            <span
              className={`absolute left-[9px] top-5 h-[calc(100%-4px)] w-0.5 ${
                visible[index + 1].done && !visible[index + 1].closed
                  ? "bg-[#00684a]"
                  : "bg-gray-200"
              }`}
            />
          )}
          <span
            className={`relative z-10 grid size-5 shrink-0 place-items-center rounded-full ${
              step.closed
                ? "bg-red-600 text-white"
                : step.done
                  ? "bg-[#00684a] text-white"
                  : "border-2 border-gray-300 bg-white"
            }`}
          >
            {step.closed ? (
              <X className="size-3" />
            ) : step.done ? (
              <Check className="size-3" />
            ) : null}
          </span>
          <div className="min-w-0 -mt-0.5">
            <p
              className={`text-sm ${step.done ? "font-medium" : "text-gray-400"}`}
            >
              {step.label}
            </p>
            <p className="text-xs text-gray-500">
              {step.date
                ? formatDateTime(step.date)
                : step.done
                  ? "Date not recorded"
                  : "Not yet"}
            </p>
          </div>
        </li>
      ))}
    </ol>
  );
};

// একই ফোন/account থেকে আগের অর্ডার (COD-এ ঝুঁকি বোঝার জন্য)
const CustomerHistory = ({ history }) => {
  if (!history) {
    return <Skeleton className="h-16 w-full bg-gray-100" />;
  }
  if (history.total === 0) {
    return (
      <p className="text-sm text-gray-600">First order from this customer.</p>
    );
  }
  const failed = history.cancelled + history.rejected;
  const risky = failed > 0 && failed >= history.delivered;
  return (
    <div className="flex flex-col gap-2">
      <div className="grid grid-cols-3 gap-2 text-center">
        <div className="rounded-md bg-gray-50 p-2">
          <p className="text-lg font-bold">{history.total}</p>
          <p className="text-[11px] text-gray-500">Other orders</p>
        </div>
        <div className="rounded-md bg-[#e6f4ef] p-2 text-[#00684a]">
          <p className="text-lg font-bold">{history.delivered}</p>
          <p className="text-[11px]">Delivered</p>
        </div>
        <div
          className={`rounded-md p-2 ${failed ? "bg-red-50 text-red-700" : "bg-gray-50"}`}
        >
          <p className="text-lg font-bold">{failed}</p>
          <p className="text-[11px]">Cancelled / rejected</p>
        </div>
      </div>
      {risky && (
        <p className="rounded-md bg-amber-50 px-2 py-1.5 text-xs text-amber-800">
          This customer cancelled or had orders rejected before. Consider
          calling before you confirm.
        </p>
      )}
      <ul className="flex flex-col gap-1 text-xs text-gray-600">
        {history.orders.map((item) => (
          <li
            key={item._id}
            className="flex items-center justify-between gap-2"
          >
            <span>
              {shortOrderId(item._id)} · {formatDay(item.orderDate)}
            </span>
            <span className="flex items-center gap-2">
              {tk(item.totalAmount)}
              <StatusPill status={item.orderStatus} />
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
};

const AdminOrderDetailsView = ({ orderId, open, onOpenChange, onChanged }) => {
  const [order, setOrder] = useState(null);
  const [history, setHistory] = useState(null);
  const [failed, setFailed] = useState(false);
  const [saving, setSaving] = useState(false);
  const [confirmReject, setConfirmReject] = useState(false);
  const [manualStatus, setManualStatus] = useState("");
  const [showManual, setShowManual] = useState(false);
  const [courier, setCourier] = useState({
    courierName: "",
    trackingNumber: "",
  });
  const [courierSaving, setCourierSaving] = useState(false);
  const [note, setNote] = useState("");
  const [noteSaving, setNoteSaving] = useState(false);

  const load = useCallback(async () => {
    if (!orderId) return;
    try {
      const res = await fetchOrder(orderId);
      setOrder(res.data);
      setCourier({
        courierName: res.data.courierName || "",
        trackingNumber: res.data.trackingNumber || "",
      });
      setNote(res.data.adminNote || "");
      setFailed(false);
    } catch {
      setFailed(true);
    }
  }, [orderId]);

  useEffect(() => {
    if (!open || !orderId) return;
    setOrder(null);
    setHistory(null);
    setFailed(false);
    setManualStatus("");
    setShowManual(false);
    load();
    fetchCustomerHistory(orderId)
      .then((res) => setHistory(res.data))
      .catch(() => setHistory(EMPTY_HISTORY));
  }, [open, orderId, load]);

  const changeStatus = async (orderStatus, extra = {}) => {
    setSaving(true);
    try {
      const res = await setOrderStatus(order._id, { orderStatus, ...extra });
      toast.success(res.message || "Order updated");
      setManualStatus("");
      setShowManual(false);
      await load();
      onChanged?.();
    } catch (error) {
      toast.error(
        error?.response?.data?.message || "Could not update the order",
      );
    } finally {
      setSaving(false);
      setConfirmReject(false);
    }
  };

  const handleCourierSave = async () => {
    setCourierSaving(true);
    try {
      const res = await saveCourier(order._id, courier);
      toast.success(res.message || "Saved");
      await load();
      onChanged?.();
    } catch (error) {
      toast.error(error?.response?.data?.message || "Could not save");
    } finally {
      setCourierSaving(false);
    }
  };

  const handleNoteSave = async () => {
    setNoteSaving(true);
    try {
      const res = await saveAdminNote(order._id, note);
      toast.success(res.message || "Note saved");
      setOrder((prev) => ({
        ...prev,
        adminNote: res.data?.adminNote ?? note,
      }));
    } catch (error) {
      toast.error(error?.response?.data?.message || "Could not save the note");
    } finally {
      setNoteSaving(false);
    }
  };

  const closed = order && CLOSED.includes(order.orderStatus);
  const next = order && !closed ? NEXT_STEP[order.orderStatus] : null;
  const shipping = next?.status === "In Shipping";
  const showCourier =
    order &&
    !closed &&
    ["In Shipping", "Delivered"].includes(order.orderStatus);
  const isCardPaid =
    order?.paymentMethod === "Stripe" && order?.paymentStatus === "Paid";
  const courierChanged =
    order &&
    (courier.courierName.trim() !== (order.courierName || "") ||
      courier.trackingNumber.trim() !== (order.trackingNumber || ""));
  const address = order?.addressInfo || {};
  const zone = order ? SHIPPING_ZONES[order.shippingMethod] : null;
  const fullAddress = [
    address.name,
    address.phone,
    address.address,
    [address.city, address.postalCode].filter(Boolean).join(" "),
  ]
    .filter(Boolean)
    .join(", ");

  const paymentText = !order
    ? ""
    : order.paymentStatus === "Paid"
      ? `Paid${order.paidAt ? ` ${formatDay(order.paidAt)}` : ""}`
      : order.paymentStatus === "Refunded"
        ? `Refunded${order.refundedAt ? ` ${formatDay(order.refundedAt)}` : ""}`
        : order.paymentMethod === "COD"
          ? "Cash not collected yet"
          : order.paymentStatus;

  const courierFields = (
    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
      <div>
        <label
          className="mb-1 block text-xs text-gray-600"
          htmlFor="courier-name"
        >
          Courier
        </label>
        <Input
          id="courier-name"
          list="courier-options"
          value={courier.courierName}
          maxLength={40}
          placeholder="e.g. Pathao"
          className="bg-white"
          onChange={(e) =>
            setCourier((prev) => ({ ...prev, courierName: e.target.value }))
          }
        />
        <datalist id="courier-options">
          {COURIERS.map((name) => (
            <option key={name} value={name} />
          ))}
        </datalist>
      </div>
      <div>
        <label
          className="mb-1 block text-xs text-gray-600"
          htmlFor="courier-tracking"
        >
          Tracking number
        </label>
        <Input
          id="courier-tracking"
          value={courier.trackingNumber}
          maxLength={60}
          placeholder="Optional"
          className="bg-white"
          onChange={(e) =>
            setCourier((prev) => ({
              ...prev,
              trackingNumber: e.target.value,
            }))
          }
        />
      </div>
    </div>
  );

  const popupBlocked = () => toast.error("Please allow pop-ups to print.");

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-3xl max-h-[92vh] overflow-y-auto p-4 sm:p-6">
        {!order ? (
          <div className="flex flex-col gap-3">
            <DialogTitle className="sr-only">Order details</DialogTitle>
            <DialogDescription className="sr-only">Loading</DialogDescription>
            {failed ? (
              <p className="py-10 text-center text-sm text-gray-600">
                Could not load this order.{" "}
                <button
                  type="button"
                  onClick={load}
                  className="font-medium text-[#00684a] hover:underline cursor-pointer"
                >
                  Try again
                </button>
              </p>
            ) : (
              <>
                <Skeleton className="h-8 w-48 bg-gray-100" />
                <Skeleton className="h-20 w-full bg-gray-100" />
                <Skeleton className="h-48 w-full bg-gray-100" />
              </>
            )}
          </div>
        ) : (
          <div className="flex flex-col gap-4">
            {/* উপরে: নম্বর, তারিখ, অবস্থা, print */}
            <div className="flex flex-wrap items-start justify-between gap-3 pr-6">
              <div>
                <DialogTitle className="flex flex-wrap items-center gap-2 text-lg">
                  Order {shortOrderId(order._id)}
                  <StatusPill status={order.orderStatus} />
                </DialogTitle>
                <DialogDescription className="mt-1 text-xs text-gray-500">
                  Placed {formatDateTime(order.orderDate)} ·{" "}
                  {PAYMENT_LABELS[order.paymentMethod] || order.paymentMethod} ·{" "}
                  <span
                    className={
                      order.paymentStatus === "Paid"
                        ? "font-medium text-[#00684a]"
                        : ""
                    }
                  >
                    {paymentText}
                  </span>
                </DialogDescription>
              </div>
              <div className="flex gap-2">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => printInvoice(order) || popupBlocked()}
                >
                  <FileText className="size-4" />
                  Invoice
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => printPackingSlip(order) || popupBlocked()}
                >
                  <Printer className="size-4" />
                  Packing slip
                </Button>
              </div>
            </div>

            {/* কাজ: পরের ধাপ, Reject, নিজে বদলানো */}
            {closed ? (
              <p className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-800">
                {order.orderStatus === "Rejected"
                  ? "This order was rejected."
                  : order.cancelledBy === "customer"
                    ? "The customer cancelled this order. The items were returned to stock."
                    : "This order was cancelled."}
                {order.paymentStatus === "Refunded"
                  ? " The card payment was refunded."
                  : ""}{" "}
                Its status can't be changed.
                {order.cancelReason && (
                  <span className="mt-1 block">
                    <span className="font-medium">Reason:</span>{" "}
                    {order.cancelReason}
                    {order.cancelNote ? ` (${order.cancelNote})` : ""}
                  </span>
                )}
              </p>
            ) : (
              <div className="rounded-lg border border-[#00684a]/20 bg-[#00684a]/[0.04] p-3 sm:p-4 flex flex-col gap-3">
                {next ? (
                  <>
                    {shipping && (
                      <div>
                        <p className="mb-2 text-xs text-gray-600">
                          Add the courier details (optional). The customer will
                          see them on their order page.
                        </p>
                        {courierFields}
                      </div>
                    )}
                    <div className="flex flex-wrap items-center gap-2">
                      <Button
                        type="button"
                        disabled={saving}
                        onClick={() =>
                          changeStatus(next.status, shipping ? courier : {})
                        }
                        className="bg-[#00684a] hover:bg-[#00593f] text-white"
                      >
                        {saving && <Loader2 className="size-4 animate-spin" />}
                        {next.label}
                      </Button>
                      <Button
                        type="button"
                        variant="outline"
                        disabled={saving}
                        onClick={() => setConfirmReject(true)}
                        className="text-red-600 hover:text-red-700"
                      >
                        Reject
                      </Button>
                      {next.status === "Delivered" &&
                        order.paymentMethod === "COD" &&
                        order.paymentStatus !== "Paid" && (
                          <span className="text-xs text-gray-600">
                            Cash of {tk(order.totalAmount)} will be marked as
                            received.
                          </span>
                        )}
                    </div>
                  </>
                ) : (
                  <p className="text-sm font-medium text-[#00684a]">
                    Delivered. Nothing more to do.
                  </p>
                )}
                {/* ভুল ঠিক করতে: যেকোনো ধাপে নিজে বসানো (লুকানো থাকে) */}
                {!showManual ? (
                  <button
                    type="button"
                    onClick={() => setShowManual(true)}
                    className="self-start inline-flex items-center gap-1 text-xs text-gray-500 hover:text-gray-800 hover:underline cursor-pointer"
                  >
                    More options
                    <ChevronDown className="size-3.5" />
                  </button>
                ) : (
                  <div className="flex flex-wrap items-center gap-2 border-t border-[#00684a]/10 pt-3">
                    <span className="text-xs text-gray-600">
                      Change status:
                    </span>
                    <Select
                      value={manualStatus}
                      onValueChange={setManualStatus}
                    >
                      <SelectTrigger size="sm" className="w-40 bg-white">
                        <SelectValue placeholder="Choose" />
                      </SelectTrigger>
                      <SelectContent className="bg-white">
                        {PROGRESS.filter((s) => s !== order.orderStatus).map(
                          (status) => (
                            <SelectItem key={status} value={status}>
                              {status}
                            </SelectItem>
                          ),
                        )}
                      </SelectContent>
                    </Select>
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      disabled={!manualStatus || saving}
                      onClick={() => changeStatus(manualStatus)}
                    >
                      Update
                    </Button>
                    <button
                      type="button"
                      disabled={saving}
                      onClick={() => {
                        setShowManual(false);
                        setManualStatus("");
                      }}
                      className="text-xs text-gray-500 hover:text-gray-800 hover:underline cursor-pointer"
                    >
                      Cancel
                    </button>
                    <p className="basis-full text-xs text-gray-500">
                      Use this only to fix a mistake or skip steps.
                    </p>
                  </div>
                )}
              </div>
            )}

            <div className="grid grid-cols-1 md:grid-cols-5 gap-4">
              <div className="md:col-span-3 flex flex-col gap-4">
                {/* জিনিস আর দামের হিসাব */}
                <Block title="Items" icon={Package}>
                  <ul className="flex flex-col gap-3">
                    {(order.cartItems || []).map((item, index) => (
                      <li
                        key={`${item.productId}-${index}`}
                        className="flex items-start gap-3"
                      >
                        <img
                          src={item.image}
                          alt=""
                          className="size-12 shrink-0 rounded-md border border-gray-200 object-contain bg-white"
                        />
                        <div className="min-w-0 flex-1">
                          <p className="text-sm leading-snug">{item.title}</p>
                          <p className="text-xs text-gray-500">
                            {tk(item.price)} × {item.quantity}
                          </p>
                        </div>
                        <p className="shrink-0 text-sm font-medium tabular-nums">
                          {tk((Number(item.price) || 0) * item.quantity)}
                        </p>
                      </li>
                    ))}
                  </ul>
                  <dl className="mt-4 flex flex-col gap-1.5 border-t border-gray-100 pt-3 text-sm">
                    <div className="flex justify-between">
                      <dt className="text-gray-600">Subtotal</dt>
                      <dd className="tabular-nums">
                        {tk(orderSubtotal(order))}
                      </dd>
                    </div>
                    <div className="flex justify-between">
                      <dt className="text-gray-600">
                        Delivery{zone ? ` (${zone.label})` : ""}
                      </dt>
                      <dd className="tabular-nums">
                        {order.shippingCost ? tk(order.shippingCost) : "Free"}
                      </dd>
                    </div>
                    {order.promoDiscount > 0 && (
                      <div className="flex justify-between text-[#00684a]">
                        <dt>
                          Discount
                          {order.promoCode ? ` (${order.promoCode})` : ""}
                        </dt>
                        <dd className="tabular-nums">
                          − {tk(order.promoDiscount)}
                        </dd>
                      </div>
                    )}
                    <div className="flex justify-between border-t border-gray-100 pt-2 text-base font-bold">
                      <dt>Total</dt>
                      <dd className="tabular-nums">{tk(order.totalAmount)}</dd>
                    </div>
                  </dl>
                </Block>

                <Block title="Timeline">
                  <Timeline order={order} />
                </Block>
              </div>

              <div className="md:col-span-2 flex flex-col gap-4">
                {/* customer আর ঠিকানা */}
                <Block
                  title="Customer"
                  icon={UserRound}
                  action={
                    <button
                      type="button"
                      onClick={() => copyText(fullAddress, "Address")}
                      className="inline-flex items-center gap-1 text-xs font-medium text-[#00684a] hover:underline cursor-pointer"
                    >
                      <Copy className="size-3.5" />
                      Copy
                    </button>
                  }
                >
                  <p className="font-medium">
                    {address.name || order.fullName}
                  </p>
                  {address.phone && (
                    <a
                      href={`tel:${address.phone}`}
                      className="mt-1 inline-flex items-center gap-1.5 text-sm font-medium text-[#00684a] hover:underline"
                    >
                      <Phone className="size-3.5" />
                      {address.phone}
                    </a>
                  )}
                  <p className="mt-1 text-sm text-gray-600 leading-relaxed">
                    {address.address}
                    <br />
                    {address.city} {address.postalCode}
                  </p>
                  {order.orderNote && (
                    <p className="mt-2 rounded-md bg-amber-50 px-2 py-1.5 text-xs text-amber-900 whitespace-pre-line break-words">
                      <span className="font-semibold">Customer note: </span>
                      {order.orderNote}
                    </p>
                  )}
                </Block>

                <Block title="Order history">
                  <CustomerHistory history={history} />
                </Block>

                {showCourier && (
                  <Block title="Courier" icon={Truck}>
                    {courierFields}
                    <div className="mt-2 flex justify-end">
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        disabled={!courierChanged || courierSaving}
                        onClick={handleCourierSave}
                      >
                        {courierSaving && (
                          <Loader2 className="size-4 animate-spin" />
                        )}
                        Save
                      </Button>
                    </div>
                  </Block>
                )}

                {/* শুধু admin দেখে */}
                <Block title="Private note" icon={StickyNote}>
                  <Textarea
                    value={note}
                    maxLength={NOTE_MAX}
                    rows={3}
                    placeholder="Only admins see this. e.g. Called the customer, deliver after 5 pm."
                    onChange={(e) => setNote(e.target.value)}
                    className="text-sm"
                  />
                  <div className="mt-2 flex items-center justify-between gap-2">
                    <span className="text-[11px] text-gray-400">
                      The customer never sees this.
                    </span>
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      disabled={
                        noteSaving ||
                        note.trim() === (order.adminNote || "").trim()
                      }
                      onClick={handleNoteSave}
                    >
                      {noteSaving && (
                        <Loader2 className="size-4 animate-spin" />
                      )}
                      Save note
                    </Button>
                  </div>
                </Block>
              </div>
            </div>
          </div>
        )}
        <ConfirmDialog
          open={confirmReject}
          onOpenChange={setConfirmReject}
          title="Reject this order?"
          description={`The items will go back to stock${
            isCardPaid
              ? `, and ${tk(order?.totalAmount)} will be refunded to the customer's card`
              : ""
          }. A rejected order can't be changed again.`}
          cancelText="Go back"
          confirmText={saving ? "Rejecting…" : "Reject order"}
          onConfirm={() => changeStatus("Rejected")}
          loading={saving}
          destructive
        />
      </DialogContent>
    </Dialog>
  );
};

export default AdminOrderDetailsView;
