import { createRoot } from "react-dom/client";
import "./index.css";
import App from "./App.jsx";
import { BrowserRouter } from "react-router-dom";
import { Provider } from "react-redux";
import store from "./store/store";
import { Toaster } from "./components/ui/sonner";
import { TooltipProvider } from "./components/ui/tooltip";
import { installSessionExpiryHandler } from "./lib/session-expiry";
import { resetTokenAndCredentials } from "./store/auth-slice";

// login-এর মেয়াদ শেষ হলে (server 401) সব জায়গায় একইভাবে log out
installSessionExpiryHandler(() => store.dispatch(resetTokenAndCredentials()));

createRoot(document.getElementById("root")).render(
  <BrowserRouter>
    <Provider store={store}>
      <TooltipProvider>
        <App />
        <Toaster />
      </TooltipProvider>
    </Provider>
  </BrowserRouter>,
);
