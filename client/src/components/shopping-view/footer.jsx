import { footerAccountData, footerPolicyData, shopInfoData } from "@/lib/data";
import React from "react";
import { useSelector } from "react-redux";
import { Link } from "react-router-dom";
import { rememberCurrentPage } from "@/lib/auth-token";
import GooglePlay from "@/assets/play-store.png";
import AppStore from "@/assets/apple.png";
import { Button } from "../ui/button";
import { Separator } from "../ui/separator";
import { Facebook, Instagram, Youtube } from "lucide-react";
import BrandLogo from "@/components/common/logo";

const ShoppingFooter = () => {
  const { isAuthenticated } = useSelector((state) => state.auth);
  // login করা থাকলে "Sign in"-এর বদলে "My Account"
  const accountLinks = footerAccountData.map((item) =>
    item.id === 1 && isAuthenticated
      ? { ...item, label: "My Account", to: "/shop/account" }
      : item,
  );

  return (
    <footer className="w-full px-6 xl:px-30 pt-12">
      <div className="grid lg:grid-cols-6 gap-6 pb-6">
        {/* install app */}
        <div className="col-span-2">
          <h3 className="text-xl font-bold mb-4">Install App</h3>
          <p className="text-sm font-semibold text-gray-700 mb-6">
            From Google Play or App Store
          </p>
          <div className="flex items-center gap-3">
            <button className="bg-black flex items-center gap-2 px-5 py-2 rounded-md cursor-pointer">
              <img src={GooglePlay} alt="" className="w-6" />
              <div className="text-left text-white">
                <p className="text-[8px]">GET IT ON</p>
                <h4 className="text-sm font-medium">Google Play</h4>
              </div>
            </button>
            <button className="bg-black flex items-center gap-2 px-5 py-2 rounded-md cursor-pointer">
              <img src={AppStore} alt="" className="w-6 scale-180" />
              <div className="text-left text-white">
                <p className="text-[8px]">Download on the</p>
                <h4 className="text-sm font-medium">App Store</h4>
              </div>
            </button>
          </div>
          <p className="text-sm font-semibold text-gray-700 mt-8">
            Secure Payment Gateways
          </p>
          <div className="mt-5 w-70">
            <img
              src="https://d2t8nl1y0ie1km.cloudfront.net/public/payment-methods.png"
              alt=""
            />
          </div>
        </div>
        {/* account */}
        <div>
          <h3 className="text-xl font-bold mb-4">Account</h3>
          <ul>
            {accountLinks.map((item) => (
              <li
                key={item.id}
                className="mb-4 text-sm font-semibold text-gray-700"
              >
                <Link
                  to={item.to}
                  // "Sign in": login-এর পরে এই পাতাতেই ফেরে
                  onClick={
                    item.to.startsWith("/auth")
                      ? rememberCurrentPage
                      : undefined
                  }
                  className="hover:text-[#00684a]"
                >
                  {item.label}
                </Link>
              </li>
            ))}
          </ul>
        </div>
        {/* policy */}
        <div>
          <h3 className="text-xl font-bold mb-4">Policy</h3>
          <ul>
            {footerPolicyData.map((item) => (
              <li
                key={item.id}
                className="mb-4 text-sm font-semibold text-gray-700"
              >
                <Link to={item.to} className="hover:text-[#00684a]">
                  {item.label}
                </Link>
              </li>
            ))}
          </ul>
        </div>
        {/* shop info */}
        <div className="col-span-2">
          <div>
            <Link to="/shop/home" aria-label="UltraGadgets home">
              <BrandLogo size="lg" />
            </Link>
          </div>
          <div className="mt-4 flex flex-col gap-3">
            {shopInfoData.map((item) => (
              <div
                key={item.id}
                className={`flex gap-2 ${item.id !== 1 ? "items-center" : "items-start"}`}
              >
                {
                  <item.icon
                    className={` ${item.id !== 1 ? "size-4" : "size-5"} lg:size-5 text-[#00684a]`}
                  />
                }
                <p className="text-sm text-gray-700 whitespace-pre-line">
                  <span className="font-bold">{item.title}:</span>
                  {item.desc}
                </p>
              </div>
            ))}
          </div>
        </div>
      </div>
      <Separator className="bg-gray-300" />
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-6 lg:gap-0 py-6">
        <p className="text-sm font-medium">
          {/* বছর নিজে থেকে বদলায় */}
          &copy; {new Date().getFullYear()} UltraGadgets | All rights reserved
        </p>
        <div className="flex items-center gap-6">
          <h4 className="font-bold">Follow Us</h4>
          <div className="flex items-center gap-1.5">
            <Button className="w-8 h-8 rounded-full bg-[#00684a] hover:bg-[#00593f] transition cursor-pointer">
              <Facebook className="fill-white" />
            </Button>
            <Button className="w-8 h-8 rounded-full bg-[#00684a] hover:bg-[#00593f] transition cursor-pointer">
              <Instagram className="" />
            </Button>
            <Button className="w-8 h-8 rounded-full bg-[#00684a] hover:bg-[#00593f] transition cursor-pointer">
              <Youtube />
            </Button>
          </div>
        </div>
      </div>
    </footer>
  );
};

export default ShoppingFooter;
