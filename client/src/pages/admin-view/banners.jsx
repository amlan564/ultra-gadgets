import { Badge } from "@/components/ui/badge";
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
import { Slide } from "@/components/shopping-view/feature-banner";
import useCategories, { useCategoryLabel } from "@/hooks/use-categories";
import usePageTitle from "@/hooks/use-page-title";
import { authHeaders } from "@/lib/auth-headers";
import { BANNER_THEMES, themeOf } from "@/lib/banner-themes";
import axios from "axios";
import { ArrowDown, ArrowUp, Check, ImagePlus, Loader2 } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";

const API = `${import.meta.env.VITE_API_URL}/api/admin/banners`;
const UPLOAD_URL = `${import.meta.env.VITE_API_URL}/api/admin/products/upload-image`;
const BRANDS_URL = `${import.meta.env.VITE_API_URL}/api/shop/products/menu-brands`;
const ANY_BRAND = "__all__";

const EMPTY_FORM = {
  eyebrow: "",
  titleLight: "",
  titleBold: "",
  description: "",
  discount: "",
  image: "",
  theme: "purple",
  imageLeft: false,
  category: "",
  brand: "",
  isActive: true,
};

// লেখার ঘর: নাম, সর্বোচ্চ অক্ষর, উদাহরণ
const TEXT_FIELDS = [
  {
    name: "eyebrow",
    label: "Small text (optional)",
    max: 30,
    placeholder: "New Season Sale",
  },
  {
    name: "titleLight",
    label: "Title, light part (optional)",
    max: 30,
    placeholder: "Premium",
  },
  {
    name: "titleBold",
    label: "Title, bold part",
    max: 30,
    placeholder: "Laptops",
  },
  {
    name: "discount",
    label: "Discount (optional)",
    max: 10,
    placeholder: "25%",
    hint: "Shown as UP TO … OFF. Leave empty to hide.",
  },
];

const fieldLabel = "mb-1.5 block text-sm";

const AdminBanners = () => {
  usePageTitle("Banners", { suffix: "UltraGadgets Admin" });
  const categories = useCategories();
  const categoryLabel = useCategoryLabel();
  const [banners, setBanners] = useState([]);
  const [brandsByCategory, setBrandsByCategory] = useState({});
  const [loading, setLoading] = useState(true);
  const [form, setForm] = useState(EMPTY_FORM);
  const [errors, setErrors] = useState({});
  // কোনটা edit হচ্ছে (null হলে নতুন)
  const [editingId, setEditingId] = useState(null);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [busyId, setBusyId] = useState(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState(null);
  const fileInputRef = useRef(null);

  const loadBanners = async () => {
    try {
      const response = await axios.get(`${API}/get`, {
        headers: authHeaders(),
      });
      if (response?.data?.success) setBanners(response.data.data);
    } catch (error) {
      toast.error(
        error?.response?.data?.message || "Could not load the banners",
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadBanners();
    axios
      .get(BRANDS_URL)
      .then((res) => setBrandsByCategory(res.data?.data || {}))
      .catch(() => {});
  }, []);

  const update = (name, value) => {
    setForm((prev) => ({ ...prev, [name]: value }));
    if (errors[name]) setErrors((prev) => ({ ...prev, [name]: "" }));
  };

  const resetForm = () => {
    setForm(EMPTY_FORM);
    setEditingId(null);
    setErrors({});
  };

  const brands = brandsByCategory[form.category] || [];

  const handleFile = async (event) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    setUploading(true);
    const data = new FormData();
    data.append("my_files", file);
    try {
      const response = await axios.post(UPLOAD_URL, data, {
        headers: authHeaders(),
      });
      const url = response?.data?.urls?.[0];
      if (response?.data?.success && url) update("image", url);
      else toast.error(response?.data?.message || "Image upload failed");
    } catch (error) {
      toast.error(error?.response?.data?.message || "Image upload failed");
    } finally {
      setUploading(false);
    }
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    const nextErrors = {};
    if (!form.titleBold.trim())
      nextErrors.titleBold = "Please enter the bold title.";
    if (!form.image) nextErrors.image = "Please upload an image.";
    if (!form.category) nextErrors.category = "Please choose a category.";
    if (Object.keys(nextErrors).length) {
      setErrors(nextErrors);
      return;
    }
    setSaving(true);
    try {
      const response = editingId
        ? await axios.put(`${API}/update/${editingId}`, form, {
            headers: authHeaders(),
          })
        : await axios.post(`${API}/add`, form, { headers: authHeaders() });
      toast.success(
        response?.data?.message ||
          (editingId ? "Banner updated" : "Banner added"),
      );
      resetForm();
      loadBanners();
    } catch (error) {
      const data = error?.response?.data;
      if (data?.field) setErrors({ [data.field]: data.message });
      else toast.error(data?.message || "Could not save the banner");
    } finally {
      setSaving(false);
    }
  };

  const handleEdit = (banner) => {
    setEditingId(banner._id);
    setConfirmDeleteId(null);
    setErrors({});
    setForm({
      ...EMPTY_FORM,
      ...Object.fromEntries(
        Object.keys(EMPTY_FORM).map((key) => [
          key,
          banner[key] ?? EMPTY_FORM[key],
        ]),
      ),
    });
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const handleMove = async (banner, direction) => {
    setBusyId(banner._id);
    try {
      await axios.put(
        `${API}/move/${banner._id}`,
        { direction },
        { headers: authHeaders() },
      );
      loadBanners();
    } catch (error) {
      toast.error(error?.response?.data?.message || "Could not move it");
    } finally {
      setBusyId(null);
    }
  };

  const handleToggleActive = async (banner) => {
    setBusyId(banner._id);
    try {
      await axios.put(
        `${API}/update/${banner._id}`,
        { isActive: !banner.isActive },
        { headers: authHeaders() },
      );
      toast.success(banner.isActive ? "Banner hidden" : "Banner shown");
      if (editingId === banner._id) update("isActive", !banner.isActive);
      loadBanners();
    } catch (error) {
      toast.error(
        error?.response?.data?.message || "Could not update the banner",
      );
    } finally {
      setBusyId(null);
    }
  };

  const handleDelete = async (banner) => {
    setBusyId(banner._id);
    try {
      await axios.delete(`${API}/delete/${banner._id}`, {
        headers: authHeaders(),
      });
      toast.success("Banner deleted");
      if (editingId === banner._id) resetForm();
      loadBanners();
    } catch (error) {
      toast.error(
        error?.response?.data?.message || "Could not delete the banner",
      );
    } finally {
      setConfirmDeleteId(null);
      setBusyId(null);
    }
  };

  const errorText = (name) =>
    errors[name] ? (
      <p className="mt-1 text-xs text-red-600">{errors[name]}</p>
    ) : null;

  const activeCount = banners.filter((b) => b.isActive).length;

  return (
    <div className="lg:ml-[260px] mt-[60px] flex flex-col gap-6">
      {/* নতুন বানানো / edit */}
      <Card className="border border-gray-200 shadow-sm">
        <CardHeader>
          <CardTitle>{editingId ? "Edit Banner" : "Add Banner"}</CardTitle>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit} noValidate className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {TEXT_FIELDS.map((field) => (
                <div key={field.name}>
                  <Label
                    htmlFor={`banner-${field.name}`}
                    className={fieldLabel}
                  >
                    {field.label}
                  </Label>
                  <Input
                    id={`banner-${field.name}`}
                    value={form[field.name]}
                    maxLength={field.max}
                    placeholder={field.placeholder}
                    aria-invalid={errors[field.name] ? true : undefined}
                    onChange={(e) => update(field.name, e.target.value)}
                  />
                  {errorText(field.name) ||
                    (field.hint && (
                      <p className="mt-1 text-xs text-gray-500">{field.hint}</p>
                    ))}
                </div>
              ))}
              <div className="sm:col-span-2">
                <Label htmlFor="banner-description" className={fieldLabel}>
                  Description (optional)
                </Label>
                <Input
                  id="banner-description"
                  value={form.description}
                  maxLength={120}
                  placeholder="Top brands, latest processors, unbeatable prices."
                  onChange={(e) => update("description", e.target.value)}
                />
                {errorText("description")}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {/* ছবি */}
              <div>
                <Label className={fieldLabel}>Product image</Label>
                <div className="flex items-center gap-3">
                  <div className="size-20 shrink-0 rounded-md border border-gray-200 bg-gray-50 flex items-center justify-center overflow-hidden">
                    {uploading ? (
                      <Loader2 className="size-5 animate-spin text-gray-400" />
                    ) : form.image ? (
                      <img
                        src={form.image}
                        alt=""
                        className="size-full object-contain p-1"
                      />
                    ) : (
                      <ImagePlus className="size-5 text-gray-400" />
                    )}
                  </div>
                  <div>
                    <input
                      ref={fileInputRef}
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={handleFile}
                    />
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      disabled={uploading}
                      onClick={() => fileInputRef.current?.click()}
                    >
                      {form.image ? "Change" : "Upload"}
                    </Button>
                    <p className="mt-1.5 text-xs text-gray-500">
                      A PNG with a transparent background looks best.
                    </p>
                  </div>
                </div>
                {errorText("image")}
              </div>

              {/* রং */}
              <div>
                <Label className={fieldLabel}>Color</Label>
                <div className="flex flex-wrap gap-2">
                  {Object.entries(BANNER_THEMES).map(([name, theme]) => (
                    <button
                      key={name}
                      type="button"
                      title={theme.label}
                      aria-label={theme.label}
                      aria-pressed={form.theme === name}
                      onClick={() => update("theme", name)}
                      className={`size-9 rounded-full grid place-items-center cursor-pointer ring-offset-2 transition ${theme.swatch} ${
                        form.theme === name
                          ? "ring-2 ring-[#00684a]"
                          : "hover:ring-2 hover:ring-gray-300"
                      }`}
                    >
                      {form.theme === name && (
                        <Check
                          className={`size-4 ${name === "dark" ? "text-white" : "text-[#2b3a55]"}`}
                        />
                      )}
                    </button>
                  ))}
                </div>
                <label className="mt-3 flex items-center gap-2 text-sm cursor-pointer">
                  <Checkbox
                    checked={form.imageLeft}
                    onCheckedChange={(checked) =>
                      update("imageLeft", checked === true)
                    }
                  />
                  Image on the left
                </label>
              </div>
            </div>

            {/* Shop Now চাপলে কোথায় যাবে */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <Label className={fieldLabel}>Shop Now opens</Label>
                <Select
                  value={form.category}
                  onValueChange={(value) => {
                    update("category", value);
                    update("brand", "");
                  }}
                >
                  <SelectTrigger
                    className="w-full"
                    aria-invalid={errors.category ? true : undefined}
                  >
                    <SelectValue placeholder="Choose a category" />
                  </SelectTrigger>
                  <SelectContent className="bg-white">
                    {categories.map((category) => (
                      <SelectItem key={category.id} value={category.id}>
                        {category.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                {errorText("category")}
              </div>
              <div>
                <Label className={fieldLabel}>Brand (optional)</Label>
                <Select
                  value={form.brand || ANY_BRAND}
                  onValueChange={(value) =>
                    update("brand", value === ANY_BRAND ? "" : value)
                  }
                  disabled={!form.category || brands.length === 0}
                >
                  <SelectTrigger className="w-full">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent className="bg-white">
                    <SelectItem value={ANY_BRAND}>
                      All {form.category ? categoryLabel(form.category) : ""}
                    </SelectItem>
                    {brands.map((brand) => (
                      <SelectItem key={brand} value={brand}>
                        {brand}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>

            {/* home-এ যেমন দেখাবে */}
            <div>
              <p className={`${fieldLabel} font-medium`}>Preview</p>
              <div className="grid overflow-hidden rounded-lg border border-gray-200">
                <Slide
                  slide={{
                    ...form,
                    titleBold: form.titleBold || "Bold title",
                    image: form.image || "/banners/laptop.png",
                  }}
                  active
                  onShopNow={() => {}}
                />
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3">
              <label className="flex items-center gap-2 text-sm cursor-pointer">
                <Checkbox
                  checked={form.isActive}
                  onCheckedChange={(checked) =>
                    update("isActive", checked === true)
                  }
                />
                Show on the home page
              </label>
              <div className="flex gap-2">
                {editingId && (
                  <Button type="button" variant="outline" onClick={resetForm}>
                    Cancel
                  </Button>
                )}
                <Button
                  type="submit"
                  disabled={saving || uploading}
                  className="bg-[#00684a] hover:bg-[#00593f] text-white"
                >
                  {saving && <Loader2 className="size-4 animate-spin" />}
                  {editingId ? "Update" : "Add Banner"}
                </Button>
              </div>
            </div>
          </form>
        </CardContent>
      </Card>

      {/* সব banner (এই ক্রমেই home-এ ঘোরে) */}
      <Card className="border border-gray-200 shadow-sm">
        <CardHeader>
          <CardTitle>All Banners</CardTitle>
          <p className="text-sm text-gray-500">
            The home page slider shows them in this order.
            {!loading && activeCount === 0 && (
              <span className="text-amber-600">
                {" "}
                No banner is shown right now, so the slider is hidden.
              </span>
            )}
          </p>
        </CardHeader>
        <CardContent>
          {loading ? (
            <div className="flex flex-col gap-2">
              {[0, 1, 2].map((i) => (
                <Skeleton key={i} className="h-20 w-full" />
              ))}
            </div>
          ) : banners.length === 0 ? (
            <p className="py-6 text-center text-sm text-gray-500">
              No banners yet.
            </p>
          ) : (
            <ul className="divide-y divide-gray-100">
              {banners.map((banner, index) => {
                const busy = busyId === banner._id;
                const theme = themeOf(banner.theme);
                return (
                  <li
                    key={banner._id}
                    className="py-3 flex flex-wrap items-center gap-3"
                  >
                    <div className="flex flex-col">
                      <Button
                        size="icon"
                        variant="ghost"
                        className="size-7"
                        aria-label="Move up"
                        disabled={busy || index === 0}
                        onClick={() => handleMove(banner, "up")}
                      >
                        <ArrowUp className="size-4" />
                      </Button>
                      <Button
                        size="icon"
                        variant="ghost"
                        className="size-7"
                        aria-label="Move down"
                        disabled={busy || index === banners.length - 1}
                        onClick={() => handleMove(banner, "down")}
                      >
                        <ArrowDown className="size-4" />
                      </Button>
                    </div>
                    <div
                      className={`${theme.bg} h-16 w-28 shrink-0 rounded-md grid place-items-center ${banner.isActive ? "" : "opacity-50"}`}
                    >
                      <img
                        src={banner.image}
                        alt=""
                        className="h-12 w-20 object-contain"
                      />
                    </div>
                    <div className="flex-1 min-w-40">
                      <p className="font-semibold">
                        {[banner.titleLight, banner.titleBold]
                          .filter(Boolean)
                          .join(" ")}
                      </p>
                      <p className="text-xs text-gray-500">
                        Opens {categoryLabel(banner.category)}
                        {banner.brand ? ` › ${banner.brand}` : ""}
                        {banner.discount
                          ? ` · Up to ${banner.discount} off`
                          : ""}
                      </p>
                    </div>
                    <Badge
                      className={`py-1 px-2 text-white ${banner.isActive ? "bg-[#00684a]" : "bg-gray-400"}`}
                    >
                      {banner.isActive ? "Shown" : "Hidden"}
                    </Badge>
                    {confirmDeleteId === banner._id ? (
                      <div className="flex items-center gap-2">
                        <span className="text-sm text-gray-600">Delete?</span>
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
                          onClick={() => handleDelete(banner)}
                          className="bg-red-600 hover:bg-red-700 text-white"
                        >
                          Delete
                        </Button>
                      </div>
                    ) : (
                      <div className="flex items-center gap-2">
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => handleEdit(banner)}
                        >
                          Edit
                        </Button>
                        <Button
                          size="sm"
                          variant="outline"
                          disabled={busy}
                          onClick={() => handleToggleActive(banner)}
                        >
                          {banner.isActive ? "Hide" : "Show"}
                        </Button>
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => setConfirmDeleteId(banner._id)}
                          className="text-red-600 hover:text-red-700"
                        >
                          Delete
                        </Button>
                      </div>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
        </CardContent>
      </Card>
    </div>
  );
};

export default AdminBanners;
