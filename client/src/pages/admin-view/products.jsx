import ProductImageUpload from "@/components/admin-view/image-upload";
import { ProductsSkeleton } from "@/components/admin-view/skeletons";
import CommonForm from "@/components/common/form";
import ConfirmDialog from "@/components/common/confirm-dialog";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { addProductFormElements } from "@/config";
import useCategories, { useCategoryLabel } from "@/hooks/use-categories";
import usePageTitle from "@/hooks/use-page-title";
import {
  LOW_STOCK_LIMIT,
  addProduct,
  deleteProduct,
  fetchProducts,
  quickUpdateProduct,
  stockState,
  updateProduct,
} from "@/lib/admin-products";
import {
  Check,
  Copy,
  ExternalLink,
  Eye,
  EyeOff,
  Loader2,
  MoreHorizontal,
  Pencil,
  PlusIcon,
  Search,
  Trash2,
  X,
} from "lucide-react";
import { useCallback, useEffect, useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { toast } from "sonner";

const PAGE_SIZE = 20;
const SHOW_YES = "Yes";
const SHOW_NO = "No (hidden)";

const initialFormData = {
  title: "",
  description: "",
  category: "",
  brand: "",
  price: "",
  salePrice: "",
  totalStock: "",
  quickOverview: "",
  specifications: "",
  // form-এর select লেখা ("Yes"/"No") নিয়ে কাজ করে
  featured: "No",
  showInShop: SHOW_YES,
};

// brand, ছাড়ের দাম ইত্যাদি না দিলেও product যোগ করা যায়
const REQUIRED_FIELDS = [
  "title",
  "description",
  "category",
  "price",
  "totalStock",
];

// form-এর মান ("Yes", পুরনো "true", বা database-এর true) → true/false
const isFeatured = (value) =>
  value === true || value === "true" || value === "Yes";

// database-এর [{ label, value }] → form-এর লেখা ("RAM: 8GB" প্রতি লাইনে)
const specificationsToText = (specs) =>
  Array.isArray(specs)
    ? specs.map((row) => `${row.label}: ${row.value}`).join("\n")
    : specs || "";

const tk = (value) => `Tk ${Number(value || 0).toLocaleString("en-US")}`;
const effectivePrice = (p) => (p.salePrice > 0 ? p.salePrice : p.price);

const STOCK_TABS = [
  { value: "", label: "All" },
  { value: "in", label: "In stock" },
  { value: "low", label: "Low stock" },
  { value: "out", label: "Out of stock" },
  { value: "hidden", label: "Hidden" },
];

const SORTS = [
  { value: "newest", label: "Newest first" },
  { value: "name", label: "Name A–Z" },
  { value: "price-asc", label: "Price: low to high" },
  { value: "price-desc", label: "Price: high to low" },
  { value: "stock-asc", label: "Stock: low to high" },
  { value: "sold", label: "Best selling (30 days)" },
];

const SORTERS = {
  newest: (a, b) => new Date(b.createdAt) - new Date(a.createdAt),
  name: (a, b) => a.title.localeCompare(b.title),
  "price-asc": (a, b) => effectivePrice(a) - effectivePrice(b),
  "price-desc": (a, b) => effectivePrice(b) - effectivePrice(a),
  "stock-asc": (a, b) => a.totalStock - b.totalStock,
  sold: (a, b) => (b.sold30 || 0) - (a.sold30 || 0),
};

const matchesStock = (product, filter) => {
  if (filter === "hidden") return product.isHidden;
  if (!filter) return true;
  return stockState(product) === filter;
};

const errorMessage = (error, fallback) =>
  error?.response?.data?.message || fallback;

// stock-এর অবস্থা রঙে: শেষ = লাল, কম = কমলা
const StockBadge = ({ product }) => {
  const state = stockState(product);
  if (state === "out") {
    return (
      <span className="rounded-full bg-red-50 px-2 py-0.5 text-xs font-medium text-red-700">
        Out of stock
      </span>
    );
  }
  if (state === "low") {
    return (
      <span className="rounded-full bg-amber-50 px-2 py-0.5 text-xs font-medium text-amber-800">
        Low
      </span>
    );
  }
  return null;
};

// ছোট ✓ / ✕ বোতাম (table-এর ভেতরে বদলানোর সময়)
const SaveCancel = ({ saving, onCancel }) => (
  <>
    <button
      type="submit"
      disabled={saving}
      aria-label="Save"
      className="grid size-8 shrink-0 place-items-center rounded-md bg-[#00684a] text-white hover:bg-[#00593f] disabled:opacity-60 cursor-pointer"
    >
      {saving ? (
        <Loader2 className="size-4 animate-spin" />
      ) : (
        <Check className="size-4" />
      )}
    </button>
    <button
      type="button"
      disabled={saving}
      onClick={onCancel}
      aria-label="Cancel"
      className="grid size-8 shrink-0 place-items-center rounded-md border border-gray-200 text-gray-600 hover:text-black cursor-pointer"
    >
      <X className="size-4" />
    </button>
  </>
);

// table থেকেই stock বদলানো (নতুন মাল এলে form না খুলে)
const StockCell = ({ product, onSave }) => {
  const [editing, setEditing] = useState(false);
  const [value, setValue] = useState("");
  const [saving, setSaving] = useState(false);

  const start = () => {
    setValue(String(product.totalStock ?? 0));
    setEditing(true);
  };

  const submit = async (e) => {
    e.preventDefault();
    const stock = Number(value);
    if (value === "" || !Number.isInteger(stock) || stock < 0) {
      toast.error("Stock must be a whole number, 0 or more.");
      return;
    }
    if (stock === product.totalStock) {
      setEditing(false);
      return;
    }
    setSaving(true);
    const ok = await onSave({ totalStock: stock }, "Stock updated");
    setSaving(false);
    if (ok) setEditing(false);
  };

  if (editing) {
    return (
      <form
        onSubmit={submit}
        onKeyDown={(e) => e.key === "Escape" && setEditing(false)}
        className="flex items-center gap-1"
      >
        <Input
          type="number"
          min={0}
          step={1}
          autoFocus
          value={value}
          onChange={(e) => setValue(e.target.value)}
          aria-label={`Stock for ${product.title}`}
          className="h-8 w-20"
        />
        <SaveCancel saving={saving} onCancel={() => setEditing(false)} />
      </form>
    );
  }

  return (
    <button
      type="button"
      onClick={start}
      title="Change stock"
      className="group inline-flex flex-wrap items-center gap-1.5 rounded px-1 -mx-1 py-0.5 text-left hover:bg-gray-100 cursor-pointer"
    >
      <span className="tabular-nums font-medium">{product.totalStock}</span>
      <StockBadge product={product} />
      <Pencil className="size-3 text-gray-400 opacity-0 group-hover:opacity-100" />
    </button>
  );
};

// table থেকেই দাম আর ছাড়ের দাম বদলানো
const PriceCell = ({ product, onSave }) => {
  const [editing, setEditing] = useState(false);
  const [price, setPrice] = useState("");
  const [sale, setSale] = useState("");
  const [saving, setSaving] = useState(false);
  const onSale = product.salePrice > 0;

  const start = () => {
    setPrice(String(product.price ?? ""));
    setSale(onSale ? String(product.salePrice) : "");
    setEditing(true);
  };

  const submit = async (e) => {
    e.preventDefault();
    const priceNumber = Number(price);
    const saleNumber = Number(sale) || 0;
    if (!(priceNumber > 0)) {
      toast.error("Please enter a valid price.");
      return;
    }
    if (saleNumber > 0 && saleNumber >= priceNumber) {
      toast.error(
        "Sale price must be lower than the regular price. Leave it empty if there is no discount.",
      );
      return;
    }
    setSaving(true);
    const ok = await onSave(
      { price: priceNumber, salePrice: saleNumber > 0 ? saleNumber : "" },
      "Price updated",
    );
    setSaving(false);
    if (ok) setEditing(false);
  };

  if (editing) {
    return (
      <form
        onSubmit={submit}
        onKeyDown={(e) => e.key === "Escape" && setEditing(false)}
        className="flex flex-wrap items-center gap-1"
      >
        <Input
          type="number"
          min={1}
          autoFocus
          value={price}
          onChange={(e) => setPrice(e.target.value)}
          placeholder="Price"
          aria-label={`Price for ${product.title}`}
          className="h-8 w-24"
        />
        <Input
          type="number"
          min={0}
          value={sale}
          onChange={(e) => setSale(e.target.value)}
          placeholder="Sale"
          aria-label={`Sale price for ${product.title}`}
          className="h-8 w-24"
        />
        <SaveCancel saving={saving} onCancel={() => setEditing(false)} />
      </form>
    );
  }

  return (
    <button
      type="button"
      onClick={start}
      title="Change price"
      className="group inline-flex items-center gap-1.5 rounded px-1 -mx-1 py-0.5 text-left hover:bg-gray-100 cursor-pointer"
    >
      <span className="flex flex-col leading-tight">
        <span className="font-medium tabular-nums">
          {tk(onSale ? product.salePrice : product.price)}
        </span>
        {onSale && (
          <span className="text-xs text-gray-400 line-through tabular-nums">
            {tk(product.price)}
          </span>
        )}
      </span>
      <Pencil className="size-3 text-gray-400 opacity-0 group-hover:opacity-100" />
    </button>
  );
};

const AdminProducts = () => {
  usePageTitle("Products", { suffix: "UltraGadgets Admin" });
  const categories = useCategories();
  const categoryLabel = useCategoryLabel();
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);

  // form (যোগ / বদল / কপি)
  const [formOpen, setFormOpen] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [isCopy, setIsCopy] = useState(false);
  const [formData, setFormData] = useState(initialFormData);
  const [images, setImages] = useState([]);
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);

  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  // filter-গুলো URL-এ থাকে, তাই reload বা dashboard-এর link-এ একই তালিকা খোলে
  const [searchParams, setSearchParams] = useSearchParams();
  const q = searchParams.get("q") || "";
  const categoryFilter = searchParams.get("category") || "";
  const brandFilter = searchParams.get("brand") || "";
  const stockParam = searchParams.get("stock") || "";
  const stockFilter = STOCK_TABS.some((tab) => tab.value === stockParam)
    ? stockParam
    : "";
  const sortParam = searchParams.get("sort") || "newest";
  const sort = SORTERS[sortParam] ? sortParam : "newest";
  const page = Math.max(1, Number(searchParams.get("page")) || 1);
  const editParam = searchParams.get("edit");
  const [query, setQuery] = useState(q);

  const updateParams = useCallback(
    (changes, { keepPage = false } = {}) => {
      setSearchParams(
        (prev) => {
          const next = new URLSearchParams(prev);
          Object.entries(changes).forEach(([key, value]) => {
            if (value) next.set(key, value);
            else next.delete(key);
          });
          // filter বদলালে প্রথম পাতায়
          if (!keepPage) next.delete("page");
          return next;
        },
        { replace: true },
      );
    },
    [setSearchParams],
  );

  // লেখা থামলে খোঁজে
  useEffect(() => {
    if (query.trim() === q) return undefined;
    const timer = setTimeout(() => updateParams({ q: query.trim() }), 250);
    return () => clearTimeout(timer);
  }, [query, q, updateParams]);

  const load = useCallback(async () => {
    try {
      const res = await fetchProducts();
      setProducts(res.data || []);
      setFailed(false);
    } catch {
      setFailed(true);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  // আগে ব্যবহার করা brand (Brand ঘরের suggestion আর filter-এর তালিকা)
  const brands = useMemo(
    () =>
      [...new Set(products.map((p) => p.brand?.trim()).filter(Boolean))].sort(
        (a, b) => a.localeCompare(b),
      ),
    [products],
  );

  // খোঁজা + category + brand মেনে (stock tab ছাড়া), tab-এর সংখ্যার জন্য
  const baseFiltered = useMemo(() => {
    const words = q.toLowerCase().split(/\s+/).filter(Boolean);
    return products.filter((p) => {
      if (categoryFilter && p.category?.toLowerCase() !== categoryFilter)
        return false;
      if (brandFilter && p.brand?.toLowerCase() !== brandFilter.toLowerCase())
        return false;
      if (!words.length) return true;
      const text = `${p.title} ${p.brand || ""} ${p._id}`.toLowerCase();
      return words.every((word) => text.includes(word));
    });
  }, [products, q, categoryFilter, brandFilter]);

  const tabCounts = useMemo(
    () =>
      Object.fromEntries(
        STOCK_TABS.map((tab) => [
          tab.value,
          baseFiltered.filter((p) => matchesStock(p, tab.value)).length,
        ]),
      ),
    [baseFiltered],
  );

  const visible = useMemo(
    () =>
      baseFiltered
        .filter((p) => matchesStock(p, stockFilter))
        .sort(SORTERS[sort]),
    [baseFiltered, stockFilter, sort],
  );

  const pages = Math.max(1, Math.ceil(visible.length / PAGE_SIZE));
  const currentPage = Math.min(page, pages);
  const pageItems = visible.slice(
    (currentPage - 1) * PAGE_SIZE,
    currentPage * PAGE_SIZE,
  );
  const hasFilter = q || categoryFilter || brandFilter;

  // ছাড়ের দাম আসল দামের সমান বা বেশি হলে ভুল (খালি বা 0 = ছাড় নেই)
  const salePriceNumber = Number(formData.salePrice) || 0;
  const saleError =
    salePriceNumber > 0 && salePriceNumber >= (Number(formData.price) || 0)
      ? "Sale price must be lower than the regular price. Leave it empty if there is no discount."
      : null;

  const formControls = useMemo(
    () =>
      addProductFormElements.map((control) => {
        if (control.name === "brand")
          return { ...control, suggestions: brands };
        // category-র তালিকা Categories page থেকে
        if (control.name === "category") {
          return {
            ...control,
            options: categories.map(({ id, label }) => ({ id, label })),
          };
        }
        if (control.name === "salePrice")
          return { ...control, error: saleError };
        if (control.name === "showInShop") {
          return {
            ...control,
            options: [
              { id: "yes", label: SHOW_YES },
              { id: "no", label: SHOW_NO },
            ],
          };
        }
        return control;
      }),
    [brands, saleError, categories],
  );

  // database-এর product → form-এর মান
  const productToForm = (product) => ({
    title: product.title || "",
    description: product.description || "",
    // form-এর তালিকা নাম দিয়ে চলে: slug ("smart-watch") → নাম ("Smart Watch")
    category: categoryLabel(product.category),
    brand: product.brand || "",
    price: product.price ?? "",
    salePrice: product.salePrice > 0 ? product.salePrice : "",
    totalStock: product.totalStock ?? "",
    quickOverview: specificationsToText(product.quickOverview),
    specifications: specificationsToText(product.specifications),
    featured: isFeatured(product.featured) ? "Yes" : "No",
    showInShop: product.isHidden ? SHOW_NO : SHOW_YES,
  });

  const openAdd = () => {
    setEditingId(null);
    setIsCopy(false);
    setFormData(initialFormData);
    setImages([]);
    setFormOpen(true);
  };

  const openEdit = (product) => {
    setEditingId(product._id);
    setIsCopy(false);
    setFormData(productToForm(product));
    setImages(product.images || []);
    setFormOpen(true);
  };

  // একই রকম product (যেমন অন্য RAM-এর একই laptop): সব কপি হয়, শুধু যা আলাদা তা বদলালেই হয়
  const openDuplicate = (product) => {
    setEditingId(null);
    setIsCopy(true);
    setFormData({
      ...productToForm(product),
      title: `${product.title} (Copy)`.slice(0, 200),
      featured: "No",
    });
    setImages(product.images || []);
    setFormOpen(true);
  };

  // dashboard-এর stock সতর্কতা থেকে ?edit=<id> এলে সেই product-এর form খোলে
  useEffect(() => {
    if (!editParam || loading) return;
    const product = products.find((p) => p._id === editParam);
    if (product) openEdit(product);
    updateParams({ edit: "" }, { keepPage: true });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [editParam, loading, products]);

  const closeForm = () => {
    if (saving) return;
    setFormOpen(false);
  };

  const isFormValid =
    images.length > 0 &&
    !uploading &&
    !saleError &&
    REQUIRED_FIELDS.every((key) => String(formData[key] ?? "").trim() !== "");

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!isFormValid || saving) return;
    const { showInShop, ...rest } = formData;
    const body = {
      ...rest,
      images,
      featured: isFeatured(formData.featured),
      isHidden: showInShop === SHOW_NO,
    };
    setSaving(true);
    try {
      if (editingId) {
        await updateProduct(editingId, body);
        toast.success("Product updated");
      } else {
        await addProduct(body);
        toast.success(isCopy ? "Copy added" : "Product added");
      }
      setFormOpen(false);
      load();
    } catch (error) {
      toast.error(errorMessage(error, "Could not save the product"));
    } finally {
      setSaving(false);
    }
  };

  // table থেকে দ্রুত বদল; সফল হলে true
  const quickSave = async (product, changes, message) => {
    try {
      const res = await quickUpdateProduct(product._id, changes);
      setProducts((prev) =>
        prev.map((p) =>
          p._id === product._id ? { ...p, ...res.data, sold30: p.sold30 } : p,
        ),
      );
      toast.success(message);
      return true;
    } catch (error) {
      toast.error(errorMessage(error, "Could not save"));
      return false;
    }
  };

  const toggleHidden = (product) =>
    quickSave(
      product,
      { isHidden: !product.isHidden },
      product.isHidden
        ? "Product is visible in the shop again"
        : "Product hidden from the shop",
    );

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await deleteProduct(deleteTarget._id);
      setProducts((prev) => prev.filter((p) => p._id !== deleteTarget._id));
      toast.success("Product deleted");
      setDeleteTarget(null);
    } catch (error) {
      toast.error(errorMessage(error, "Could not delete the product"));
    } finally {
      setDeleting(false);
    }
  };

  if (loading) {
    return <ProductsSkeleton />;
  }

  const formTitle = editingId
    ? "Edit product"
    : isCopy
      ? "Add product (copy)"
      : "Add product";

  return (
    <div className="lg:ml-[260px] mt-[60px]">
      <Card className="border border-gray-200 shadow-sm grid grid-cols-1">
        <CardHeader className="gap-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <CardTitle>
              Products{" "}
              <span className="text-sm font-normal text-gray-500">
                ({products.length})
              </span>
            </CardTitle>
            <Button
              type="button"
              onClick={openAdd}
              className="bg-[#00684a] hover:bg-[#00593f] text-white"
            >
              <PlusIcon className="size-4" />
              Add product
            </Button>
          </div>

          {/* stock অনুযায়ী tab, প্রতিটায় কয়টা */}
          <div
            role="tablist"
            aria-label="Stock"
            className="flex gap-1 overflow-x-auto overflow-y-hidden [scrollbar-width:none] border-b border-gray-200 -mx-1 px-1"
          >
            {STOCK_TABS.map((tab) => {
              const active = stockFilter === tab.value;
              return (
                <button
                  key={tab.value || "all"}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => updateParams({ stock: tab.value })}
                  className={`shrink-0 -mb-px border-b-2 px-3 py-2 text-sm cursor-pointer transition-colors ${
                    active
                      ? "border-[#00684a] font-semibold text-[#00684a]"
                      : "border-transparent text-gray-600 hover:text-black"
                  }`}
                >
                  {tab.label}
                  <span
                    className={`ml-1.5 rounded-full px-1.5 py-0.5 text-xs tabular-nums ${
                      active
                        ? "bg-[#e6f4ef] text-[#00684a]"
                        : tab.value === "out" && tabCounts[tab.value] > 0
                          ? "bg-red-50 text-red-700"
                          : tab.value === "low" && tabCounts[tab.value] > 0
                            ? "bg-amber-50 text-amber-800"
                            : "bg-gray-100 text-gray-600"
                    }`}
                  >
                    {tabCounts[tab.value] ?? 0}
                  </span>
                </button>
              );
            })}
          </div>

          {/* খোঁজা, category, brand, সাজানো */}
          <div className="flex flex-col gap-2 md:flex-row md:flex-wrap md:items-center">
            <div className="relative w-full md:max-w-xs">
              <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-gray-400" />
              <Input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search name or brand"
                aria-label="Search products"
                className="pl-9 pr-9"
              />
              {query && (
                <button
                  type="button"
                  aria-label="Clear search"
                  onClick={() => {
                    setQuery("");
                    updateParams({ q: "" });
                  }}
                  className="absolute right-2 top-1/2 -translate-y-1/2 rounded p-1 text-gray-400 hover:text-gray-700 cursor-pointer"
                >
                  <X className="size-4" />
                </button>
              )}
            </div>
            <Select
              value={categoryFilter || "all"}
              onValueChange={(value) =>
                updateParams({ category: value === "all" ? "" : value })
              }
            >
              <SelectTrigger className="w-full md:w-44" aria-label="Category">
                <SelectValue />
              </SelectTrigger>
              <SelectContent className="bg-white">
                <SelectItem value="all">All categories</SelectItem>
                {categories.map((category) => (
                  <SelectItem key={category.id} value={category.id}>
                    {category.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Select
              value={brandFilter || "all"}
              onValueChange={(value) =>
                updateParams({ brand: value === "all" ? "" : value })
              }
            >
              <SelectTrigger className="w-full md:w-40" aria-label="Brand">
                <SelectValue />
              </SelectTrigger>
              <SelectContent className="bg-white">
                <SelectItem value="all">All brands</SelectItem>
                {brands.map((brand) => (
                  <SelectItem key={brand} value={brand}>
                    {brand}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Select
              value={sort}
              onValueChange={(value) =>
                updateParams({ sort: value === "newest" ? "" : value })
              }
            >
              <SelectTrigger className="w-full md:w-52" aria-label="Sort">
                <SelectValue />
              </SelectTrigger>
              <SelectContent className="bg-white">
                {SORTS.map((option) => (
                  <SelectItem key={option.value} value={option.value}>
                    {option.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            {hasFilter && (
              <button
                type="button"
                onClick={() => {
                  setQuery("");
                  updateParams({ q: "", category: "", brand: "" });
                }}
                className="self-start text-sm font-medium text-[#00684a] hover:underline cursor-pointer md:self-auto"
              >
                Clear filters
              </button>
            )}
          </div>
        </CardHeader>

        <CardContent>
          {failed ? (
            <p className="py-10 text-center text-sm text-gray-600">
              Could not load the products.{" "}
              <button
                type="button"
                onClick={load}
                className="font-medium text-[#00684a] hover:underline cursor-pointer"
              >
                Try again
              </button>
            </p>
          ) : visible.length === 0 ? (
            <p className="py-10 text-center text-sm text-gray-500">
              {products.length === 0
                ? "No products yet. Add your first product."
                : "No products match these filters."}
            </p>
          ) : (
            <>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Product</TableHead>
                    <TableHead>Category</TableHead>
                    <TableHead>Price</TableHead>
                    <TableHead>Stock</TableHead>
                    <TableHead className="text-right">
                      <span title="Units sold in the last 30 days">
                        Sold (30d)
                      </span>
                    </TableHead>
                    <TableHead className="text-right">
                      <span className="sr-only">Actions</span>
                    </TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {pageItems.map((product) => (
                    <TableRow
                      key={product._id}
                      className={product.isHidden ? "bg-gray-50/70" : ""}
                    >
                      <TableCell className="min-w-[240px] max-w-[360px]">
                        <div className="flex items-center gap-3">
                          <div className="size-11 shrink-0 rounded-md border border-gray-100 bg-gray-50 overflow-hidden">
                            {product.images?.[0] && (
                              <img
                                src={product.images[0]}
                                alt=""
                                loading="lazy"
                                className={`size-full object-contain p-1 ${
                                  product.isHidden ? "opacity-50" : ""
                                }`}
                              />
                            )}
                          </div>
                          <div className="min-w-0">
                            <button
                              type="button"
                              onClick={() => openEdit(product)}
                              className="block max-w-full truncate text-left font-medium hover:text-[#00684a] hover:underline cursor-pointer"
                              title={product.title}
                            >
                              {product.title}
                            </button>
                            <div className="flex flex-wrap items-center gap-1.5 text-xs text-gray-500">
                              {product.brand && <span>{product.brand}</span>}
                              {product.isHidden && (
                                <span className="inline-flex items-center gap-1 rounded-full bg-gray-200 px-1.5 py-0.5 font-medium text-gray-700">
                                  <EyeOff className="size-3" />
                                  Hidden
                                </span>
                              )}
                              {product.featured && (
                                <span className="rounded-full bg-[#e6f4ef] px-1.5 py-0.5 font-medium text-[#00684a]">
                                  Featured
                                </span>
                              )}
                            </div>
                          </div>
                        </div>
                      </TableCell>
                      <TableCell className="text-sm text-gray-700 whitespace-nowrap">
                        {categoryLabel(product.category)}
                      </TableCell>
                      <TableCell className="whitespace-nowrap">
                        <PriceCell
                          product={product}
                          onSave={(changes, message) =>
                            quickSave(product, changes, message)
                          }
                        />
                      </TableCell>
                      <TableCell className="whitespace-nowrap">
                        <StockCell
                          product={product}
                          onSave={(changes, message) =>
                            quickSave(product, changes, message)
                          }
                        />
                      </TableCell>
                      <TableCell className="text-right tabular-nums text-sm">
                        {product.sold30 > 0 ? (
                          product.sold30
                        ) : (
                          <span className="text-gray-400">0</span>
                        )}
                      </TableCell>
                      <TableCell className="text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1">
                          <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            onClick={() => openEdit(product)}
                          >
                            Edit
                          </Button>
                          <DropdownMenu modal={false}>
                            <DropdownMenuTrigger asChild>
                              <Button
                                type="button"
                                size="sm"
                                variant="ghost"
                                aria-label={`More actions for ${product.title}`}
                              >
                                <MoreHorizontal className="size-4" />
                              </Button>
                            </DropdownMenuTrigger>
                            <DropdownMenuContent
                              align="end"
                              className="w-44 bg-white"
                            >
                              <DropdownMenuItem
                                onSelect={() => openDuplicate(product)}
                              >
                                <Copy className="size-4" />
                                Duplicate
                              </DropdownMenuItem>
                              <DropdownMenuItem
                                disabled={product.isHidden}
                                onSelect={() =>
                                  window.open(
                                    `/shop/product/${product._id}`,
                                    "_blank",
                                    "noopener",
                                  )
                                }
                              >
                                <ExternalLink className="size-4" />
                                View in shop
                              </DropdownMenuItem>
                              <DropdownMenuItem
                                onSelect={() => toggleHidden(product)}
                              >
                                {product.isHidden ? (
                                  <Eye className="size-4" />
                                ) : (
                                  <EyeOff className="size-4" />
                                )}
                                {product.isHidden
                                  ? "Show in shop"
                                  : "Hide from shop"}
                              </DropdownMenuItem>
                              <DropdownMenuSeparator />
                              <DropdownMenuItem
                                onSelect={() => setDeleteTarget(product)}
                                className="text-red-600 focus:text-red-700"
                              >
                                <Trash2 className="size-4" />
                                Delete
                              </DropdownMenuItem>
                            </DropdownMenuContent>
                          </DropdownMenu>
                        </div>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>

              <div className="mt-4 flex flex-wrap items-center justify-between gap-3 text-sm text-gray-600">
                <span>
                  Showing {(currentPage - 1) * PAGE_SIZE + 1}–
                  {Math.min(currentPage * PAGE_SIZE, visible.length)} of{" "}
                  {visible.length}
                  {stockFilter === "low" && (
                    <span className="text-gray-400">
                      {" "}
                      · Low = {LOW_STOCK_LIMIT} or fewer left
                    </span>
                  )}
                </span>
                {pages > 1 && (
                  <div className="flex gap-2">
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      disabled={currentPage <= 1}
                      onClick={() =>
                        updateParams(
                          { page: String(currentPage - 1) },
                          { keepPage: true },
                        )
                      }
                    >
                      Previous
                    </Button>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      disabled={currentPage >= pages}
                      onClick={() =>
                        updateParams(
                          { page: String(currentPage + 1) },
                          { keepPage: true },
                        )
                      }
                    >
                      Next
                    </Button>
                  </div>
                )}
              </div>
            </>
          )}
        </CardContent>
      </Card>

      <Dialog open={formOpen} onOpenChange={(open) => !open && closeForm()}>
        <DialogContent className="bg-white sm:max-w-2xl max-h-[92vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{formTitle}</DialogTitle>
            <DialogDescription>
              {isCopy
                ? "Everything was copied. Change what is different, then save."
                : "Fields marked optional can be left empty."}
            </DialogDescription>
          </DialogHeader>
          <section>
            <h3 className="text-sm font-semibold text-gray-900 border-b border-gray-200 pb-1.5 mb-3">
              Images
            </h3>
            <ProductImageUpload
              images={images}
              setImages={setImages}
              uploading={uploading}
              setUploading={setUploading}
            />
          </section>
          <div className="pt-2">
            <CommonForm
              onSubmit={handleSubmit}
              formData={formData}
              setFormData={setFormData}
              buttonText={
                saving ? "Saving…" : editingId ? "Save changes" : "Add product"
              }
              formControls={formControls}
              isBtnDisabled={!isFormValid || saving}
            />
            {images.length === 0 && (
              <p className="mt-2 text-xs text-gray-500">
                Add at least one image to save.
              </p>
            )}
          </div>
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onOpenChange={(open) => !open && setDeleteTarget(null)}
        title="Delete this product?"
        description={
          deleteTarget
            ? `"${deleteTarget.title}" will be removed for good. To take it off the shop for a while, use "Hide from shop" instead.`
            : ""
        }
        confirmText="Delete"
        destructive
        loading={deleting}
        onConfirm={handleDelete}
      />
    </div>
  );
};

export default AdminProducts;
