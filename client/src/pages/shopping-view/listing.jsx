import ProductFilter from "@/components/shopping-view/filter";
import { Button } from "@/components/ui/button";
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from "@/components/ui/breadcrumb";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Skeleton } from "@/components/ui/skeleton";
import { availabilityOptions, DEFAULT_SORT, sortOptions } from "@/config";
import { fetchAllFilteredProducts } from "@/store/shop/products-slice";
import { useCategoryLabel } from "@/hooks/use-categories";
import {
  ArrowUpDown,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  SearchX,
  SlidersHorizontal,
  X,
} from "lucide-react";
import { Fragment, useEffect, useRef, useState } from "react";
import usePageTitle from "@/hooks/use-page-title";
import { useDispatch, useSelector } from "react-redux";
import ShoppingProductTile from "./product-tile";
import {
  Link,
  useLocation,
  useNavigate,
  useNavigationType,
  useSearchParams,
} from "react-router-dom";
import { addToCart, fetchCartItems } from "@/store/shop/cart-slice";
import { toast } from "sonner";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetTitle,
} from "@/components/ui/sheet";

// এক পাতায় কয়টা product
const PAGE_SIZE = 24;

const formatPrice = (value) =>
  Number(value || 0).toLocaleString("en-IN", { maximumFractionDigits: 0 });

/* ----------------------------- URL ↔ filter ----------------------------- */

// filters → "category=laptop,camera&price=0,50000"
const createSearchParamsHelper = (filterParams) => {
  const queryParams = [];

  for (const [key, value] of Object.entries(filterParams)) {
    if (Array.isArray(value) && value.length > 0) {
      queryParams.push(`${key}=${encodeURIComponent(value.join(","))}`);
    }
  }

  return queryParams.join("&");
};

// URL-এ filter থাকলে সেটা (share করা link কাজ করে), না থাকলে sessionStorage
// (home page-এর category বা product page থেকে এলে সেখানে রাখা থাকে)
const readInitialFilters = (searchParams) => {
  const category = searchParams.get("category");
  const brand = searchParams.get("brand");
  const price = searchParams.get("price");
  const availability = searchParams.get("availability");
  const rating = searchParams.get("rating");

  if (category || brand || price || availability || rating) {
    const fromUrl = {};
    // ছোট হাতে (পুরোনো link-এ "Monitor" থাকলেও category-র checkbox মেলে)
    if (category) {
      fromUrl.category = category
        .split(",")
        .filter(Boolean)
        .map((id) => id.toLowerCase());
    }
    if (brand) fromUrl.brand = brand.split(",").filter(Boolean);
    if (availability) {
      // শুধু চেনা option রাখে (পুরনো link-এ বাদ দেওয়া "on-sale" থাকলে বাদ)
      fromUrl.availability = availability
        .split(",")
        .filter((id) => availabilityOptions.some((option) => option.id === id));
      if (fromUrl.availability.length === 0) delete fromUrl.availability;
    }
    if (rating) fromUrl.rating = [rating];
    if (price) {
      const range = price.split(",").map(Number);
      if (range.length === 2 && range.every((n) => !isNaN(n))) {
        fromUrl.price = range;
      }
    }
    return fromUrl;
  }

  try {
    return JSON.parse(sessionStorage.getItem("filters")) || {};
  } catch {
    return {};
  }
};

/* -------------------------- scroll-এর জায়গা মনে রাখা -------------------------- */

// product page-এ গিয়ে Back চাপলে listing-এর যেখানে ছিলেন সেখানে ফেরানোর জন্য
const SCROLL_KEY = "listingScroll";

const readSavedScroll = (urlKey) => {
  try {
    const saved = JSON.parse(sessionStorage.getItem(SCROLL_KEY));
    return saved?.key === urlKey && saved.y > 0 ? saved.y : null;
  } catch {
    return null;
  }
};

/* ------------------------------ pagination ------------------------------ */

// পাতার নম্বরগুলো: 1 … 4 5 6 … 12
const getPageNumbers = (current, total) => {
  if (total <= 7) return Array.from({ length: total }, (_, i) => i + 1);
  const pages = new Set([1, total, current - 1, current, current + 1]);
  const sorted = [...pages]
    .filter((p) => p >= 1 && p <= total)
    .sort((a, b) => a - b);
  const result = [];
  sorted.forEach((p, i) => {
    if (i > 0 && p - sorted[i - 1] > 1) result.push(`gap-${p}`);
    result.push(p);
  });
  return result;
};

const Pagination = ({ page, totalPages, onChange }) => {
  if (totalPages <= 1) return null;
  const btn =
    "h-9 min-w-9 px-3 grid place-items-center rounded-md text-sm border transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed";
  return (
    <nav
      aria-label="Pagination"
      className="flex items-center justify-center gap-1.5 pt-10 pb-2 flex-wrap"
    >
      <button
        type="button"
        onClick={() => onChange(page - 1)}
        disabled={page <= 1}
        className={`${btn} border-gray-200 bg-white hover:bg-gray-50`}
      >
        <ChevronLeft className="size-4" />
        <span className="sr-only">Previous page</span>
      </button>
      {getPageNumbers(page, totalPages).map((p) =>
        typeof p === "string" ? (
          <span key={p} className="px-1 text-gray-400">
            …
          </span>
        ) : (
          <button
            key={p}
            type="button"
            onClick={() => onChange(p)}
            aria-current={p === page ? "page" : undefined}
            className={`${btn} ${
              p === page
                ? "bg-[#00684a] border-[#00684a] text-white"
                : "border-gray-200 bg-white hover:bg-gray-50"
            }`}
          >
            {p}
          </button>
        ),
      )}
      <button
        type="button"
        onClick={() => onChange(page + 1)}
        disabled={page >= totalPages}
        className={`${btn} border-gray-200 bg-white hover:bg-gray-50`}
      >
        <ChevronRight className="size-4" />
        <span className="sr-only">Next page</span>
      </button>
    </nav>
  );
};

/* ------------------------------ ছোট অংশগুলো ------------------------------ */

// load হওয়ার সময় card-এর আকারের ধূসর ঝাপসা বাক্স
const ProductCardSkeleton = () => (
  <div className="flex flex-col rounded-lg border border-gray-200 bg-white overflow-hidden">
    <Skeleton className="aspect-square rounded-none bg-gray-100" />
    <div className="p-3 sm:p-4 space-y-2.5">
      <Skeleton className="h-3 w-16 bg-gray-100" />
      <Skeleton className="h-4 w-full bg-gray-100" />
      <Skeleton className="h-4 w-2/3 bg-gray-100" />
      <Skeleton className="h-5 w-24 bg-gray-100" />
      <Skeleton className="h-9 w-full bg-gray-100 mt-3" />
    </div>
  </div>
);

// বাছাই করা filter-এর chip: "Camera ✕"
const FilterChip = ({ children, onRemove, label }) => (
  <span className="inline-flex items-center gap-1 rounded-full border border-[#00684a]/30 bg-[#e6f4ef] pl-3 pr-1 py-1 text-xs font-medium text-[#00553c]">
    {children}
    <button
      type="button"
      onClick={onRemove}
      className="grid place-items-center size-5 rounded-full hover:bg-[#00684a]/15 cursor-pointer"
    >
      <X className="size-3" />
      <span className="sr-only">Remove {label}</span>
    </button>
  </span>
);

// sort-এর তালিকা: desktop-এ উপরে, mobile-এ নিচের বারে একই জিনিস
const SortMenu = ({ value, onChange, children, align, side }) => (
  <DropdownMenu>
    <DropdownMenuTrigger asChild>{children}</DropdownMenuTrigger>
    <DropdownMenuContent
      align={align}
      side={side}
      className="w-52 bg-white p-1.5 border-none shadow-lg"
    >
      <DropdownMenuRadioGroup value={value} onValueChange={onChange}>
        {sortOptions.map((sortItem) => (
          <DropdownMenuRadioItem
            key={sortItem.id}
            value={sortItem.id}
            className="py-2 cursor-pointer data-[highlighted]:bg-[#e6f4ef]"
          >
            {sortItem.label}
          </DropdownMenuRadioItem>
        ))}
      </DropdownMenuRadioGroup>
    </DropdownMenuContent>
  </DropdownMenu>
);

/* -------------------------------- page -------------------------------- */

const ShoppingListing = () => {
  // category-র slug → admin panel-এর দেওয়া নাম
  const categoryLabel = useCategoryLabel();
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const { productList, pagination, isLoading, priceMax, hasRatings, brands } =
    useSelector((state) => state.shopProducts);
  const { cartItems } = useSelector((state) => state.shopCart);
  const { user } = useSelector((state) => state.auth);

  const [searchParams, setSearchParams] = useSearchParams();
  const categorySearchParam = searchParams.get("category");
  const brandSearchParam = searchParams.get("brand");
  // header-এর search box থেকে আসা শব্দ (?keyword=laptop)
  const keyword = searchParams.get("keyword") || "";

  // null = এখনো পড়া হয়নি
  const [filters, setFilters] = useState(null);
  const [sort, setSort] = useState(null);
  const [page, setPage] = useState(
    () => parseInt(searchParams.get("page"), 10) || 1,
  );
  const [filterDrawerOpen, setFilterDrawerOpen] = useState(false);

  // এই page নিজে URL-এ যা লিখেছে; নিজের লেখা বদলকে "নতুন category" ভেবে sort মুছে না ফেলতে
  const lastWrittenUrl = useRef(null);

  // ---- Back চাপলে আগের জায়গায় ফেরা ----
  const location = useLocation();
  // header menu থেকে category/brand চাপলে (একই category-তে থাকলেও filter নতুন করে শুরু)
  const menuClick = location.state?.menuClick ?? null;
  const navigationType = useNavigationType();
  const urlKey = location.pathname + location.search;
  const urlKeyRef = useRef(urlKey);
  useEffect(() => {
    urlKeyRef.current = urlKey;
  }, [urlKey]);
  const pageRootRef = useRef(null);
  // Back/Forward দিয়ে এলে ("POP") আগের জায়গা; অন্যভাবে এলে null (উপর থেকে শুরু)
  const pendingScroll = useRef(
    navigationType === "POP" ? readSavedScroll(urlKey) : null,
  );

  // scroll করার সময় জায়গাটা লিখে রাখে (প্রতি frame-এ একবারের বেশি না)
  useEffect(() => {
    let frame = null;
    const save = () => {
      frame = null;
      // page বদলের মুহূর্তে নতুন page-এর scroll লিখে না ফেলতে
      if (!pageRootRef.current?.isConnected) return;
      sessionStorage.setItem(
        SCROLL_KEY,
        JSON.stringify({
          key: urlKeyRef.current,
          y: Math.round(window.scrollY),
        }),
      );
    };
    const onScroll = () => {
      if (frame === null) frame = requestAnimationFrame(save);
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      window.removeEventListener("scroll", onScroll);
      if (frame !== null) cancelAnimationFrame(frame);
    };
  }, []);

  const handleSort = (value) => {
    setSort(value);
    setPage(1);
  };

  const handlePageChange = (newPage) => {
    setPage(newPage);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const handleFilter = (sectionId, option) => {
    let next = { ...(filters || {}) };

    if (sectionId === "reset") {
      next = {};
    } else if (sectionId === "rating") {
      // rating একটাই বাছা যায়; একই জিনিস আবার চাপলে উঠে যায়
      if (!option || next.rating?.[0] === String(option)) delete next.rating;
      else next.rating = [String(option)];
    } else if (sectionId === "price") {
      // সম্পূর্ণ সীমা (বা null) = দামের filter নেই
      if (option) next.price = option;
      else delete next.price;
    } else {
      const current = next[sectionId] || [];
      next[sectionId] = current.includes(option)
        ? current.filter((item) => item !== option)
        : [...current, option];
      if (next[sectionId].length === 0) delete next[sectionId];
    }

    setFilters(next);
    setPage(1);
    sessionStorage.setItem("filters", JSON.stringify(next));
  };

  // search-এর শব্দ মোছে, বাকি filter রেখে দেয়
  const clearKeyword = () => {
    const params = new URLSearchParams(createSearchParamsHelper(filters || {}));
    if (sort && sort !== DEFAULT_SORT) params.set("sort", sort);
    navigate(`/shop/listing${params.toString() ? `?${params}` : ""}`);
  };

  const clearAll = () => {
    sessionStorage.removeItem("filters");
    if (keyword) {
      navigate("/shop/listing");
    } else {
      handleFilter("reset");
    }
  };

  const handleAddToCart = (getCurrentProductId, getTotalStock) => {
    const getCartItems = cartItems?.items || [];

    if (getCartItems.length) {
      const indexOfCurrentItem = getCartItems.findIndex(
        (item) => item.productId === getCurrentProductId,
      );

      if (indexOfCurrentItem > -1) {
        const getQuantity = getCartItems[indexOfCurrentItem].quantity;

        if (getQuantity + 1 > getTotalStock) {
          toast.error(
            `Only ${getQuantity} quantity can be added for this product`,
          );
          return Promise.resolve(false);
        }
      }
    }

    // card "Added ✓" দেখাবে কিনা তা জানতে সফল হলে true ফেরত দেয়
    return dispatch(
      addToCart({
        userId: user?.id,
        productId: getCurrentProductId,
        quantity: 1,
      }),
    ).then((data) => {
      if (data?.payload?.success) {
        dispatch(fetchCartItems(user?.id));
        toast.success("Added to cart");
        return true;
      }
      return false;
    });
  };

  // নতুন category বা নতুন search শব্দ এলে filter/sort/পাতা নতুন করে শুরু হয়।
  // এই page নিজে URL বদলালে (checkbox, sort, পাতা) কিছু reset হয় না।
  useEffect(() => {
    const written = lastWrittenUrl.current;
    if (
      written &&
      written.category === categorySearchParam &&
      written.brand === brandSearchParam &&
      written.keyword === keyword &&
      written.menuClick === menuClick
    ) {
      return;
    }
    setFilters(readInitialFilters(searchParams));
    const urlSort = searchParams.get("sort");
    setSort(
      sortOptions.some((option) => option.id === urlSort)
        ? urlSort
        : DEFAULT_SORT,
    );
    setPage(parseInt(searchParams.get("page"), 10) || 1);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [categorySearchParam, brandSearchParam, keyword, menuClick]);

  // filter, sort, search শব্দ আর পাতা URL-এ রাখে (refresh বা link share করলেও একই জিনিস দেখায়)
  useEffect(() => {
    if (filters === null || sort === null) return;
    const params = new URLSearchParams(createSearchParamsHelper(filters));
    if (keyword) params.set("keyword", keyword);
    if (sort !== DEFAULT_SORT) params.set("sort", sort);
    if (page > 1) params.set("page", page);

    lastWrittenUrl.current = {
      category: params.get("category"),
      brand: params.get("brand"),
      keyword,
      menuClick,
    };
    if (params.toString() !== searchParams.toString()) {
      // menu থেকে আসার চিহ্ন (state) রেখে দেয়, নাহলে সেটা বদলেছে ভেবে আবার reset হতো
      setSearchParams(params, { replace: true, state: location.state });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [filters, sort, page]);

  useEffect(() => {
    if (filters !== null && sort !== null) {
      const request = dispatch(
        fetchAllFilteredProducts({
          filterParams: filters,
          sortParams: sort,
          keyword,
          page,
          limit: PAGE_SIZE,
        }),
      );

      // Back চেপে এলে: product আসার পরে (page লম্বা হলে) আগের জায়গায় নেয়
      if (pendingScroll.current !== null) {
        request.then((action) => {
          const y = pendingScroll.current;
          if (y === null || action.meta.requestStatus !== "fulfilled") return;
          pendingScroll.current = null;
          // নতুন product আঁকা শেষ হওয়ার পরে
          setTimeout(() => {
            requestAnimationFrame(() => window.scrollTo(0, y));
          }, 0);
        });
      }
    }
  }, [dispatch, sort, filters, keyword, page]);

  // URL-এর চেয়ে বড় পাতা চাইলে server শেষ পাতা দেয়; সেটার সাথে মিলিয়ে নেয়
  useEffect(() => {
    if (pagination && pagination.page !== page) setPage(pagination.page);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pagination]);

  /* ---------- দেখানোর জন্য হিসাব ---------- */

  const activeCategories = filters?.category || [];
  const singleCategory =
    activeCategories.length === 1 ? activeCategories[0] : null;

  const title = keyword
    ? null // নিচে আলাদা করে দেখায়
    : singleCategory
      ? categoryLabel(singleCategory)
      : "All Products";
  // browser tab: খোঁজা শব্দ, একটা category হলে "Laptop Price in Bangladesh", নাহলে All Products
  usePageTitle(
    keyword
      ? `Search results for "${keyword}"`
      : singleCategory
        ? `${title} Price in Bangladesh`
        : "All Products",
  );

  const total = pagination?.total ?? productList?.length ?? 0;
  const firstShown = total === 0 ? 0 : (page - 1) * PAGE_SIZE + 1;
  const lastShown = Math.min(page * PAGE_SIZE, total);
  const countText =
    total === 0
      ? "No products"
      : total <= PAGE_SIZE
        ? `${total} ${total === 1 ? "product" : "products"}`
        : `Showing ${firstShown}–${lastShown} of ${total} products`;

  const sortLabel =
    sortOptions.find((option) => option.id === sort)?.label || "Sort";

  const activeBrands = filters?.brand || [];
  const inStockOnly = filters?.availability?.includes("in-stock") || false;
  const minRating = filters?.rating?.[0];
  const hasChips =
    Boolean(keyword) ||
    activeCategories.length > 0 ||
    activeBrands.length > 0 ||
    Boolean(filters?.price) ||
    inStockOnly ||
    Boolean(minRating);
  const activeFilterCount =
    activeCategories.length +
    activeBrands.length +
    (filters?.price ? 1 : 0) +
    (inStockOnly ? 1 : 0) +
    (minRating ? 1 : 0);

  const showSkeleton = isLoading || filters === null;

  // breadcrumb: Home › Products › Laptop › ASUS
  // (একটাই category বা একটাই brand বাছা থাকলে তবেই সেই ধাপ দেখায়)
  const singleBrand = activeBrands.length === 1 ? activeBrands[0] : null;
  const crumbs = [
    keyword
      ? { key: "search", label: `Search: “${keyword}”` }
      : singleCategory
        ? { key: "category", label: categoryLabel(singleCategory) }
        : null,
    singleBrand ? { key: "brand", label: singleBrand } : null,
  ].filter(Boolean);

  // মাঝের ধাপে (Laptop) click করলে brand উঠে যায়, বাকি filter থাকে
  const removeBrandFilter = () => {
    const next = { ...(filters || {}) };
    delete next.brand;
    setFilters(next);
    setPage(1);
    sessionStorage.setItem("filters", JSON.stringify(next));
  };

  return (
    <div
      ref={pageRootRef}
      className="px-4 sm:px-6 xl:px-30 pt-5 pb-0 lg:py-6 min-h-[90vh]"
    >
      {/* breadcrumb */}
      <Breadcrumb>
        <BreadcrumbList className="text-xs sm:text-sm">
          <BreadcrumbItem>
            <BreadcrumbLink asChild>
              <Link to="/shop/home" className="hover:text-[#00684a]">
                Home
              </Link>
            </BreadcrumbLink>
          </BreadcrumbItem>
          <BreadcrumbSeparator />
          {crumbs.length > 0 ? (
            <>
              <BreadcrumbItem>
                <BreadcrumbLink asChild>
                  <Link
                    to="/shop/listing"
                    onClick={(e) => {
                      // সব filter আর search মুছে সব product দেখায়
                      e.preventDefault();
                      clearAll();
                    }}
                    className="hover:text-[#00684a]"
                  >
                    Products
                  </Link>
                </BreadcrumbLink>
              </BreadcrumbItem>
              {crumbs.map((crumb, index) => {
                const isLast = index === crumbs.length - 1;
                return (
                  <Fragment key={crumb.key}>
                    <BreadcrumbSeparator />
                    <BreadcrumbItem>
                      {isLast ? (
                        <BreadcrumbPage className="font-medium text-gray-900">
                          {crumb.label}
                        </BreadcrumbPage>
                      ) : (
                        <BreadcrumbLink asChild>
                          <button
                            type="button"
                            onClick={removeBrandFilter}
                            className="hover:text-[#00684a] cursor-pointer"
                          >
                            {crumb.label}
                          </button>
                        </BreadcrumbLink>
                      )}
                    </BreadcrumbItem>
                  </Fragment>
                );
              })}
            </>
          ) : (
            <BreadcrumbItem>
              <BreadcrumbPage className="font-medium text-gray-900">
                Products
              </BreadcrumbPage>
            </BreadcrumbItem>
          )}
        </BreadcrumbList>
      </Breadcrumb>

      <div className="mt-4 flex gap-6 items-start">
        {/* বাম পাশের filter: scroll করলেও চোখের সামনে থাকে */}
        <aside className="hidden lg:block w-64 xl:w-72 shrink-0 sticky top-[132px] max-h-[calc(100vh-148px)] overflow-y-auto rounded-lg border border-gray-200 bg-white">
          <ProductFilter
            filters={filters || {}}
            handleFilter={handleFilter}
            maxPrice={priceMax || undefined}
            showRating={hasRatings}
            brands={brands}
          />
        </aside>

        <div className="flex-1 min-w-0">
          {/* শিরোনাম + sort */}
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div className="min-w-0">
              <h1 className="text-xl sm:text-2xl font-bold text-gray-900 truncate">
                {keyword ? (
                  <>
                    Results for{" "}
                    <span className="text-[#00684a]">“{keyword}”</span>
                  </>
                ) : (
                  title
                )}
              </h1>
              <p className="mt-0.5 text-sm text-gray-500">
                {showSkeleton && !pagination ? "Loading…" : countText}
              </p>
            </div>

            {/* desktop: sort উপরে ডানে (mobile-এ উপরের Filter/Sort বারে থাকে) */}
            <div className="hidden lg:flex items-center gap-2">
              <SortMenu value={sort} onChange={handleSort} align="end">
                <Button
                  variant="outline"
                  size="sm"
                  className="h-9 border-gray-200 bg-white font-normal"
                >
                  <ArrowUpDown className="size-4 text-gray-500" />
                  <span className="text-gray-500">Sort:</span>
                  <span className="font-medium text-gray-900">{sortLabel}</span>
                  <ChevronDown className="size-4 text-gray-500" />
                </Button>
              </SortMenu>
            </div>
          </div>

          {/* mobile/tablet: header-এর ঠিক নিচে আটকে থাকা বার — বামে Sort, ডানে Filters
              (scroll করলেও উপরে থাকে; product-এর তালিকা শেষ হলে থেমে যায়) */}
          <div className="lg:hidden sticky top-[108px] z-20 -mx-4 sm:-mx-6 mt-4 flex items-center justify-between gap-3 px-4 sm:px-6 py-2.5 border-b border-gray-200 bg-white">
            <SortMenu
              value={sort}
              onChange={handleSort}
              align="start"
              side="bottom"
            >
              <button
                type="button"
                className="flex items-center justify-center gap-1.5 h-11 w-[42%] min-w-0 px-4 rounded-full border border-gray-300 text-[15px] text-gray-900 active:bg-gray-50 cursor-pointer"
              >
                <ArrowUpDown className="size-4 shrink-0 text-gray-500" />
                <span className="truncate font-medium">{sortLabel}</span>
              </button>
            </SortMenu>
            <button
              type="button"
              onClick={() => setFilterDrawerOpen(true)}
              className="flex items-center justify-center gap-1.5 h-11 w-[42%] px-4 rounded-full border border-gray-300 text-[15px] font-medium text-gray-900 active:bg-gray-50 cursor-pointer"
            >
              <SlidersHorizontal className="size-4" />
              Filters
              {activeFilterCount > 0 && (
                <span className="grid place-items-center min-w-5 h-5 px-1 rounded-full bg-[#00684a] text-[11px] text-white">
                  {activeFilterCount}
                </span>
              )}
            </button>
          </div>

          {/* বাছাই করা filter-এর chip */}
          {hasChips && (
            <div className="mt-4 flex flex-wrap items-center gap-2">
              {keyword && (
                <FilterChip onRemove={clearKeyword} label="search">
                  “{keyword}”
                </FilterChip>
              )}
              {activeCategories.map((id) => (
                <FilterChip
                  key={id}
                  onRemove={() => handleFilter("category", id)}
                  label={categoryLabel(id)}
                >
                  {categoryLabel(id)}
                </FilterChip>
              ))}
              {activeBrands.map((name) => (
                <FilterChip
                  key={`brand-${name}`}
                  onRemove={() => handleFilter("brand", name)}
                  label={name}
                >
                  {name}
                </FilterChip>
              ))}
              {filters?.price && (
                <FilterChip
                  onRemove={() => handleFilter("price", null)}
                  label="price filter"
                >
                  Tk {formatPrice(filters.price[0])} – Tk{" "}
                  {formatPrice(filters.price[1])}
                </FilterChip>
              )}
              {minRating && (
                <FilterChip
                  onRemove={() => handleFilter("rating", null)}
                  label="rating filter"
                >
                  {minRating}★ & up
                </FilterChip>
              )}
              {inStockOnly && (
                <FilterChip
                  onRemove={() => handleFilter("availability", "in-stock")}
                  label="in stock filter"
                >
                  In stock only
                </FilterChip>
              )}
              <button
                type="button"
                onClick={clearAll}
                className="ml-1 text-xs font-medium text-gray-500 hover:text-[#00684a] hover:underline cursor-pointer"
              >
                Clear all
              </button>
            </div>
          )}

          {/* product-এর grid */}
          <div className="mt-5 grid grid-cols-2 md:grid-cols-3 xl:grid-cols-4 gap-3 sm:gap-4">
            {showSkeleton
              ? Array.from({ length: 8 }, (_, i) => (
                  <ProductCardSkeleton key={i} />
                ))
              : productList?.map((productItem) => (
                  <ShoppingProductTile
                    key={productItem._id}
                    product={productItem}
                    handleAddToCart={handleAddToCart}
                  />
                ))}
          </div>

          {/* কিছু না মিললে */}
          {!showSkeleton && productList?.length === 0 && (
            <div className="flex flex-col items-center text-center py-16">
              <SearchX className="size-12 text-gray-300" />
              <p className="mt-4 text-lg font-semibold text-gray-800">
                {keyword
                  ? `No products found for “${keyword}”`
                  : "No products found"}
              </p>
              <p className="mt-1 text-sm text-gray-500">
                Try a different word or clear the filters.
              </p>
              {hasChips && (
                <button
                  type="button"
                  onClick={clearAll}
                  className="mt-5 inline-flex items-center rounded-md border border-[#00684a] px-4 py-2 text-sm font-medium text-[#00684a] hover:bg-[#00684a] hover:text-white transition-colors cursor-pointer"
                >
                  Clear all filters
                </button>
              )}
            </div>
          )}

          {!showSkeleton && (
            <Pagination
              page={pagination?.page || page}
              totalPages={pagination?.totalPages || 1}
              onChange={handlePageChange}
            />
          )}
        </div>
      </div>

      {/* mobile/tablet: ডান পাশ থেকে খোলা filter panel (উপরের বারের Filters বোতাম খোলে)।
          filter বাছলেই পেছনের তালিকা বদলায়, তাই আলাদা বোতাম লাগে না */}
      <Sheet open={filterDrawerOpen} onOpenChange={setFilterDrawerOpen}>
        <SheetContent
          side="right"
          // খোলার সময় প্রথম অংশে focus-এর কালো ফ্রেম না দেখাতে
          onOpenAutoFocus={(e) => e.preventDefault()}
          className="w-[75%] sm:max-w-sm gap-0 bg-white p-0 outline-none"
        >
          <div className="flex items-center h-14 shrink-0 px-4 pr-12 border-b border-gray-200">
            <SheetTitle className="text-base font-bold text-gray-900">
              Filters
              {activeFilterCount > 0 && (
                <span className="ml-1.5 font-normal text-gray-500">
                  ({activeFilterCount})
                </span>
              )}
            </SheetTitle>
            <SheetDescription className="sr-only">
              Narrow down the product list
            </SheetDescription>
          </div>
          <div className="flex-1 overflow-y-auto">
            <ProductFilter
              filters={filters || {}}
              handleFilter={handleFilter}
              maxPrice={priceMax || undefined}
              showRating={hasRatings}
              brands={brands}
              showHeader={false}
            />
          </div>
        </SheetContent>
      </Sheet>
    </div>
  );
};

export default ShoppingListing;
