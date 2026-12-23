import { Suspense } from "react";
import { Outlet } from "react-router-dom";
import { Loader2 } from "lucide-react";
import ShoppingHeader from "./header";
import ShoppingFooter from "./footer";

const ShoppingLayout = () => {
  return (
    // overflow-x-clip: পাশে scroll হওয়া আটকায়, কিন্তু overflow-hidden-এর মতো
    // sticky জিনিস (listing-এর filter আর mobile-এর Filter/Sort বার) নষ্ট করে না
    <div className="flex flex-col overflow-x-clip bg-gray-50 print:bg-white">
      {/* common header */}
      {/* print-এ (যেমন রসিদ) header/footer বাদ */}
      <div className="print:hidden">
        <ShoppingHeader />
      </div>
      {/* header-এর উচ্চতা: mobile 140px, desktop 148px (header.jsx দেখুন) */}
      <main className="flex flex-col w-full mt-[108px] lg:mt-[116px] print:mt-0">
        {/* কিছু পাতা আলাদা ফাইলে (App.jsx): প্রথমবার আসার মুহূর্তে header/footer থাকে,
            মাঝে ছোট ঘুরন্ত চিহ্ন */}
        <Suspense fallback={<PageLoading />}>
          <Outlet />
        </Suspense>
      </main>
      <div className="print:hidden">
        <ShoppingFooter />
      </div>
    </div>
  );
};

const PageLoading = () => (
  <div
    className="flex min-h-[60vh] items-center justify-center"
    aria-label="Loading page"
  >
    <Loader2 className="size-7 animate-spin text-[#00684a]" />
  </div>
);

export default ShoppingLayout;
