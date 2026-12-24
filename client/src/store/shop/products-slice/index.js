import axios from "axios";
import { createAsyncThunk, createSlice } from "@reduxjs/toolkit";

const initialState = {
  isLoading: false,
  productList: [],
  // listing page-এর পাতার তথ্য: { total, page, limit, totalPages }
  pagination: null,
  // দামের slider-এর সর্বোচ্চ সীমা (সবচেয়ে দামি product থেকে), না আসা পর্যন্ত null
  priceMax: null,
  // কোনো product-এ review আছে কিনা (না থাকলে rating filter লুকানো)
  hasRatings: false,
  // Brand filter-এর তালিকা (এই search/category-তে যে brand-গুলো আছে)
  brands: [],
  latestListRequestId: null,
  productDetails: null,
  relatedProducts: [],
  featuredProducts: [],
  homeSectionsLoading: true,
  homeSections: {
    featured: [],
    newArrivals: [],
    onSale: [],
    bestSellers: [],
    brands: [],
    reviews: [],
  },
};

export const fetchHomeSections = createAsyncThunk(
  "/products/fetchHomeSections",
  async () => {
    const result = await axios.get(
      `${import.meta.env.VITE_API_URL}/api/shop/products/home`,
    );
    return result?.data;
  },
);

export const fetchAllFilteredProducts = createAsyncThunk(
  "/products/fetchAllFilteredProducts",
  async ({ filterParams = {}, sortParams, keyword = "", page, limit }) => {
    // const query = new URLSearchParams({
    //   ...filterParams,
    //   sortBy: sortParams,
    // });

    // Format filterParams for the query string
    const query = new URLSearchParams();

    // Handle category filter
    if (filterParams.category && filterParams.category.length) {
      query.append("category", filterParams.category.join(","));
    }

    // brand filter: "HP,ASUS"
    if (filterParams.brand && filterParams.brand.length) {
      query.append("brand", filterParams.brand.join(","));
    }

    // Handle price filter
    if (filterParams.price && filterParams.price.length === 2) {
      query.append("price", filterParams.price.join(","));
    }

    // rating filter (একটাই মান: "4" = 4★ ও তার বেশি)
    if (filterParams.rating && filterParams.rating.length) {
      query.append("rating", filterParams.rating[0]);
    }

    // "Exclude Out of Stock"
    if (filterParams.availability && filterParams.availability.length) {
      query.append("availability", filterParams.availability.join(","));
    }

    // Add sort parameter
    query.append("sortBy", sortParams);

    // search box থেকে আসা শব্দ
    if (keyword && keyword.trim()) {
      query.append("keyword", keyword.trim());
    }

    // pagination (page না দিলে server সব product দেয়)
    if (page) {
      query.append("page", page);
      if (limit) query.append("limit", limit);
    }

    const result = await axios.get(
      `${import.meta.env.VITE_API_URL}/api/shop/products/get?${query}`,
    );

    return result?.data;
  },
);

export const fetchProductDetails = createAsyncThunk(
  "/products/fetchProductDetails",
  async (id) => {
    const result = await axios.get(
      `${import.meta.env.VITE_API_URL}/api/shop/products/get/${id}`,
    );

    return result?.data;
  },
);

export const fetchRelatedProducts = createAsyncThunk(
  "/products/fetchRelatedProducts",
  async (id) => {
    const result = await axios.get(
      `${import.meta.env.VITE_API_URL}/api/shop/products/get/${id}/related`,
    );

    return result?.data;
  },
);

export const fetchFeaturedProducts = createAsyncThunk(
  "/products/fetchFeaturedProducts",
  async () => {
    const result = await axios.get(
      `${import.meta.env.VITE_API_URL}/api/shop/products/featured`,
    );

    return result?.data;
  },
);

const shoppingProductSlice = createSlice({
  name: "shoppingProducts",
  initialState,
  reducers: {
    setProductDetails: (state) => {
      state.productDetails = null;
    },
  },
  extraReducers: (builder) => {
    builder
      // একসাথে কয়েকটা request গেলে শুধু সবশেষেরটার ফলাফল রাখে,
      // যাতে পুরনো (দেরিতে আসা) উত্তর নতুনটাকে মুছে না দেয়
      .addCase(fetchAllFilteredProducts.pending, (state, action) => {
        state.isLoading = true;
        state.latestListRequestId = action.meta.requestId;
      })
      .addCase(fetchAllFilteredProducts.fulfilled, (state, action) => {
        if (action.meta.requestId !== state.latestListRequestId) return;
        state.isLoading = false;
        state.productList = action.payload.data;
        state.pagination = action.payload.pagination || null;
        if (action.payload.priceMax) state.priceMax = action.payload.priceMax;
        if (typeof action.payload.hasRatings === "boolean") {
          state.hasRatings = action.payload.hasRatings;
        }
        if (Array.isArray(action.payload.brands)) {
          state.brands = action.payload.brands;
        }
      })
      .addCase(fetchAllFilteredProducts.rejected, (state, action) => {
        if (action.meta.requestId !== state.latestListRequestId) return;
        state.isLoading = false;
        state.productList = [];
        state.pagination = null;
      })
      .addCase(fetchProductDetails.pending, (state) => {
        state.isLoading = true;
      })
      .addCase(fetchProductDetails.fulfilled, (state, action) => {
        state.isLoading = false;
        state.productDetails = action.payload.data;
      })
      .addCase(fetchProductDetails.rejected, (state) => {
        state.isLoading = false;
        state.productDetails = null;
      })
      .addCase(fetchRelatedProducts.pending, (state) => {
        state.isLoading = true;
        // আগের product-এর "similar" তালিকা নতুন page-এ দেখায় না
        state.relatedProducts = [];
      })
      .addCase(fetchRelatedProducts.fulfilled, (state, action) => {
        state.isLoading = false;
        state.relatedProducts = action.payload.data;
      })
      .addCase(fetchRelatedProducts.rejected, (state) => {
        state.isLoading = false;
        state.relatedProducts = [];
      })
      .addCase(fetchFeaturedProducts.pending, (state) => {
        state.isLoading = true;
      })
      .addCase(fetchFeaturedProducts.fulfilled, (state, action) => {
        state.isLoading = false;
        state.featuredProducts = action.payload.data;
      })
      .addCase(fetchFeaturedProducts.rejected, (state) => {
        state.isLoading = false;
        state.featuredProducts = [];
      })
      .addCase(fetchHomeSections.fulfilled, (state, action) => {
        state.homeSectionsLoading = false;
        if (action.payload?.data) {
          state.homeSections = action.payload.data;
        }
      })
      .addCase(fetchHomeSections.pending, (state) => {
        state.homeSectionsLoading = true;
      })
      .addCase(fetchHomeSections.rejected, (state) => {
        state.homeSectionsLoading = false;
      });
  },
});

export const { setProductDetails } = shoppingProductSlice.actions;

export default shoppingProductSlice.reducer;
