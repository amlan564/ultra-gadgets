import React from "react";
import { Trash } from "lucide-react";
import QuantityStepper from "./quantity-stepper";
import { useDispatch, useSelector } from "react-redux";
import { deleteCartItem, updateCartQuantity } from "@/store/shop/cart-slice";
import { toast } from "sonner";
import { Link } from "react-router-dom";
import { formatPrice, getPricing, LOW_STOCK_LIMIT } from "@/lib/product";

// onNavigate: product-এর পাতায় গেলে cart drawer বন্ধ করার জন্য
const UserCartItemsContent = ({ cartItem, onNavigate }) => {
  const dispatch = useDispatch();
  const { user } = useSelector((state) => state.auth);
  const { cartItems } = useSelector((state) => state.shopCart);

  // stock-এর সমান হয়ে গেলে + বন্ধ থাকে
  const reachedStock = cartItem?.quantity >= (cartItem?.totalStock ?? Infinity);

  const handleUpdateQuantity = (getCartItem, typeofAction) => {
    if (typeofAction === "plus") {
      let getCartItems = cartItems.items || [];

      if (getCartItems.length) {
        const indexOfCurrentCartItem = getCartItems.findIndex(
          (item) => item.productId === getCartItem?.productId,
        );

        // stock এখন cart-এর সাথেই server থেকে আসে
        // (আগে product list থেকে খুঁজত; pagination-এর পরে সব product সেখানে থাকে না)
        const getTotalStock = getCartItem?.totalStock ?? Infinity;

        if (indexOfCurrentCartItem > -1) {
          const getQuantity = getCartItems[indexOfCurrentCartItem].quantity;

          if (getQuantity + 1 > getTotalStock) {
            toast.error(
              `Only ${getQuantity} quantity can be added for this product`,
            );
            return;
          }
        }
      }
    }

    dispatch(
      updateCartQuantity({
        userId: user?.id,
        productId: getCartItem?.productId,
        quantity:
          typeofAction === "plus"
            ? getCartItem?.quantity + 1
            : getCartItem?.quantity - 1,
      }),
    ).then((data) => {
      // সফল হলে toast দেখাই না (সংখ্যাটা বদলে যাওয়াই যথেষ্ট); শুধু সমস্যা হলে জানাই
      if (!data?.payload?.success) {
        toast.error(data?.payload?.message || "Could not update the cart");
      }
    });
  };

  const handleCartItemDelete = (getCartItem) => {
    dispatch(
      deleteCartItem({ userId: user?.id, productId: getCartItem?.productId }),
    ).then((data) => {
      if (data?.payload?.success) {
        toast.success("Item removed from cart");
      } else {
        toast.error(data?.payload?.message || "Could not remove the item");
      }
    });
  };

  // দামের হিসাব: একটার দাম, ছাড় থাকলে আগের দাম, আর মোট
  const { price, finalPrice, hasDiscount } = getPricing(cartItem);
  const stock = cartItem?.totalStock;
  const lowStock =
    typeof stock === "number" && stock > 0 && stock <= LOW_STOCK_LIMIT;
  const productUrl = `/shop/product/${cartItem?.productId}`;

  return (
    <div className="flex px-4">
      <Link
        to={productUrl}
        onClick={onNavigate}
        className="shrink-0 mr-3 rounded-md overflow-hidden"
      >
        <img
          src={cartItem?.image}
          alt={cartItem?.title}
          className="w-16 h-16 max-sm:w-14 max-sm:h-14 object-cover"
        />
      </Link>
      <div className="flex-1 min-w-0 mr-2">
        <Link
          to={productUrl}
          onClick={onNavigate}
          className="block font-bold text-xs sm:text-sm line-clamp-2 hover:text-[#00684a] hover:underline"
        >
          {cartItem?.title}
        </Link>
        {/* একটার দাম; ছাড় থাকলে আগের দাম কাটা দাগে */}
        <div className="mt-0.5 flex flex-wrap items-baseline gap-x-1.5 text-xs">
          <span className="text-gray-700">Tk {formatPrice(finalPrice)}</span>
          {hasDiscount && (
            <span className="text-gray-400 line-through">
              Tk {formatPrice(price)}
            </span>
          )}
          {cartItem?.quantity > 1 && (
            <span className="text-gray-500">× {cartItem?.quantity}</span>
          )}
        </div>
        {lowStock && (
          <p className="mt-0.5 text-[11px] font-medium text-amber-600">
            Only {stock} left in stock
          </p>
        )}
        <div className="mt-2">
          <QuantityStepper
            quantity={cartItem?.quantity}
            onDecrease={() => handleUpdateQuantity(cartItem, "minus")}
            onIncrease={() => handleUpdateQuantity(cartItem, "plus")}
            maxReached={reachedStock}
          />
        </div>
      </div>
      <div className="flex flex-col items-end gap-1">
        <p className="font-semibold text-sm max-sm:text-xs whitespace-nowrap">
          Tk {formatPrice(finalPrice * (Number(cartItem?.quantity) || 0))}
        </p>
        <button
          type="button"
          onClick={() => handleCartItemDelete(cartItem)}
          aria-label={`Remove ${cartItem?.title} from cart`}
          className="mt-1 rounded p-0.5 text-red-500 hover:text-red-600 transition-colors duration-300 cursor-pointer"
        >
          <Trash size={20} />
        </button>
      </div>
    </div>
  );
};

export default UserCartItemsContent;
