import { useEffect } from "react";
import usePageTitle from "@/hooks/use-page-title";
import { Link, useLocation } from "react-router-dom";
import { Ban, CreditCard, RotateCcw, ShieldCheck, Truck } from "lucide-react";
import { SHOP_PHONE, SHOP_PHONE_LINK } from "@/lib/data";
import { formatPrice } from "@/lib/product";
import {
  COD_MAX_AMOUNT,
  FREE_SHIPPING_MIN,
  SHIPPING_ZONES,
} from "@/lib/shipping";

// card-এ টাকা না দিলে এতক্ষণ পরে অর্ডার বাতিল হয় (server-এর UNPAID_HOLD_MINUTES-এর সাথে মেলানো)
const CARD_PAYMENT_MINUTES = 30;

const { inside_dhaka: inside, outside_dhaka: outside } = SHIPPING_ZONES;

// প্রতিটা অংশ footer-এর একটা লিঙ্ক (/shop/policies#delivery …)।
// এখানে শুধু সেই নিয়ম লেখা যা সাইট সত্যিই মেনে চলে; খরচ/সীমা সরাসরি code-এর মান থেকে আসে,
// তাই দাম বদলালে এই পাতাও নিজে থেকে বদলে যায়
const SECTIONS = [
  {
    id: "delivery",
    title: "Delivery Policy",
    icon: Truck,
    points: [
      `Inside Dhaka: Tk ${formatPrice(inside.price)} delivery charge, delivered in ${inside.minDays}–${inside.maxDays} days.`,
      `Outside Dhaka: Tk ${formatPrice(outside.price)} delivery charge, delivered in ${outside.minDays}–${outside.maxDays} days.`,
      "The delivery area is decided by the city in your delivery address.",
      `Delivery is free when your items cost Tk ${formatPrice(FREE_SHIPPING_MIN)} or more (before any promo code).`,
      "You can follow every step of your order (Order Placed, Confirmed, Shipped, Delivered) from My Orders in your account.",
    ],
  },
  {
    id: "payment",
    title: "Payment Policy",
    icon: CreditCard,
    points: [
      "You can pay with Cash on Delivery or by card.",
      `Cash on Delivery is available for orders up to Tk ${formatPrice(COD_MAX_AMOUNT)}. Larger orders must be paid by card.`,
      "Card payments are processed securely by Stripe. We never see or store your card details.",
      `If you choose card payment, please complete it within ${CARD_PAYMENT_MINUTES} minutes. Otherwise the order is cancelled automatically and the items go back on sale.`,
    ],
  },
  {
    id: "cancellation",
    title: "Cancellation Policy",
    icon: Ban,
    points: [
      "You can cancel an order yourself from My Orders while it is “Order Placed” or “Confirmed”.",
      "Once an order has been shipped, it can no longer be cancelled.",
      "When you cancel, we ask for a short reason. It helps us improve.",
      "We may also cancel an order if we can't fulfil it. If that happens, you'll see it on your order page.",
    ],
  },
  {
    id: "refund",
    title: "Refund Policy",
    icon: RotateCcw,
    points: [
      "If a card-paid order is cancelled, by you or by us, the full amount is refunded to the same card automatically.",
      "The refund date is shown on your order page. Depending on your bank, it can take 5–10 business days to appear on your statement.",
      "Cash on Delivery orders that are cancelled before delivery have nothing to refund, because nothing was paid.",
    ],
  },
  {
    // register-এর checkbox এখানে আসে; শুধু সেটাই লেখা যা সাইট সত্যিই করে
    id: "privacy",
    title: "Privacy Policy",
    icon: ShieldCheck,
    points: [
      "When you create an account we keep your name and email. Your password is stored only in encrypted form, so nobody, including us, can read it.",
      "If you add them, we also keep your mobile number, profile photo, delivery addresses, orders, reviews and wishlist.",
      "We use this information only to run your account and to process and deliver your orders.",
      "We do not sell or rent your personal information to anyone.",
      "Card payments are handled by Stripe. We never see or store your card number.",
      "Profile photos are stored with our image hosting provider, Cloudinary.",
      "Your browser keeps your login and your cart (if you add items before logging in) so you don't lose them. We don't use advertising or tracking cookies.",
      "You can update your name, mobile number, photo, addresses and password anytime from your account.",
    ],
  },
];

const ShoppingPolicies = () => {
  usePageTitle("Store Policies");
  const { hash } = useLocation();

  // footer-এর লিঙ্কে চাপলে সেই অংশে যায় (React Router নিজে #-এ যায় না)
  useEffect(() => {
    const target = hash && document.getElementById(hash.slice(1));
    if (target) target.scrollIntoView({ behavior: "smooth", block: "start" });
    else window.scrollTo({ top: 0 });
  }, [hash]);

  return (
    <div className="mx-4 sm:mx-6 xl:mx-30 py-8 lg:py-10">
      <h1 className="text-2xl lg:text-3xl font-bold text-gray-900">
        Store Policies
      </h1>
      <p className="mt-2 text-sm text-gray-600">
        How delivery, payment, cancellation, refunds and privacy work at
        UltraGadgets.
      </p>

      {/* অংশগুলোর ছোট সূচি */}
      <nav aria-label="Policies" className="mt-5 flex flex-wrap gap-2">
        {SECTIONS.map(({ id, title }) => (
          <Link
            key={id}
            to={`#${id}`}
            className={`rounded-full border px-3 py-1.5 text-sm font-medium transition-colors ${
              hash === `#${id}`
                ? "border-[#00684a] bg-[#00684a] text-white"
                : "border-gray-200 bg-white text-gray-700 hover:border-[#00684a]/40 hover:text-[#00684a]"
            }`}
          >
            {title}
          </Link>
        ))}
      </nav>

      <div className="mt-6 flex flex-col gap-5">
        {SECTIONS.map((item) => (
          <section
            key={item.id}
            id={item.id}
            className="scroll-mt-[124px] lg:scroll-mt-[132px] rounded-xl border border-gray-200 bg-white p-5 sm:p-6 shadow-sm"
          >
            <h2 className="flex items-center gap-2.5 text-lg font-bold text-gray-900">
              <span className="grid size-9 place-items-center rounded-full bg-[#00684a]/10">
                <item.icon className="size-5 text-[#00684a]" />
              </span>
              {item.title}
            </h2>
            <ul className="mt-4 flex list-disc flex-col gap-2 pl-5 text-sm text-gray-700 marker:text-[#00684a]">
              {item.points.map((point) => (
                <li key={point}>{point}</li>
              ))}
            </ul>
          </section>
        ))}
      </div>

      <p className="mt-6 text-sm text-gray-600">
        Questions about an order or your information? Call us at{" "}
        <a
          href={SHOP_PHONE_LINK}
          className="font-medium text-[#00684a] hover:underline"
        >
          {SHOP_PHONE}
        </a>
        .
      </p>
    </div>
  );
};

export default ShoppingPolicies;
