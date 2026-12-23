import {
  ChevronDown,
  Clock,
  Heart,
  LogIn,
  LogOut,
  Menu,
  Package,
  Search,
  ShoppingCart,
  User,
  UserPlus,
  X,
} from "lucide-react";
import {
  Link,
  useLocation,
  useNavigate,
  useSearchParams,
} from "react-router-dom";
import { Sheet, SheetContent, SheetTitle } from "../ui/sheet";
import { Button } from "../ui/button";
import { Input } from "../ui/input";
import { useDispatch, useSelector } from "react-redux";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "../ui/dropdown-menu";
import { Avatar, AvatarFallback } from "../ui/avatar";
import { Tooltip, TooltipContent, TooltipTrigger } from "../ui/tooltip";
import { TooltipArrow } from "@radix-ui/react-tooltip";
import { resetTokenAndCredentials } from "@/store/auth-slice";
import UserCartWrapper from "./cart-wrapper";
import { useEffect, useId, useRef, useState } from "react";
import axios from "axios";
import { fetchCartItems } from "@/store/shop/cart-slice";
import { GUEST_CART_KEY } from "@/lib/guest-cart";
import { rememberCurrentPage } from "@/lib/auth-token";
import {
  addRecentSearch,
  clearRecentSearches,
  getRecentSearches,
  removeRecentSearch,
} from "@/lib/recent-searches";
import { clearWishlist, fetchWishlistIds } from "@/store/shop/wishlist-slice";
import useCategories from "@/hooks/use-categories";
import useCategoryNavigate from "@/hooks/use-category-navigate";
import BrandLogo from "@/components/common/logo";

/* ------------------------------------------------------------------
   Header-এর উচ্চতা (layout.jsx-এর main-এর margin এর সাথে মিল রাখতে হবে)
   mobile : 56 (main bar) + 52 (search bar) = 108px
   desktop: 72 (main bar) + 44 (nav bar)    = 116px
------------------------------------------------------------------- */

const BRAND = "#00684a";

/* ---------------------------- helpers ---------------------------- */

// এখন কোন menu item-এর page খোলা আছে
const useActiveMenuId = () => {
  const location = useLocation();
  const [searchParams] = useSearchParams();

  if (location.pathname.includes("/shop/home")) return "home";
  if (location.pathname.includes("/shop/listing")) {
    // search-এর ফলাফল দেখালে কোনো menu active দেখায় না
    if (searchParams.get("keyword")) return null;
    const category = searchParams.get("category");
    if (category && !category.includes(",")) return category.toLowerCase();
    return "products";
  }
  return null;
};

// header menu-র brand তালিকা (server থেকে একবার আনে; desktop আর phone menu একই তালিকা পায়)
let menuBrandsRequest = null;
const loadMenuBrands = () => {
  if (!menuBrandsRequest) {
    menuBrandsRequest = axios
      .get(`${import.meta.env.VITE_API_URL}/api/shop/products/menu-brands`)
      .then((res) => res.data?.data || {})
      .catch(() => {
        // না পেলে menu শুধু category দেখায়; পরের বার আবার চেষ্টা করে
        menuBrandsRequest = null;
        return {};
      });
  }
  return menuBrandsRequest;
};

const useMenuBrands = () => {
  const [brands, setBrands] = useState({});
  useEffect(() => {
    let alive = true;
    loadMenuBrands().then((data) => alive && setBrands(data));
    return () => {
      alive = false;
    };
  }, []);
  return brands;
};

// listing-এ যে brand বাছা (একটাই হলে), ছোট হাতের অক্ষরে
const useActiveBrand = () => {
  const location = useLocation();
  const [searchParams] = useSearchParams();
  if (!location.pathname.includes("/shop/listing")) return null;
  const brand = searchParams.get("brand");
  return brand && !brand.includes(",") ? brand.toLowerCase() : null;
};

const useCartCount = () => {
  const { cartItems } = useSelector((state) => state.shopCart);
  const items = cartItems?.items || [];
  const count = items.reduce((sum, item) => sum + (item.quantity || 0), 0);
  return { items, count };
};

/* --------------------------- search ---------------------------- */

// টাইপ থামার ৩০০ms পরে server থেকে suggestion আনে (প্রতি অক্ষরে request যায় না)
const SUGGEST_DELAY = 300;

const useSearchSuggestions = (keyword, enabled) => {
  const [suggestions, setSuggestions] = useState([]);
  const [loading, setLoading] = useState(false);
  const query = keyword.trim();

  useEffect(() => {
    if (!enabled || query.length < 1) {
      setSuggestions([]);
      setLoading(false);
      return;
    }

    const controller = new AbortController();
    setLoading(true);
    const timer = setTimeout(async () => {
      try {
        const res = await axios.get(
          `${import.meta.env.VITE_API_URL}/api/shop/search/suggest`,
          { params: { q: query }, signal: controller.signal },
        );
        setSuggestions(res.data?.data || []);
        setLoading(false);
      } catch (error) {
        // নতুন অক্ষর টাইপ করায় আগের request বাতিল হলে কিছু করার নেই
        if (!axios.isCancel(error)) {
          setSuggestions([]);
          setLoading(false);
        }
      }
    }, SUGGEST_DELAY);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [query, enabled]);

  return { suggestions, loading, query };
};

// suggestion-এর নামে টাইপ করা অংশটুকু মোটা করে দেখায় (Amazon-এর মতো)।
// server-এর নিয়মের সাথে মিল রেখে শুধু শব্দের শুরুটা মোটা হয়: "hp mon" → **HP** Series 5 … **Mon**itor
const HighlightMatch = ({ text = "", query }) => {
  const words = query.trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return text;
  const escaped = words
    .map((w) => w.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"))
    .sort((a, b) => b.length - a.length);
  const regex = new RegExp(`\\b(${escaped.join("|")})`, "gi");

  const parts = [];
  let last = 0;
  for (const match of text.matchAll(regex)) {
    if (match.index > last) parts.push(text.slice(last, match.index));
    parts.push(
      <strong key={match.index} className="font-bold text-gray-900">
        {match[0]}
      </strong>,
    );
    last = match.index + match[0].length;
  }
  if (last < text.length) parts.push(text.slice(last));
  return parts;
};

const SearchBar = ({ className = "", onFocusChange = () => {} }) => {
  const [searchParams] = useSearchParams();
  const location = useLocation();
  // listing page-এ search-এর ফলাফল দেখালে সেই শব্দ
  const urlKeyword = location.pathname.includes("/shop/listing")
    ? searchParams.get("keyword") || ""
    : "";
  const [keyword, setKeyword] = useState("");
  const [focused, setFocused] = useState(false);
  const [activeIndex, setActiveIndex] = useState(-1);
  const navigate = useNavigate();
  const listId = useId();
  const inputRef = useRef(null);

  const { suggestions, loading, query } = useSearchSuggestions(
    keyword,
    focused,
  );
  const showList = focused && query.length > 0;
  // কিছু লেখার আগে box-এ চাপলে আগের খোঁজাগুলো
  const [recent, setRecent] = useState(getRecentSearches);
  const showRecent = focused && !keyword.trim() && recent.length > 0;
  const isOpen = showList || showRecent;
  // ↑ ↓ যে তালিকায় চলে
  const optionCount = showRecent ? recent.length : suggestions.length;

  // search-এর ফলাফল দেখালে box-এ বর্তমান খোঁজার শব্দ দেখায়
  useEffect(() => {
    setKeyword(urlKeyword);
  }, [urlKeyword]);

  // নতুন suggestion এলে keyboard-এর বাছাই আবার শুরু থেকে
  useEffect(() => setActiveIndex(-1), [suggestions, showRecent]);

  const closeSearch = () => document.activeElement?.blur();

  const goToSearch = (text) => {
    const trimmed = text.trim();
    if (trimmed) setRecent(addRecentSearch(trimmed));
    // নতুন search আগের category/price filter ছাড়া শুরু হয় (Amazon-এর মতো)
    sessionStorage.removeItem("filters");
    // Amazon-এর মতো: আলাদা search page না, listing page-এই ফলাফল + filter + sort
    navigate(
      trimmed
        ? `/shop/listing?keyword=${encodeURIComponent(trimmed)}`
        : "/shop/listing",
    );
    // খোঁজার পরে focus সরিয়ে দেয়, তাই page-এর blur আর তালিকা চলে যায়
    closeSearch();
  };

  // ✕ বোতাম: লেখা মোছে। listing-এ search-এর ফলাফল দেখালে search-টাও উঠে যায়
  // (বাছা category/brand/দাম থাকে, শুধু খোঁজার শব্দ যায়)
  const clearSearch = () => {
    setKeyword("");
    setActiveIndex(-1);
    if (urlKeyword) {
      const params = new URLSearchParams(searchParams);
      params.delete("keyword");
      params.delete("page");
      const rest = params.toString();
      navigate(`/shop/listing${rest ? `?${rest}` : ""}`);
      // page-এর blur সরিয়ে দেয়, যাতে বদলে যাওয়া তালিকা দেখা যায়
      closeSearch();
    } else {
      // অন্য page-এ: নতুন করে লেখার জন্য box-এই থাকে
      inputRef.current?.focus();
    }
  };

  const goToProduct = (product) => {
    navigate(`/shop/product/${product._id}`);
    closeSearch();
  };

  // আগের খোঁজার পাশের ✕: শুধু সেটা মোছে, তালিকা খোলা থাকে
  const forgetSearch = (term) => {
    setRecent(removeRecentSearch(term));
    setActiveIndex(-1);
    inputRef.current?.focus();
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    if (showRecent && activeIndex >= 0 && recent[activeIndex]) {
      setKeyword(recent[activeIndex]);
      goToSearch(recent[activeIndex]);
    } else if (showList && activeIndex >= 0 && suggestions[activeIndex]) {
      goToProduct(suggestions[activeIndex]);
    } else {
      goToSearch(keyword);
    }
  };

  // ↑ ↓ দিয়ে তালিকায় ওঠা-নামা, Esc দিয়ে বন্ধ
  const handleKeyDown = (e) => {
    if (e.key === "Escape") {
      closeSearch();
      return;
    }
    if (!isOpen || optionCount === 0) return;
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setActiveIndex((i) => (i + 1) % optionCount);
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActiveIndex((i) => (i <= 0 ? optionCount - 1 : i - 1));
    }
  };

  const handleFocus = () => {
    // অন্য tab বা phone/desktop-এর অন্য search box-এ খোঁজা হলেও নতুন তালিকা
    if (!focused) setRecent(getRecentSearches());
    setFocused(true);
    onFocusChange(true);
  };

  // search-এর ভেতরে (input, বোতাম বা suggestion) focus থাকলে page blur থাকে
  const handleBlur = (e) => {
    if (!e.currentTarget.contains(e.relatedTarget)) {
      setFocused(false);
      onFocusChange(false);
    }
  };

  return (
    <div
      className={`relative w-full ${className}`}
      onFocus={handleFocus}
      onBlur={handleBlur}
    >
      <form
        onSubmit={handleSubmit}
        onKeyDown={handleKeyDown}
        role="search"
        className={`flex items-center h-10 lg:h-11 w-full bg-white overflow-hidden shadow-sm transition ${
          isOpen ? "rounded-t-[22px] rounded-b-none" : "rounded-3xl"
        } focus-within:ring-2 focus-within:ring-white/50`}
      >
        <Input
          ref={inputRef}
          type="search"
          value={keyword}
          onChange={(e) => setKeyword(e.target.value)}
          placeholder="Search for products..."
          aria-label="Search products"
          role="combobox"
          aria-expanded={isOpen}
          aria-controls={listId}
          aria-autocomplete="list"
          aria-activedescendant={
            activeIndex >= 0 ? `${listId}-${activeIndex}` : undefined
          }
          autoComplete="off"
          className="flex-1 min-w-0 h-full pl-4 pr-1 text-sm md:text-sm border-0 rounded-none shadow-none bg-transparent placeholder:text-gray-400 focus-visible:ring-0 [&::-webkit-search-cancel-button]:appearance-none"
        />
        {/* ✕: browser-এর নিজের বোতামের বদলে (সব browser-এ একই রকম, আর listing-এর search-ও মোছে) */}
        {keyword && (
          <button
            type="button"
            onClick={clearSearch}
            className="grid place-items-center size-8 mr-1 shrink-0 rounded-full text-gray-400 hover:text-gray-700 hover:bg-gray-100 transition-colors cursor-pointer"
          >
            <X className="size-4" />
            <span className="sr-only">Clear search</span>
          </button>
        )}
        <button
          type="submit"
          className="h-full px-4 lg:px-5 bg-[#ffc53d] text-[#003d2b] hover:bg-[#ffb703] transition-colors cursor-pointer"
        >
          <Search className="size-4 lg:size-5" />
          <span className="sr-only">Search</span>
        </button>
      </form>

      {/* আগের খোঁজা (কিছু লেখার আগে) */}
      {showRecent && (
        <div className="absolute left-0 right-0 top-full z-30 bg-white rounded-b-2xl shadow-xl border-t border-gray-100 overflow-hidden">
          <div className="flex items-center justify-between px-4 pt-2.5 pb-1">
            <p className="text-[13px] font-semibold text-gray-500">
              Recent Searches
            </p>
            <button
              type="button"
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => {
                setRecent(clearRecentSearches());
                inputRef.current?.focus();
              }}
              className="text-xs font-medium text-[#00684a] hover:underline cursor-pointer"
            >
              Clear
            </button>
          </div>
          <ul
            id={listId}
            role="listbox"
            aria-label="Recent searches"
            onMouseLeave={() => setActiveIndex(-1)}
            className="pb-1.5"
          >
            {recent.map((term, index) => (
              <li
                key={term}
                id={`${listId}-${index}`}
                role="option"
                aria-selected={index === activeIndex}
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => {
                  setKeyword(term);
                  goToSearch(term);
                }}
                onMouseEnter={() => setActiveIndex(index)}
                className={`group flex items-center gap-2.5 pl-4 pr-2 py-1 cursor-pointer transition-colors ${
                  index === activeIndex ? "bg-[#e6f4ef]" : ""
                }`}
              >
                <Clock className="size-4 shrink-0 text-gray-400" />
                <span className="flex-1 min-w-0 text-[13px] text-gray-700 truncate">
                  {term}
                </span>
                <button
                  type="button"
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={(e) => {
                    e.stopPropagation();
                    forgetSearch(term);
                  }}
                  className="grid place-items-center size-7 shrink-0 rounded-full text-gray-400 hover:text-gray-700 hover:bg-gray-100 cursor-pointer"
                >
                  <X className="size-3.5" />
                  <span className="sr-only">
                    Remove {term} from recent searches
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}

      {/* suggestion তালিকা */}
      {showList && (
        <div className="absolute left-0 right-0 top-full z-30 bg-white rounded-b-2xl shadow-xl border-t border-gray-100 overflow-hidden">
          <ul
            id={listId}
            role="listbox"
            aria-label="Search suggestions"
            // mouse তালিকা থেকে সরালে সবুজ বাছাই চলে যায়
            onMouseLeave={() => setActiveIndex(-1)}
            className="max-h-[60vh] overflow-y-auto py-1.5"
          >
            {suggestions.map((product, index) => {
              return (
                <li
                  key={product._id}
                  id={`${listId}-${index}`}
                  role="option"
                  aria-selected={index === activeIndex}
                  // mousedown-এ focus সরে না, তাই click-এর আগে তালিকা বন্ধ হয় না
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => goToProduct(product)}
                  onMouseEnter={() => setActiveIndex(index)}
                  className={`flex items-center gap-2.5 px-4 py-1.5 cursor-pointer transition-colors ${
                    index === activeIndex ? "bg-[#e6f4ef]" : ""
                  }`}
                >
                  <span className="size-8 shrink-0 rounded bg-gray-50 border border-gray-100 grid place-items-center overflow-hidden">
                    {product.image ? (
                      <img
                        src={product.image}
                        alt=""
                        className="size-full object-contain"
                      />
                    ) : (
                      <Search className="size-3.5 text-gray-300" />
                    )}
                  </span>
                  <span className="flex-1 min-w-0 text-[13px] text-gray-600 truncate">
                    <HighlightMatch text={product.title} query={query} />
                  </span>
                </li>
              );
            })}

            {!loading && suggestions.length === 0 && (
              <li className="px-4 py-3 text-sm text-gray-500">
                No products found for “{query}”
              </li>
            )}
            {loading && suggestions.length === 0 && (
              <li className="px-4 py-3 text-sm text-gray-400">Searching…</li>
            )}
          </ul>

          {/* সব ফলাফল দেখার লিংক */}
          <button
            type="button"
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => goToSearch(keyword)}
            className="w-full flex items-center gap-2 px-4 py-2.5 border-t border-gray-100 text-sm text-[#00684a] font-medium hover:bg-[#e6f4ef] cursor-pointer"
          >
            <Search className="size-4 shrink-0" />
            <span className="truncate">See all results for “{query}”</span>
          </button>
        </div>
      )}
    </div>
  );
};

/* ---------------------------- cart ----------------------------- */

const CartButton = () => {
  const { items, count } = useCartCount();
  const [openCartSheet, setOpenCartSheet] = useState(false);

  return (
    <Sheet open={openCartSheet} onOpenChange={setOpenCartSheet}>
      <HeaderTooltip label="Cart">
        <button
          type="button"
          onClick={() => setOpenCartSheet(true)}
          className="flex items-center rounded-lg p-2 text-white hover:bg-white/10 transition-colors cursor-pointer"
        >
          <span className="relative">
            <ShoppingCart className="size-6" />
            {count > 0 && (
              <span className="absolute -top-2 -right-2.5 min-w-[18px] h-[18px] px-1 rounded-full bg-[#ffc53d] text-[#003d2b] text-[10px] font-bold leading-none grid place-items-center ring-2 ring-[#00684a]">
                {count > 99 ? "99+" : count}
              </span>
            )}
          </span>
          <span className="sr-only">
            Cart, {count} {count === 1 ? "item" : "items"}
          </span>
        </button>
      </HeaderTooltip>
      <UserCartWrapper setOpenCartSheet={setOpenCartSheet} cartItems={items} />
    </Sheet>
  );
};

/* -------------------------- wishlist --------------------------- */

// header-এর icon-এ mouse রাখলে নিচে ছোট নাম (shadcn Tooltip): গাঢ় সবুজ, icon-এর দিকে তীর।
// header পর্দার একদম উপরে, তাই উপরে দেখানোর জায়গা নেই
const HeaderTooltip = ({ label, children }) => (
  <Tooltip delayDuration={200}>
    <TooltipTrigger asChild>{children}</TooltipTrigger>
    <TooltipContent
      side="bottom"
      sideOffset={8}
      className="overflow-visible border-0 bg-[#003d2b] px-2.5 py-1.5 text-xs font-semibold text-white shadow-lg"
    >
      {label}
      <TooltipArrow width={10} height={5} className="fill-[#003d2b]" />
    </TooltipContent>
  </Tooltip>
);

// ♡ আর কয়টা জিনিস আছে (login না থাকলে চাপলে login পাতায় যায়)
const WishlistLink = () => {
  const { ids } = useSelector((state) => state.shopWishlist);
  const count = ids.length;

  return (
    <HeaderTooltip label="Wishlist">
      <Link
        to="/shop/wishlist"
        className="relative rounded-lg p-2 text-white hover:bg-white/10 transition-colors"
      >
        <Heart className="size-6" />
        {count > 0 && (
          <span className="absolute top-0 right-0 min-w-[18px] h-[18px] px-1 rounded-full bg-[#ffc53d] text-[#003d2b] text-[10px] font-bold leading-none grid place-items-center ring-2 ring-[#00684a]">
            {count > 99 ? "99+" : count}
          </span>
        )}
        <span className="sr-only">
          Wishlist, {count} {count === 1 ? "item" : "items"}
        </span>
      </Link>
    </HeaderTooltip>
  );
};

/* --------------------------- account --------------------------- */

const UserAvatar = ({ user, isAuthenticated }) =>
  isAuthenticated && user?.profileImage ? (
    <img
      src={user.profileImage}
      alt=""
      className="size-9 rounded-full object-cover"
    />
  ) : (
    <Avatar className="size-9">
      <AvatarFallback className="bg-white/15 text-white font-bold">
        {isAuthenticated && user?.fullName ? (
          user.fullName[0].toUpperCase()
        ) : (
          <User className="size-4" />
        )}
      </AvatarFallback>
    </Avatar>
  );

const AccountMenu = ({ onLogout }) => {
  const { user, isAuthenticated } = useSelector((state) => state.auth);
  const navigate = useNavigate();
  const firstName = user?.fullName?.split(" ")[0];

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button
          type="button"
          className="flex items-center gap-2.5 rounded-lg p-1.5 lg:pr-2 text-white hover:bg-white/10 transition-colors cursor-pointer outline-none"
        >
          <UserAvatar user={user} isAuthenticated={isAuthenticated} />
          <span className="hidden lg:flex flex-col items-start leading-tight">
            <span className="text-[11px] text-white/75">
              {isAuthenticated ? `Hello, ${firstName}` : "Hello, Sign in"}
            </span>
            <span className="flex items-center gap-0.5 text-sm font-semibold">
              Account <ChevronDown className="size-3.5" />
            </span>
          </span>
          <span className="sr-only lg:hidden">Account menu</span>
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent
        align="end"
        className="w-60 bg-white p-1.5 border-none shadow-lg"
      >
        {isAuthenticated ? (
          <>
            <DropdownMenuLabel className="font-normal">
              <p className="text-xs text-gray-500">Signed in as</p>
              <p className="font-semibold truncate">{user?.fullName}</p>
            </DropdownMenuLabel>
            <DropdownMenuSeparator />
            <DropdownMenuItem
              onClick={() => navigate("/shop/account?tab=profile")}
              className="py-2 cursor-pointer data-[highlighted]:bg-[#d1ede4]"
            >
              <User className="size-4" /> My Account
            </DropdownMenuItem>
            <DropdownMenuItem
              onClick={() => navigate("/shop/account")}
              className="py-2 cursor-pointer data-[highlighted]:bg-[#d1ede4]"
            >
              <Package className="size-4" /> My Orders
            </DropdownMenuItem>
            <DropdownMenuItem
              onClick={() => navigate("/shop/wishlist")}
              className="py-2 cursor-pointer data-[highlighted]:bg-[#d1ede4]"
            >
              <Heart className="size-4" /> My Wishlist
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuItem
              onClick={onLogout}
              className="py-2 cursor-pointer text-red-600 data-[highlighted]:bg-red-50 data-[highlighted]:text-red-600"
            >
              <LogOut className="size-4" /> Logout
            </DropdownMenuItem>
          </>
        ) : (
          <div className="p-2">
            <p className="font-semibold">Welcome to UltraGadgets</p>
            <p className="text-xs text-gray-500 mt-0.5 mb-3">
              Sign in to track orders and checkout faster.
            </p>
            <Button
              onClick={() => {
                // login-এর পরে এই পাতাতেই ফেরে
                rememberCurrentPage();
                navigate("/auth/login");
              }}
              className="w-full bg-[#00684a] hover:bg-[#00593f] text-white"
            >
              Login
            </Button>
            <Button
              variant="outline"
              onClick={() => {
                rememberCurrentPage();
                navigate("/auth/register");
              }}
              className="w-full mt-2 border-[#00684a] text-[#00684a] hover:bg-[#00684a] hover:text-white"
            >
              Create account
            </Button>
          </div>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  );
};

/* ------------------------ desktop nav bar ----------------------- */

// Apple Gadgets-এর মতো: category-তে mouse রাখলেই ঠিক নিচে তালিকা খোলে
// (আগে "All Laptop", তারপর brand-গুলো)। mouse-ছাড়া (tablet) চাপলে খোলে;
// বাইরে চাপলে, Esc দিলে বা কিছু বাছলে বন্ধ হয়
const CategoryNavItem = ({ item, brands, isActive, activeBrand, onGo }) => {
  const [open, setOpen] = useState(false);
  const itemRef = useRef(null);
  const closeTimer = useRef(null);
  const menuId = useId();

  const show = () => {
    clearTimeout(closeTimer.current);
    setOpen(true);
  };
  // mouse তালিকায় নামার পথে একটু ফাঁক পেরোলেও যেন বন্ধ না হয়
  const hideSoon = () => {
    clearTimeout(closeTimer.current);
    closeTimer.current = setTimeout(() => setOpen(false), 150);
  };
  useEffect(() => () => clearTimeout(closeTimer.current), []);

  // খোলা থাকলে বাইরে চাপলে বন্ধ (touch-এ mouse সরানোর উপায় নেই)
  useEffect(() => {
    if (!open) return;
    const onPointerDown = (e) => {
      if (!itemRef.current?.contains(e.target)) setOpen(false);
    };
    document.addEventListener("pointerdown", onPointerDown);
    return () => document.removeEventListener("pointerdown", onPointerDown);
  }, [open]);

  const choose = (brand) => {
    setOpen(false);
    onGo(item.id, brand);
  };

  const rowClass = (current) =>
    `w-full text-left px-4 py-2 text-sm cursor-pointer transition-colors hover:bg-[#e6f4ef] hover:text-[#00684a] focus-visible:bg-[#e6f4ef] focus-visible:outline-none ${
      current ? "font-semibold text-[#00684a]" : "text-gray-700"
    }`;

  return (
    <li
      ref={itemRef}
      className="relative h-full flex items-center"
      onMouseEnter={show}
      onMouseLeave={hideSoon}
      onKeyDown={(e) => {
        if (e.key === "Escape" && open) {
          setOpen(false);
          itemRef.current?.querySelector("button")?.focus();
        }
      }}
      onBlur={(e) => {
        // keyboard-এ Tab দিয়ে বাইরে গেলে বন্ধ
        if (!e.currentTarget.contains(e.relatedTarget)) setOpen(false);
      }}
    >
      <button
        type="button"
        onClick={show}
        aria-expanded={open}
        aria-controls={menuId}
        className={`h-full flex items-center gap-1 text-sm cursor-pointer outline-none transition-colors ${
          isActive
            ? "active font-semibold text-[#00684a]"
            : open
              ? "font-medium text-[#00684a]"
              : "font-medium text-gray-700 hover:text-[#00684a]"
        }`}
      >
        {item.label}
        <ChevronDown
          className={`size-3.5 transition-transform ${open ? "rotate-180" : ""}`}
        />
      </button>
      {open && (
        <div
          id={menuId}
          className="absolute left-0 top-full z-40 min-w-52 rounded-b-md bg-white py-1 shadow-lg ring-1 ring-black/5"
        >
          <button
            type="button"
            onClick={() => choose()}
            className={rowClass(isActive && !activeBrand)}
          >
            All {item.label}
          </button>
          {brands.map((brand) => (
            <button
              key={brand}
              type="button"
              onClick={() => choose(brand)}
              className={rowClass(
                isActive && activeBrand === brand.toLowerCase(),
              )}
            >
              {brand}
            </button>
          ))}
        </div>
      )}
    </li>
  );
};

const NavBar = () => {
  const goToCategory = useCategoryNavigate();
  const activeId = useActiveMenuId();
  const activeBrand = useActiveBrand();
  const brandsByCategory = useMenuBrands();
  // menu-তে শুধু category, admin panel-এর ক্রমে ("All Products" নেই; Star Tech, Ryans-এর মতো)
  const categoryLinks = useCategories();
  const navigate = useNavigate();
  const { isAuthenticated } = useSelector((state) => state.auth);

  return (
    <div className="hidden lg:block h-11 border-t border-gray-200">
      <div className="h-full px-6 xl:px-30 flex items-center justify-between">
        {/* Apple Gadgets-এর মতো: প্রতিটা category-তে mouse রাখলে নিচে তার brand */}
        <nav className="h-full" aria-label="Categories">
          <ul className="h-full flex items-center gap-7">
            {categoryLinks.map((item) => (
              <CategoryNavItem
                key={item.id}
                item={item}
                brands={brandsByCategory[item.id] || []}
                isActive={activeId === item.id}
                activeBrand={activeBrand}
                onGo={goToCategory}
              />
            ))}
          </ul>
        </nav>
        {isAuthenticated && (
          <button
            type="button"
            onClick={() => navigate("/shop/account")}
            className="flex items-center gap-1.5 text-sm font-medium text-gray-700 hover:text-[#00684a] transition-colors cursor-pointer"
          >
            <Package className="size-4" /> Track Order
          </button>
        )}
      </div>
    </div>
  );
};

/* ------------------------- mobile menu -------------------------- */

const MobileMenu = ({ open, onOpenChange, onLogout }) => {
  const activeId = useActiveMenuId();
  const goToCategory = useCategoryNavigate();
  const activeBrand = useActiveBrand();
  const brandsByCategory = useMenuBrands();
  const categoryLinks = useCategories();
  // কোন category-র brand খোলা (একবারে একটা); menu খুললে এখনকার category-রটা খোলা থাকে
  const [openCategory, setOpenCategory] = useState(null);
  useEffect(() => {
    // এখন যে category দেখছে, menu খুললে সেটার তালিকা খোলা থাকে
    const current = categoryLinks.some((item) => item.id === activeId);
    if (open) setOpenCategory(current ? activeId : null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);
  const navigate = useNavigate();
  const { user, isAuthenticated } = useSelector((state) => state.auth);

  const close = () => onOpenChange(false);
  const goPath = (path) => {
    navigate(path);
    close();
  };
  const goCategory = (categoryId, brand) => {
    goToCategory(categoryId, brand);
    close();
  };

  const linkClass = (isActive) =>
    `w-full flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm text-left cursor-pointer transition-colors ${
      isActive
        ? "bg-[#d1ede4] text-[#00684a] font-semibold"
        : "text-gray-700 hover:bg-gray-100"
    }`;

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent
        side="left"
        // উপরের সবুজ অংশে বন্ধ করার X সাদা (শুধু এই menu-তে; অন্য panel-এর X আগের মতো)
        className="w-full max-w-xs bg-white border-none p-0 gap-0 overflow-y-auto [&>button.absolute]:bg-transparent [&>button.absolute]:text-white [&>button.absolute]:opacity-90 [&>button.absolute>svg]:size-5"
      >
        <SheetTitle className="sr-only">Menu</SheetTitle>

        {/* account summary */}
        <div className="bg-[#00684a] text-white px-5 pt-6 pb-5">
          <div className="flex items-center gap-3">
            <UserAvatar user={user} isAuthenticated={isAuthenticated} />
            <div className="leading-tight">
              <p className="text-xs text-white/80">
                {isAuthenticated ? "Welcome back" : "Welcome to UltraGadgets"}
              </p>
              <p className="font-semibold">
                {isAuthenticated ? user?.fullName : "Hello, Guest"}
              </p>
            </div>
          </div>
          {!isAuthenticated && (
            <div className="mt-4 grid grid-cols-2 gap-2">
              <button
                onClick={() => {
                  rememberCurrentPage();
                  goPath("/auth/login");
                }}
                className="flex items-center justify-center gap-1.5 rounded-md bg-white text-[#00684a] text-sm font-semibold py-2 cursor-pointer"
              >
                <LogIn className="size-4" /> Login
              </button>
              <button
                onClick={() => {
                  rememberCurrentPage();
                  goPath("/auth/register");
                }}
                className="flex items-center justify-center gap-1.5 rounded-md border border-white/60 text-sm font-semibold py-2 cursor-pointer"
              >
                <UserPlus className="size-4" /> Sign Up
              </button>
            </div>
          )}
        </div>

        <div className="p-3">
          <p className="px-3 pt-1 pb-2 text-[11px] font-semibold uppercase tracking-wider text-gray-400">
            Categories
          </p>
          {categoryLinks.map((item) => {
            const brands = brandsByCategory[item.id] || [];
            const expanded = openCategory === item.id;
            const subClass = (current) =>
              `w-full text-left rounded-md px-3 py-2 text-sm cursor-pointer transition-colors ${
                current
                  ? "bg-[#d1ede4] text-[#00684a] font-semibold"
                  : "text-gray-600 hover:bg-gray-100"
              }`;
            return (
              <div key={item.id}>
                {/* চাপলে নিচে "All Laptop" আর brand-গুলো খোলে (আবার চাপলে বন্ধ) */}
                <button
                  type="button"
                  onClick={() => setOpenCategory(expanded ? null : item.id)}
                  aria-expanded={expanded}
                  className={linkClass(activeId === item.id)}
                >
                  <span className="size-8 grid place-items-center rounded-md bg-gray-50 shrink-0">
                    {item.image ? (
                      <img
                        src={item.image}
                        alt=""
                        className="size-6 object-contain"
                      />
                    ) : (
                      <span className="text-xs font-bold text-gray-400">
                        {item.label.charAt(0)}
                      </span>
                    )}
                  </span>
                  <span className="flex-1">{item.label}</span>
                  <ChevronDown
                    className={`size-4 text-gray-500 transition-transform ${expanded ? "rotate-180" : ""}`}
                  />
                </button>
                {expanded && (
                  <div className="ml-14 mb-1 border-l border-gray-100 pl-2">
                    <button
                      onClick={() => goCategory(item.id)}
                      className={subClass(activeId === item.id && !activeBrand)}
                    >
                      All {item.label}
                    </button>
                    {brands.map((brand) => (
                      <button
                        key={brand}
                        onClick={() => goCategory(item.id, brand)}
                        className={subClass(
                          activeId === item.id &&
                            activeBrand === brand.toLowerCase(),
                        )}
                      >
                        {brand}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            );
          })}

          {isAuthenticated && (
            <>
              <p className="px-3 pt-5 pb-2 text-[11px] font-semibold uppercase tracking-wider text-gray-400">
                Account
              </p>
              <button
                onClick={() => goPath("/shop/account?tab=profile")}
                className={linkClass(false)}
              >
                <User className="size-4" /> My Account
              </button>
              <button
                onClick={() => goPath("/shop/account")}
                className={linkClass(false)}
              >
                <Package className="size-4" /> My Orders
              </button>
              <button
                onClick={() => {
                  onLogout();
                  close();
                }}
                className="w-full flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm text-red-600 hover:bg-red-50 cursor-pointer"
              >
                <LogOut className="size-4" /> Logout
              </button>
            </>
          )}
        </div>
      </SheetContent>
    </Sheet>
  );
};

/* ---------------------------- header ---------------------------- */

const Logo = () => (
  <Link to="/shop/home" className="shrink-0" aria-label="UltraGadgets home">
    <span className="lg:hidden">
      <BrandLogo size="md" variant="light" />
    </span>
    <span className="hidden lg:block">
      <BrandLogo size="lg" variant="light" />
    </span>
  </Link>
);

const ShoppingHeader = () => {
  const [openMenuSheet, setOpenMenuSheet] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const [searchFocused, setSearchFocused] = useState(false);
  const { user, isAuthenticated, isAuthChecking } = useSelector(
    (state) => state.auth,
  );
  const dispatch = useDispatch();
  const navigate = useNavigate();

  // cart: login করা থাকলে account-এর, না থাকলে browser-এর (log out করলে browser-এরটায় ফেরে)
  useEffect(() => {
    if (isAuthChecking) return;
    dispatch(fetchCartItems(user?.id));
  }, [dispatch, isAuthChecking, user?.id]);

  // অন্য tab-এ login ছাড়া cart বদলালে এখানেও
  useEffect(() => {
    if (isAuthenticated) return;
    const onStorage = (e) => {
      if (e.key === GUEST_CART_KEY) dispatch(fetchCartItems());
    };
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, [dispatch, isAuthenticated]);

  // wishlist-এর তালিকা (♡ ভরা দেখানো আর সংখ্যার জন্য); log out হলে খালি
  useEffect(() => {
    if (isAuthenticated && user?.id) {
      dispatch(fetchWishlistIds());
    } else {
      dispatch(clearWishlist());
    }
  }, [dispatch, isAuthenticated, user?.id]);

  // scroll করলে header-এর নিচে হালকা ছায়া আসে
  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 4);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  const handleLogout = () => {
    dispatch(resetTokenAndCredentials());
    // একই computer অন্য কেউ ব্যবহার করলে আগের খোঁজা না দেখে
    clearRecentSearches();
    sessionStorage.clear();
    navigate("/auth/login");
  };

  return (
    <header
      className={`fixed top-0 inset-x-0 z-50 bg-white transition-shadow ${
        scrolled ? "shadow-md" : "border-b border-gray-200"
      }`}
    >
      {/* সবুজ অংশ: logo, search, account, cart */}
      <div className="relative z-20 bg-[#00684a]">
        {/* main bar */}
        <div className="h-14 lg:h-[72px] px-4 sm:px-6 xl:px-30 flex items-center gap-3 lg:gap-8">
          <button
            type="button"
            onClick={() => setOpenMenuSheet(true)}
            className="lg:hidden -ml-1 p-2 rounded-lg text-white hover:bg-white/10 cursor-pointer"
          >
            <Menu className="size-6" />
            <span className="sr-only">Open menu</span>
          </button>

          <Logo />

          <div className="hidden lg:block flex-1 max-w-2xl mx-auto">
            <SearchBar onFocusChange={setSearchFocused} />
          </div>

          <div className="ml-auto lg:ml-0 flex items-center gap-1 lg:gap-3">
            <AccountMenu onLogout={handleLogout} />
            <WishlistLink />
            <CartButton />
          </div>
        </div>

        {/* mobile search bar */}
        <div className="lg:hidden h-[52px] px-4 sm:px-6 pb-3">
          <SearchBar onFocusChange={setSearchFocused} />
        </div>
      </div>

      <NavBar />

      {/* Amazon-এর মতো: search-এ click করলে সবুজ অংশ বাদে বাকি website ঝাপসা + গাঢ় হয়।
          ঝাপসা অংশে click করলে search বন্ধ হয়ে আবার আগের মতো হয় */}
      <div
        aria-hidden="true"
        className={`fixed inset-0 z-10 bg-black/40 backdrop-blur-[3px] transition-opacity duration-200 ${
          searchFocused ? "opacity-100" : "opacity-0 pointer-events-none"
        }`}
      />

      <MobileMenu
        open={openMenuSheet}
        onOpenChange={setOpenMenuSheet}
        onLogout={handleLogout}
      />
    </header>
  );
};

export default ShoppingHeader;
