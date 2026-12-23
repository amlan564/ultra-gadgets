import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from "@/components/ui/breadcrumb";
import { Button } from "@/components/ui/button";
import AddressForm from "@/components/shopping-view/address-form";
import {
  EMPTY_ADDRESS,
  newAddressValues,
  MAX_ADDRESSES,
  toAddressFormValues,
} from "@/lib/address";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Separator } from "@/components/ui/separator";
import {
  addAddress,
  deleteAddress,
  fetchAllAddress,
  updateAddress,
} from "@/store/shop/address-slice";
import { createOrder } from "@/store/shop/order-slice";
import { fetchCartItems } from "@/store/shop/cart-slice";
import { authHeaders } from "@/lib/auth-headers";
import { getCartTotals } from "@/lib/cart";
import { formatPrice } from "@/lib/product";
import {
  COD_MAX_AMOUNT,
  FREE_SHIPPING_MIN,
  getShippingCost,
  getShippingZone,
  SHIPPING_ZONES,
} from "@/lib/shipping";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import axios from "axios";
import {
  Check,
  CreditCard,
  Loader2,
  Pencil,
  Plus,
  ShoppingCart,
  Tag,
  Trash2,
  Truck,
  Wallet,
  X,
} from "lucide-react";
import { useEffect, useRef, useState } from "react";
import usePageTitle from "@/hooks/use-page-title";
import { toast } from "sonner";
import { useDispatch, useSelector } from "react-redux";
import { Link, useNavigate } from "react-router-dom";

// delivery খরচ ঠিকানার শহর থেকে (lib/shipping.js); আসল হিসাব server করে।
// promo code-এর তালিকা ইচ্ছা করে এখানে নেই: server যাচাই করে, যাতে browser-এর কোড দেখে কেউ code না জানে

// refresh দিলেও যা থেকে যায় (শুধু এই tab-এ; অর্ডার হলে মুছে যায়)
const NOTE_KEY = "checkout:note";
const PAYMENT_KEY = "checkout:payment";

// একজন সর্বোচ্চ কয়টা address রাখতে পারে

// delivery note-এ এক চাপে বসানো যায় এমন লেখা (মোবাইলে টাইপ কম)
const NOTE_SUGGESTIONS = [
  "Call before delivery",
  "Leave at reception",
  "Deliver after 5 PM",
];

// নোটে লেখাটা থাকলে সরায়, না থাকলে ". " দিয়ে শেষে জোড়ে (ক্রেতার নিজের লেখা ঠিক থাকে)
const toggleNoteText = (note, text) => {
  if (note.includes(text)) {
    return note
      .replace(new RegExp(`(^|\\.\\s*)${text}(?=\\.|$)`), "$1")
      .replace(/\.\s*\./g, ".")
      .replace(/^\s*\.\s*/, "")
      .replace(/\s*\.\s*$/, "")
      .trim();
  }
  const base = note.trim().replace(/[.\s]*$/, "");
  return (base ? `${base}. ${text}` : text).slice(0, 300);
};

// step: ধাপের নম্বর; done হলে নম্বরের জায়গায় ✓ (ক্রেতা বোঝে কোন ধাপ শেষ)
// error: Place Order চাপার পর এই ধাপে কিছু বাকি থাকলে লাল দাগ আর কারণ দেখায়
// scroll-mt: এখানে scroll করে আনলে উপরের আটকে থাকা header-এর নিচে যেন ঢাকা না পড়ে
const SectionCard = ({ id, step, title, done = false, error, children }) => (
  <div
    id={id}
    className={`scroll-mt-[124px] lg:scroll-mt-[132px] bg-white border rounded-xl p-6 shadow-sm transition-colors ${
      error ? "border-red-400 ring-2 ring-red-100" : "border-gray-200"
    }`}
  >
    <div className={`flex items-center gap-3 ${error ? "mb-2" : "mb-5"}`}>
      {step && (
        <span
          className={`grid place-items-center size-6 shrink-0 rounded-full text-xs font-semibold ${
            done ? "bg-[#00684a] text-white" : "bg-gray-100 text-gray-600"
          }`}
          aria-hidden="true"
        >
          {done ? <Check className="size-3.5" /> : step}
        </span>
      )}
      <h3 className="font-semibold text-base text-gray-900">{title}</h3>
    </div>
    {error && (
      <p role="alert" className="mb-4 text-sm text-red-600">
        {error}
      </p>
    )}
    {children}
  </div>
);

const ShoppingCheckoutPage = () => {
  usePageTitle("Checkout");
  const { cartItems, hasFetched } = useSelector((state) => state.shopCart);
  const { user } = useSelector((state) => state.auth);
  const { addressList } = useSelector((state) => state.shopAddress);
  const dispatch = useDispatch();
  const navigate = useNavigate();

  const [selectedAddress, setSelectedAddress] = useState(null);
  // বাংলাদেশে বেশিরভাগ ক্রেতা Cash on Delivery নেয়; refresh দিলেও আগের বাছাই থাকে
  const [selectedPayment, setSelectedPayment] = useState(() =>
    sessionStorage.getItem(PAYMENT_KEY) === "stripe" ? "stripe" : "cod",
  );
  const [showAddressForm, setShowAddressForm] = useState(false);
  const [promoCode, setPromoCode] = useState("");
  const [appliedPromo, setAppliedPromo] = useState(null);
  const [promoDiscount, setPromoDiscount] = useState(0);
  // free delivery code: ছাড় = delivery খরচ (ঠিকানা বদলালে নিজে থেকে বদলায়)
  const [promoFreeShipping, setPromoFreeShipping] = useState(false);
  const [applyingPromo, setApplyingPromo] = useState(false);
  // ভুল promo-র লেখা ঘরের ঠিক নিচে (toast দ্রুত মিলিয়ে যায়)
  const [promoError, setPromoError] = useState("");
  // এখন কোনো promo চালু আছে কিনা (server জানায়); না থাকলে promo অংশই দেখায় না
  const [promoAvailable, setPromoAvailable] = useState(false);
  // promo ঘর শুরুতে বন্ধ, শুধু "Have a promo code?" লিঙ্ক (code না থাকা ক্রেতা খুঁজতে চলে যায় না)
  const [showPromoInput, setShowPromoInput] = useState(false);
  const promoInputRef = useRef(null);
  // অর্ডার পাঠানো চলছে (এর মধ্যে আবার চাপলে দ্বিতীয় অর্ডার হয় না)
  const [placingOrder, setPlacingOrder] = useState(false);
  // state বদলাতে এক মুহূর্ত লাগে; একই মুহূর্তে দুটো click এলে ref সঙ্গে সঙ্গে আটকায়
  const placingRef = useRef(false);
  // Place Order চাপার পর কোন ধাপে কিছু বাকি ("address" / "payment"); ঠিক হলে লাল দাগ নিজেই চলে যায়
  const [attention, setAttention] = useState(null);
  const [currentUpdatedId, setCurrentUpdatedId] = useState(null);
  // কোন address মোছার আগে "নিশ্চিত?" জিজ্ঞেস করা হচ্ছে
  const [confirmDeleteId, setConfirmDeleteId] = useState(null);
  // ঠিকানার ফর্ম খোলার সময় তার শুরুর মান (নতুন হলে খালি + নিজের নাম, edit হলে সেই ঠিকানা)
  const [addressFormInitial, setAddressFormInitial] = useState(EMPTY_ADDRESS);
  // ডেলিভারির জন্য ক্রেতার ছোট নোট (ঐচ্ছিক)
  // refresh দিলেও লেখা নোট হারায় না (অর্ডার হয়ে গেলে মুছে যায়)
  const [orderNote, setOrderNote] = useState(
    () => sessionStorage.getItem(NOTE_KEY) || "",
  );
  // note-এর ঘর শুরুতে বন্ধ (শুধু লিঙ্ক); আগে থেকে লেখা থাকলে (refresh-এর পরে) খোলা থাকে
  const [showNoteInput, setShowNoteInput] = useState(() =>
    Boolean(sessionStorage.getItem(NOTE_KEY)),
  );
  const noteInputRef = useRef(null);
  // address-এর তালিকা server থেকে এসেছে কিনা (তার আগে "address নেই" ধরে নেওয়া যায় না)
  const [addressesLoaded, setAddressesLoaded] = useState(false);

  useEffect(() => {
    if (!user?.id) return;
    dispatch(fetchAllAddress(user?.id)).finally(() => setAddressesLoaded(true));
  }, [dispatch, user?.id]);

  // promo ঘর খুললে cursor সেখানে যায়, কিন্তু পাতা নড়ে না
  // (autoFocus দিলে sticky summary-র কারণে browser পাতা footer পর্যন্ত নামিয়ে দিত)
  useEffect(() => {
    if (showPromoInput) promoInputRef.current?.focus({ preventScroll: true });
  }, [showPromoInput]);

  useEffect(() => {
    let ignore = false;
    axios
      .get(`${import.meta.env.VITE_API_URL}/api/shop/order/promo-status`, {
        headers: authHeaders(),
      })
      .then(({ data }) => {
        if (!ignore) setPromoAvailable(Boolean(data?.active));
      })
      .catch(() => {
        // জানা না গেলে লুকিয়েই রাখে
      });
    return () => {
      ignore = true;
    };
  }, []);

  // একটাও address না থাকলে ফর্ম নিজে থেকে খোলা থাকে (আগে "Add New Address" চাপতে হতো);
  // প্রাপকের নাম আর ফোনে ক্রেতার নিজের নাম আর Profile-এর নম্বর আগে থেকে বসানো থাকে
  useEffect(() => {
    if (addressesLoaded && !addressList?.length) {
      setAddressFormInitial(newAddressValues(user));
      setShowAddressForm(true);
    }
  }, [addressesLoaded, addressList?.length, user?.fullName, user?.phone]);

  // কোনো address বাছাই না থাকলে (বা বাছাই করাটা মুছে গেলে) default-টা, না থাকলে প্রথমটা বাছাই হয়।
  // বাছাই করাটা edit হলে তালিকার নতুন কপিটা নেয়, যাতে delivery খরচ সঙ্গে সঙ্গে নতুন জেলা দেখে বদলায়
  useEffect(() => {
    const list = addressList || [];
    const fresh = list.find((a) => a._id === selectedAddress?._id);
    if (fresh) {
      if (fresh !== selectedAddress) setSelectedAddress(fresh);
    } else {
      setSelectedAddress(list.find((a) => a.isDefault) || list[0] || null);
    }
  }, [addressList, selectedAddress]);

  // নোট আর পেমেন্টের বাছাই এই tab-এ রেখে দেয় (refresh দিলে ফিরে আসে)
  useEffect(() => {
    if (orderNote) sessionStorage.setItem(NOTE_KEY, orderNote);
    else sessionStorage.removeItem(NOTE_KEY);
  }, [orderNote]);
  useEffect(() => {
    sessionStorage.setItem(PAYMENT_KEY, selectedPayment);
  }, [selectedPayment]);

  // ঠিকানার শহর ঢাকা হলে ভেতরে (Tk 60), নইলে বাইরে (Tk 120); address না থাকলে এখনো জানা নেই
  const shippingZone = selectedAddress
    ? getShippingZone(selectedAddress.city)
    : null;

  const items = cartItems?.items || [];
  // দাম, ছাড়, stock-এর সমস্যা আর মোট জিনিস (cart page-এর একই নিয়ম)
  const { infos, subtotal, totalSaving, totalQuantity, hasIssues } =
    getCartTotals(items);
  // বড় অর্ডারে delivery free (server-এর একই সীমা)
  const freeDelivery = subtotal >= FREE_SHIPPING_MIN;
  const shippingCost = getShippingCost(shippingZone, subtotal);
  // server-এর মতোই: ছাড় কখনো subtotal-এর চেয়ে বেশি না;
  // free delivery code-এ ছাড় = delivery খরচ
  const appliedDiscount = promoFreeShipping
    ? shippingZone
      ? Number(shippingCost) || 0
      : 0
    : Math.min(promoDiscount, subtotal);
  const totalAmount = subtotal + shippingCost - appliedDiscount;
  // বড় অর্ডারে COD চলে না (server-ও আটকায়)
  const codAllowed = totalAmount <= COD_MAX_AMOUNT;

  // COD বাছাই থাকা অবস্থায় মোট টাকা সীমা পেরোলে card-এ সরিয়ে দেয়
  useEffect(() => {
    if (!codAllowed && selectedPayment === "cod") setSelectedPayment("stripe");
  }, [codAllowed, selectedPayment]);

  // ঠিক হলে true, ভুল হলে false (Place Order-ও এটা ব্যবহার করে)
  const handleApplyPromo = async ({ beforeOrder = false } = {}) => {
    const code = promoCode.trim();
    if (!code || applyingPromo) return false;
    setApplyingPromo(true);
    setPromoError("");
    try {
      const { data } = await axios.post(
        `${import.meta.env.VITE_API_URL}/api/shop/order/validate-promo`,
        { code },
        { headers: authHeaders() },
      );
      setAppliedPromo(data.code);
      setPromoDiscount(data.discount);
      setPromoFreeShipping(Boolean(data.freeShipping));
      const offText = data.freeShipping
        ? "free delivery"
        : `Tk ${formatPrice(data.discount)} off`;
      toast.success(
        beforeOrder
          ? `Promo applied (${offText}). Check your new total, then place your order.`
          : `Promo applied! ${offText.charAt(0).toUpperCase()}${offText.slice(1)}`,
        beforeOrder ? { duration: 5000 } : undefined,
      );
      return true;
    } catch (error) {
      setPromoError(error?.response?.data?.message || "Invalid promo code");
      return false;
    } finally {
      setApplyingPromo(false);
    }
  };

  // promo ঘরে ক্রেতার চোখ নিয়ে যায় (মোবাইলে summary নিচে থাকে; desktop-এ sticky, আগেই দেখা যায়)
  const showPromoField = () => {
    const input = promoInputRef.current;
    if (!input) return;
    if (window.innerWidth < 1024) {
      input.scrollIntoView({ block: "center", behavior: "smooth" });
    }
    input.focus({ preventScroll: true });
  };

  const handleRemovePromo = () => {
    setAppliedPromo(null);
    setPromoDiscount(0);
    setPromoFreeShipping(false);
    setPromoCode("");
    setPromoError("");
    setShowPromoInput(false);
  };

  // ফর্ম বন্ধ করে খালি করে
  const resetAddressForm = () => {
    setShowAddressForm(false);
    setCurrentUpdatedId(null);
  };

  // নতুন address-এর ফর্ম খোলে; নিজের নাম আগে থেকে বসানো (অন্য কারো কাছে পাঠালে বদলে নেবে)
  const openNewAddressForm = () => {
    setCurrentUpdatedId(null);
    setAddressFormInitial(newAddressValues(user));
    setShowAddressForm(true);
  };

  // ফর্মের Save: ফর্ম থেকে আসা মান দিয়ে নতুন ঠিকানা যোগ বা পুরনোটা বদলায়
  const handleManageAddress = (newAddress) => {
    if (addressList?.length >= MAX_ADDRESSES && currentUpdatedId === null) {
      toast.error(`You can add maximum ${MAX_ADDRESSES} addresses`);
      return;
    }

    if (currentUpdatedId !== null) {
      return dispatch(
        updateAddress({
          userId: user?.id,
          addressId: currentUpdatedId,
          formData: newAddress,
        }),
      ).then((data) => {
        if (data?.payload?.success) {
          dispatch(fetchAllAddress(user?.id));
          resetAddressForm();
          toast.success("Address updated");
        } else {
          toast.error(data?.payload?.message || "Could not update the address");
        }
      });
    } else {
      return dispatch(addAddress({ ...newAddress, userId: user?.id })).then(
        (data) => {
          if (data?.payload?.success) {
            // নতুন address-টাই বাছাই করে দেয় (তালিকা নতুন করে আসার পরে, নইলে প্রথমটায় ফিরে যেত)
            const added = data.payload.data;
            dispatch(fetchAllAddress(user?.id)).then(() => {
              if (added) setSelectedAddress(added);
            });
            resetAddressForm();
            toast.success("Address added");
          } else {
            toast.error(data?.payload?.message || "Could not save the address");
          }
        },
      );
    }
  };

  const handleEditAddress = (addr) => {
    setCurrentUpdatedId(addr._id);
    setAddressFormInitial(toAddressFormValues(addr, user?.fullName || ""));
    setShowAddressForm(true);
  };

  const handleDeleteAddress = (addr) => {
    dispatch(deleteAddress({ userId: user?.id, addressId: addr._id })).then(
      (data) => {
        setConfirmDeleteId(null);
        if (data?.payload?.success) {
          dispatch(fetchAllAddress(user?.id));
          toast.success("Address deleted");
        } else {
          toast.error(data?.payload?.message || "Could not delete the address");
        }
      },
    );
  };

  // এই address-টা default করে (পরের বার checkout-এ এটাই আগে থেকে বাছাই থাকবে)
  const handleSetDefault = (addr) => {
    dispatch(
      updateAddress({
        userId: user?.id,
        addressId: addr._id,
        formData: { isDefault: true },
      }),
    ).then((data) => {
      if (data?.payload?.success) {
        // তালিকা নতুন করে আসার পরে এটাকেই বাছাই করে
        dispatch(fetchAllAddress(user?.id)).then(() =>
          setSelectedAddress(data.payload.data),
        );
        toast.success("Default address updated");
      } else {
        toast.error(data?.payload?.message || "Could not update the address");
      }
    });
  };

  // শুধু ক্রেতার বাছাই পাঠানো হয়। কী কী কেনা হচ্ছে, দাম আর মোট টাকা server নিজে
  // database থেকে হিসাব করে (এখানের দাম বদলে কম টাকায় অর্ডার করা যায় না)
  const buildOrderData = (paymentMethod) => ({
    addressInfo: { addressId: selectedAddress?._id },
    orderNote: orderNote.trim(),
    paymentMethod,
    promoCode: appliedPromo || "",
    // পাতায় দেখানো মোট: server মিলিয়ে দেখে, না মিললে অর্ডার নেয় না
    expectedTotal: totalAmount,
  });

  // অর্ডার না হলে: দাম বা promo বদলে গিয়ে থাকলে পাতার হিসাব নতুন করে, বাকি ক্ষেত্রে শুধু কারণ দেখায়
  const handleOrderError = async (payload, fallback) => {
    if (payload?.code === "PROMO_INVALID") {
      // লাগানো code আর চলে না (বন্ধ, মেয়াদ শেষ, সীমা শেষ …): সরিয়ে দেয়, মোট নিজে থেকেই নতুন হয়
      handleRemovePromo();
      const generic = /invalid or expired/i.test(payload.message || "");
      toast.error(
        generic || !payload.message
          ? "This promo code is no longer available. Your total has been updated."
          : `${payload.message} The code was removed and your total updated.`,
        { duration: 6000 },
      );
      return;
    }
    if (payload?.code === "PRICE_CHANGED") {
      // cart-এর নতুন দাম আনে; promo-র ছাড়ের অঙ্কও বদলে থাকতে পারে, তাই সেটাও আবার দেখে
      await dispatch(fetchCartItems(user?.id));
      if (appliedPromo) {
        try {
          const { data } = await axios.post(
            `${import.meta.env.VITE_API_URL}/api/shop/order/validate-promo`,
            { code: appliedPromo },
            { headers: authHeaders() },
          );
          setPromoDiscount(data.discount);
          setPromoFreeShipping(Boolean(data.freeShipping));
        } catch {
          handleRemovePromo();
        }
      }
      toast.error(payload.message, { duration: 6000 });
      return;
    }
    toast.error(payload?.message || fallback);
  };

  const validate = () => {
    if (!items.length) {
      toast.error("Your cart is empty.");
      return false;
    }
    if (hasIssues) {
      toast.error("Some items are out of stock. Please update your cart.");
      return false;
    }
    if (!selectedAddress) {
      // কার্ডের লাল লেখার সাথে একই কথা
      toast.error(
        addressList?.length
          ? "Please select a delivery address."
          : "Please add a delivery address.",
      );
      showSection("address");
      return false;
    }
    if (selectedPayment === "cod" && !codAllowed) {
      toast.error(
        `Cash on Delivery is available for orders up to Tk ${formatPrice(COD_MAX_AMOUNT)}. Please pay by card.`,
      );
      showSection("payment");
      return false;
    }
    return true;
  };

  // মোবাইলে Place Order পাতার নিচে, তাই যে ধাপে কিছু বাকি সেখানে নিজে থেকে নিয়ে যায় আর লাল দাগ দেয়
  const showSection = (key) => {
    setAttention(key);
    document
      .getElementById(`checkout-${key}`)
      ?.scrollIntoView({ behavior: "smooth", block: "start" });
  };
  // লাল লেখা শুধু যতক্ষণ সমস্যাটা থাকে (ঠিকানা বাছলে / card বাছলে চলে যায়)
  const addressError =
    attention === "address" && !selectedAddress
      ? addressList?.length
        ? "Please select a delivery address."
        : "Please add a delivery address."
      : "";
  const paymentError =
    attention === "payment" && selectedPayment === "cod" && !codAllowed
      ? "Cash on Delivery isn't available for this order. Please choose card payment."
      : "";

  // অর্ডার হয়ে গেলে রেখে দেওয়া নোট/পেমেন্ট মুছে দেয়
  const clearSavedCheckout = () => {
    sessionStorage.removeItem(NOTE_KEY);
    sessionStorage.removeItem(PAYMENT_KEY);
  };

  const placeOrderDisabled = !items.length || hasIssues || placingOrder;
  const placeOrderLabel = placingOrder ? (
    <>
      <Loader2 className="size-4 animate-spin" />
      Placing order…
    </>
  ) : selectedPayment === "stripe" ? (
    `Pay Tk ${formatPrice(totalAmount)}`
  ) : (
    "Place Order"
  );

  const handlePlaceOrder = async () => {
    if (placingRef.current || applyingPromo || !validate()) return;
    // promo ঘরে code লেখা কিন্তু Apply চাপা হয়নি: আগে যাচাই করে। ঠিক হলে ছাড় লাগিয়ে থামে,
    // যাতে ক্রেতা নতুন মোট দেখে আবার চাপে; ভুল হলে ঘরে লাল লেখা দেখায়
    if (!appliedPromo && promoCode.trim()) {
      const ok = await handleApplyPromo({ beforeOrder: true });
      if (!ok) showPromoField();
      return;
    }
    placingRef.current = true;
    setPlacingOrder(true);
    const done = () => {
      placingRef.current = false;
      setPlacingOrder(false);
    };
    if (selectedPayment === "stripe") {
      dispatch(createOrder(buildOrderData("Stripe"))).then((data) => {
        done();
        if (data?.payload?.success) {
          clearSavedCheckout();
          navigate("/shop/payment", {
            state: {
              orderId: data.payload.orderId,
              clientSecret: data.payload.clientSecret,
              totalAmount: data.payload.totalAmount,
            },
          });
        } else {
          handleOrderError(data?.payload, "Failed to initiate payment.");
        }
      });
    } else {
      dispatch(createOrder(buildOrderData("COD"))).then((data) => {
        done();
        if (data?.payload?.success) {
          // server cart খালি করে দিয়েছে; header-এর cart সংখ্যাও মিলিয়ে নেয়
          dispatch(fetchCartItems(user?.id));
          clearSavedCheckout();
          toast.success("Order placed successfully");
          navigate("/shop/order-placed", {
            state: { orderId: data.payload.orderId },
          });
        } else {
          handleOrderError(data?.payload, "Failed to place order.");
        }
      });
    }
  };

  return (
    <div className="min-h-screen pb-10">
      {/* breadcrumb আর শিরোনাম: listing page-এর মতো সাধারণ পটভূমিতে */}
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
              <BreadcrumbPage>Checkout</BreadcrumbPage>
            </BreadcrumbItem>
          </BreadcrumbList>
        </Breadcrumb>
        <h1 className="mt-3 text-xl sm:text-2xl font-bold text-gray-900">
          Checkout
        </h1>
      </div>

      {hasFetched && items.length === 0 ? (
        // খালি cart নিয়ে checkout করার কিছু নেই
        <div className="flex flex-col items-center text-center px-4 py-12">
          <div className="bg-[#d1ede4] p-4 mb-4 rounded-full">
            <ShoppingCart className="size-8 text-[#00684a]" />
          </div>
          <h2 className="font-bold text-lg mb-2">Your Cart is Empty!</h2>
          <p className="text-sm text-muted-foreground">
            Add some products to your cart before checking out.
          </p>
          <Button
            onClick={() => navigate("/shop/listing")}
            className="mt-6 bg-[#00684a] hover:bg-[#00593f]"
          >
            Start Shopping
          </Button>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-3 2xl:grid-cols-4 gap-5 px-4 sm:px-6 xl:px-30 lg:items-start">
          {/* Left — delivery address, delivery and payment method section */}
          <div className="lg:col-span-2 2xl:col-span-3 flex flex-col gap-5">
            {/* Delivery Address */}
            <SectionCard
              id="checkout-address"
              step={1}
              title="Delivery Address"
              done={Boolean(selectedAddress)}
              error={addressError}
            >
              {addressList?.length > 0 && (
                <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-1 lg:grid-cols-2 gap-3 mb-4">
                  {addressList.map((addr) => {
                    const isSelected = selectedAddress?._id === addr._id;

                    return (
                      <div
                        key={addr._id}
                        onClick={() => setSelectedAddress(addr)}
                        className={`relative text-left p-4 rounded-xl border-2 transition-all cursor-pointer ${
                          isSelected
                            ? "border-[#00684a] bg-[#d1ede4]"
                            : "border-gray-200 hover:border-[#00684a] bg-white"
                        }`}
                      >
                        <div
                          className={`absolute top-3 left-3 w-5 h-5 rounded-full flex items-center justify-center ${
                            isSelected
                              ? "bg-[#00684a]"
                              : "border-2 border-gray-300"
                          }`}
                        >
                          {isSelected && (
                            <Check className="w-3 h-3 text-white" />
                          )}
                        </div>

                        {/* Edit / Delete */}
                        <div className="absolute top-2.5 right-2.5 flex gap-1">
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              handleEditAddress(addr);
                            }}
                            aria-label="Edit address"
                            className="p-1 rounded text-gray-400 hover:text-[#00684a] cursor-pointer"
                          >
                            <Pencil className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setConfirmDeleteId(addr._id);
                            }}
                            aria-label="Delete address"
                            className="p-1 rounded text-gray-400 hover:text-red-600 cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>

                        <div className="pl-7 pr-10">
                          <div className="flex items-center gap-2 mb-1 min-w-0">
                            <p className="text-sm font-semibold text-gray-900 truncate">
                              {addr.name || user?.fullName || addr.city}
                            </p>
                            {addr.isDefault && (
                              <span className="shrink-0 rounded bg-[#00684a] px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-white">
                                Default
                              </span>
                            )}
                          </div>
                          <p className="text-xs text-gray-500">{addr.phone}</p>
                          <p className="text-xs text-gray-500 mt-0.5">
                            {addr.address}, {addr.city} {addr.postalCode}
                          </p>
                          {!addr.isDefault && (
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                handleSetDefault(addr);
                              }}
                              className="mt-2 text-xs font-medium text-[#00684a] hover:underline cursor-pointer"
                            >
                              Set as default
                            </button>
                          )}
                        </div>

                        {/* মোছার আগে নিশ্চিত করা */}
                        {confirmDeleteId === addr._id && (
                          <div
                            onClick={(e) => e.stopPropagation()}
                            className="absolute inset-0 rounded-[10px] bg-white/95 flex flex-col items-center justify-center gap-2 p-3 text-center cursor-default"
                          >
                            <p className="text-sm font-medium text-gray-900">
                              Delete this address?
                            </p>
                            <div className="flex gap-2">
                              <Button
                                type="button"
                                variant="outline"
                                size="sm"
                                onClick={() => setConfirmDeleteId(null)}
                              >
                                Cancel
                              </Button>
                              <Button
                                type="button"
                                size="sm"
                                onClick={() => handleDeleteAddress(addr)}
                                className="bg-red-600 hover:bg-red-700 text-white"
                              >
                                Delete
                              </Button>
                            </div>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}

              {/* Add New Address */}
              {!showAddressForm ? (
                addressList?.length >= MAX_ADDRESSES ? (
                  // সীমা পূর্ণ: ফর্ম ভরার পরে না, আগেই জানিয়ে দেয়
                  <p className="rounded border border-dashed border-gray-300 bg-gray-50 px-4 py-3 text-center text-sm text-gray-600">
                    You can save up to {MAX_ADDRESSES} addresses. Delete one to
                    add a new one.
                  </p>
                ) : (
                  <Button
                    onClick={openNewAddressForm}
                    className="w-full border border-dashed border-gray-300 bg-white rounded text-gray-600 hover:border-[#00684a] hover:text-[#00684a] hover:bg-[#d1ede4] transition-all cursor-pointer"
                    size="lg"
                  >
                    <Plus className="w-4 h-4" />
                    Add New Address
                  </Button>
                )
              ) : (
                <AddressForm
                  key={currentUpdatedId || "new"}
                  initialValues={addressFormInitial}
                  isEditing={currentUpdatedId !== null}
                  onSubmit={handleManageAddress}
                  onCancel={resetAddressForm}
                />
              )}

              {/* ডেলিভারির জন্য ছোট নোট (ঐচ্ছিক): শুরুতে শুধু লিঙ্ক, বেশিরভাগ ক্রেতা নোট দেয় না */}
              {!showNoteInput ? (
                <button
                  type="button"
                  onClick={() => {
                    setShowNoteInput(true);
                    // ঘর খুলে cursor সেখানে নেয়, পাতা না সরিয়ে
                    requestAnimationFrame(() =>
                      noteInputRef.current?.focus({ preventScroll: true }),
                    );
                  }}
                  className="mt-5 flex items-center gap-1.5 text-sm font-medium text-[#00684a] hover:underline cursor-pointer"
                >
                  <Plus className="size-3.5" />
                  Add delivery note
                </button>
              ) : (
                <div className="mt-5">
                  <div className="mb-1 flex items-center justify-between">
                    <Label
                      htmlFor="order-note"
                      className="text-xs text-gray-500"
                    >
                      Delivery note (optional)
                    </Label>
                    {/* লেখা মুছে ঘর বন্ধ করে, আবার শুধু লিঙ্ক দেখায় */}
                    <button
                      type="button"
                      onClick={() => {
                        setOrderNote("");
                        setShowNoteInput(false);
                      }}
                      className="text-xs font-medium text-gray-500 hover:text-red-600 hover:underline cursor-pointer"
                    >
                      Remove
                    </button>
                  </div>
                  {/* এক চাপে লেখা বসে; আবার চাপলে সরে যায় */}
                  <div className="mb-2 flex flex-wrap gap-2">
                    {NOTE_SUGGESTIONS.map((text) => {
                      const active = orderNote.includes(text);
                      return (
                        <button
                          key={text}
                          type="button"
                          aria-pressed={active}
                          onClick={() =>
                            setOrderNote((prev) => toggleNoteText(prev, text))
                          }
                          className={`rounded-full border px-3 py-1 text-xs transition-colors cursor-pointer ${
                            active
                              ? "border-[#00684a] bg-[#d1ede4] text-[#00684a]"
                              : "border-gray-300 bg-white text-gray-600 hover:border-[#00684a] hover:text-[#00684a]"
                          }`}
                        >
                          {active && <Check className="mr-1 inline size-3" />}
                          {text}
                        </button>
                      );
                    })}
                  </div>
                  <Textarea
                    ref={noteInputRef}
                    id="order-note"
                    value={orderNote}
                    maxLength={300}
                    rows={2}
                    onChange={(e) => setOrderNote(e.target.value)}
                    className="resize-none text-sm"
                  />
                  <p className="mt-1 text-right text-[11px] text-gray-400">
                    {orderNote.length}/300
                  </p>
                </div>
              )}
            </SectionCard>

            {/* Delivery */}
            <SectionCard step={2} title="Delivery" done={Boolean(shippingZone)}>
              {/* খরচ ঠিকানার শহর থেকে ঠিক হয়; ক্রেতা বাছে না */}
              <div className="flex flex-col gap-3">
                {Object.values(SHIPPING_ZONES).map((zone) => {
                  const isActive = shippingZone?.id === zone.id;
                  return (
                    <div
                      key={zone.id}
                      className={`w-full flex items-center gap-4 px-4 py-4 rounded-xl border ${
                        isActive
                          ? "border-[#00684a] bg-[#d1ede4]"
                          : "border-gray-200 bg-white opacity-60"
                      }`}
                    >
                      <div
                        className={`w-9 h-9 rounded-lg flex items-center justify-center flex-shrink-0 ${
                          isActive
                            ? "bg-[#00684a] text-white"
                            : "bg-gray-100 text-gray-500"
                        }`}
                      >
                        <Truck className="w-4 h-4" />
                      </div>
                      <div className="flex-1">
                        <p className="text-sm font-semibold text-gray-900">
                          {zone.label}
                        </p>
                        <p className="text-xs text-gray-500">
                          {/* তারিখ না, কত দিনে পৌঁছাবে */}
                          {`Delivered in ${zone.minDays}–${zone.maxDays} days`}
                        </p>
                      </div>
                      {freeDelivery ? (
                        <p className="flex-shrink-0 text-right">
                          <span className="block text-xs text-gray-400 line-through">
                            Tk {formatPrice(zone.price)}
                          </span>
                          <span
                            className={`text-sm font-bold ${
                              isActive ? "text-[#00684a]" : "text-gray-700"
                            }`}
                          >
                            Free
                          </span>
                        </p>
                      ) : (
                        <p
                          className={`text-sm font-bold flex-shrink-0 ${
                            isActive ? "text-[#00684a]" : "text-gray-700"
                          }`}
                        >
                          Tk {formatPrice(zone.price)}
                        </p>
                      )}
                    </div>
                  );
                })}
              </div>
              <p className="mt-3 text-xs text-gray-500">
                {selectedAddress
                  ? `Delivery charge is based on your address district (${selectedAddress.city}).`
                  : "Select a delivery address to see the delivery charge."}
                {!freeDelivery &&
                  ` Free delivery on orders over Tk ${formatPrice(FREE_SHIPPING_MIN)}.`}
              </p>
            </SectionCard>

            {/* Payment */}
            <SectionCard
              id="checkout-payment"
              step={3}
              title="Payment Method"
              done={Boolean(selectedAddress)}
              error={paymentError}
            >
              <div className="flex flex-col gap-3">
                {/* COD */}
                <Button
                  onClick={() => setSelectedPayment("cod")}
                  disabled={!codAllowed}
                  className={`w-full flex items-center gap-4 px-4 py-8 rounded-xl border text-left transition-all disabled:opacity-60 ${
                    selectedPayment === "cod"
                      ? "border-[#00684a] bg-[#d1ede4] hover:bg-[#d1ede4]"
                      : "border-gray-200 hover:border-[#00684a] bg-white hover:bg-white"
                  }`}
                >
                  <div className="w-9 h-9 rounded-lg bg-[#00684a] flex items-center justify-center flex-shrink-0">
                    <Wallet className="w-4 h-4 text-white" />
                  </div>
                  <div className="flex-1">
                    <div className="flex items-center gap-2">
                      <p className="text-sm font-semibold text-gray-900">
                        Cash on Delivery
                      </p>
                      <span className="text-xs font-medium text-gray-500">
                        (COD)
                      </span>
                    </div>
                    <p
                      className={`text-xs mt-0.5 whitespace-normal ${
                        codAllowed ? "text-gray-500" : "text-red-600"
                      }`}
                    >
                      {codAllowed
                        ? "Pay with cash upon delivery"
                        : `Available for orders up to Tk ${formatPrice(COD_MAX_AMOUNT)}`}
                    </p>
                  </div>
                </Button>
                {/* Stripe */}
                <Button
                  onClick={() => setSelectedPayment("stripe")}
                  className={`w-full flex items-center gap-4 px-4 py-8 rounded-xl border text-left transition-all ${
                    selectedPayment === "stripe"
                      ? "border-[#00684a] bg-[#d1ede4] hover:bg-[#d1ede4]"
                      : "border-gray-200 hover:border-[#00684a] bg-white hover:bg-white"
                  }`}
                >
                  <div className="w-9 h-9 rounded-lg bg-blue-600 flex items-center justify-center flex-shrink-0">
                    <CreditCard className="w-4 h-4 text-white" />
                  </div>
                  <div className="flex-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      <p className="text-sm font-semibold text-gray-900">
                        Credit/Debit Card
                      </p>
                      <span className="text-xs font-medium text-[#00684a]">
                        (Stripe)
                      </span>
                    </div>
                    <div className="flex items-center gap-1.5 mt-1">
                      {["VISA", "MC", "AMEX"].map((b) => (
                        <span
                          key={b}
                          className="text-[10px] font-bold bg-gray-100 text-gray-500 px-1.5 py-0.5 rounded"
                        >
                          {b}
                        </span>
                      ))}
                    </div>
                  </div>
                </Button>
              </div>
            </SectionCard>
          </div>

          {/* Right — Order Summary section */}
          {/* desktop-এ scroll করলেও summary আর Place Order চোখের সামনে থাকে (header-এর ঠিক নিচে) */}
          <div className="lg:col-span-1 2xl:col-span-1 h-fit lg:sticky lg:top-[132px]">
            <div className="bg-white border border-gray-200 rounded-xl p-5 shadow-sm">
              <div className="flex items-center justify-between mb-4">
                <h4 className="font-semibold text-base">Order Summary</h4>
                <Link
                  to="/shop/cart"
                  className="text-xs font-medium text-[#00684a] hover:underline"
                >
                  Edit cart
                </Link>
              </div>
              <Separator />
              {/* Items */}
              <div className="flex flex-col gap-3 my-4 max-h-52 overflow-y-auto">
                {items.map((item, index) => {
                  const info = infos[index];
                  return (
                    <div key={item.productId} className="flex items-start">
                      <div className="flex items-start flex-1 min-w-0 gap-3 pr-2">
                        <img
                          src={item.image}
                          alt={item.title}
                          className="w-12 h-12 object-contain mix-blend-multiply rounded-md shrink-0"
                        />
                        <div className="flex-1 min-w-0">
                          <p className="text-xs line-clamp-2">{item.title}</p>
                          <p className="text-xs text-gray-400">
                            Qty: {item.quantity}
                          </p>
                          {info.issue && (
                            <p className="mt-0.5 text-[11px] font-medium text-red-600">
                              {info.issue}
                            </p>
                          )}
                        </div>
                      </div>
                      <p className="text-xs shrink-0">
                        Tk {formatPrice(info.lineTotal)}
                      </p>
                    </div>
                  );
                })}
              </div>
              <Separator />
              {/* promo code: কোনো promo চালু থাকলেই দেখায়, আর শুরুতে শুধু একটা লিঙ্ক */}
              {promoAvailable && (
                <>
                  <div className="mt-4">
                    {!appliedPromo && !showPromoInput ? (
                      <button
                        type="button"
                        onClick={() => setShowPromoInput(true)}
                        className="flex items-center gap-1.5 text-sm font-medium text-[#00684a] hover:underline cursor-pointer"
                      >
                        <Tag className="size-3.5" />
                        Have a promo code?
                      </button>
                    ) : !appliedPromo ? (
                      <>
                        {/* বন্ধ করার X এখানে, ঘরের পাশে না: পাশে রাখলে desktop-এ ঘর সরু হয়ে লেখা কেটে যায়.
                            code ছাড়াই কিনতে চাইলে: লেখা আর লাল লেখা মুছে ঘর বন্ধ করে */}
                        <div className="mb-2 flex items-center justify-between">
                          <span className="flex items-center gap-1.5 text-sm font-medium text-gray-700">
                            <Tag className="size-3.5 text-[#00684a]" />
                            Promo code
                          </span>
                          <button
                            type="button"
                            onClick={handleRemovePromo}
                            aria-label="Close promo code"
                            className="grid size-7 place-items-center rounded-md text-gray-400 hover:bg-gray-100 hover:text-gray-600 cursor-pointer"
                          >
                            <X className="size-4" />
                          </button>
                        </div>
                        <div className="flex gap-2">
                          <div className="flex-1 min-w-0">
                            <Input
                              ref={promoInputRef}
                              placeholder="Enter promo code"
                              value={promoCode}
                              onChange={(e) => {
                                setPromoCode(e.target.value);
                                setPromoError("");
                              }}
                              aria-invalid={Boolean(promoError)}
                              className={`text-sm h-9 ${
                                promoError ? "border-red-500" : ""
                              }`}
                              onKeyDown={(e) =>
                                e.key === "Enter" && handleApplyPromo()
                              }
                            />
                          </div>
                          <Button
                            onClick={() => handleApplyPromo()}
                            disabled={applyingPromo || !promoCode.trim()}
                            className="bg-[#00684a] hover:bg-[#00593f] text-white h-9 px-4 text-sm"
                          >
                            {applyingPromo ? (
                              <Loader2 className="size-4 animate-spin" />
                            ) : (
                              "Apply"
                            )}
                          </Button>
                        </div>
                        {promoError && (
                          <p className="mt-1.5 text-xs text-red-600">
                            {promoError}
                          </p>
                        )}
                      </>
                    ) : (
                      <div className="flex items-center justify-between bg-[#d1ede4] border border-green-200 rounded-lg px-3 py-2">
                        <div className="flex items-center gap-2">
                          <div className="w-4 h-4 rounded-full bg-[#00684a] flex items-center justify-center">
                            <Check className="w-2.5 h-2.5 text-white" />
                          </div>
                          <span className="text-sm font-semibold text-[#00684a]">
                            {appliedPromo}
                          </span>
                          <span className="text-xs text-[#00684a]">
                            ·{" "}
                            {promoFreeShipping
                              ? "Free delivery"
                              : `Tk ${formatPrice(appliedDiscount)} off`}
                          </span>
                        </div>
                        <button
                          type="button"
                          onClick={handleRemovePromo}
                          aria-label="Remove promo code"
                        >
                          <X className="w-4 h-4 text-[#00684a] hover:text-[#00593f] cursor-pointer" />
                        </button>
                      </div>
                    )}
                  </div>
                  <Separator className="mt-4" />
                </>
              )}
              {/* Full breakdown */}
              <div className="flex flex-col gap-1.5 text-sm mt-4 mb-4">
                <div className="flex justify-between">
                  <span className="text-gray-500">
                    Subtotal ({totalQuantity}{" "}
                    {totalQuantity === 1 ? "item" : "items"})
                  </span>
                  <span>Tk {formatPrice(subtotal)}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-gray-500">
                    Delivery{shippingZone ? ` (${shippingZone.label})` : ""}
                  </span>
                  <span>
                    {!shippingZone ? (
                      "—"
                    ) : shippingCost === 0 ? (
                      <span className="font-semibold text-[#00684a]">Free</span>
                    ) : (
                      `Tk ${formatPrice(shippingCost)}`
                    )}
                  </span>
                </div>
                {appliedDiscount > 0 && (
                  <div className="flex justify-between">
                    <span className="text-gray-500">Promo discount</span>
                    <span className="font-semibold text-[#00684a]">
                      −Tk {formatPrice(appliedDiscount)}
                    </span>
                  </div>
                )}
                {totalSaving + appliedDiscount > 0 && (
                  <div className="flex justify-between font-medium text-[#00684a]">
                    <span>You save</span>
                    <span>Tk {formatPrice(totalSaving + appliedDiscount)}</span>
                  </div>
                )}
              </div>
              {/* free delivery পেতে আর কত কিনতে হবে */}
              {items.length > 0 && (
                <div className="mb-4 rounded-lg bg-gray-50 px-3 py-2.5">
                  <p className="flex items-center gap-1.5 text-xs text-gray-700">
                    <Truck className="size-3.5 shrink-0 text-[#00684a]" />
                    {freeDelivery ? (
                      <span className="font-medium text-[#00684a]">
                        You&apos;ve got free delivery!
                      </span>
                    ) : (
                      <span>
                        Add{" "}
                        <span className="font-semibold">
                          Tk {formatPrice(FREE_SHIPPING_MIN - subtotal)}
                        </span>{" "}
                        more for free delivery
                      </span>
                    )}
                  </p>
                  <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-gray-200">
                    <div
                      className="h-full rounded-full bg-[#00684a] transition-all"
                      style={{
                        width: `${Math.min(100, (subtotal / FREE_SHIPPING_MIN) * 100)}%`,
                      }}
                    />
                  </div>
                </div>
              )}
              <Separator className="mb-4" />
              {/* Total */}
              <div className="flex justify-between items-baseline">
                <span className="text-base font-bold text-gray-900">Total</span>
                <span className="text-xl font-bold text-gray-900">
                  Tk {formatPrice(totalAmount)}
                </span>
              </div>
              {/* কেন অর্ডার করা যাচ্ছে না, তা বোতামের ঠিক উপরে জানায় */}
              {hasIssues && (
                <p className="mt-4 text-xs font-medium text-red-600">
                  Some items are out of stock or exceed the available quantity.{" "}
                  <Link to="/shop/cart" className="underline">
                    Update your cart
                  </Link>{" "}
                  to continue.
                </p>
              )}
              <Button
                onClick={handlePlaceOrder}
                disabled={placeOrderDisabled}
                aria-busy={placingOrder}
                className="w-full mt-4 bg-[#00684a] hover:bg-[#00593f] text-white font-semibold transition"
                size="lg"
              >
                {placeOrderLabel}
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default ShoppingCheckoutPage;
