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
import usePageTitle from "@/hooks/use-page-title";
import axios from "axios";
import { ArrowDown, ArrowUp, ImagePlus, Loader2 } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";

const API = `${import.meta.env.VITE_API_URL}/api/admin/brands`;
const UPLOAD_URL = `${import.meta.env.VITE_API_URL}/api/admin/products/upload-image`;
const EMPTY_FORM = { name: "", logo: "" };

const AdminBrands = () => {
  usePageTitle("Brands", { suffix: "UltraGadgets Admin" });
  const [brands, setBrands] = useState([]);
  const [productBrands, setProductBrands] = useState([]);
  const [loading, setLoading] = useState(true);
  const [form, setForm] = useState(EMPTY_FORM);
  const [nameError, setNameError] = useState("");
  const [editingId, setEditingId] = useState(null);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [busyId, setBusyId] = useState(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState(null);
  const fileInputRef = useRef(null);

  const loadBrands = async () => {
    try {
      const response = await axios.get(`${API}/get`, {
        headers: authHeaders(),
      });
      if (response?.data?.success) setBrands(response.data.data);
    } catch (error) {
      toast.error(error?.response?.data?.message || "Could not load the brands");
    } finally {
      setLoading(false);
    }

  };

  useEffect(() => {
    loadBrands();
    axios
      .get(
        `${import.meta.env.VITE_API_URL}/api/shop/products/menu-brands`,
      )
      .then((response) => {
        const groups = response?.data?.data || {};
        const names = Object.values(groups)
          .flat()
          .filter(Boolean);
        setProductBrands(
          [...new Map(names.map((name) => [name.toLowerCase(), name])).values()],
        );
      })
      .catch(() => setProductBrands([]));
  }, []);

  const resetForm = () => {
    setForm(EMPTY_FORM);
    setEditingId(null);
    setNameError("");
  };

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
        setForm((previous) => ({ ...previous, logo: url }));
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
      setNameError("Please enter a brand name.");
      return;
    }
    setSaving(true);
    setNameError("");
    try {
      const body = { name, logo: form.logo };
      const response = editingId
        ? await axios.put(`${API}/update/${editingId}`, body, {
            headers: authHeaders(),
          })
        : await axios.post(`${API}/add`, body, { headers: authHeaders() });
      toast.success(
        response?.data?.message ||
          (editingId ? "Brand updated" : "Brand added"),
      );
      resetForm();
      loadBrands();
    } catch (error) {
      const data = error?.response?.data;
      if (data?.field === "name") setNameError(data.message);
      else toast.error(data?.message || "Could not save the brand");
    } finally {
      setSaving(false);
    }
  };

  const handleEdit = (brand) => {
    setEditingId(brand._id);
    setConfirmDeleteId(null);
    setNameError("");
    setForm({ name: brand.name, logo: brand.logo || "" });
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const handleMove = async (brand, direction) => {
    setBusyId(brand._id);
    try {
      await axios.put(
        `${API}/move/${brand._id}`,
        { direction },
        { headers: authHeaders() },
      );
      loadBrands();
    } catch (error) {
      toast.error(error?.response?.data?.message || "Could not move the brand");
    } finally {
      setBusyId(null);
    }
  };

  const handleDelete = async (brand) => {
    setBusyId(brand._id);
    try {
      await axios.delete(`${API}/delete/${brand._id}`, {
        headers: authHeaders(),
      });
      toast.success("Brand deleted");
      if (editingId === brand._id) resetForm();
      loadBrands();
    } catch (error) {
      toast.error(error?.response?.data?.message || "Could not delete the brand");
    } finally {
      setConfirmDeleteId(null);
      setBusyId(null);
    }
  };

  return (
    <div className="lg:ml-[260px] mt-[60px] flex flex-col gap-6">
      <Card className="border border-gray-200 shadow-sm">
        <CardHeader>
          <CardTitle>{editingId ? "Edit Brand" : "Add Brand"}</CardTitle>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit} noValidate>
            <div className="flex flex-col sm:flex-row gap-4">
              <div className="flex-1">
                <Label htmlFor="brand-name" className="mb-1.5 block text-sm">
                  Brand name
                </Label>
                <Input
                  id="brand-name"
                  value={form.name}
                  maxLength={50}
                  placeholder="e.g. HP"
                  aria-invalid={nameError ? true : undefined}
                  onChange={(event) => {
                    setForm((previous) => ({
                      ...previous,
                      name: event.target.value,
                    }));
                    if (nameError) setNameError("");
                  }}
                />
                {nameError && (
                  <p className="mt-1 text-xs text-red-600">{nameError}</p>
                )}
                {productBrands.length > 0 && (
                  <div className="mt-2">
                    <p className="mb-1.5 text-xs text-gray-500">
                      Brands with products:
                    </p>
                    <div className="flex flex-wrap gap-1.5">
                      {productBrands.map((name) => (
                        <button
                          type="button"
                          key={name}
                          onClick={() =>
                            setForm((previous) => ({
                              ...previous,
                              name,
                            }))
                          }
                          className="rounded-full border border-gray-300 px-2.5 py-1 text-xs font-medium text-gray-700 hover:border-[#00684a] hover:text-[#00684a] cursor-pointer"
                        >
                          {name}
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </div>
              <div>
                <Label className="mb-1.5 block text-sm">Logo</Label>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={handleFile}
                />
                <div className="flex items-center gap-3">
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    disabled={uploading}
                    className="size-16 rounded-md border border-dashed border-gray-300 bg-gray-50 flex items-center justify-center overflow-hidden cursor-pointer"
                  >
                    {form.logo ? (
                      <img
                        src={form.logo}
                        alt=""
                        className="size-full object-contain p-1"
                      />
                    ) : uploading ? (
                      <Loader2 className="size-5 animate-spin text-gray-500" />
                    ) : (
                      <ImagePlus className="size-5 text-gray-500" />
                    )}
                  </button>
                  {form.logo && (
                    <button
                      type="button"
                      onClick={() =>
                        setForm((previous) => ({ ...previous, logo: "" }))
                      }
                      className="text-sm text-gray-500 hover:text-red-600 cursor-pointer"
                    >
                      Remove
                    </button>
                  )}
                </div>
              </div>
              <div className="flex items-end gap-2">
                {editingId && (
                  <Button type="button" variant="outline" onClick={resetForm}>
                    Cancel
                  </Button>
                )}
                <Button
                  type="submit"
                  disabled={saving || uploading}
                  className="bg-[#00684a] hover:bg-[#00593f]"
                >
                  {saving
                    ? "Saving..."
                    : editingId
                      ? "Update Brand"
                      : "Add Brand"}
                </Button>
              </div>
            </div>
          </form>
        </CardContent>
      </Card>

      <Card className="border border-gray-200 shadow-sm">
        <CardHeader>
          <CardTitle>Brands</CardTitle>
        </CardHeader>
        <CardContent>
          {loading ? (
            <div className="space-y-3">
              {[1, 2, 3].map((item) => (
                <Skeleton key={item} className="h-12 w-full" />
              ))}
            </div>
          ) : brands.length === 0 ? (
            <p className="py-8 text-center text-sm text-gray-500">
              No brand logos yet.
            </p>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="w-20">Order</TableHead>
                  <TableHead>Logo</TableHead>
                  <TableHead>Name</TableHead>
                  <TableHead>Products</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {brands.map((brand, index) => (
                  <TableRow key={brand._id}>
                    <TableCell>
                      <div className="flex gap-1">
                        <Button
                          size="icon"
                          variant="ghost"
                          className="size-7"
                          aria-label={`Move ${brand.name} up`}
                          disabled={busyId === brand._id || index === 0}
                          onClick={() => handleMove(brand, "up")}
                        >
                          <ArrowUp className="size-4" />
                        </Button>
                        <Button
                          size="icon"
                          variant="ghost"
                          className="size-7"
                          aria-label={`Move ${brand.name} down`}
                          disabled={
                            busyId === brand._id || index === brands.length - 1
                          }
                          onClick={() => handleMove(brand, "down")}
                        >
                          <ArrowDown className="size-4" />
                        </Button>
                      </div>
                    </TableCell>
                    <TableCell>
                      <div className="size-12 rounded-md bg-gray-100 flex items-center justify-center overflow-hidden">
                        {brand.logo ? (
                          <img
                            src={brand.logo}
                            alt={brand.name}
                            className="size-full object-contain p-1"
                          />
                        ) : (
                          <span className="font-bold text-gray-500">
                            {brand.name.charAt(0).toUpperCase()}
                          </span>
                        )}
                      </div>
                    </TableCell>
                    <TableCell className="font-medium">{brand.name}</TableCell>
                    <TableCell>{brand.productCount || 0}</TableCell>
                    <TableCell>
                      <div className="flex justify-end items-center gap-2">
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          onClick={() => handleEdit(brand)}
                        >
                          Edit
                        </Button>
                        {confirmDeleteId === brand._id ? (
                          <div className="flex items-center justify-end gap-2">
                            <span className="text-sm text-gray-600">Delete?</span>
                            <Button
                              type="button"
                              size="sm"
                              variant="outline"
                              onClick={() => setConfirmDeleteId(null)}
                            >
                              No
                            </Button>
                            <Button
                              type="button"
                              size="sm"
                              disabled={busyId === brand._id}
                              onClick={() => handleDelete(brand)}
                              className="bg-red-600 hover:bg-red-700 text-white"
                            >
                              Delete
                            </Button>
                          </div>
                        ) : (
                          <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            disabled={(brand.productCount || 0) > 0}
                            title={
                              (brand.productCount || 0) > 0
                                ? "Remove or reassign its products first"
                                : undefined
                            }
                            onClick={() => setConfirmDeleteId(brand._id)}
                            className="text-red-600 hover:text-red-700"
                          >
                            Delete
                          </Button>
                        )}
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>
    </div>
  );
};

export default AdminBrands;
