import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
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
import {
  builtInCategoryImage,
  refreshCategories,
} from "@/hooks/use-categories";
import usePageTitle from "@/hooks/use-page-title";
import axios from "axios";
import { ArrowDown, ArrowUp, ImagePlus, Loader2, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";

const API = `${import.meta.env.VITE_API_URL}/api/admin/categories`;
const UPLOAD_URL = `${import.meta.env.VITE_API_URL}/api/admin/products/upload-image`;
const MAX_NAME_LENGTH = 40;
const EMPTY_FORM = { name: "", image: "" };

// ছবি না থাকলে নামের প্রথম অক্ষর
const CategoryThumb = ({ category }) => {
  const src = category.image || builtInCategoryImage(category.slug);
  return (
    <div className="size-10 shrink-0 rounded-md bg-gray-100 flex items-center justify-center overflow-hidden">
      {src ? (
        <img src={src} alt="" className="size-full object-contain p-1" />
      ) : (
        <span className="text-sm font-semibold text-gray-500">
          {category.name.charAt(0).toUpperCase()}
        </span>
      )}
    </div>
  );
};

const AdminCategories = () => {
  usePageTitle("Categories", { suffix: "UltraGadgets Admin" });
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);
  const [form, setForm] = useState(EMPTY_FORM);
  const [nameError, setNameError] = useState("");
  // কোনটা edit হচ্ছে (null হলে নতুন)
  const [editingId, setEditingId] = useState(null);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [busyId, setBusyId] = useState(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState(null);
  const fileInputRef = useRef(null);

  const loadCategories = async () => {
    try {
      const response = await axios.get(`${API}/get`, {
        headers: authHeaders(),
      });
      if (response?.data?.success) setCategories(response.data.data);
    } catch (error) {
      toast.error(
        error?.response?.data?.message || "Could not load the categories",
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadCategories();
  }, []);

  // বদলের পরে admin-এর তালিকা আর দোকানের menu দুটোই নতুন হয়
  const reloadAll = () => {
    loadCategories();
    refreshCategories();
  };

  const resetForm = () => {
    setForm(EMPTY_FORM);
    setEditingId(null);
    setNameError("");
  };

  const previewImage = form.image;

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
      if (response?.data?.success && url) {
        setForm((prev) => ({ ...prev, image: url }));
      } else {
        toast.error(response?.data?.message || "Image upload failed");
      }
    } catch (error) {
      toast.error(error?.response?.data?.message || "Image upload failed");
    } finally {
      setUploading(false);
    }
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    const name = form.name.trim();
    if (!name) {
      setNameError("Please enter a category name.");
      return;
    }
    setSaving(true);
    setNameError("");
    try {
      const body = { name, image: form.image };
      const response = editingId
        ? await axios.put(`${API}/update/${editingId}`, body, {
            headers: authHeaders(),
          })
        : await axios.post(`${API}/add`, body, { headers: authHeaders() });
      toast.success(
        response?.data?.message ||
          (editingId ? "Category updated" : "Category added"),
      );
      resetForm();
      reloadAll();
    } catch (error) {
      const data = error?.response?.data;
      if (data?.field === "name") setNameError(data.message);
      else toast.error(data?.message || "Could not save the category");
    } finally {
      setSaving(false);
    }
  };

  const handleEdit = (category) => {
    setEditingId(category._id);
    setConfirmDeleteId(null);
    setNameError("");
    setForm({ name: category.name, image: category.image || "" });
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const handleMove = async (category, direction) => {
    setBusyId(category._id);
    try {
      await axios.put(
        `${API}/move/${category._id}`,
        { direction },
        { headers: authHeaders() },
      );
      reloadAll();
    } catch (error) {
      toast.error(error?.response?.data?.message || "Could not move it");
    } finally {
      setBusyId(null);
    }
  };

  const handleDelete = async (category) => {
    setBusyId(category._id);
    try {
      await axios.delete(`${API}/delete/${category._id}`, {
        headers: authHeaders(),
      });
      toast.success("Category deleted");
      if (editingId === category._id) resetForm();
      reloadAll();
    } catch (error) {
      toast.error(
        error?.response?.data?.message || "Could not delete the category",
      );
    } finally {
      setConfirmDeleteId(null);
      setBusyId(null);
    }
  };

  return (
    <div className="lg:ml-[260px] mt-[60px] flex flex-col gap-6">
      {/* নতুন বানানো / edit */}
      <Card className="border border-gray-200 shadow-sm">
        <CardHeader>
          <CardTitle>{editingId ? "Edit Category" : "Add Category"}</CardTitle>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit} noValidate>
            <div className="flex flex-col sm:flex-row gap-4">
              <div className="flex-1">
                <Label htmlFor="category-name" className="mb-1.5 block text-sm">
                  Name
                </Label>
                <Input
                  id="category-name"
                  value={form.name}
                  maxLength={MAX_NAME_LENGTH}
                  placeholder="e.g. Smart Watch"
                  aria-invalid={nameError ? true : undefined}
                  onChange={(e) => {
                    setForm({ ...form, name: e.target.value });
                    if (nameError) setNameError("");
                  }}
                />
                {nameError ? (
                  <p className="mt-1 text-xs text-red-600">{nameError}</p>
                ) : null}
              </div>
              <div>
                <Label className="mb-1.5 block text-sm">Image (optional)</Label>
                <div className="flex items-center gap-3">
                  <div className="relative size-16 rounded-md border border-gray-200 bg-gray-50 flex items-center justify-center overflow-hidden">
                    {uploading ? (
                      <Loader2 className="size-5 animate-spin text-gray-400" />
                    ) : previewImage ? (
                      <>
                        <img
                          src={previewImage}
                          alt=""
                          className="size-full object-contain p-1"
                        />
                        <button
                          type="button"
                          aria-label="Remove image"
                          onClick={() => setForm({ ...form, image: "" })}
                          className="absolute top-0.5 right-0.5 rounded-full bg-white/90 p-0.5 text-gray-600 hover:text-red-600 shadow"
                        >
                          <X className="size-3" />
                        </button>
                      </>
                    ) : (
                      <ImagePlus className="size-5 text-gray-400" />
                    )}
                  </div>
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
                </div>
              </div>
            </div>
            <div className="mt-4 flex justify-end gap-2">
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
                {editingId ? "Update" : "Add Category"}
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>

      {/* সব category (এই ক্রমেই menu-তে দেখায়) */}
      <Card className="border border-gray-200 shadow-sm grid grid-cols-1">
        <CardHeader>
          <CardTitle>All Categories</CardTitle>
          <p className="text-sm text-gray-500">
            The shop menu and home page show them in this order.
          </p>
        </CardHeader>
        <CardContent>
          {loading ? (
            <div className="flex flex-col gap-2">
              {[0, 1, 2].map((i) => (
                <Skeleton key={i} className="h-12 w-full" />
              ))}
            </div>
          ) : categories.length === 0 ? (
            <p className="py-6 text-center text-sm text-gray-500">
              No categories yet.
            </p>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="w-20">Order</TableHead>
                  <TableHead>Category</TableHead>
                  <TableHead>Products</TableHead>
                  <TableHead className="text-right">
                    <span className="sr-only">Actions</span>
                  </TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {categories.map((category, index) => {
                  const busy = busyId === category._id;
                  return (
                    <TableRow key={category._id}>
                      <TableCell>
                        <div className="flex gap-1">
                          <Button
                            size="icon"
                            variant="ghost"
                            className="size-7"
                            aria-label={`Move ${category.name} up`}
                            disabled={busy || index === 0}
                            onClick={() => handleMove(category, "up")}
                          >
                            <ArrowUp className="size-4" />
                          </Button>
                          <Button
                            size="icon"
                            variant="ghost"
                            className="size-7"
                            aria-label={`Move ${category.name} down`}
                            disabled={busy || index === categories.length - 1}
                            onClick={() => handleMove(category, "down")}
                          >
                            <ArrowDown className="size-4" />
                          </Button>
                        </div>
                      </TableCell>
                      <TableCell>
                        <div className="flex items-center gap-3">
                          <CategoryThumb category={category} />
                          <p className="font-semibold">{category.name}</p>
                        </div>
                      </TableCell>
                      <TableCell>{category.productCount}</TableCell>
                      <TableCell>
                        {confirmDeleteId === category._id ? (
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
                              onClick={() => handleDelete(category)}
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
                              onClick={() => handleEdit(category)}
                            >
                              Edit
                            </Button>
                            <Button
                              size="sm"
                              variant="outline"
                              disabled={category.productCount > 0}
                              title={
                                category.productCount > 0
                                  ? "Move or delete its products first"
                                  : undefined
                              }
                              onClick={() => setConfirmDeleteId(category._id)}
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

export default AdminCategories;
