import { useRef } from "react";
import axios from "axios";
import { toast } from "sonner";
import { Camera, CircleUser, Loader2, Trash2 } from "lucide-react";
import { Button } from "../ui/button";
import { authHeaders } from "@/lib/auth-headers";

// কত বড় ছবি নেওয়া যায়
const MAX_IMAGE_MB = 2;

/**
 * Profile-এর ছবি: গোল ঘরে বর্তমান ছবি, পাশে "Change photo" আর "Remove"।
 * ছবি বাছলেই upload হয়ে এখানে দেখায়; save হয় "Update Information" চাপলে।
 * imageUrl / setImageUrl: দেখানো ছবি (Profile রাখে); loading / setLoading: upload চলছে কিনা
 */
const ProfileImageUpload = ({
  imageUrl,
  setImageUrl,
  loading,
  setLoading,
  savedImageUrl,
}) => {
  const inputRef = useRef(null);

  const handleFile = async (file) => {
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      toast.error("Please choose an image file (JPG, PNG or WEBP).");
      return;
    }
    if (file.size > MAX_IMAGE_MB * 1024 * 1024) {
      toast.error(`Please choose an image smaller than ${MAX_IMAGE_MB} MB.`);
      return;
    }
    setLoading(true);
    try {
      const data = new FormData();
      data.append("my_file", file);
      const response = await axios.post(
        `${import.meta.env.VITE_API_URL}/api/auth/upload-image`,
        data,
        { headers: authHeaders() },
      );
      const url =
        response?.data?.result?.secure_url || response?.data?.result?.url;
      if (response?.data?.success && url) setImageUrl(url);
      else
        toast.error(
          response?.data?.message ||
            "Could not upload the photo. Please try again.",
        );
    } catch (error) {
      toast.error(
        error?.response?.data?.message ||
          "Could not upload the photo. Please try again.",
      );
    } finally {
      setLoading(false);
      // একই ছবি আবার বাছলেও যেন কাজ করে
      if (inputRef.current) inputRef.current.value = "";
    }
  };

  const unsaved = imageUrl !== (savedImageUrl || "");

  return (
    <div className="flex items-center gap-4">
      <div className="relative size-20 shrink-0 overflow-hidden rounded-full bg-[#00684a]/10">
        {imageUrl ? (
          <img src={imageUrl} alt="" className="size-full object-cover" />
        ) : (
          <CircleUser
            className="size-full p-3 text-[#00684a]"
            strokeWidth={1.5}
          />
        )}
        {loading && (
          <div className="absolute inset-0 grid place-items-center bg-white/70">
            <Loader2 className="size-6 animate-spin text-[#00684a]" />
          </div>
        )}
      </div>
      <div className="min-w-0">
        <p className="text-sm font-medium text-gray-900">Profile photo</p>
        <div className="mt-2 flex flex-wrap gap-2">
          <input
            ref={inputRef}
            type="file"
            accept="image/*"
            className="hidden"
            aria-label="Choose profile photo"
            onChange={(e) => handleFile(e.target.files?.[0])}
          />
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={loading}
            onClick={() => inputRef.current?.click()}
          >
            <Camera className="size-4" />
            {imageUrl ? "Change photo" : "Upload photo"}
          </Button>
          {imageUrl && (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              disabled={loading}
              onClick={() => setImageUrl("")}
              className="text-red-600 hover:bg-red-50 hover:text-red-700"
            >
              <Trash2 className="size-4" />
              Remove
            </Button>
          )}
        </div>
        <p
          className={`mt-1.5 text-xs ${unsaved ? "text-amber-700" : "text-gray-500"}`}
        >
          {unsaved
            ? "Click “Update Information” to save your new photo."
            : `JPG or PNG, up to ${MAX_IMAGE_MB} MB.`}
        </p>
      </div>
    </div>
  );
};

export default ProfileImageUpload;
