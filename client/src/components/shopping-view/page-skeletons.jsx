import { Skeleton } from "@/components/ui/skeleton";

export const HomePageSkeleton = () => (
  <div className="min-h-screen flex flex-col bg-gray-50" aria-label="Loading home">
    <Skeleton className="h-[220px] sm:h-[280px] lg:h-[360px] w-full rounded-none" />
    {[false, true].map((gray, index) => (
      <div
        key={index}
        className={`py-12 ${gray ? "bg-white" : "bg-gray-50"}`}
      >
        <div className="px-6 xl:px-30">
          <Skeleton className="mb-8 h-7 w-44" />
          <div className="flex gap-4 sm:gap-6 overflow-hidden">
            {Array.from({ length: 5 }).map((_, cardIndex) => (
              <div
                key={cardIndex}
                className="w-[46%] sm:w-[31%] md:w-[23%] lg:w-[calc((100%-96px)/5)] shrink-0 rounded-lg border border-gray-200 bg-white p-3"
              >
                <Skeleton className="aspect-square w-full rounded-md" />
                <Skeleton className="mt-3 h-4 w-full" />
                <Skeleton className="mt-2 h-4 w-2/3" />
                <Skeleton className="mt-3 h-5 w-24" />
                <Skeleton className="mt-4 h-9 w-full" />
              </div>
            ))}
          </div>
        </div>
      </div>
    ))}
    <div className="bg-white py-12">
      <div className="px-6 xl:px-30">
        <Skeleton className="mb-8 h-7 w-48" />
        <div className="flex flex-wrap justify-center gap-6">
          {Array.from({ length: 5 }).map((_, index) => (
            <div
              key={index}
              className="w-1/3 md:w-1/5 flex flex-col items-center"
            >
              <Skeleton className="size-16 sm:size-20 rounded-full" />
              <Skeleton className="mt-3 h-4 w-20" />
            </div>
          ))}
        </div>
      </div>
    </div>
  </div>
);

// login যাচাই চলার সময় (reload দিলে) পাতার আকারের ধূসর কাঠামো; আসল পাতার একই মাপ আর জায়গা,
// তাই পাতা এলে কিছু লাফায় না

// Account: বাঁয়ে user card আর menu (Orders/Addresses/Profile), ডানে অর্ডারের কার্ড
export const AccountPageSkeleton = () => (
  <div
    className="flex flex-col mx-4 sm:mx-6 xl:mx-30"
    aria-label="Loading account"
  >
    <div className="py-8 lg:py-10">
      <div className="grid grid-cols-1 lg:grid-cols-7 gap-5">
        <div className="lg:col-span-2 flex flex-col gap-4">
          <div className="flex items-center gap-4 rounded-xl border border-gray-200 bg-white p-4">
            <Skeleton className="size-14 rounded-full" />
            <div className="flex-1 space-y-2">
              <Skeleton className="h-4 w-28" />
              <Skeleton className="h-3.5 w-40" />
              <Skeleton className="h-3 w-24" />
            </div>
          </div>
          <div className="grid grid-cols-3 gap-1 rounded-xl border border-gray-200 bg-white p-1.5 lg:flex lg:flex-col">
            {Array.from({ length: 3 }).map((_, i) => (
              <Skeleton key={i} className="h-10 w-full rounded-lg" />
            ))}
          </div>
        </div>
        <div className="lg:col-span-5 rounded-xl border border-gray-200 bg-white p-4 sm:p-6 space-y-4">
          <Skeleton className="h-6 w-32" />
          <Skeleton className="h-8 w-72 max-w-full" />
          {Array.from({ length: 3 }).map((_, i) => (
            <Skeleton key={i} className="h-32 w-full rounded-lg" />
          ))}
        </div>
      </div>
    </div>
  </div>
);

// Payment: breadcrumb, শিরোনাম, বাঁয়ে card-এর বাক্স, ডানে সারাংশ (payment.jsx-এর একই কাঠামো)
export const PaymentPageSkeleton = () => (
  <div className="min-h-screen pb-10" aria-label="Loading payment">
    <div className="px-4 sm:px-6 xl:px-30 pt-5 lg:pt-6 mb-6">
      <Skeleton className="h-4 w-64" />
      <Skeleton className="mt-3 h-7 w-60" />
      <Skeleton className="mt-2 h-4 w-80 max-w-full" />
    </div>
    <div className="grid grid-cols-1 lg:grid-cols-5 gap-5 px-4 sm:px-6 xl:px-30 lg:items-start">
      <div className="lg:col-span-3 rounded-xl border border-gray-200 bg-white p-6 shadow-sm space-y-3">
        <Skeleton className="h-5 w-28 mb-4" />
        <Skeleton className="h-4 w-24" />
        <Skeleton className="h-11 w-full" />
        <div className="grid grid-cols-2 gap-3">
          <Skeleton className="h-11" />
          <Skeleton className="h-11" />
        </div>
        <Skeleton className="h-11 w-full" />
        <Skeleton className="h-11 w-full mt-5" />
      </div>
      <div className="lg:col-span-2 rounded-xl border border-gray-200 bg-white p-6 shadow-sm space-y-4">
        <Skeleton className="h-5 w-32" />
        <div className="flex gap-3">
          <Skeleton className="size-12 shrink-0" />
          <div className="flex-1 space-y-2">
            <Skeleton className="h-4 w-full" />
            <Skeleton className="h-3 w-12" />
          </div>
        </div>
        <Skeleton className="h-4 w-full" />
        <Skeleton className="h-4 w-full" />
        <Skeleton className="h-6 w-full" />
        <Skeleton className="h-32 w-full" />
      </div>
    </div>
  </div>
);
