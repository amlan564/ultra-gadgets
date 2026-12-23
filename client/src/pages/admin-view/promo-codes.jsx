import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { authHeaders } from "@/lib/auth-headers";
import { fetchProducts } from "@/lib/admin-products";
import { formatPrice } from "@/lib/product";
import useCategories, { useCategoryLabel } from "@/hooks/use-categories";
import usePageTitle from "@/hooks/use-page-title";
import axios from "axios";
import { Copy, Loader2, Shuffle } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { toast } from "sonner";

const API = `${import.meta.env.VITE_API_URL}/api/admin/promos`;
const CODE_PATTERN = /^[A-Z0-9]{3,20}$/;
const EMPTY_FORM = {
  code: "",
  type: "fixed",
  discount: "",
  maxDiscount: "",
  minSpend: "",
  startsAt: "",
  expiresAt: "",
  usageLimit: "",
  // নতুন code-এ একজন ক্রেতা একবার (খালি করলে যতবার খুশি)
  perUserLimit: "1",
  firstOrderOnly: false,
  categories: [],
  brands: [],
  isActive: true,
};

const TYPE_OPTIONS = [
  { value: "fixed", label: "Tk off" },
  { value: "percent", label: "% off" },
  { value: "freeShipping", label: "Free delivery" },
];

// তারিখ সবসময় বাংলাদেশের সময়ে দেখায়/মেলায় (server-ও ঢাকার দিন ধরে)
const TIME_ZONE = "Asia/Dhaka";
// date input-এর জন্য "2026-12-31"
const toDateInput = (date) =>
  date
    ? new Date(date).toLocaleDateString("en-CA", { timeZone: TIME_ZONE })
    : "";
// তালিকায় দেখানোর জন্য "31 Dec 2026"
const formatDate = (date) =>
  new Date(date).toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: TIME_ZONE,
  });
const todayInput = () => toDateInput(new Date());
const tk = (value) => `Tk ${formatPrice(value || 0)}`;

// পড়তে সহজ random code (0/O, 1/I-এর মতো গুলিয়ে যাওয়া অক্ষর নেই)
const CODE_CHARS = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
const randomCode = (length = 8) =>
  Array.from(crypto.getRandomValues(new Uint32Array(length)))
    .map((n) => CODE_CHARS[n % CODE_CHARS.length])
    .join("");

// এখন চলছে কিনা
const getStatus = (promo) => {
  const now = new Date();
  if (promo.expiresAt && new Date(promo.expiresAt) <= now) {
    return { label: "Expired", className: "bg-gray-100 text-gray-600" };
  }
  if (promo.usageLimit && (promo.stats?.uses || 0) >= promo.usageLimit) {
    return { label: "Used up", className: "bg-gray-100 text-gray-600" };
  }
  if (!promo.isActive) {
    return { label: "Off", className: "bg-amber-50 text-amber-800" };
  }
  if (promo.startsAt && new Date(promo.startsAt) > now) {
    return {
      label: `Starts ${formatDate(promo.startsAt)}`,
      className: "bg-blue-50 text-blue-700",
    };
  }
  return { label: "Active", className: "bg-[#e6f4ef] text-[#00684a]" };
};

// "Tk 500 off" / "10% off, up to Tk 1,000" / "Free delivery"
const offerText = (promo) => {
  if (promo.type === "freeShipping") return "Free delivery";
  if (promo.type === "percent") {
    return `${promo.discount}% off${
      promo.maxDiscount ? `, up to ${tk(promo.maxDiscount)}` : ""
    }`;
  }
  return `${tk(promo.discount)} off`;
};

const copyCode = async (code) => {
  try {
    await navigator.clipboard.writeText(code);
    toast.success(`${code} copied`);
  } catch {
    toast.error("Could not copy");
  }
};

// category/brand বাছার ছোট বোতাম (কিছু না বাছলে সব জিনিসে চলে)
const ChipPicker = ({ label, options, selected, onChange, emptyText }) => (
  <div>
    <p className="mb-1.5 text-sm font-medium">{label}</p>
    {options.length === 0 ? (
      <p className="text-xs text-gray-500">{emptyText}</p>
    ) : (
      <div className="flex flex-wrap gap-1.5">
        {options.map((option) => {
          const active = selected.includes(option.value);
          return (
            <button
              key={option.value}
              type="button"
              aria-pressed={active}
              onClick={() =>
                onChange(
                  active
                    ? selected.filter((v) => v !== option.value)
                    : [...selected, option.value],
                )
              }
              className={`rounded-full border px-3 py-1 text-xs cursor-pointer transition-colors ${
                active
                  ? "border-[#00684a] bg-[#e6f4ef] font-medium text-[#00684a]"
                  : "border-gray-200 text-gray-600 hover:border-gray-400"
              }`}
            >
              {option.label}
            </button>
          );
        })}
      </div>
    )}
    <p className="mt-1 text-xs text-gray-500">
      {selected.length
        ? `Only ${selected.length} selected.`
        : "All (none selected)."}
    </p>
  </div>
);

const Field = ({ id, label, hint, error, children }) => (
  <div>
    <Label htmlFor={id} className="mb-1.5 block text-sm">
      {label}
    </Label>
    {children}
    {error ? (
      <p className="mt-1 text-xs text-red-600">{error}</p>
    ) : (
      hint && <p className="mt-1 text-xs text-gray-500">{hint}</p>
    )}
  </div>
);

const wholeOrEmpty = (value, min = 1) =>
  value === "" || (Number.isInteger(Number(value)) && Number(value) >= min);

const AdminPromoCodes = () => {
  usePageTitle("Promo Codes", { suffix: "UltraGadgets Admin" });
  const navigate = useNavigate();
  const categories = useCategories();
  const categoryLabel = useCategoryLabel();
  const [promos, setPromos] = useState([]);
  const [brands, setBrands] = useState([]);
  const [loading, setLoading] = useState(true);
  const [form, setForm] = useState(EMPTY_FORM);
  // কোনটা edit হচ্ছে (null হলে নতুন বানানো)
  const [editingId, setEditingId] = useState(null);
  const [saving, setSaving] = useState(false);
  // কোন সারিতে কাজ চলছে (চালু/বন্ধ বা মোছা), সেটার বোতাম বন্ধ থাকে
  const [busyId, setBusyId] = useState(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState(null);

  const set = (changes) => setForm((prev) => ({ ...prev, ...changes }));

  const loadPromos = async () => {
    try {
      const { data } = await axios.get(`${API}/get`, {
        headers: authHeaders(),
      });
      setPromos(data.data || []);
    } catch (error) {
      toast.error(
        error?.response?.data?.message || "Could not load promo codes",
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadPromos();
    // brand বাছার তালিকা: দোকানের product-গুলোর brand
    fetchProducts()
      .then((res) =>
        setBrands(
          [
            ...new Set(
              (res.data || []).map((p) => p.brand?.trim()).filter(Boolean),
            ),
          ].sort((a, b) => a.localeCompare(b)),
        ),
      )
      .catch(() => {});
  }, []);

  const code = form.code.trim().toUpperCase();
  const discount = Number(form.discount);
  const isPercent = form.type === "percent";
  const isFreeShipping = form.type === "freeShipping";

  const errors = {
    code:
      form.code && !CODE_PATTERN.test(code)
        ? "3-20 letters or numbers, no spaces."
        : "",
    discount:
      isFreeShipping || form.discount === ""
        ? ""
        : isPercent
          ? Number.isInteger(discount) && discount >= 1 && discount <= 90
            ? ""
            : "A whole number from 1 to 90."
          : Number.isInteger(discount) && discount >= 1
            ? ""
            : "A whole number (at least 1).",
    maxDiscount: wholeOrEmpty(form.maxDiscount) ? "" : "A whole number of Tk.",
    minSpend: wholeOrEmpty(form.minSpend, 0) ? "" : "A whole number of Tk.",
    usageLimit: wholeOrEmpty(form.usageLimit) ? "" : "1 or more, or empty.",
    perUserLimit: wholeOrEmpty(form.perUserLimit) ? "" : "1 or more, or empty.",
    dates:
      form.startsAt && form.expiresAt && form.startsAt > form.expiresAt
        ? "The start date must be before the expiry date."
        : "",
  };
  const formIsValid =
    CODE_PATTERN.test(code) &&
    (isFreeShipping || (form.discount !== "" && !errors.discount)) &&
    !Object.values(errors).some(Boolean);

  const resetForm = () => {
    setForm(EMPTY_FORM);
    setEditingId(null);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!formIsValid || saving) return;
    setSaving(true);
    const body = {
      code,
      type: form.type,
      discount: isFreeShipping ? 0 : discount,
      maxDiscount: isPercent ? form.maxDiscount : "",
      minSpend: form.minSpend,
      startsAt: form.startsAt || null,
      expiresAt: form.expiresAt || null,
      usageLimit: form.usageLimit,
      perUserLimit: form.perUserLimit,
      firstOrderOnly: form.firstOrderOnly,
      categories: form.categories,
      brands: form.brands,
      isActive: form.isActive,
    };
    try {
      if (editingId) {
        await axios.put(`${API}/update/${editingId}`, body, {
          headers: authHeaders(),
        });
        toast.success("Promo code updated");
      } else {
        await axios.post(`${API}/add`, body, { headers: authHeaders() });
        toast.success("Promo code added");
      }
      resetForm();
      loadPromos();
    } catch (error) {
      toast.error(
        error?.response?.data?.message || "Could not save the promo code",
      );
    } finally {
      setSaving(false);
    }
  };

  const handleEdit = (promo) => {
    setEditingId(promo._id);
    setConfirmDeleteId(null);
    setForm({
      code: promo.code,
      type: promo.type || "fixed",
      discount: promo.type === "freeShipping" ? "" : String(promo.discount),
      maxDiscount: promo.maxDiscount ? String(promo.maxDiscount) : "",
      minSpend: promo.minSpend ? String(promo.minSpend) : "",
      startsAt: toDateInput(promo.startsAt),
      expiresAt: toDateInput(promo.expiresAt),
      usageLimit: promo.usageLimit ? String(promo.usageLimit) : "",
      perUserLimit: promo.perUserLimit ? String(promo.perUserLimit) : "",
      firstOrderOnly: Boolean(promo.firstOrderOnly),
      categories: promo.categories || [],
      brands: promo.brands || [],
      isActive: promo.isActive,
    });
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const handleToggleActive = async (promo) => {
    setBusyId(promo._id);
    try {
      await axios.put(
        `${API}/update/${promo._id}`,
        { isActive: !promo.isActive },
        { headers: authHeaders() },
      );
      toast.success(
        promo.isActive ? "Promo code turned off" : "Promo code turned on",
      );
      loadPromos();
    } catch (error) {
      toast.error(
        error?.response?.data?.message || "Could not update the promo code",
      );
    } finally {
      setBusyId(null);
    }
  };

  const handleDelete = async (promo) => {
    setBusyId(promo._id);
    try {
      await axios.delete(`${API}/delete/${promo._id}`, {
        headers: authHeaders(),
      });
      toast.success("Promo code deleted");
      if (editingId === promo._id) resetForm();
      setConfirmDeleteId(null);
      loadPromos();
    } catch (error) {
      toast.error(
        error?.response?.data?.message || "Could not delete the promo code",
      );
    } finally {
      setBusyId(null);
    }
  };

  // সব code মিলিয়ে কত ছাড় আর বিক্রি
  const totals = useMemo(
    () =>
      promos.reduce(
        (sum, promo) => ({
          uses: sum.uses + (promo.stats?.uses || 0),
          discount: sum.discount + (promo.stats?.discount || 0),
          sales: sum.sales + (promo.stats?.sales || 0),
        }),
        { uses: 0, discount: 0, sales: 0 },
      ),
    [promos],
  );

  const categoryOptions = categories.map((c) => ({
    value: c.id,
    label: c.label,
  }));
  const brandOptions = brands.map((b) => ({ value: b, label: b }));

  // শর্তগুলো এক লাইনে: "Min Tk 5,000 · 1 per customer · First order · Laptop"
  const ruleText = (promo) =>
    [
      promo.minSpend > 0 && `Min ${tk(promo.minSpend)}`,
      promo.perUserLimit && `${promo.perUserLimit} per customer`,
      promo.firstOrderOnly && "First order only",
      promo.categories?.length &&
        promo.categories.map((c) => categoryLabel(c)).join(", "),
      promo.brands?.length && promo.brands.join(", "),
    ]
      .filter(Boolean)
      .join(" · ");

  return (
    <div className="lg:ml-[260px] mt-[60px] flex flex-col gap-6">
      {/* নতুন বানানো / edit */}
      <Card className="border border-gray-200 shadow-sm">
        <CardHeader>
          <CardTitle>
            {editingId ? `Edit ${form.code || "promo code"}` : "Add Promo Code"}
          </CardTitle>
        </CardHeader>
        <CardContent>
          <form
            onSubmit={handleSubmit}
            noValidate
            className="flex flex-col gap-6"
          >
            {/* ছাড় */}
            <section>
              <h3 className="mb-3 border-b border-gray-200 pb-1.5 text-sm font-semibold text-gray-900">
                Discount
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
                <Field id="promo-code" label="Code" error={errors.code}>
                  <div className="flex gap-2">
                    <Input
                      id="promo-code"
                      value={form.code}
                      maxLength={20}
                      onChange={(e) =>
                        set({ code: e.target.value.toUpperCase() })
                      }
                      className="uppercase"
                      placeholder="e.g. EID500"
                    />
                    <Button
                      type="button"
                      variant="outline"
                      onClick={() => set({ code: randomCode() })}
                      title="Make a random code"
                    >
                      <Shuffle className="size-4" />
                      <span className="sr-only sm:not-sr-only">Generate</span>
                    </Button>
                  </div>
                </Field>
                <Field id="promo-type" label="Type">
                  <Select
                    value={form.type}
                    onValueChange={(type) => set({ type })}
                  >
                    <SelectTrigger id="promo-type" className="w-full">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent className="bg-white">
                      {TYPE_OPTIONS.map((option) => (
                        <SelectItem key={option.value} value={option.value}>
                          {option.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </Field>
                {!isFreeShipping && (
                  <Field
                    id="promo-discount"
                    label={isPercent ? "Percent off (%)" : "Discount (Tk)"}
                    error={errors.discount}
                  >
                    <Input
                      id="promo-discount"
                      type="number"
                      inputMode="numeric"
                      min={1}
                      max={isPercent ? 90 : undefined}
                      step={1}
                      value={form.discount}
                      onChange={(e) => set({ discount: e.target.value })}
                      placeholder={isPercent ? "e.g. 10" : "e.g. 500"}
                    />
                  </Field>
                )}
                {isPercent && (
                  <Field
                    id="promo-max"
                    label="Maximum discount (Tk)"
                    hint="Optional. Caps the % discount."
                    error={errors.maxDiscount}
                  >
                    <Input
                      id="promo-max"
                      type="number"
                      inputMode="numeric"
                      min={1}
                      step={1}
                      value={form.maxDiscount}
                      onChange={(e) => set({ maxDiscount: e.target.value })}
                      placeholder="No cap"
                    />
                  </Field>
                )}
                {isFreeShipping && (
                  <p className="self-end pb-2 text-xs text-gray-500 sm:col-span-2">
                    The delivery charge is removed at checkout.
                  </p>
                )}
              </div>
            </section>

            {/* শর্ত */}
            <section>
              <h3 className="mb-3 border-b border-gray-200 pb-1.5 text-sm font-semibold text-gray-900">
                Rules
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
                <Field
                  id="promo-min"
                  label="Minimum order (Tk)"
                  hint="Optional. Items total before delivery."
                  error={errors.minSpend}
                >
                  <Input
                    id="promo-min"
                    type="number"
                    inputMode="numeric"
                    min={0}
                    step={1}
                    value={form.minSpend}
                    onChange={(e) => set({ minSpend: e.target.value })}
                    placeholder="No minimum"
                  />
                </Field>
                <Field
                  id="promo-total-limit"
                  label="Total uses"
                  hint="Optional. e.g. first 100 orders."
                  error={errors.usageLimit}
                >
                  <Input
                    id="promo-total-limit"
                    type="number"
                    inputMode="numeric"
                    min={1}
                    step={1}
                    value={form.usageLimit}
                    onChange={(e) => set({ usageLimit: e.target.value })}
                    placeholder="Unlimited"
                  />
                </Field>
                <Field
                  id="promo-user-limit"
                  label="Uses per customer"
                  hint="Empty = unlimited."
                  error={errors.perUserLimit}
                >
                  <Input
                    id="promo-user-limit"
                    type="number"
                    inputMode="numeric"
                    min={1}
                    step={1}
                    value={form.perUserLimit}
                    onChange={(e) => set({ perUserLimit: e.target.value })}
                    placeholder="Unlimited"
                  />
                </Field>
                <div className="flex items-end pb-2">
                  <label className="flex items-center gap-2 text-sm cursor-pointer">
                    <Checkbox
                      checked={form.firstOrderOnly}
                      onCheckedChange={(checked) =>
                        set({ firstOrderOnly: checked === true })
                      }
                    />
                    First order only (new customers)
                  </label>
                </div>
                <Field
                  id="promo-start"
                  label="Start date"
                  hint={
                    form.startsAt
                      ? "Starts at the beginning of this day."
                      : "Optional. Empty = starts now."
                  }
                >
                  <Input
                    id="promo-start"
                    type="date"
                    value={form.startsAt}
                    onChange={(e) => set({ startsAt: e.target.value })}
                  />
                </Field>
                <Field
                  id="promo-expiry"
                  label="Expiry date"
                  hint={
                    form.expiresAt
                      ? "Works until the end of this day."
                      : "Optional. Empty = never expires."
                  }
                  error={errors.dates}
                >
                  <Input
                    id="promo-expiry"
                    type="date"
                    min={form.startsAt || todayInput()}
                    value={form.expiresAt}
                    onChange={(e) => set({ expiresAt: e.target.value })}
                  />
                </Field>
              </div>
            </section>

            {/* কোন জিনিসে */}
            <section>
              <h3 className="mb-3 border-b border-gray-200 pb-1.5 text-sm font-semibold text-gray-900">
                Applies to
              </h3>
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                <ChipPicker
                  label="Categories"
                  options={categoryOptions}
                  selected={form.categories}
                  onChange={(list) => set({ categories: list })}
                  emptyText="No categories yet."
                />
                <ChipPicker
                  label="Brands"
                  options={brandOptions}
                  selected={form.brands}
                  onChange={(list) => set({ brands: list })}
                  emptyText="No brands yet."
                />
              </div>
              {(form.categories.length > 0 || form.brands.length > 0) && (
                <p className="mt-2 text-xs text-gray-500">
                  The discount is worked out only on matching items in the cart.
                </p>
              )}
            </section>

            <div className="flex flex-wrap items-center justify-between gap-3">
              <label className="flex items-center gap-2 text-sm cursor-pointer">
                <Checkbox
                  checked={form.isActive}
                  onCheckedChange={(checked) =>
                    set({ isActive: checked === true })
                  }
                />
                Active (customers can use it)
              </label>
              <div className="flex gap-2">
                {editingId && (
                  <Button type="button" variant="outline" onClick={resetForm}>
                    Cancel
                  </Button>
                )}
                <Button
                  type="submit"
                  disabled={!formIsValid || saving}
                  className="bg-[#00684a] hover:bg-[#00593f] text-white"
                >
                  {saving && <Loader2 className="size-4 animate-spin" />}
                  {editingId ? "Save changes" : "Add Promo Code"}
                </Button>
              </div>
            </div>
          </form>
        </CardContent>
      </Card>

      {/* সব promo code */}
      <Card className="border border-gray-200 shadow-sm grid grid-cols-1">
        <CardHeader className="gap-1">
          <CardTitle>All Promo Codes</CardTitle>
          {totals.uses > 0 && (
            <p className="text-sm text-gray-500">
              Used {totals.uses} {totals.uses === 1 ? "time" : "times"} ·{" "}
              {tk(totals.discount)} given as discount · {tk(totals.sales)} in
              orders
            </p>
          )}
        </CardHeader>
        <CardContent>
          {loading ? (
            <div className="flex flex-col gap-2">
              {[0, 1, 2].map((i) => (
                <Skeleton key={i} className="h-10 w-full" />
              ))}
            </div>
          ) : promos.length === 0 ? (
            <p className="py-6 text-center text-sm text-gray-500">
              No promo codes yet. When none are active, the promo field is
              hidden at checkout.
            </p>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Code</TableHead>
                  <TableHead>Offer</TableHead>
                  <TableHead>Dates</TableHead>
                  <TableHead>Used</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="text-right">
                    <span className="sr-only">Actions</span>
                  </TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {promos.map((promo) => {
                  const status = getStatus(promo);
                  const busy = busyId === promo._id;
                  const uses = promo.stats?.uses || 0;
                  const rules = ruleText(promo);
                  return (
                    <TableRow key={promo._id}>
                      <TableCell>
                        <div className="flex items-center gap-1">
                          <span className="font-semibold tracking-wide">
                            {promo.code}
                          </span>
                          <button
                            type="button"
                            onClick={() => copyCode(promo.code)}
                            aria-label={`Copy ${promo.code}`}
                            title="Copy code"
                            className="rounded p-1 text-gray-400 hover:bg-gray-100 hover:text-gray-700 cursor-pointer"
                          >
                            <Copy className="size-3.5" />
                          </button>
                        </div>
                      </TableCell>
                      <TableCell className="min-w-[180px]">
                        <p className="font-medium">{offerText(promo)}</p>
                        {rules && (
                          <p className="text-xs text-gray-500">{rules}</p>
                        )}
                      </TableCell>
                      <TableCell className="text-sm whitespace-nowrap">
                        {promo.startsAt && (
                          <p className="text-gray-500">
                            From {formatDate(promo.startsAt)}
                          </p>
                        )}
                        <p>
                          {promo.expiresAt
                            ? `Until ${formatDate(promo.expiresAt)}`
                            : "No expiry"}
                        </p>
                      </TableCell>
                      <TableCell className="text-sm whitespace-nowrap">
                        <p className="font-medium tabular-nums">
                          {uses}
                          {promo.usageLimit
                            ? ` / ${promo.usageLimit}`
                            : ""}{" "}
                          <span className="font-normal text-gray-500">
                            {uses === 1 ? "order" : "orders"}
                          </span>
                        </p>
                        {uses > 0 && (
                          <p className="text-xs text-gray-500 tabular-nums">
                            {tk(promo.stats.discount)} off ·{" "}
                            {tk(promo.stats.sales)} sales
                          </p>
                        )}
                      </TableCell>
                      <TableCell>
                        <span
                          className={`whitespace-nowrap rounded-full px-2 py-0.5 text-xs font-medium ${status.className}`}
                        >
                          {status.label}
                        </span>
                      </TableCell>
                      <TableCell>
                        {confirmDeleteId === promo._id ? (
                          // মোছার আগে নিশ্চিত করা
                          <div className="flex items-center justify-end gap-2">
                            <span className="text-sm text-gray-600">
                              Delete?
                            </span>
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() => setConfirmDeleteId(null)}
                            >
                              No
                            </Button>
                            <Button
                              size="sm"
                              disabled={busy}
                              onClick={() => handleDelete(promo)}
                              className="bg-red-600 hover:bg-red-700 text-white"
                            >
                              Delete
                            </Button>
                          </div>
                        ) : (
                          <div className="flex items-center justify-end gap-2">
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() => handleEdit(promo)}
                            >
                              Edit
                            </Button>
                            <Button
                              size="sm"
                              variant="outline"
                              disabled={uses === 0}
                              title={
                                uses === 0
                                  ? "No orders with this code yet"
                                  : "See orders that used this code"
                              }
                              onClick={() =>
                                navigate(
                                  `/admin/orders?promo=${encodeURIComponent(promo.code)}`,
                                )
                              }
                            >
                              Orders
                            </Button>
                            <Button
                              size="sm"
                              variant="outline"
                              disabled={busy}
                              onClick={() => handleToggleActive(promo)}
                            >
                              {promo.isActive ? "Turn off" : "Turn on"}
                            </Button>
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() => setConfirmDeleteId(promo._id)}
                              className="text-red-600 hover:text-red-700"
                            >
                              Delete
                            </Button>
                          </div>
                        )}
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>
    </div>
  );
};

export default AdminPromoCodes;
