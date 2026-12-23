import { Skeleton } from "../ui/skeleton";

/**
 * Admin panel-এর load হওয়ার সময়ের ধূসর বাক্স।
 * প্রতিটা page-এর আসল আকারের মতো, তাই data এলে কিছু নড়ে না।
 */

const box = "bg-gray-200/70";

// admin page-এর বাইরের ফ্রেম (sidebar-এর পাশে, header-এর নিচে)
const PageFrame = ({ children }) => (
  <div className="lg:ml-[260px] mt-[60px]" aria-busy="true">
    <span className="sr-only">Loading…</span>
    {children}
  </div>
);

// dashboard: ৪টা বিক্রির card, তারপর chart + কাজের তালিকা, অর্ডার + stock …
const SkeletonCard = ({ className = "", lines = 3 }) => (
  <div
    className={`rounded-xl border border-gray-200 bg-white p-6 space-y-3 ${className}`}
  >
    <Skeleton className={`h-5 w-32 ${box}`} />
    {Array.from({ length: lines }, (_, i) => (
      <Skeleton key={i} className={`h-10 w-full ${box}`} />
    ))}
  </div>
);

export const DashboardSkeleton = () => (
  <PageFrame>
    <Skeleton className={`h-7 w-36 mb-4 ${box}`} />
    <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4 mb-4">
      {Array.from({ length: 4 }, (_, i) => (
        <div
          key={i}
          className="rounded-xl border border-gray-200 bg-white p-4 space-y-3"
        >
          <Skeleton className={`h-4 w-24 ${box}`} />
          <Skeleton className={`h-7 w-32 ${box}`} />
          <Skeleton className={`h-3 w-40 ${box}`} />
        </div>
      ))}
    </div>
    {[0, 1].map((row) => (
      <div key={row} className="grid grid-cols-1 lg:grid-cols-3 gap-4 mb-4">
        <SkeletonCard className="lg:col-span-2" lines={row ? 5 : 4} />
        <SkeletonCard lines={row ? 5 : 3} />
      </div>
    ))}
  </PageFrame>
);

// products: শিরোনাম, tab, filter আর table-এর সারি
export const ProductsSkeleton = () => (
  <PageFrame>
    <div className="rounded-xl border border-gray-200 bg-white p-6 space-y-4">
      <div className="flex justify-between">
        <Skeleton className={`h-6 w-32 ${box}`} />
        <Skeleton className={`h-9 w-32 ${box}`} />
      </div>
      <Skeleton className={`h-9 w-full max-w-lg ${box}`} />
      <div className="flex flex-wrap gap-2">
        <Skeleton className={`h-9 w-full md:w-72 ${box}`} />
        <Skeleton className={`h-9 w-44 ${box}`} />
        <Skeleton className={`h-9 w-40 ${box}`} />
      </div>
      {Array.from({ length: 8 }, (_, i) => (
        <div
          key={i}
          className="flex items-center gap-3 border-t border-gray-100 pt-3"
        >
          <Skeleton className={`size-11 shrink-0 ${box}`} />
          <Skeleton className={`h-4 flex-1 ${box}`} />
          <Skeleton className={`h-4 w-20 ${box}`} />
          <Skeleton className={`h-4 w-16 ${box}`} />
          <Skeleton className={`h-8 w-16 ${box}`} />
        </div>
      ))}
    </div>
  </PageFrame>
);

// orders: টেবিলের শিরোনাম আর সারি
export const OrdersSkeleton = () => (
  <PageFrame>
    <div className="rounded-xl border border-gray-200 bg-white p-6">
      <Skeleton className={`h-6 w-32 mb-6 ${box}`} />
      <div className="grid grid-cols-5 gap-4 pb-3 border-b border-gray-100">
        {Array.from({ length: 5 }, (_, i) => (
          <Skeleton key={i} className={`h-4 w-3/4 ${box}`} />
        ))}
      </div>
      {Array.from({ length: 6 }, (_, row) => (
        <div
          key={row}
          className="grid grid-cols-5 gap-4 py-4 border-b border-gray-100 last:border-0"
        >
          <Skeleton className={`h-4 w-full ${box}`} />
          <Skeleton className={`h-4 w-3/4 ${box}`} />
          <Skeleton className={`h-6 w-20 rounded-full ${box}`} />
          <Skeleton className={`h-4 w-16 ${box}`} />
          <Skeleton className={`h-8 w-24 ${box}`} />
        </div>
      ))}
    </div>
  </PageFrame>
);

// login যাচাইয়ের সময় পুরো admin panel-এর আকার (sidebar + header + ভেতরের অংশ)
export const AdminLayoutSkeleton = () => (
  <div className="flex min-h-screen w-full" aria-busy="true">
    <span className="sr-only">Loading…</span>
    <aside className="hidden lg:flex fixed z-50 h-screen w-64 flex-col gap-4 border-r border-gray-200 bg-white px-8 py-6">
      <Skeleton className={`h-8 w-40 mx-auto mb-6 ${box}`} />
      {Array.from({ length: 4 }, (_, i) => (
        <Skeleton key={i} className={`h-9 w-full ${box}`} />
      ))}
    </aside>
    <div className="flex flex-1 flex-col">
      <div className="fixed top-0 z-40 w-full h-[60px] border-b border-gray-200 bg-white" />
      <main className="flex-1 bg-slate-50 p-6 lg:p-10">
        <div className="lg:ml-[260px] mt-[60px] grid grid-cols-2 md:grid-cols-3 xl:grid-cols-4 gap-4">
          {Array.from({ length: 4 }, (_, i) => (
            <Skeleton key={i} className={`h-28 w-full rounded-xl ${box}`} />
          ))}
        </div>
      </main>
    </div>
  </div>
);
