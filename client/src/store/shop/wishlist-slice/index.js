import { createAsyncThunk, createSlice } from "@reduxjs/toolkit";
import axios from "axios";
import { authHeaders } from "@/lib/auth-headers";

const API = `${import.meta.env.VITE_API_URL}/api/shop/wishlist`;

// server ব্যর্থ হলে তার message (না থাকলে সাধারণ একটা)
const failWith = (error, rejectWithValue, fallback) =>
  rejectWithValue(
    error?.response?.data || { success: false, message: fallback },
  );

// কোন কোন পণ্য wishlist-এ আছে (♡ ভরা দেখানো আর header-এর সংখ্যার জন্য)
export const fetchWishlistIds = createAsyncThunk(
  "wishlist/fetchIds",
  async (_, { rejectWithValue }) => {
    try {
      const { data } = await axios.get(`${API}/ids`, {
        headers: authHeaders(),
      });
      return data;
    } catch (error) {
      return failWith(error, rejectWithValue, "Could not load your wishlist");
    }
  },
);

// productId (string), অথবা Undo-র জন্য { productId, restore: { priceWhenAdded, inStockWhenAdded, addedAt } }
const productIdOf = (arg) => (typeof arg === "string" ? arg : arg?.productId);

export const addToWishlist = createAsyncThunk(
  "wishlist/add",
  async (arg, { rejectWithValue }) => {
    try {
      const { data } = await axios.post(
        `${API}/${productIdOf(arg)}`,
        typeof arg === "string" ? {} : { restore: arg.restore },
        { headers: authHeaders() },
      );
      return data;
    } catch (error) {
      return failWith(error, rejectWithValue, "Could not add to wishlist");
    }
  },
);

export const removeFromWishlist = createAsyncThunk(
  "wishlist/remove",
  async (productId, { rejectWithValue }) => {
    try {
      const { data } = await axios.delete(`${API}/${productId}`, {
        headers: authHeaders(),
      });
      return data;
    } catch (error) {
      return failWith(error, rejectWithValue, "Could not remove from wishlist");
    }
  },
);

// বোতাম চাপার সাথে সাথে ♡ বদলায় (server-এর উত্তরের অপেক্ষা না করে);
// server ব্যর্থ হলে আগের অবস্থায় ফেরে
const wishlistSlice = createSlice({
  name: "shopWishlist",
  initialState: { ids: [] },
  reducers: {
    // log out করলে
    clearWishlist: (state) => {
      state.ids = [];
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(fetchWishlistIds.fulfilled, (state, action) => {
        state.ids = action.payload?.data || [];
      })
      .addCase(addToWishlist.pending, (state, action) => {
        const id = productIdOf(action.meta.arg);
        if (!state.ids.includes(id)) state.ids.unshift(id);
      })
      .addCase(addToWishlist.rejected, (state, action) => {
        const id = productIdOf(action.meta.arg);
        state.ids = state.ids.filter((i) => i !== id);
      })
      .addCase(removeFromWishlist.pending, (state, action) => {
        state.ids = state.ids.filter((id) => id !== action.meta.arg);
      })
      .addCase(removeFromWishlist.rejected, (state, action) => {
        const id = action.meta.arg;
        if (!state.ids.includes(id)) state.ids.unshift(id);
      });
  },
});

export const { clearWishlist } = wishlistSlice.actions;
export default wishlistSlice.reducer;
