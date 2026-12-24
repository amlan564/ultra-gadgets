import { createAsyncThunk, createSlice } from "@reduxjs/toolkit";
import axios from "axios";
import { clearToken, getToken, setToken } from "@/lib/auth-token";
import { mergeGuestCart } from "@/lib/guest-cart";
import { markSessionExpired } from "@/lib/session-expiry";

// login-এর আগে browser-এ রাখা cart ক্রেতার account-এ মেশায় (admin-এর cart নেই)
const mergeCartFor = (data) =>
  data?.success && data.user?.role === "user"
    ? mergeGuestCart(data.token)
    : Promise.resolve();

// server ব্যর্থ উত্তর দিলে তার বার্তাটাই payload-এ যায়, তাই page সঠিক কারণ দেখায়।
// status আর retryAfter: বারবার ভুলের পরে (429) কতক্ষণ অপেক্ষা করতে হবে
const failure = (error, rejectWithValue) => {
  const response = error?.response;
  const data = response?.data?.message
    ? response.data
    : { success: false, message: "Something went wrong. Please try again." };
  return rejectWithValue({
    ...data,
    status: response?.status,
    retryAfter: Number(response?.headers?.["retry-after"]) || undefined,
  });
};

const initialState = {
  isAuthenticated: false,
  isLoading: true,
  // শুধু শুরুতে "login করা আছে কিনা" যাচাইয়ের সময় true।
  // login/register/profile-এর কাজ isLoading ব্যবহার করে, তাই সেগুলোর সময় পুরো page সরে যায় না
  isAuthChecking: true,
  user: null,
  token: null,
};

export const registerUser = createAsyncThunk(
  "/auth/register",

  async (formData, { rejectWithValue }) => {
    try {
      const response = await axios.post(
        `${import.meta.env.VITE_API_URL}/api/auth/register`,
        formData,
        {
          withCredentials: true,
        },
      );
      // account খুললেই login হয়, তাই browser-এর cart-ও সাথে সাথে account-এ যায়
      await mergeCartFor(response.data);
      return response.data;
    } catch (error) {
      return failure(error, rejectWithValue);
    }
  },
);

export const loginUser = createAsyncThunk(
  "/auth/login",
  async (formData, { rejectWithValue }) => {
    try {
      const response = await axios.post(
        `${import.meta.env.VITE_API_URL}/api/auth/login`,
        formData,
        {
          withCredentials: true,
        },
      );
      await mergeCartFor(response.data);
      return response.data;
    } catch (error) {
      return failure(error, rejectWithValue);
    }
  },
);

// email-এর link দিয়ে নতুন password: সফল হলে login-এর মতোই সাথে সাথে ভেতরে
export const resetPasswordWithToken = createAsyncThunk(
  "/auth/reset-password",
  async ({ token, password }, { rejectWithValue }) => {
    try {
      const response = await axios.post(
        `${import.meta.env.VITE_API_URL}/api/auth/reset-password`,
        { token, password },
      );
      await mergeCartFor(response.data);
      return response.data;
    } catch (error) {
      return failure(error, rejectWithValue);
    }
  },
);

export const logoutUser = createAsyncThunk(
  "/auth/logout",

  async () => {
    const response = await axios.post(
      `${import.meta.env.VITE_API_URL}/api/auth/logout`,
      {},
      {
        withCredentials: true,
      },
    );

    return response.data;
  },
);

export const checkAuth = createAsyncThunk("/auth/check-auth", async () => {
  const token = getToken();

  if (!token) {
    return { success: false };
  }

  const response = await axios
    .get(`${import.meta.env.VITE_API_URL}/api/auth/check-auth`, {
      headers: {
        Authorization: `Bearer ${token}`,
        "Cache-Control":
          "no-store, no-cache, must-revalidate, proxy-revalidate",
      },
    })
    .catch((error) => {
      // জমা login-এর মেয়াদ শেষ: login পাতায় "session expired" কারণটা দেখায়
      if (error?.response?.status === 401) markSessionExpired();
      throw error;
    });

  // আগের merge ব্যর্থ হয়ে থাকলে বা অন্য tab-এ login হলে
  await mergeCartFor(response.data);
  return response.data;
});

export const updateUserProfile = createAsyncThunk(
  "/auth/update-profile",
  async ({ formData }) => {
    const token = getToken();
    try {
      const response = await axios.put(
        `${import.meta.env.VITE_API_URL}/api/auth/update-profile`,
        formData,
        {
          headers: {
            Authorization: `Bearer ${token}`,
          },
          withCredentials: true,
        },
      );
      return response.data;
    } catch (error) {
      // ভুল তথ্য (যেমন ফোন নম্বর): server-এর কারণ আর ঘরের নাম (field) পাতায় দেখানোর জন্য
      return error?.response?.data || { success: false };
    }
  },
);

export const updateUserPassword = createAsyncThunk(
  "/auth/update-password",
  async ({ formData }, { rejectWithValue }) => {
    try {
      const token = getToken();
      const response = await axios.put(
        `${import.meta.env.VITE_API_URL}/api/auth/update-password`,
        formData,
        {
          headers: {
            Authorization: `Bearer ${token}`,
          },
          withCredentials: true,
        },
      );
      return response.data;
    } catch (error) {
      return failure(error, rejectWithValue);
    }
  },
);

export const deleteUserAccount = createAsyncThunk(
  "/auth/delete-account",
  async (_, { rejectWithValue }) => {
    const token = getToken();
    try {
      const response = await axios.delete(
        `${import.meta.env.VITE_API_URL}/api/auth/account`,
        {
          headers: { Authorization: `Bearer ${token}` },
          withCredentials: true,
        },
      );
      return response.data;
    } catch (error) {
      return failure(error, rejectWithValue);
    }
  },
);

const authSlice = createSlice({
  name: "auth",
  initialState,
  reducers: {
    // log out (নিজে চাপলে বা login-এর মেয়াদ শেষ হলে)
    resetTokenAndCredentials: (state) => {
      state.isAuthenticated = false;
      state.user = null;
      state.token = null;
      clearToken();
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(registerUser.pending, (state) => {
        state.isLoading = true;
      })
      .addCase(registerUser.fulfilled, (state, action) => {
        // সফল হলে সাথে সাথে login (login-এর মতোই)
        state.isLoading = false;
        const ok = Boolean(action.payload?.success && action.payload.token);
        state.user = ok ? action.payload.user : null;
        state.isAuthenticated = ok;
        state.token = ok ? action.payload.token : null;
        if (ok) setToken(action.payload.token);
      })
      .addCase(registerUser.rejected, (state) => {
        state.isLoading = false;
        state.user = null;
        state.isAuthenticated = false;
      })
      .addCase(loginUser.pending, (state) => {
        state.isLoading = true;
      })
      .addCase(loginUser.fulfilled, (state, action) => {
        state.isLoading = false;
        state.user = action.payload.success ? action.payload.user : null;
        state.isAuthenticated = action.payload.success;
        state.token = action.payload.token;
        if (action.payload.success) setToken(action.payload.token);
      })
      .addCase(loginUser.rejected, (state) => {
        state.isLoading = false;
        state.user = null;
        state.isAuthenticated = false;
        state.token = null;
      })
      .addCase(resetPasswordWithToken.pending, (state) => {
        state.isLoading = true;
      })
      .addCase(resetPasswordWithToken.fulfilled, (state, action) => {
        state.isLoading = false;
        if (!action.payload?.success) return;
        state.user = action.payload.user;
        state.isAuthenticated = true;
        state.token = action.payload.token;
        setToken(action.payload.token);
      })
      .addCase(resetPasswordWithToken.rejected, (state) => {
        state.isLoading = false;
      })
      .addCase(checkAuth.pending, (state) => {
        state.isLoading = true;
        state.isAuthChecking = true;
      })
      .addCase(checkAuth.fulfilled, (state, action) => {
        state.isLoading = false;
        state.isAuthChecking = false;
        state.user = action.payload.success ? action.payload.user : null;
        state.isAuthenticated = action.payload.success;
        // সাইটে এলেই server নতুন token দেয় (আবার পুরো মেয়াদ)
        if (action.payload.success) setToken(action.payload.token);
      })
      .addCase(checkAuth.rejected, (state, action) => {
        state.isLoading = false;
        state.isAuthChecking = false;
        state.user = null;
        state.isAuthenticated = false;
        // token বাতিল (মেয়াদ শেষ বা password বদলানো): মুছে দেয়। নেট না থাকলে রেখে দেয়
        if (action.error?.message?.includes("401")) clearToken();
      })
      .addCase(logoutUser.fulfilled, (state) => {
        state.isLoading = false;
        state.user = null;
        state.isAuthenticated = false;
      })
      .addCase(updateUserProfile.pending, (state) => {
        state.isLoading = true;
      })
      .addCase(updateUserProfile.fulfilled, (state, action) => {
        state.isLoading = false;
        // ব্যর্থ হলে আগের user-ই থাকে (আগে এখানে user মুছে গিয়ে login থেকে বের করে দিত)
        if (action.payload?.success) state.user = action.payload.user;
      })
      .addCase(updateUserProfile.rejected, (state) => {
        state.isLoading = false;
      })
      .addCase(updateUserPassword.pending, (state) => {
        state.isLoading = true;
      })
      .addCase(updateUserPassword.fulfilled, (state, action) => {
        state.isLoading = false;
        // password বদলালে অন্য device-এর login বাতিল হয়; এই device নতুন token পায়
        if (action.payload?.success) setToken(action.payload.token);
      })
      .addCase(updateUserPassword.rejected, (state) => {
        state.isLoading = false;
      })
      .addCase(deleteUserAccount.fulfilled, (state, action) => {
        if (action.payload?.success) {
          state.isAuthenticated = false;
          state.user = null;
          state.token = null;
          state.isLoading = false;
          clearToken();
        }
      });
  },
});

export const { resetTokenAndCredentials } = authSlice.actions;
export default authSlice.reducer;
