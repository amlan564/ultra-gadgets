import BrandLogo from "@/components/common/logo";
import CancelOrderDialog from "@/components/shopping-view/cancel-order-dialog";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import { Skeleton } from "@/components/ui/skeleton";
import { authHeaders } from "@/lib/auth-headers";
import { ORDER_STEPS, formatOrderDate } from "@/lib/order-status";
import { formatPrice } from "@/lib/product";
import { SHOP_PHONE, SHOP_PHONE_LINK } from "@/lib/data";
import { SHIPPING_ZONES } from "@/lib/shipping";
import useBuyAgain from "@/hooks/use-buy-again";
import { fetchCartItems } from "@/store/shop/cart-slice";
import { capturePayment } from "@/store/shop/order-slice";
import axios from "axios";
import { toast } from "sonner";
import {
  Check,
  CircleCheckBig,
  CircleX,
  Clock,
  Copy,
  CreditCard,
  Loader2,
  MapPin,
  Package,
  Phone,
  Printer,
  RotateCcw,
  Star,
  Truck,
  Wallet,
} from "lucide-react";
import { useEffect, useRef, useState } from "react";
import usePageTitle from "@/hooks/use-page-title";
import { useDispatch, useSelector } from "react-redux";
import {
  Link,
  Navigate,
  useLocation,
  useNavigate,
  useSearchParams,
} from "react-router-dom";

// অর্ডারের রসিদ: server থেকে অর্ডার এনে দেখায় (অর্ডার ছাড়া কখনো "Order Confirmed!" দেখায় না)।
// অর্ডার নম্বর আসে: checkout (COD) বা Payment পাতা থেকে state-এ, অথবা ব্যাংকের যাচাই পাতা (3D Secure)
// থেকে ফিরলে sessionStorage থেকে (Stripe তখন ?payment_intent=…&redirect_status=… দিয়ে পাঠায়)
const readSavedOrderId = () => {
  try {
    return JSON.parse(sessionStorage.getItem("currentOrderId") || "null");
  } catch {
    return null;
  }
};

const fetchOrder = (orderId) =>
  axios
    .get(`${import.meta.env.VITE_API_URL}/api/shop/order/details/${orderId}`, {
      headers: authHeaders(),
    })
    // canCancel: ক্রেতা এখন নিজে বাতিল করতে পারবে কিনা (server ঠিক করে)
    .then(({ data }) => ({ ...data.data, canCancel: Boolean(data.canCancel) }));

// "এরপর কী হবে": ক্রেতা জানে অর্ডার সত্যিই হয়েছে আর সামনে কী আসছে
const NEXT_STEPS = {
  COD: [
    "We'll call you to confirm your order.",
    "Your items will be packed and handed to the courier.",
    "Pay in cash when your order arrives.",
  ],
  Stripe: [
    "Your payment has been received.",
    "Your items will be packed and handed to the courier.",
    "You'll receive your order at your doorstep.",
  ],
};

// অর্ডারের ধাপ (Order placed → Confirmed → Shipped → Delivered) আর নামগুলো lib/order-status.js-এ,
// যাতে My Orders-এও একই নাম দেখায়
const TIMELINE = ORDER_STEPS;
const formatDate = formatOrderDate;

// যে অবস্থার পর অর্ডার আর এগোয় না
const FINISHED = ["Delivered", "Rejected", "Cancelled"];

// কোন অবস্থা কবে হলো: admin বদলালে server statusHistory-তে তারিখ রাখে (পুরোনো অর্ডারে থাকে না)
const statusDate = (order, status) => {
  if (status === "Pending") return order.orderDate;
  const history = order.statusHistory || [];
  for (let i = history.length - 1; i >= 0; i--) {
    if (history[i].status === status) return history[i].date;
  }
  // ইতিহাস রাখা শুরুর আগের অর্ডার: এখনকার ধাপটা শেষ কবে বদলেছিল সেটাই তার তারিখ
  if (status === order.orderStatus) return order.orderUpdateDate || null;
  return null;
};

const OrderTimeline = ({ order }) => {
  // বাতিল/ফেরত দেওয়া অর্ডারে ধাপ নয়, সোজা লাল বার্তা
  if (order.orderStatus === "Rejected" || order.orderStatus === "Cancelled") {
    const when = statusDate(order, order.orderStatus);
    const byCustomer = order.cancelledBy === "customer";
    return (
      <section className="mt-8 flex items-start gap-3 rounded-xl border border-red-200 bg-red-50 p-5 text-sm text-red-800">
        <CircleX className="size-5 shrink-0" />
        <div>
          <p className="font-semibold">
            {byCustomer
              ? "You cancelled this order"
              : `This order was ${order.orderStatus.toLowerCase()}`}
            {when ? ` on ${formatDate(when)}` : ""}
          </p>
          {byCustomer && order.cancelReason && (
            <p className="mt-0.5 text-red-700">
              Reason:{" "}
              {order.cancelReason === "Other" && order.cancelNote
                ? order.cancelNote
                : order.cancelReason}
            </p>
          )}
          <p className="mt-0.5 text-red-700">
            {order.paymentStatus === "Refunded"
              ? `Tk ${formatPrice(order.totalAmount)} was refunded to your card${
                  order.refundedAt ? ` on ${formatDate(order.refundedAt)}` : ""
                }. It can take 5–10 business days to show on your statement.`
              : byCustomer
                ? "You won't be charged for this order."
                : "Please contact us if you have any questions about this order."}
          </p>
        </div>
      </section>
    );
  }

  const current = Math.max(
    0,
    TIMELINE.findIndex((step) => step.status === order.orderStatus),
  );

  return (
    <section
      aria-label="Order status"
      className="mt-8 rounded-xl border border-gray-200 bg-white p-5 sm:p-6 shadow-sm"
    >
      <h2 className="font-semibold text-base text-gray-900">Order status</h2>
      <ol className="mt-5 grid grid-cols-4">
        {TIMELINE.map((step, i) => {
          const done = i <= current;
          const when = done ? statusDate(order, step.status) : null;
          return (
            <li
              key={step.status}
              aria-current={i === current ? "step" : undefined}
              className="relative flex flex-col items-center text-center"
            >
              {/* আগের ধাপের সাথে জোড়া দাগ */}
              {i > 0 && (
                <span
                  aria-hidden
                  className={`absolute right-1/2 top-3.5 h-0.5 w-full -translate-y-1/2 ${
                    done ? "bg-[#00684a]" : "bg-gray-200"
                  }`}
                />
              )}
              <span
                className={`relative z-10 grid size-7 place-items-center rounded-full border-2 ${
                  done
                    ? "border-[#00684a] bg-[#00684a] text-white"
                    : "border-gray-300 bg-white text-gray-400"
                } ${i === current ? "ring-4 ring-[#00684a]/15" : ""}`}
              >
                {done ? (
                  <Check className="size-3.5" strokeWidth={3} />
                ) : (
                  <span className="text-xs font-semibold">{i + 1}</span>
                )}
              </span>
              <span
                className={`mt-2 text-xs sm:text-sm ${
                  done ? "font-medium text-gray-900" : "text-gray-500"
                }`}
              >
                {step.label}
              </span>
              {when && (
                <span className="mt-0.5 text-[11px] sm:text-xs text-gray-500">
                  {formatDate(when)}
                </span>
              )}
            </li>
          );
        })}
      </ol>
    </section>
  );
};

// Order ID copy: ক্রেতা ফোনে/মেসেজে নম্বরটা দিতে পারে
const CopyOrderId = ({ id }) => {
  const [copied, setCopied] = useState(false);
  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(id);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      toast.error("Couldn't copy. Please select the order ID and copy it.");
    }
  };
  return (
    <button
      type="button"
      onClick={handleCopy}
      aria-label={copied ? "Order ID copied" : "Copy order ID"}
      title={copied ? "Copied" : "Copy order ID"}
      className="print:hidden ml-1 inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 align-middle text-xs font-medium text-[#00684a] hover:bg-[#00684a]/10 cursor-pointer"
    >
      {copied ? (
        <>
          <Check className="size-3.5" /> Copied
        </>
      ) : (
        <>
          <Copy className="size-3.5" /> Copy
        </>
      )}
    </button>
  );
};

const OrderPlaced = () => {
  const navigate = useNavigate();
  const dispatch = useDispatch();
  const { state } = useLocation();
  const { user } = useSelector((s) => s.auth);
  const [params, setParams] = useSearchParams();
  const fromRedirect = params.has("payment_intent");

  // কোন অর্ডার দেখাব: checkout/Payment পাতার state, ঠিকানার ?order=<id> (যেকোনো নিজের অর্ডারের রসিদ
  // খোলার লিঙ্ক; server দেখে নেয় অর্ডারটা এই ক্রেতার কিনা), বা ব্যাংকের পাতা থেকে ফিরলে sessionStorage
  const [orderId] = useState(
    () =>
      state?.orderId ||
      params.get("order") ||
      (fromRedirect ? readSavedOrderId() : null),
  );
  // অর্ডারের ঠিক পরে (checkout/Payment পাতা বা ব্যাংকের পাতা থেকে) এলে অভিনন্দন দেখায়;
  // My Orders-এর "Track order" (?order=) থেকে এলে শুধু অর্ডারের বিবরণ
  const [justPlaced] = useState(() => !!state?.orderId || fromRedirect);
  const [order, setOrder] = useState(null);
  // "loading" | "ready" | "failed" (ব্যাংকের পাতায় টাকা দেওয়া ব্যর্থ) | "missing" (অর্ডার পাওয়া যায়নি)
  // ব্যর্থ payment-এর পর reload দিলেও "ব্যর্থ"-ই দেখায় (state-এ মনে রাখা থাকে)
  const [status, setStatus] = useState(
    state?.paymentFailed ? "failed" : orderId ? "loading" : "missing",
  );
  const started = useRef(false);
  // browser tab: page-এর বড় লেখার সাথে মিলিয়ে
  usePageTitle(
    status === "failed" || order?.paymentStatus === "Expired"
      ? "Payment Not Completed"
      : !order
        ? null
        : order.paymentMethod === "Stripe" && order.paymentStatus !== "Paid"
          ? "Payment Pending"
          : justPlaced && order.orderStatus !== "Cancelled"
            ? "Order Confirmed"
            : "Order Details",
  );

  useEffect(() => {
    if (!orderId || started.current || state?.paymentFailed) return;
    started.current = true;
    const redirectStatus = params.get("redirect_status");
    const paymentFailed = fromRedirect && redirectStatus === "failed";
    if (fromRedirect) {
      // ঠিকানা থেকে Stripe-এর লম্বা লেখা সরায়; state রেখে দেয়, যাতে reload দিলেও একই জিনিস দেখায়
      setParams(
        {},
        {
          replace: true,
          state: { orderId, ...(paymentFailed && { paymentFailed }) },
        },
      );
    }

    const load = async () => {
      try {
        if (paymentFailed) {
          setStatus("failed");
          return;
        }
        // ব্যাংকের পাতা থেকে ফিরলে এখানে অর্ডার পাকা করে (না পারলেও server নিজেই পরে করবে)
        if (fromRedirect) {
          await dispatch(capturePayment({ orderId }));
          dispatch(fetchCartItems(user?.id));
        }
        setOrder(await fetchOrder(orderId));
        setStatus("ready");
      } catch {
        setStatus("missing");
      }
    };
    load();
  }, [orderId, fromRedirect, params, setParams, dispatch, user?.id, state]);

  // অন্য tab/app থেকে ফিরলে অবস্থা নতুন করে আনে (admin এর মধ্যে "Shipped" করলে reload ছাড়াই দেখা যায়)
  useEffect(() => {
    if (status !== "ready") return;
    const refresh = () => {
      if (document.visibilityState !== "visible") return;
      fetchOrder(orderId)
        .then(setOrder)
        .catch(() => {});
    };
    document.addEventListener("visibilitychange", refresh);
    return () => document.removeEventListener("visibilitychange", refresh);
  }, [status, orderId]);

  // "Buy again": একই জিনিস আবার cart-এ (My Orders-এর কার্ডেও একই কাজ)
  const { buyAgain, busyOrderId } = useBuyAgain();
  const buyingAgain = Boolean(busyOrderId);

  // ক্রেতা নিজে বাতিল (Shipped হওয়ার আগে পর্যন্ত); card-এ দেওয়া টাকা ফেরত যায়
  const [cancelTarget, setCancelTarget] = useState(null);
  const refreshOrder = () =>
    fetchOrder(order._id)
      .then(setOrder)
      .catch(() => {});

  // অর্ডার ছাড়া এই পাতা নেই: নিজের অর্ডারের তালিকায় পাঠায়
  if (status === "missing") return <Navigate to="/shop/account" replace />;

  if (status === "loading") return <OrderPlacedSkeleton />;

  if (status === "failed" || order?.paymentStatus === "Expired") {
    return (
      <StatusLayout
        icon={<CircleX className="size-12 text-red-500" />}
        title="Payment not completed"
        text="Your card was not charged. Please go back to checkout and try again."
      >
        <Button
          onClick={() => navigate("/shop/checkout")}
          className="bg-[#00684a] hover:bg-[#00593f]"
        >
          Back to checkout
        </Button>
      </StatusLayout>
    );
  }

  const isCard = order.paymentMethod === "Stripe";
  // card-এ টাকা এসেছে কিন্তু এখনো পাকা হয়নি (ব্যাংক যাচাই করছে / নেট সমস্যা): কিছুক্ষণের মধ্যে server পাকা করবে
  const awaitingCard = isCard && order.paymentStatus !== "Paid";
  const items = order.cartItems || [];
  const subtotal = items.reduce(
    (sum, item) => sum + Number(item.price || 0) * (item.quantity || 0),
    0,
  );
  const zone = SHIPPING_ZONES[order.shippingMethod];
  const address = order.addressInfo || {};
  const steps = NEXT_STEPS[isCard ? "Stripe" : "COD"];
  // অর্ডারের ঠিক পরেই ক্রেতা বাতিল করলে আর অভিনন্দন দেখায় না
  const celebrate = justPlaced && order.orderStatus !== "Cancelled";

  return (
    <div className="px-4 sm:px-6 xl:px-30 py-8 lg:py-10 print:p-0">
      <div className="mx-auto max-w-3xl">
        {/* শুধু print-এ: কাগজে দোকানের নাম (পাতার header তখন লুকানো থাকে) */}
        <div className="hidden print:flex items-end justify-between border-b border-gray-200 pb-4 mb-6">
          <BrandLogo size="md" />
          <div className="text-right text-xs text-gray-500">
            <p className="text-sm font-semibold text-gray-900">Order receipt</p>
            <p>Printed on {formatDate(Date.now())}</p>
          </div>
        </div>
        {/* উপরে: ফল আর অর্ডার নম্বর */}
        <div className="flex flex-col items-center text-center">
          {awaitingCard ? (
            <Clock className="size-12 text-amber-500" />
          ) : celebrate ? (
            <CircleCheckBig className="size-12 text-[#00684a]" />
          ) : (
            <span className="grid size-14 place-items-center rounded-full bg-[#00684a]/10">
              <Package className="size-7 text-[#00684a]" />
            </span>
          )}
          <h1 className="mt-4 text-2xl sm:text-3xl font-bold text-gray-900">
            {awaitingCard
              ? "Payment pending"
              : celebrate
                ? "Order Confirmed!"
                : "Order details"}
          </h1>
          <p className="mt-2 text-gray-600">
            {awaitingCard
              ? // টাকা এসেছে কিন্তু পাকা হয়নি, বা এখনো দেওয়াই হয়নি (লিঙ্ক দিয়ে খুললে): দুই ক্ষেত্রেই ঠিক কথা
                "We haven't received confirmation of your card payment yet. If you were charged, your order will be confirmed shortly; otherwise it will be cancelled automatically."
              : celebrate
                ? `Thank you${address.name ? `, ${address.name}` : ""}! Your order has been placed.`
                : `Placed on ${formatDate(order.orderDate)}`}
          </p>
          <p className="mt-3 text-sm text-gray-500">
            Order ID:{" "}
            <span className="font-mono font-medium text-gray-800 break-all">
              {order._id}
            </span>
            <CopyOrderId id={order._id} />
          </p>
        </div>

        {/* card-এর টাকা পাকা না হওয়া পর্যন্ত ধাপ দেখায় না */}
        {!awaitingCard && <OrderTimeline order={order} />}

        <div className="mt-5 grid grid-cols-1 md:grid-cols-5 print:grid-cols-5 gap-5">
          {/* বাঁয়ে: কী কেনা হলো আর টাকার হিসাব */}
          <section className="md:col-span-3 print:col-span-3 bg-white border border-gray-200 rounded-xl p-6 shadow-sm">
            <h2 className="font-semibold text-base text-gray-900 mb-4">
              Order Summary
            </h2>
            <ul className="space-y-3 mb-4">
              {items.map((item) => (
                <li key={item.productId} className="flex items-start gap-3">
                  {/* ছবি বা নামে চাপলে পণ্যের পাতা */}
                  <Link
                    to={`/shop/product/${item.productId}`}
                    tabIndex={-1}
                    aria-hidden
                    className="shrink-0"
                  >
                    <img
                      src={item.image}
                      alt=""
                      className="size-12 rounded-md border border-gray-100 object-contain bg-white"
                    />
                  </Link>
                  <div className="flex-1 min-w-0">
                    <Link
                      to={`/shop/product/${item.productId}`}
                      className="text-sm text-gray-800 line-clamp-2 hover:text-[#00684a] hover:underline"
                    >
                      {item.title}
                    </Link>
                    <p className="text-xs text-gray-500">
                      Qty: {item.quantity}
                    </p>
                    {/* হাতে পাওয়ার পর review চাওয়া (server শুধু Delivered অর্ডারের ক্রেতাকেই review দিতে দেয়) */}
                    {order.orderStatus === "Delivered" && (
                      <Link
                        to={`/shop/product/${item.productId}?tab=reviews`}
                        className="print:hidden mt-1 inline-flex items-center gap-1 text-xs font-medium text-[#00684a] hover:underline"
                      >
                        <Star className="size-3.5" /> Write a review
                      </Link>
                    )}
                  </div>
                  <p className="text-sm text-gray-800 whitespace-nowrap">
                    Tk {formatPrice(Number(item.price) * item.quantity)}
                  </p>
                </li>
              ))}
            </ul>
            <Separator />
            <dl className="space-y-2 py-4 text-sm">
              <div className="flex justify-between">
                <dt className="text-gray-600">Subtotal</dt>
                <dd className="text-gray-900">Tk {formatPrice(subtotal)}</dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-gray-600">
                  Delivery{zone ? ` (${zone.label})` : ""}
                </dt>
                <dd className="text-gray-900">
                  {order.shippingCost
                    ? `Tk ${formatPrice(order.shippingCost)}`
                    : "Free"}
                </dd>
              </div>
              {order.promoDiscount > 0 && (
                <div className="flex justify-between text-[#00684a]">
                  <dt>Promo ({order.promoCode})</dt>
                  <dd>− Tk {formatPrice(order.promoDiscount)}</dd>
                </div>
              )}
            </dl>
            <Separator />
            <div className="flex justify-between items-center pt-4">
              <span className="font-semibold text-gray-900">Total</span>
              <span className="text-xl font-bold text-gray-900">
                Tk {formatPrice(order.totalAmount)}
              </span>
            </div>
            {/* কীভাবে টাকা: card-এ দেওয়া হয়ে গেছে, নাকি হাতে দিতে হবে */}
            <div
              className={`mt-4 flex items-center gap-2 rounded-lg px-3 py-2.5 text-sm ${
                isCard
                  ? "bg-[#00684a]/[0.06] text-[#00684a]"
                  : "bg-amber-50 text-amber-800"
              }`}
            >
              {isCard ? (
                <CreditCard className="size-4 shrink-0" />
              ) : (
                <Wallet className="size-4 shrink-0" />
              )}
              {isCard
                ? awaitingCard
                  ? "Card payment is being confirmed"
                  : order.paymentStatus === "Refunded"
                    ? `Refunded to your card${
                        order.refundedAt
                          ? ` on ${formatDate(order.refundedAt)}`
                          : ""
                      }`
                    : "Paid by card"
                : order.orderStatus === "Delivered"
                  ? "Paid in cash on delivery"
                  : order.orderStatus === "Rejected" ||
                      order.orderStatus === "Cancelled"
                    ? "Cash on Delivery"
                    : `Cash on Delivery: please keep Tk ${formatPrice(order.totalAmount)} ready`}
            </div>
          </section>

          {/* ডানে: কোথায় যাবে আর এরপর কী */}
          <div className="md:col-span-2 print:col-span-2 flex flex-col gap-5">
            <section className="rounded-xl border border-[#00684a]/15 bg-[#00684a]/[0.04] p-5">
              <p className="text-xs font-semibold uppercase tracking-wide text-[#00684a]">
                {/* পৌঁছে গেলে বা বাতিল হলে "যাচ্ছে" বলা ভুল */}
                {order.orderStatus === "Delivered"
                  ? "Delivered to"
                  : FINISHED.includes(order.orderStatus)
                    ? "Delivery address"
                    : "Delivering to"}
              </p>
              <div className="mt-3 flex items-start gap-3">
                <span className="grid size-9 shrink-0 place-items-center rounded-full bg-[#00684a]/10">
                  <MapPin className="size-4 text-[#00684a]" />
                </span>
                <div className="min-w-0 text-sm">
                  <p className="font-semibold text-gray-900">{address.name}</p>
                  <p className="mt-0.5 text-gray-600 leading-relaxed">
                    {address.address}
                    <br />
                    {address.city} {address.postalCode}
                  </p>
                </div>
              </div>
              <div className="mt-3 flex flex-col gap-2 border-t border-[#00684a]/10 pt-3 text-sm text-gray-700">
                {address.phone && (
                  <p className="flex items-center gap-2">
                    <Phone className="size-3.5 text-gray-400" />
                    {address.phone}
                  </p>
                )}
                {/* কতদিনে পৌঁছাবে: পৌঁছে গেলে বা বাতিল হলে আর দরকার নেই */}
                {zone && !FINISHED.includes(order.orderStatus) && (
                  <p className="flex items-center gap-2">
                    <Truck className="size-3.5 text-gray-400" />
                    Delivered in {zone.minDays}–{zone.maxDays} days
                  </p>
                )}
                {/* দোকান ship করার সময় courier আর tracking নম্বর দিলে */}
                {order.courierName && order.orderStatus !== "Cancelled" && (
                  <p className="flex items-start gap-2">
                    <Package className="mt-0.5 size-3.5 shrink-0 text-gray-400" />
                    <span>
                      Sent with{" "}
                      <span className="font-medium">{order.courierName}</span>
                      {order.trackingNumber && (
                        <>
                          {" "}
                          · Tracking{" "}
                          <span className="font-medium tabular-nums">
                            {order.trackingNumber}
                          </span>
                        </>
                      )}
                    </span>
                  </p>
                )}
              </div>
            </section>

            {/* "এরপর কী হবে" শুধু অর্ডারের ঠিক পরে, যতক্ষণ অর্ডার এখনো শুরুর ধাপে */}
            {justPlaced && order.orderStatus === "Pending" && (
              <section className="bg-white border border-gray-200 rounded-xl p-5 shadow-sm">
                <h2 className="font-semibold text-base text-gray-900 mb-4">
                  What happens next
                </h2>
                <ol className="space-y-3">
                  {steps.map((step, i) => (
                    <li key={step} className="flex items-start gap-3 text-sm">
                      <span className="grid size-6 shrink-0 place-items-center rounded-full bg-[#00684a] text-xs font-semibold text-white">
                        {i + 1}
                      </span>
                      <span className="pt-0.5 text-gray-700">{step}</span>
                    </li>
                  ))}
                </ol>
              </section>
            )}

            {/* সাহায্য: order ID বলে ফোন করা */}
            <section className="print:hidden bg-white border border-gray-200 rounded-xl p-5 shadow-sm">
              <h2 className="font-semibold text-base text-gray-900">
                Need help with this order?
              </h2>
              <p className="mt-1 text-sm text-gray-600">
                Call us with your order ID.
              </p>
              <div className="mt-4 flex flex-col gap-2">
                <a
                  href={SHOP_PHONE_LINK}
                  className="inline-flex h-9 items-center justify-center gap-2 rounded-md border border-gray-200 px-3 text-sm font-medium text-gray-800 hover:bg-gray-50"
                >
                  <Phone className="size-4" /> {SHOP_PHONE}
                </a>
              </div>
            </section>
          </div>
        </div>

        <div className="print:hidden mt-8 flex flex-col sm:flex-row items-center justify-center gap-3">
          {/* পুরোনো অর্ডার দেখার সময় একই জিনিস আবার কেনা */}
          {!justPlaced && !awaitingCard && (
            <Button
              onClick={() => buyAgain(order)}
              disabled={buyingAgain}
              className="w-full sm:w-auto bg-[#00684a] hover:bg-[#00593f]"
            >
              {buyingAgain ? (
                <Loader2 className="size-4 animate-spin" />
              ) : (
                <RotateCcw className="size-4" />
              )}
              Buy again
            </Button>
          )}
          {order.canCancel && (
            <Button
              onClick={() => setCancelTarget(order)}
              variant="outline"
              className="w-full sm:w-auto border-red-200 text-red-600 hover:bg-red-50 hover:text-red-700"
            >
              <CircleX className="size-4" /> Cancel order
            </Button>
          )}
          <Button
            onClick={() => window.print()}
            variant="outline"
            className="w-full sm:w-auto"
          >
            <Printer className="size-4" /> Print receipt
          </Button>
          <Button
            onClick={() => navigate("/shop/account")}
            variant="outline"
            className="w-full sm:w-auto"
          >
            View My Orders
          </Button>
          {justPlaced && (
            <Button
              onClick={() => navigate("/shop/listing")}
              className="w-full sm:w-auto bg-[#00684a] hover:bg-[#00593f]"
            >
              Continue Shopping
            </Button>
          )}
        </div>

        <CancelOrderDialog
          order={cancelTarget}
          onClose={() => setCancelTarget(null)}
          onCancelled={(updated) => {
            setOrder({ ...updated, canCancel: false });
            window.scrollTo({ top: 0, behavior: "smooth" });
          }}
          // এর মধ্যে admin অবস্থা বদলে থাকলে নতুনটা দেখায় (বোতামও সরে যায়)
          onFailed={refreshOrder}
        />
      </div>
    </div>
  );
};

const StatusLayout = ({ icon, title, text, children }) => (
  <div className="flex flex-col items-center justify-center min-h-[70vh] px-6 text-center">
    {icon}
    <h1 className="mt-4 text-2xl sm:text-3xl font-bold text-gray-900">
      {title}
    </h1>
    <p className="mt-2 text-gray-600 max-w-md">{text}</p>
    <div className="mt-8 flex items-center gap-3">{children}</div>
  </div>
);

// অর্ডার আনার সময় রসিদের আকারের ধূসর কাঠামো
const OrderPlacedSkeleton = () => (
  <div
    className="px-4 sm:px-6 xl:px-30 py-8 lg:py-10"
    aria-label="Loading order"
  >
    <div className="mx-auto max-w-3xl">
      <div className="flex flex-col items-center gap-3">
        <Skeleton className="size-12 rounded-full" />
        <Skeleton className="h-8 w-60" />
        <Skeleton className="h-4 w-72 max-w-full" />
        <Skeleton className="h-4 w-56" />
      </div>
      <div className="mt-8 grid grid-cols-1 md:grid-cols-5 gap-5">
        <div className="md:col-span-3 rounded-xl border border-gray-200 bg-white p-6 space-y-4">
          <Skeleton className="h-5 w-32" />
          <Skeleton className="h-12 w-full" />
          <Skeleton className="h-4 w-full" />
          <Skeleton className="h-4 w-full" />
          <Skeleton className="h-6 w-full" />
          <Skeleton className="h-10 w-full" />
        </div>
        <div className="md:col-span-2 flex flex-col gap-5">
          <Skeleton className="h-40 w-full rounded-xl" />
          <Skeleton className="h-40 w-full rounded-xl" />
        </div>
      </div>
    </div>
  </div>
);

export default OrderPlaced;
