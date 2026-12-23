import { Outlet } from "react-router-dom";
import AdminSideBar from "./sidebar";
import AdminHeader from "./header";
import { Suspense, useState } from "react";
import { Loader2 } from "lucide-react";

const AdminLayout = () => {
  const [openSideBar, setOpenSideBar] = useState(false);

  return (
    <div className="flex min-h-screen w-full">
      {/* admin sidebar */}
      <AdminSideBar open={openSideBar} setOpen={setOpenSideBar} />
      <div className="flex flex-1 flex-col">
        {/* admin header */}
        <AdminHeader setOpen={setOpenSideBar} />
        <main className="flex flex-col flex-1 bg-slate-50 p-6 lg:p-10">
          {/* admin-এর প্রতিটা পাতা আলাদা ফাইলে: আসার মুহূর্তে sidebar/header থাকে */}
          <Suspense
            fallback={
              <div className="flex flex-1 items-center justify-center py-20">
                <Loader2 className="size-7 animate-spin text-gray-500" />
              </div>
            }
          >
            <Outlet />
          </Suspense>
        </main>
      </div>
    </div>
  );
};

export default AdminLayout;
