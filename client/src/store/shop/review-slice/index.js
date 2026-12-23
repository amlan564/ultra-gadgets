import { createSlice, createAsyncThunk } from "@reduxjs/toolkit";
import axios from "axios";
import { authHeaders } from "@/lib/auth-headers";

const initialState = {
  isLoading: false,
  reviews: [],
};

export const addReview = createAsyncThunk(
  "review/addReview",
  async (formData, { rejectWithValue }) => {
    try {
      const response = await axios.post(
        `${import.meta.env.VITE_API_URL}/api/shop/review/add`,
        formData,
        { headers: authHeaders() },
      );
      return response?.data;
    } catch (error) {
      // server-এর বার্তা ("You have already reviewed this product." ইত্যাদি) রেখে দেয়,
      // যাতে page-এ দেখানো যায়
      return rejectWithValue(
        error.response?.data || { message: "Could not add your review" },
      );
    }
  },
);

export const getReviews = createAsyncThunk("review/getReviews", async (id) => {
  const response = await axios.get(
    `${import.meta.env.VITE_API_URL}/api/shop/review/${id}`,
  );

  return response?.data;
});

const reviewSlice = createSlice({
  name: "review",
  initialState,
  reducers: {},
  extraReducers: (builder) => {
    builder
      .addCase(getReviews.pending, (state) => {
        state.isLoading = true;
      })
      .addCase(getReviews.fulfilled, (state, action) => {
        state.isLoading = false;
        state.reviews = action.payload.data;
      })
      .addCase(getReviews.rejected, (state) => {
        state.isLoading = false;
        state.reviews = [];
      });
  },
});

export default reviewSlice.reducer;
