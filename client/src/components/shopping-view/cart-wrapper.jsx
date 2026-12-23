import React from "react";
import { SheetContent, SheetHeader, SheetTitle } from "../ui/sheet";
import { Button } from "../ui/button";
import UserCartItemsContent from "./cart-items-content";
import { useNavigate } from "react-router-dom";
import { Separator } from "../ui/separator";
import { ShoppingCart } from "lucide-react";
import { formatPrice } from "@/lib/product";

const UserCartWrapper = ({ setOpenCartSheet, cartItems }) => {
  const navigate = useNavigate();

  // অন্য পাতায় গেলে drawer বন্ধ করে দিই
  const goTo = (path) => {
    navigate(path);
    setOpenCartSheet(false);
  };
  const hasItems = cartItems && cartItems.length > 0;

  const totalAmount =
    cartItems && cartItems.length > 0
      ? cartItems.reduce(
          (sum, currentItem) =>
            sum +
            (currentItem?.salePrice > 0
              ? currentItem?.salePrice
              : currentItem?.price) *
              currentItem?.quantity,
          0,
        )
      : 0;

  // মোট কয়টা জিনিস (একই product ৩টা নিলে ৩ ধরা হয়)
  const totalQuantity = (cartItems || []).reduce(
    (sum, item) => sum + (Number(item?.quantity) || 0),
    0,
  );

  return (
    <SheetContent className="sm:max-w-md min-h-screen overflow-y-auto flex flex-col justify-between border-none">
      <SheetHeader className="px-0">
        <div className="flex items-center gap-2 px-4 pb-2">
          <ShoppingCart className="size-5" />
          <SheetTitle className="text-sm font-bold">
            Shopping Cart <span>({totalQuantity})</span>
          </SheetTitle>
        </div>
        <Separator className="" />
      </SheetHeader>
      {/* cart items section */}
      <div className="space-y-4 h-screen overflow-y-auto">
        {hasItems ? (
          cartItems.map((item) => (
            <UserCartItemsContent
              key={item?.productId}
              cartItem={item}
              onNavigate={() => setOpenCartSheet(false)}
            />
          ))
        ) : (
          <div className="flex flex-col items-center justify-center h-full px-4">
            <div className="bg-[#d1ede4] p-4 mb-4 rounded-full">
              <ShoppingCart className="size-8 text-[#00684a]" />
            </div>
            <h4 className="font-bold mb-2">Your Cart is Empty!</h4>
            <span className="text-sm text-center text-muted-foreground">
              Looks like you haven't added anything to your cart yet.
            </span>
            <Button
              onClick={() => goTo("/shop/listing")}
              className="mt-5 bg-[#00684a] hover:bg-[#00593f]"
            >
              Start Shopping
            </Button>
          </div>
        )}
      </div>
      {/* cart খালি থাকলে Subtotal আর বোতাম দেখানোর মানে নেই */}
      {hasItems && (
        <div>
          <div className="mt-4 px-4">
            <Separator />
          </div>
          <div className="px-4 py-4">
            <div className="flex justify-between">
              <span className="font-bold">Subtotal</span>
              <span className="font-bold">Tk {formatPrice(totalAmount)}</span>
            </div>
          </div>
          <div className="px-4 pb-5">
            <Button
              onClick={() => goTo("/shop/cart")}
              className="w-full bg-[#00684a] hover:bg-[#00593f]"
            >
              View Cart
            </Button>
          </div>
        </div>
      )}
    </SheetContent>
  );
};

export default UserCartWrapper;
