import { configureStore } from "@reduxjs/toolkit";
import authReducer from "./auth-slice";
import shopProductSlice from "./shop/products-slice";
import shopCartSlice from "./shop/cart-slice";
import shopAddressSlice from "./shop/address-slice";
import shopOrderSlice from "./shop/order-slice";
// import shopUserSlice from "./shop/user-slice";
import shopReviewSlice from "./shop/review-slice";
import shopWishlistSlice from "./shop/wishlist-slice";

const store = configureStore({
  reducer: {
    auth: authReducer,

    shopProducts: shopProductSlice,
    shopCart: shopCartSlice,
    shopAddress: shopAddressSlice,
    shopOrder: shopOrderSlice,
    // shopUser: shopUserSlice,
    shopReview: shopReviewSlice,
    shopWishlist: shopWishlistSlice,
  },
});

export default store;
