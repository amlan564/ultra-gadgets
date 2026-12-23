import { useState } from "react";
import axios from "axios";
import { toast } from "sonner";
import { useDispatch, useSelector } from "react-redux";
import { useNavigate } from "react-router-dom";
import { addToCart, fetchCartItems } from "@/store/shop/cart-slice";

/**
 * "Buy again": একটা পুরোনো অর্ডারের জিনিসগুলো আবার cart-এ দেয়, তারপর cart-এ নিয়ে যায়।
 * stock যতটা আছে (cart-এ আগে থেকে যা আছে বাদ দিয়ে) ততটাই দেয়; না পাওয়া জিনিসের নাম জানায়।
 * অর্ডারের পাতা আর My Orders-এর কার্ড দুই জায়গাতেই এটা চলে।
 *   const { buyAgain, busyOrderId } = useBuyAgain();
 *   buyAgain(order)   → busyOrderId === order._id যতক্ষণ কাজ চলছে
 */
const useBuyAgain = () => {
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const { user } = useSelector((s) => s.auth);
  const { cartItems } = useSelector((s) => s.shopCart);
  const [busyOrderId, setBusyOrderId] = useState(null);

  const buyAgain = async (order) => {
    if (!user?.id || busyOrderId || !order) return;
    setBusyOrderId(order._id);
    const inCart = (productId) =>
      cartItems?.items?.find((item) => item.productId === productId)
        ?.quantity || 0;
    const unavailable = [];
    let added = 0;
    try {
      for (const item of order.cartItems || []) {
        try {
          const { data } = await axios.get(
            `${import.meta.env.VITE_API_URL}/api/shop/products/get/${item.productId}`,
          );
          const room =
            (data?.data?.totalStock || 0) - inCart(String(item.productId));
          const quantity = Math.min(item.quantity, room);
          if (quantity <= 0) {
            unavailable.push(item.title);
            continue;
          }
          const result = await dispatch(
            addToCart({ userId: user.id, productId: item.productId, quantity }),
          );
          if (result?.payload?.success) added++;
          else unavailable.push(item.title);
        } catch {
          // পণ্যটা আর নেই (মুছে ফেলা হয়েছে)
          unavailable.push(item.title);
        }
      }
    } finally {
      setBusyOrderId(null);
    }

    if (!added) {
      toast.error(
        unavailable.length > 1
          ? "Sorry, these items are no longer available."
          : "Sorry, this item is no longer available.",
      );
      return;
    }
    await dispatch(fetchCartItems(user.id));
    if (unavailable.length) {
      toast(
        `Added to your cart. Not available right now: ${unavailable.join(", ")}`,
      );
    } else {
      toast.success("Added to your cart");
    }
    navigate("/shop/cart");
  };

  return { buyAgain, busyOrderId };
};

export default useBuyAgain;
