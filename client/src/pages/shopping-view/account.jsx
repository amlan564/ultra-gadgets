import ConfirmDialog from "@/components/common/confirm-dialog";
import ShoppingAddresses from "@/components/shopping-view/addresses";
import MyReviews from "@/components/shopping-view/my-reviews";
import ShoppingOrders from "@/components/shopping-view/orders";
import Profile from "@/components/shopping-view/profile";
import UserCard from "@/components/shopping-view/user-card";
import { MapPin, Package, Star, User } from "lucide-react";
import { useEffect, useState } from "react";
import usePageTitle from "@/hooks/use-page-title";
import { useNavigate, useSearchParams } from "react-router-dom";

// account-এর অংশগুলো; কোনটা খোলা তা ঠিকানায় থাকে (?tab=profile), তাই reload দিলেও একই জায়গা
// আর header থেকে সরাসরি যেকোনো অংশে পাঠানো যায়
const ACCOUNT_TABS = [
  {
    key: "orders",
    label: "Orders",
    icon: <Package className="hidden min-[400px]:block size-4 shrink-0" />,
  },
  {
    key: "reviews",
    label: "Reviews",
    icon: <Star className="hidden min-[400px]:block size-4 shrink-0" />,
  },
  {
    key: "addresses",
    label: "Addresses",
    icon: <MapPin className="hidden min-[400px]:block size-4 shrink-0" />,
  },
  {
    key: "profile",
    label: "Profile",
    icon: <User className="hidden min-[400px]:block size-4 shrink-0" />,
  },
];

// login ছাড়া এই পাতায় আসা যায় না: route-এর RequireLogin আগেই আটকায়
const ShoppingAccount = () => {
  const [params, setParams] = useSearchParams();
  const navigate = useNavigate();
  // Profile-এ কিছু বদলে save করা হয়নি কিনা (Profile নিজে জানায়)
  const [dirty, setDirty] = useState(false);
  // save না করা বদল থাকলে যে কাজটা অপেক্ষায় (অন্য অংশে যাওয়া / অন্য পাতায় যাওয়া)
  const [pendingLeave, setPendingLeave] = useState(null);
  // বদল থাকলে আগে জিজ্ঞেস করে, না থাকলে সোজা করে
  const leaveSafely = (action) =>
    dirty ? setPendingLeave(() => action) : action();
  const discardAndLeave = () => {
    const action = pendingLeave;
    setPendingLeave(null);
    setDirty(false);
    action?.();
  };

  // reload দিলে বা tab বন্ধ করলে browser নিজের সতর্কবার্তা দেখায়
  useEffect(() => {
    if (!dirty) return;
    const warn = (e) => {
      e.preventDefault();
      e.returnValue = "";
    };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);

  // পাতার যেকোনো লিঙ্কে (header, footer…) চাপলে আগে জিজ্ঞেস করে।
  // React Router-এর Link নিজে চলার আগেই এটা থামিয়ে দেয় (capture), তারপর নিশ্চিত করলে সেখানে যায়
  useEffect(() => {
    if (!dirty) return;
    const onClick = (e) => {
      if (e.defaultPrevented || e.button !== 0) return;
      if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      const link = e.target.closest?.("a[href]");
      if (!link || link.hasAttribute("download")) return;
      if (link.target && link.target !== "_self") return;
      const url = new URL(link.href, window.location.href);
      // অন্য সাইটে গেলে beforeunload-এর সতর্কবার্তাই যথেষ্ট
      if (url.origin !== window.location.origin) return;
      if (
        url.pathname === window.location.pathname &&
        url.search === window.location.search
      )
        return;
      e.preventDefault();
      setPendingLeave(
        () => () => navigate(url.pathname + url.search + url.hash),
      );
    };
    document.addEventListener("click", onClick, true);
    return () => document.removeEventListener("click", onClick, true);
  }, [dirty, navigate]);

  const active = ACCOUNT_TABS.some((t) => t.key === params.get("tab"))
    ? params.get("tab")
    : "orders";
  // tab-এ যে অংশ খোলা তার নাম: "My Orders", "My Profile"…
  usePageTitle(`My ${ACCOUNT_TABS.find((t) => t.key === active).label}`);

  // অন্য অংশে গেলে আগের অংশের ঠিকানার লেখা (যেমন Orders-এর পাতা নম্বর) সরে যায়
  const openTab = (key) => {
    if (key === active) return;
    leaveSafely(() => {
      setParams(key === "orders" ? {} : { tab: key });
      window.scrollTo({ top: 0 });
    });
  };

  const itemClass = (selected) =>
    `flex items-center justify-center lg:justify-start gap-1.5 sm:gap-2 lg:gap-2.5 rounded-lg px-1 sm:px-3 py-2.5 text-[13px] sm:text-sm font-medium transition-colors cursor-pointer ${
      selected
        ? "bg-[#00684a] text-white"
        : "text-gray-700 hover:bg-[#d1ede4] hover:text-[#00684a]"
    }`;

  return (
    <div className="flex flex-col mx-4 sm:mx-6 xl:mx-30">
      <div className="py-8 lg:py-10">
        <div className="grid grid-cols-1 lg:grid-cols-7 gap-5">
          {/* বড় পর্দায় নিচে নামলেও বাঁ পাশ header-এর নিচে আটকে থাকে (cart/checkout-এর মতো একই মাপ) */}
          <aside className="lg:col-span-2 flex flex-col gap-4 lg:sticky lg:top-[132px] lg:self-start">
            <UserCard />
            {/* ছোট পর্দায় চারটা অংশ পাশাপাশি সমান ভাগে (খুব ছোট পর্দায় শুধু লেখা), বড় পর্দায় নিচে নিচে (Log out header-এর মেনুতে) */}
            <nav
              aria-label="Account"
              className="grid grid-cols-4 gap-1 rounded-xl border border-gray-200 bg-white p-1.5 shadow-sm lg:flex lg:flex-col"
            >
              {ACCOUNT_TABS.map(({ key, label, icon }) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => openTab(key)}
                  aria-current={active === key ? "page" : undefined}
                  className={itemClass(active === key)}
                >
                  {icon}
                  {label}
                </button>
              ))}
            </nav>
          </aside>
          <div className="lg:col-span-5 min-w-0">
            {active === "orders" && <ShoppingOrders />}
            {active === "reviews" && <MyReviews />}
            {active === "addresses" && <ShoppingAddresses />}
            {active === "profile" && <Profile onDirtyChange={setDirty} />}
          </div>
        </div>
      </div>
      <ConfirmDialog
        open={Boolean(pendingLeave)}
        onOpenChange={(open) => !open && setPendingLeave(null)}
        title="Discard unsaved changes?"
        description="You've made changes to your profile that haven't been saved yet."
        cancelText="Keep editing"
        confirmText="Discard changes"
        onConfirm={discardAndLeave}
        destructive
      />
    </div>
  );
};

export default ShoppingAccount;
