import { createSlice, createAsyncThunk } from "@reduxjs/toolkit";
import axios from "axios";
import { authHeaders } from "@/lib/auth-headers";

const initialState = {
  clientSecret: null,
  isLoading: false,
  orderId: null,
};

export const createOrder = createAsyncThunk(
  "/order/createOrder",
  async (orderData, { rejectWithValue }) => {
    try {
      const response = await axios.post(
        `${import.meta.env.VITE_API_URL}/api/shop/order/create`,
        orderData,
        { headers: authHeaders() },
      );

      return response?.data;
    } catch (error) {
      // server-এর কারণ ("Only 2 left of …", "Invalid promo code." ইত্যাদি) page-এ দেখানোর জন্য
      return rejectWithValue(
        error.response?.data || { message: "Could not place your order." },
      );
    }
  },
);

// for stripe
export const capturePayment = createAsyncThunk(
  "/order/capturePayment",
  // server অর্ডারের নিজের payment দেখে নিশ্চিত করে, তাই শুধু orderId পাঠানো হয়
  async ({ orderId }, { rejectWithValue }) => {
    try {
      const response = await axios.post(
        `${import.meta.env.VITE_API_URL}/api/shop/order/capture`,
        { orderId },
        { headers: authHeaders() },
      );
      return response?.data;
    } catch (error) {
      return rejectWithValue(
        error.response?.data || { message: "Could not confirm your payment." },
      );
    }
  },
);

const shoppingOrderSlice = createSlice({
  name: "shoppingOrderSlice",
  initialState,
  reducers: {},
  extraReducers: (bulider) => {
    bulider
      .addCase(createOrder.pending, (state) => {
        state.isLoading = true;
      })
      .addCase(createOrder.fulfilled, (state, action) => {
        state.isLoading = false;
        state.clientSecret = action.payload.clientSecret;
        state.orderId = action.payload.orderId;
        sessionStorage.setItem(
          "currentOrderId",
          JSON.stringify(action.payload.orderId),
        );
      })
      .addCase(createOrder.rejected, (state) => {
        state.isLoading = true;
        state.clientSecret = null;
        state.orderId = null;
      })
      .addCase(capturePayment.pending, (state) => {
        state.isLoading = true;
      })
      .addCase(capturePayment.fulfilled, (state) => {
        state.isLoading = false;
        state.orderId = null;
        state.clientSecret = null;
        sessionStorage.removeItem("currentOrderId");
      })
      .addCase(capturePayment.rejected, (state) => {
        state.isLoading = true;
      });
  },
});

export default shoppingOrderSlice.reducer;
