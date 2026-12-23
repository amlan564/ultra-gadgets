import { createSlice, createAsyncThunk } from "@reduxjs/toolkit";
import axios from "axios";
import { authHeaders } from "@/lib/auth-headers";
import {
  addToGuestCart,
  previewGuestCart,
  removeFromGuestCart,
  setGuestCartQuantity,
} from "@/lib/guest-cart";

// server ব্যর্থ হলে তার message (না থাকলে সাধারণ একটা) ফেরত দেয়, যাতে বোতামের কাছে error দেখানো যায়
const failWith = (error, rejectWithValue, fallback) =>
  rejectWithValue(
    error?.response?.data || { success: false, message: fallback },
  );

const initialState = {
  cartItems: [],
  isLoading: false,
  // server থেকে cart অন্তত একবার এসেছে কিনা (তার আগে cart page "খালি" না দেখিয়ে skeleton দেখায়)
  hasFetched: false,
};

// login করা থাকলে server-এর cart, না থাকলে browser-এর cart (lib/guest-cart)।
// দুই ক্ষেত্রেই উত্তর একই আকারের ({ success, data: { items } }), তাই পাতাগুলোকে আলাদা কিছু ভাবতে হয় না
const currentUserId = (getState) => getState().auth.user?.id;

// উত্তর আসতে আসতে login/logout হয়ে গেলে পুরোনো উত্তর দিয়ে cart বদলানো হয় না
const unlessStale = (getState, startedAs, result, rejectWithValue) =>
  currentUserId(getState) === startedAs
    ? result
    : rejectWithValue({ success: false, stale: true });

export const addToCart = createAsyncThunk(
  "cart/addToCart",
  async ({ productId, quantity }, { getState, rejectWithValue }) => {
    const userId = currentUserId(getState);
    try {
      if (!userId) {
        const result = await previewGuestCart(
          addToGuestCart(productId, quantity),
        );
        return unlessStale(getState, userId, result, rejectWithValue);
      }
      const response = await axios.post(
        `${import.meta.env.VITE_API_URL}/api/shop/cart/add`,
        { userId, productId, quantity },
        { headers: authHeaders() },
      );
      return unlessStale(getState, userId, response?.data, rejectWithValue);
    } catch (error) {
      return failWith(error, rejectWithValue, "Could not add to cart");
    }
  },
);

export const fetchCartItems = createAsyncThunk(
  "cart/fetchCartItems",
  async (_userId, { getState, rejectWithValue }) => {
    const userId = currentUserId(getState);
    try {
      if (!userId) {
        const result = await previewGuestCart();
        return unlessStale(getState, userId, result, rejectWithValue);
      }
      const response = await axios.get(
        `${import.meta.env.VITE_API_URL}/api/shop/cart/get/${userId}`,
        { headers: authHeaders() },
      );
      return unlessStale(getState, userId, response?.data, rejectWithValue);
    } catch (error) {
      return failWith(error, rejectWithValue, "Could not load your cart");
    }
  },
);

export const updateCartQuantity = createAsyncThunk(
  "cart/updateCartQuantity",
  async ({ productId, quantity }, { getState, rejectWithValue }) => {
    const userId = currentUserId(getState);
    try {
      if (!userId) {
        const result = await previewGuestCart(
          setGuestCartQuantity(productId, quantity),
        );
        return unlessStale(getState, userId, result, rejectWithValue);
      }
      const response = await axios.put(
        `${import.meta.env.VITE_API_URL}/api/shop/cart/update-cart`,
        { userId, productId, quantity },
        { headers: authHeaders() },
      );
      return unlessStale(getState, userId, response?.data, rejectWithValue);
    } catch (error) {
      return failWith(error, rejectWithValue, "Could not update the cart");
    }
  },
);

export const deleteCartItem = createAsyncThunk(
  "cart/deleteCartItem",
  async ({ productId }, { getState, rejectWithValue }) => {
    const userId = currentUserId(getState);
    try {
      if (!userId) {
        const result = await previewGuestCart(removeFromGuestCart(productId));
        return unlessStale(getState, userId, result, rejectWithValue);
      }
      const response = await axios.delete(
        `${import.meta.env.VITE_API_URL}/api/shop/cart/${userId}/${productId}`,
        { headers: authHeaders() },
      );
      return unlessStale(getState, userId, response?.data, rejectWithValue);
    } catch (error) {
      return failWith(error, rejectWithValue, "Could not remove the item");
    }
  },
);

const shoppingCartSlice = createSlice({
  name: "shoppingCart",
  initialState,
  reducers: {},
  extraReducers: (builder) => {
    builder
      .addCase(addToCart.pending, (state) => {
        state.isLoading = true;
      })
      .addCase(addToCart.fulfilled, (state, action) => {
        state.isLoading = false;
        state.cartItems = action.payload.data;
      })
      .addCase(addToCart.rejected, (state) => {
        // ব্যর্থ হলে cart যেমন ছিল তেমনই থাকে (আগে খালি দেখাত, অথচ server-এ জিনিস রয়ে যেত)
        state.isLoading = false;
      })
      .addCase(fetchCartItems.pending, (state) => {
        state.isLoading = true;
      })
      .addCase(fetchCartItems.fulfilled, (state, action) => {
        state.isLoading = false;
        state.hasFetched = true;
        state.cartItems = action.payload.data;
      })
      .addCase(fetchCartItems.rejected, (state, action) => {
        state.isLoading = false;
        // login/logout-এর মাঝখানের পুরোনো উত্তর: নতুনটা আসছে, cart যেমন আছে থাকুক
        if (action.payload?.stale) return;
        state.hasFetched = true;
        state.cartItems = [];
      })
      .addCase(updateCartQuantity.pending, (state) => {
        state.isLoading = true;
      })
      .addCase(updateCartQuantity.fulfilled, (state, action) => {
        state.isLoading = false;
        state.cartItems = action.payload.data;
      })
      .addCase(updateCartQuantity.rejected, (state) => {
        // ব্যর্থ হলে cart যেমন ছিল তেমনই থাকে (আগে খালি দেখাত, অথচ server-এ জিনিস রয়ে যেত)
        state.isLoading = false;
      })
      .addCase(deleteCartItem.pending, (state) => {
        state.isLoading = true;
      })
      .addCase(deleteCartItem.fulfilled, (state, action) => {
        state.isLoading = false;
        state.cartItems = action.payload.data;
      })
      .addCase(deleteCartItem.rejected, (state) => {
        // ব্যর্থ হলে cart যেমন ছিল তেমনই থাকে (আগে খালি দেখাত, অথচ server-এ জিনিস রয়ে যেত)
        state.isLoading = false;
      });
  },
});

export default shoppingCartSlice.reducer;
