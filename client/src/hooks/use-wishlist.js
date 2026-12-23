import { useCallback } from "react";
import { useDispatch, useSelector } from "react-redux";
import { useNavigate } from "react-router-dom";
import { toast } from "sonner";
import { addToWishlist, removeFromWishlist } from "@/store/shop/wishlist-slice";
import { rememberRedirect } from "@/lib/auth-token";

/**
 * Wishlist-এর ♡ বোতামের কাজ।
 *   const { isInWishlist, toggleWishlist } = useWishlist();
 *  - login না থাকলে login পাতায় নিয়ে যায় (wishlist server-এ জমা থাকে, তাই account লাগে)
 *  - যোগ করলে toast-এ "View" বোতাম (wishlist পাতায় যায়)
 */
const useWishlist = () => {
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const { user } = useSelector((state) => state.auth);
  const { ids } = useSelector((state) => state.shopWishlist);

  const isInWishlist = useCallback(
    (productId) => ids.includes(String(productId)),
    [ids],
  );

  const toggleWishlist = useCallback(
    async (productId) => {
      if (!user?.id) {
        // login-এর পরে এই পাতাতেই ফেরে; কেন login, তা login পাতায় দেখায়
        rememberRedirect(window.location.pathname + window.location.search);
        navigate("/auth/login", {
          state: { reason: "Log in to save items to your wishlist." },
        });
        return;
      }

      const id = String(productId);
      const removing = ids.includes(id);
      const result = await dispatch(
        removing ? removeFromWishlist(id) : addToWishlist(id),
      );
      if (!result?.payload?.success) {
        toast.error(
          result?.payload?.message ||
            (removing
              ? "Could not remove from wishlist"
              : "Could not add to wishlist"),
        );
        return;
      }
      if (removing) {
        toast("Removed from wishlist");
      } else {
        toast.success("Added to wishlist", {
          action: { label: "View", onClick: () => navigate("/shop/wishlist") },
        });
      }
    },
    [dispatch, navigate, user?.id, ids],
  );

  return { isInWishlist, toggleWishlist };
};

export default useWishlist;
