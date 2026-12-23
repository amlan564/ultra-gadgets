import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from "@/components/ui/breadcrumb";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import { Skeleton } from "@/components/ui/skeleton";
import { authHeaders } from "@/lib/auth-headers";
import { formatPrice } from "@/lib/product";
import { SHIPPING_ZONES } from "@/lib/shipping";
import { fetchCartItems } from "@/store/shop/cart-slice";
import { capturePayment } from "@/store/shop/order-slice";
import axios from "axios";
import { useEffect, useState } from "react";
import usePageTitle from "@/hooks/use-page-title";
import { toast } from "sonner";
import { useDispatch, useSelector } from "react-redux";
import { Link, Navigate, useLocation, useNavigate } from "react-router-dom";
import {
  Elements,
  PaymentElement,
  useStripe,
  useElements,
} from "@stripe/react-stripe-js";
import { loadStripe } from "@stripe/stripe-js";
import {
  CircleAlert,
  Clock,
  Loader2,
  Lock,
  MapPin,
  Phone,
  Truck,
} from "lucide-react";

const stripePromise = loadStripe(import.meta.env.VITE_STRIPE_PUBLISHABLE_KEY);

// Stripe-এর card ঘর সাইটের চেহারায়: সবুজ রঙ, Inter font, checkout-এর ঘরের মতো বর্ডার আর কোণ।
// (ঘরটা Stripe-এর নিজের frame-এ থাকে, তাই আমাদের CSS সেখানে পৌঁছায় না; এভাবে বলে দিতে হয়)
const STRIPE_FONTS = [
  {
    cssSrc:
      "https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600&display=swap",
  },
];
const STRIPE_APPEARANCE = {
  theme: "stripe",
  variables: {
    colorPrimary: "#00684a",
    colorText: "#111827",
    colorTextSecondary: "#4b5563",
    colorTextPlaceholder: "#9ca3af",
    colorDanger: "#dc2626",
    colorBackground: "#ffffff",
    fontFamily: "Inter, system-ui, sans-serif",
    fontSizeBase: "14px",
    borderRadius: "6px",
    spacingUnit: "4px",
  },
  rules: {
    ".Label": { fontWeight: "500", color: "#374151", marginBottom: "6px" },
    ".Input": {
      border: "1px solid #e5e7eb",
      boxShadow: "0 1px 2px rgba(0, 0, 0, 0.04)",
      padding: "10px 12px",
    },
    ".Input:focus": {
      borderColor: "#00684a",
      boxShadow: "0 0 0 3px rgba(0, 104, 74, 0.15)",
    },
    ".Input--invalid": { borderColor: "#dc2626", boxShadow: "none" },
    ".Error": { fontSize: "12px" },
  },
};
// শুধু card: Stripe-এর Link ("Secure, fast checkout with Link" আর "Save my information"-এর
// email/মোবাইলের বাক্স) বন্ধ; এখানে অচেনা, আর পাতা লম্বা করে মনোযোগ নষ্ট করে
const PAYMENT_ELEMENT_OPTIONS = {
  wallets: { link: "never", applePay: "never", googlePay: "never" },
};

// টাকা কাটা না গেলে কোন কারণ পাতায় (Pay বোতামের উপরে) দেখাব। ফাঁকা = দেখানোর দরকার নেই:
// card-এর ভুল আর ব্যাংকের "declined" Stripe নিজেই card-এর ঘরের নিচে স্থায়ী লাল লেখায় দেখায়
const getPaymentErrorMessage = (error) => {
  if (error.type === "validation_error") return "";
  if (
    error.type === "card_error" &&
    error.code !== "payment_intent_authentication_failure"
  ) {
    return "";
  }
  if (error.code === "payment_intent_authentication_failure") {
    return "Your bank could not verify this payment. Please try again or use another card.";
  }
  // payment বাতিল হয়ে গেছে (সময় পেরিয়ে, বা অন্য tab-এ আবার অর্ডার দেওয়ায়)
  if (error.type === "invalid_request_error") {
    return "This payment session is no longer valid. Please go back to checkout and place your order again.";
  }
  return "We couldn't reach the payment service. Please check your connection and try again.";
};

// শেষ এতটুকু সময়ে লাইনটা হলুদ হয়ে সময় গোনে (আগে শুধু শান্ত লাইন, যাতে তাড়ার চাপ না লাগে)
const WARN_BEFORE_MS = 5 * 60 * 1000;

// 299000 ms -> "4:59"
const formatCountdown = (ms) => {
  const total = Math.max(0, Math.ceil(ms / 1000));
  return `${Math.floor(total / 60)}:${String(total % 60).padStart(2, "0")}`;
};

const CheckoutForm = ({ orderId, totalAmount, onPayingChange }) => {
  const stripe = useStripe();
  const elements = useElements();
  const navigate = useNavigate();
  const dispatch = useDispatch();
  const { user } = useSelector((state) => state.auth);
  // টাকা কাটা চলাকালীন বোতাম বন্ধ, যাতে দুবার চাপলে দুবার চেষ্টা না হয়
  const [paying, setPaying] = useState(false);
  // Stripe-এর card ঘর আসতে এক-দুই সেকেন্ড লাগে; ততক্ষণ ধূসর কাঠামো দেখায়
  const [ready, setReady] = useState(false);
  const [loadError, setLoadError] = useState(false);
  // ব্যাংক card ফিরিয়ে দিলে তার কারণ (Pay বোতামের উপরে থেকে যায়, ভেসে উঠে মিলিয়ে যায় না)
  const [payError, setPayError] = useState("");

  // টাকা কাটা চলছে কিনা পাতাকে জানায়: তখন সময় শেষ হলেও পাতা মাঝপথে বন্ধ হয় না
  useEffect(() => {
    onPayingChange?.(paying);
  }, [paying, onPayingChange]);

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (!stripe || !elements || !ready || paying) return;
    setPaying(true);
    setPayError("");

    const { error, paymentIntent } = await stripe.confirmPayment({
      elements,
      confirmParams: {
        // ব্যাংকের যাচাই পাতায় যেতে হলে ফিরে এখানে আসে; Order Placed পাতা অর্ডার পাকা করে
        return_url: `${window.location.origin}/shop/order-placed`,
      },
      redirect: "if_required",
    });

    if (error) {
      // যেসব কারণ Stripe card-এর ঘরে দেখায় না (ব্যাংকের যাচাই ব্যর্থ, session বাতিল, নেট সমস্যা),
      // সেগুলো Pay বোতামের উপরে স্থায়ীভাবে দেখায়
      setPayError(getPaymentErrorMessage(error));
      setPaying(false);
      return;
    }

    if (paymentIntent?.status === "succeeded") {
      const data = await dispatch(capturePayment({ orderId }));
      // cart server-এ খালি হয়েছে; header-এর সংখ্যাও মিলিয়ে নেয়
      dispatch(fetchCartItems(user?.id));
      if (data?.payload?.success) {
        toast.success("Payment completed successfully");
      } else {
        // টাকা কেটেছে কিন্তু নিশ্চিত করা যায়নি (যেমন নেট চলে গেছে): server নিজেই কিছুক্ষণ পরে পাকা করবে
        toast("Payment received. Your order will be confirmed shortly.", {
          duration: 6000,
        });
      }
      navigate("/shop/order-placed", { replace: true, state: { orderId } });
      return;
    }

    // ব্যাংক এখনো যাচাই করছে
    toast("Your payment is being processed. We'll confirm your order soon.", {
      duration: 6000,
    });
    navigate("/shop/order-placed", { replace: true, state: { orderId } });
  };

  return (
    <form
      onSubmit={handleSubmit}
      className="bg-white border border-gray-200 rounded-xl p-6 shadow-sm"
    >
      <h2 className="font-semibold text-base text-gray-900 mb-4">
        Card details
      </h2>
      {loadError ? (
        <p className="text-sm text-red-600">
          The payment form could not load. Please check your connection and
          refresh the page.
        </p>
      ) : (
        <>
          {!ready && (
            <div className="space-y-3" aria-label="Loading payment form">
              <Skeleton className="h-4 w-24" />
              <Skeleton className="h-11 w-full" />
              <div className="grid grid-cols-2 gap-3">
                <Skeleton className="h-11" />
                <Skeleton className="h-11" />
              </div>
              <Skeleton className="h-11 w-full" />
            </div>
          )}
          {/* ঘর তৈরি হতে থাকে লুকিয়ে, তৈরি হলে দেখায় */}
          <div className={ready ? "" : "h-0 overflow-hidden"}>
            <PaymentElement
              options={PAYMENT_ELEMENT_OPTIONS}
              onReady={() => setReady(true)}
              onLoadError={() => setLoadError(true)}
            />
          </div>
        </>
      )}
      {payError && (
        <div
          role="alert"
          className="mt-4 flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 px-3 py-2.5 text-sm text-red-700"
        >
          <CircleAlert className="mt-0.5 size-4 shrink-0" />
          <div>
            <p className="font-medium">Payment failed</p>
            <p>{payError}</p>
          </div>
        </div>
      )}
      <Button
        type="submit"
        disabled={!stripe || !elements || !ready || paying}
        aria-busy={paying}
        className="w-full mt-5 bg-[#00684a] hover:bg-[#00593f] text-white font-semibold"
        size="lg"
      >
        {paying ? (
          <>
            <Loader2 className="size-4 animate-spin" />
            Processing payment…
          </>
        ) : totalAmount ? (
          `Pay Tk ${formatPrice(totalAmount)}`
        ) : (
          "Pay now"
        )}
      </Button>
      <p className="mt-3 flex items-center justify-center gap-1.5 text-xs text-gray-500">
        <Lock className="size-3" />
        Payments are processed securely by Stripe
      </p>
      {!paying && (
        <p className="mt-4 text-center text-sm">
          <Link to="/shop/checkout" className="text-[#00684a] hover:underline">
            Back to checkout
          </Link>
        </p>
      )}
    </form>
  );
};

// কী কিনছে, কোথায় যাবে, কত টাকা (server-এ রাখা অর্ডার থেকে, তাই যা কাটা হবে ঠিক তাই দেখায়)
const PaymentSummary = ({ order }) => {
  if (!order) {
    return (
      <div className="bg-white border border-gray-200 rounded-xl p-6 shadow-sm space-y-4">
        <Skeleton className="h-5 w-32" />
        <Skeleton className="h-12 w-full" />
        <Skeleton className="h-4 w-full" />
        <Skeleton className="h-4 w-full" />
        <Skeleton className="h-6 w-full" />
      </div>
    );
  }
  const items = order.cartItems || [];
  const itemCount = items.reduce((n, item) => n + (item.quantity || 0), 0);
  const subtotal = items.reduce(
    (sum, item) => sum + Number(item.price || 0) * (item.quantity || 0),
    0,
  );
  const zone = SHIPPING_ZONES[order.shippingMethod];
  const zoneLabel = zone?.label;
  const address = order.addressInfo || {};

  return (
    <div className="bg-white border border-gray-200 rounded-xl p-6 shadow-sm">
      <h2 className="font-semibold text-base text-gray-900 mb-4">
        Order Summary
      </h2>
      <ul className="space-y-3 mb-4">
        {items.map((item) => (
          <li key={item.productId} className="flex items-start gap-3">
            <img
              src={item.image}
              alt=""
              className="size-12 shrink-0 rounded-md border border-gray-100 object-contain bg-white"
            />
            <div className="flex-1 min-w-0">
              <p className="text-sm text-gray-800 line-clamp-2">{item.title}</p>
              <p className="text-xs text-gray-500">Qty: {item.quantity}</p>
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
          <dt className="text-gray-600">
            Subtotal ({itemCount} {itemCount === 1 ? "item" : "items"})
          </dt>
          <dd className="text-gray-900">Tk {formatPrice(subtotal)}</dd>
        </div>
        <div className="flex justify-between">
          <dt className="text-gray-600">
            Delivery{zoneLabel ? ` (${zoneLabel})` : ""}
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
      {/* কোথায় যাবে: নাম, ঠিকানা, ফোন আর কত দিনে; ভুল থাকলে checkout-এ গিয়ে বদলানো যায় */}
      <div className="mt-5 rounded-lg border border-[#00684a]/15 bg-[#00684a]/[0.04] p-4">
        <div className="flex items-center justify-between">
          <p className="text-xs font-semibold uppercase tracking-wide text-[#00684a]">
            Delivering to
          </p>
          <Link
            to="/shop/checkout"
            className="text-xs font-medium text-[#00684a] hover:underline"
          >
            Change
          </Link>
        </div>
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
          {zone && (
            <p className="flex items-center gap-2">
              <Truck className="size-3.5 text-gray-400" />
              {zone.label} · Delivered in {zone.minDays}–{zone.maxDays} days
            </p>
          )}
        </div>
      </div>
    </div>
  );
};

const Payment = () => {
  usePageTitle("Payment");
  const { state } = useLocation();
  const { orderId, clientSecret, totalAmount } = state || {};
  // server থেকে অর্ডার: সারাংশ দেখাতে, আর অর্ডারটা এখনো টাকার অপেক্ষায় কিনা জানতে
  const [order, setOrder] = useState(null);
  const [loadFailed, setLoadFailed] = useState(false);
  // server বলে দেয় অর্ডার কখন বাতিল হবে (expiresAt, server-এর ঘড়িতে), আর
  // clockOffset = server-এর ঘড়ি − ক্রেতার ঘড়ি; ক্রেতার ঘড়ি ভুল থাকলেও বাকি সময় ঠিক দেখায়
  const [hold, setHold] = useState({ expiresAt: null, clockOffset: 0 });
  // টাকা কাটা চলছে (তখন সময় শেষ হলেও "expired" দেখায় না; server নিজে দেখে টাকা এসেছে কিনা)
  const [paying, setPaying] = useState(false);
  // প্রতি সেকেন্ডে এখনকার সময় (বাকি সময় হিসাবের জন্য)
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    if (!orderId) return;
    let active = true;
    let loaded = false;
    const loadOrder = () => {
      const sentAt = Date.now();
      return (
        axios
          .get(
            `${import.meta.env.VITE_API_URL}/api/shop/order/details/${orderId}`,
            { headers: authHeaders() },
          )
          .then(({ data }) => {
            loaded = true;
            if (!active) return;
            setOrder(data.data);
            // server উত্তর বানিয়েছে মোটামুটি যাওয়া-আসার মাঝামাঝি সময়ে
            const receivedAt = Date.now();
            const clockOffset = data.serverTime
              ? data.serverTime - (sentAt + receivedAt) / 2
              : 0;
            setHold({ expiresAt: data.holdExpiresAt ?? null, clockOffset });
          })
          // শুধু প্রথমবার না পেলে "link no longer valid"; পরে নেট সমস্যা হলে আগের তথ্যই থাকে
          .catch(() => active && !loaded && setLoadFailed(true))
      );
    };
    loadOrder();
    // অন্য tab থেকে ফিরে এলে আবার দেখে: এর মধ্যে টাকা দেওয়া বা বাতিল হয়ে থাকতে পারে
    const onVisible = () => {
      if (document.visibilityState === "visible") loadOrder();
    };
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      active = false;
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [orderId]);

  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);

  if (!orderId || !clientSecret || loadFailed) {
    return (
      <PaymentMessage text="This payment link is no longer valid. Please go back to checkout and place your order again." />
    );
  }
  // এর মধ্যে টাকা দেওয়া হয়ে গেছে (যেমন অন্য tab-এ)
  if (order?.paymentStatus === "Paid") {
    return <Navigate to="/shop/order-placed" replace state={{ orderId }} />;
  }
  // সময় পেরিয়ে বাতিল হয়ে গেছে, বা আবার Place Order চাপায় নতুন অর্ডার হয়েছে
  if (order && order.paymentStatus !== "Pending") {
    return (
      <PaymentMessage text="This payment session has expired. Please go back to checkout and place your order again." />
    );
  }

  // বাকি সময় server-এর ঘড়িতে: অর্ডার বাতিলের সময় − (ক্রেতার এখনকার সময় + দুই ঘড়ির পার্থক্য)
  const { expiresAt, clockOffset } = hold;
  const remaining = expiresAt ? expiresAt - (now + clockOffset) : null;
  // কত মিনিট আটকে থাকে (server থেকে আসা সময় দিয়ে; সংখ্যাটা শুধু server-এ লেখা)
  const holdMinutes =
    expiresAt && order?.orderDate
      ? Math.round((expiresAt - new Date(order.orderDate).getTime()) / 60000)
      : null;

  // সময় শেষ: আর টাকা দিতে দেয় না (টাকা কাটা চলাকালীন হলে শেষ হতে দেয়)
  if (remaining !== null && remaining <= 0 && !paying) {
    return (
      <PaymentMessage text="This payment session has expired and your items have been released. Please go back to checkout and place your order again." />
    );
  }

  // "until 3:55 AM" ক্রেতার নিজের ঘড়ির হিসাবে দেখায় (সে তো নিজের ঘড়িই দেখে)
  const holdUntil = expiresAt
    ? new Date(expiresAt - clockOffset).toLocaleTimeString("en-US", {
        hour: "numeric",
        minute: "2-digit",
      })
    : null;
  const warn = remaining !== null && remaining <= WARN_BEFORE_MS;

  return (
    <div className="min-h-screen pb-10">
      <div className="px-4 sm:px-6 xl:px-30 pt-5 lg:pt-6 mb-6">
        <Breadcrumb>
          <BreadcrumbList className="text-xs sm:text-sm">
            <BreadcrumbItem>
              <BreadcrumbLink asChild>
                <Link to="/shop/home" className="hover:text-[#00684a]">
                  Home
                </Link>
              </BreadcrumbLink>
            </BreadcrumbItem>
            <BreadcrumbSeparator />
            <BreadcrumbItem>
              <BreadcrumbLink asChild>
                <Link to="/shop/cart" className="hover:text-[#00684a]">
                  Shopping Cart
                </Link>
              </BreadcrumbLink>
            </BreadcrumbItem>
            <BreadcrumbSeparator />
            <BreadcrumbItem>
              <BreadcrumbLink asChild>
                <Link to="/shop/checkout" className="hover:text-[#00684a]">
                  Checkout
                </Link>
              </BreadcrumbLink>
            </BreadcrumbItem>
            <BreadcrumbSeparator />
            <BreadcrumbItem>
              <BreadcrumbPage>Payment</BreadcrumbPage>
            </BreadcrumbItem>
          </BreadcrumbList>
        </Breadcrumb>
        <h1 className="mt-3 text-xl sm:text-2xl font-bold text-gray-900">
          Complete Your Payment
        </h1>
        {holdUntil &&
          (warn ? (
            // শেষ ৫ মিনিট: হলুদ, সেকেন্ড ধরে গোনে
            <p className="mt-2 inline-flex items-center gap-1.5 rounded-md bg-amber-50 border border-amber-200 px-2.5 py-1 text-sm font-medium text-amber-800">
              <Clock className="size-4 text-amber-500" />
              <span>
                Only{" "}
                <span className="tabular-nums">
                  {formatCountdown(remaining)}
                </span>{" "}
                left to complete your payment
              </span>
            </p>
          ) : (
            // স্বাভাবিক সময়: সবুজ (সব ঠিক আছে); শেষ ৫ মিনিটে উপরের হলুদ বাক্স
            <p className="mt-2 flex items-center gap-1.5 text-sm text-gray-600">
              <Clock className="size-4 text-[#00684a]" />
              Your items are reserved for {holdMinutes} minutes (until{" "}
              {holdUntil}).
            </p>
          ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-5 gap-5 px-4 sm:px-6 xl:px-30 lg:items-start">
        <div className="lg:col-span-3">
          <Elements
            stripe={stripePromise}
            options={{
              clientSecret,
              appearance: STRIPE_APPEARANCE,
              fonts: STRIPE_FONTS,
            }}
          >
            <CheckoutForm
              orderId={orderId}
              totalAmount={order?.totalAmount ?? totalAmount}
              onPayingChange={setPaying}
            />
          </Elements>
        </div>
        <div className="lg:col-span-2 lg:sticky lg:top-[132px]">
          <PaymentSummary order={order} />
        </div>
      </div>
    </div>
  );
};

const PaymentMessage = ({ text }) => (
  <div className="flex flex-col justify-center items-center gap-4 min-h-[70vh] px-6 text-center">
    <p className="text-gray-700 max-w-md">{text}</p>
    <Button asChild className="bg-[#00684a] hover:bg-[#00593f]">
      <Link to="/shop/checkout">Back to checkout</Link>
    </Button>
  </div>
);

export default Payment;
