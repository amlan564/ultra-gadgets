import {
  ChartNoAxesCombined,
  BadgeCheck,
  LayoutDashboard,
  ListTodo,
  Image,
  TicketPercent,
  Shapes,
  Tag,
} from "lucide-react";
import { useLocation, useNavigate } from "react-router-dom";
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "../ui/sheet";

const adminSideBarMenuItems = [
  {
    id: "dashboard",
    label: "Dashboard",
    path: "/admin/dashboard",
    icon: <LayoutDashboard />,
  },
  {
    id: "banners",
    label: "Banners",
    path: "/admin/banners",
    icon: <Image />,
  },
  {
    id: "categories",
    label: "Categories",
    path: "/admin/categories",
    icon: <Shapes />,
  },
  {
    id: "brands",
    label: "Brands",
    path: "/admin/brands",
    icon: <Tag />,
  },
  {
    id: "products",
    label: "Products",
    path: "/admin/products",
    icon: <ListTodo />,
  },
  {
    id: "orders",
    label: "Orders",
    path: "/admin/orders",
    icon: <BadgeCheck />,
  },
  {
    id: "promo-codes",
    label: "Promo Codes",
    path: "/admin/promo-codes",
    icon: <TicketPercent />,
  },
];

const MenuItems = ({ setOpen }) => {
  const navigate = useNavigate();
  const { pathname } = useLocation();

  return (
    <nav className="flex flex-col gap-1 mt-8 bg-white h-full">
      {adminSideBarMenuItems.map((menuItem) => {
        // এখন যে page খোলা, সেটা সবুজ দেখায়
        const isActive =
          pathname === menuItem.path ||
          pathname.startsWith(`${menuItem.path}/`);
        return (
          <button
            key={menuItem.id}
            type="button"
            aria-current={isActive ? "page" : undefined}
            onClick={() => {
              navigate(menuItem.path);
              setOpen ? setOpen(false) : null;
            }}
            className={`w-full flex items-center gap-2 rounded-md px-3 py-2 text-left cursor-pointer transition-colors [&>svg]:size-5 ${
              isActive
                ? "bg-[#e6f4ef] text-[#00684a] font-semibold"
                : "text-gray-500 font-medium hover:bg-gray-100 hover:text-black"
            }`}
          >
            {menuItem.icon}
            <span className="text-sm">{menuItem.label}</span>
          </button>
        );
      })}
    </nav>
  );
};

const AdminSideBar = ({ open, setOpen }) => {
  const navigate = useNavigate();

  return (
    <div className="lg:fixed bg-white h-screen z-50 border-r border-gray-200">
      <Sheet open={open} onOpenChange={setOpen}>
        <SheetContent side="left" className="w-64 bg-white">
          <div className="flex flex-col h-full">
            <SheetHeader>
              <SheetTitle className="flex items-center gap-2 mt-5 text-[#00684a]">
                <ChartNoAxesCombined size={30} />
                <span className="text-xl font-extrabold">Admin Panel</span>
              </SheetTitle>
            </SheetHeader>
            <MenuItems setOpen={setOpen} />
          </div>
        </SheetContent>
      </Sheet>
      <aside className="hidden w-64 flex-col px-8 py-6 lg:flex">
        <div
          onClick={() => navigate("/admin/dashboard")}
          className="flex items-center justify-center gap-2 cursor-pointer text-[#00684a]"
        >
          <ChartNoAxesCombined size={30} />
          <h1 className="text-xl font-extrabold">Admin Panel</h1>
        </div>
        <MenuItems />
      </aside>
    </div>
  );
};

export default AdminSideBar;
