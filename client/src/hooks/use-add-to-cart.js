import { useCallback } from "react";
import { useDispatch, useSelector } from "react-redux";
import { toast } from "sonner";
import { addToCart, fetchCartItems } from "@/store/shop/cart-slice";

/**
 * Card-এর "Add to Cart" বোতামের কাজ।
 * addItem(productId, totalStock) → Promise<true/false> (card "Added ✓" দেখাবে কিনা)
 *  - login না থাকলে browser-এর cart-এ যায় (login করলে account-এ মিশে যায়)
 *  - cart-এ আগে থেকে stock-এর সমান থাকলে আর যোগ করে না
 */
const useAddToCart = () => {
  const dispatch = useDispatch();
  const { cartItems } = useSelector((state) => state.shopCart);

  return useCallback(
    (productId, totalStock) => {
      const inCart = (cartItems?.items || []).find(
        (item) => item.productId === productId,
      );
      if (inCart && inCart.quantity + 1 > totalStock) {
        toast.error(
          `Only ${inCart.quantity} quantity can be added for this product`,
        );
        return Promise.resolve(false);
      }

      return dispatch(addToCart({ productId, quantity: 1 })).then((data) => {
        if (data?.payload?.success) {
          dispatch(fetchCartItems());
          toast.success("Added to cart");
          return true;
        }
        return false;
      });
    },
    [dispatch, cartItems],
  );
};

export default useAddToCart;
