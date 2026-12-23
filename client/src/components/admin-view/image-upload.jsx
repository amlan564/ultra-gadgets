import { useRef, useState } from "react";
import { ArrowLeft, ArrowRight, ImagePlus, Loader2, X } from "lucide-react";
import { toast } from "sonner";
import { uploadProductImages } from "@/lib/admin-products";

export const MAX_PRODUCT_IMAGES = 8;
// server একবারে এর বেশি ছবি নেয় না
const MAX_PER_UPLOAD = 5;

// product-এর ছবি: যোগ করা, সরানো, আগে-পরে সাজানো। প্রথম ছবিটাই card আর তালিকায় দেখায় (Main)
const ProductImageUpload = ({ images, setImages, uploading, setUploading }) => {
  const inputRef = useRef(null);
  const [dragging, setDragging] = useState(false);
  const room = MAX_PRODUCT_IMAGES - images.length;

  const addFiles = async (fileList) => {
    const files = Array.from(fileList || []).filter((file) =>
      file.type.startsWith("image/"),
    );
    if (!files.length) return;
    if (room <= 0) {
      toast.error(`A product can have up to ${MAX_PRODUCT_IMAGES} images.`);
      return;
    }
    const take = Math.min(room, MAX_PER_UPLOAD);
    if (files.length > take) {
      toast.error(
        take < room
          ? `Up to ${MAX_PER_UPLOAD} images can be added at a time.`
          : `Only ${room} more image${room === 1 ? "" : "s"} can be added.`,
      );
    }
    setUploading(true);
    try {
      const urls = await uploadProductImages(files.slice(0, take));
      setImages((prev) => [...prev, ...urls].slice(0, MAX_PRODUCT_IMAGES));
    } catch (error) {
      // বড় ফাইল, ভুল ধরন বা একবারে বেশি ছবি হলে server কারণ বলে দেয়
      toast.error(
        error?.response?.data?.message ||
          error.message ||
          "Image upload failed",
      );
    } finally {
      setUploading(false);
      if (inputRef.current) inputRef.current.value = "";
    }
  };

  const move = (index, step) =>
    setImages((prev) => {
      const next = [...prev];
      const target = index + step;
      if (target < 0 || target >= next.length) return prev;
      [next[index], next[target]] = [next[target], next[index]];
      return next;
    });

  const remove = (index) =>
    setImages((prev) => prev.filter((_, i) => i !== index));

  const makeMain = (index) =>
    setImages((prev) => [prev[index], ...prev.filter((_, i) => i !== index)]);

  return (
    <div>
      <div className="grid grid-cols-3 sm:grid-cols-4 gap-2">
        {images.map((url, index) => (
          <div
            key={`${url}-${index}`}
            className={`group relative aspect-square rounded-lg border bg-gray-50 overflow-hidden ${
              index === 0
                ? "border-[#00684a] ring-1 ring-[#00684a]"
                : "border-gray-200"
            }`}
          >
            <img src={url} alt="" className="size-full object-contain p-1.5" />
            {index === 0 ? (
              <span className="absolute left-1 top-1 rounded bg-[#00684a] px-1.5 py-0.5 text-[10px] font-semibold text-white">
                Main
              </span>
            ) : (
              <button
                type="button"
                onClick={() => makeMain(index)}
                className="absolute left-1 top-1 rounded bg-white/90 px-1.5 py-0.5 text-[10px] font-medium text-gray-700 shadow-sm hover:text-[#00684a] cursor-pointer"
              >
                Set main
              </button>
            )}
            <button
              type="button"
              aria-label={`Remove image ${index + 1}`}
              onClick={() => remove(index)}
              className="absolute right-1 top-1 grid size-6 place-items-center rounded-full bg-white/90 text-gray-600 shadow-sm hover:text-red-600 cursor-pointer"
            >
              <X className="size-3.5" />
            </button>
            <div className="absolute inset-x-1 bottom-1 flex justify-between">
              <button
                type="button"
                aria-label={`Move image ${index + 1} left`}
                disabled={index === 0}
                onClick={() => move(index, -1)}
                className="grid size-6 place-items-center rounded-full bg-white/90 text-gray-600 shadow-sm hover:text-black disabled:invisible cursor-pointer"
              >
                <ArrowLeft className="size-3.5" />
              </button>
              <button
                type="button"
                aria-label={`Move image ${index + 1} right`}
                disabled={index === images.length - 1}
                onClick={() => move(index, 1)}
                className="grid size-6 place-items-center rounded-full bg-white/90 text-gray-600 shadow-sm hover:text-black disabled:invisible cursor-pointer"
              >
                <ArrowRight className="size-3.5" />
              </button>
            </div>
          </div>
        ))}

        {room > 0 && (
          <button
            type="button"
            disabled={uploading}
            onClick={() => inputRef.current?.click()}
            onDragOver={(e) => {
              e.preventDefault();
              setDragging(true);
            }}
            onDragLeave={() => setDragging(false)}
            onDrop={(e) => {
              e.preventDefault();
              setDragging(false);
              addFiles(e.dataTransfer.files);
            }}
            className={`aspect-square rounded-lg border-2 border-dashed flex flex-col items-center justify-center gap-1 text-xs text-gray-500 hover:border-[#00684a] hover:text-[#00684a] cursor-pointer disabled:cursor-wait ${
              dragging ? "border-[#00684a] bg-[#e6f4ef]" : "border-gray-300"
            }`}
          >
            {uploading ? (
              <Loader2 className="size-5 animate-spin" />
            ) : (
              <ImagePlus className="size-5" />
            )}
            {uploading ? "Uploading…" : "Add images"}
          </button>
        )}
      </div>
      <input
        ref={inputRef}
        type="file"
        accept="image/*"
        multiple
        className="hidden"
        onChange={(e) => addFiles(e.target.files)}
      />
      <p className="mt-2 text-xs text-gray-500">
        The first image is the main one shown in the shop. Up to{" "}
        {MAX_PRODUCT_IMAGES} images; drag files onto the box to add them.
      </p>
    </div>
  );
};

export default ProductImageUpload;
