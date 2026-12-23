import { useState } from "react";
import { X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { BD_DISTRICTS } from "@/lib/districts";
import { normalizeBdPhone } from "@/lib/phone";

// ঠিকানার ফর্ম: checkout আর Account-এর Addresses দুই জায়গায় একই ফর্ম, একই নিয়ম

/**
 * initialValues: ফর্মের শুরুর মান; isEditing: রাখা ঠিকানা বদলানো হচ্ছে কিনা
 * onSubmit(values): save করে (Promise); onCancel: ফর্ম বন্ধ
 * অন্য ঠিকানা edit করতে গেলে key বদলে দিন, যাতে ফর্ম নতুন করে শুরু হয়
 */
const AddressForm = ({
  initialValues,
  isEditing = false,
  onSubmit,
  onCancel,
  className = "",
}) => {
  const [values, setValues] = useState(initialValues);
  // ঘর থেকে বের হওয়ার পরেই ভুল দেখায় (লেখার মাঝপথে না); edit-এ পুরনো ভুল সঙ্গে সঙ্গে দেখায়
  const [phoneTouched, setPhoneTouched] = useState(isEditing);
  const [postalTouched, setPostalTouched] = useState(isEditing);
  const [saving, setSaving] = useState(false);

  const phoneIsValid = Boolean(normalizeBdPhone(values.phone));
  // বাংলাদেশের postal code ৪ অঙ্কের (server-ও একই নিয়মে দেখে)
  const postalIsValid = /^\d{4}$/.test(values.postalCode.trim());
  const isValid =
    Object.values(values).every((v) => String(v).trim() !== "") &&
    phoneIsValid &&
    postalIsValid;
  // edit করার সময় সত্যিই কিছু বদলেছে কিনা (না বদলালে Update বোতাম দেখায় না)
  const hasChanges =
    !isEditing ||
    Object.keys(values).some(
      (key) =>
        String(values[key] ?? "").trim() !==
        String(initialValues[key] ?? "").trim(),
    );

  const set = (key) => (e) => setValues({ ...values, [key]: e.target.value });
  const showAllErrors = () => {
    setPhoneTouched(true);
    setPostalTouched(true);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!hasChanges || saving) return;
    if (!isValid) {
      showAllErrors();
      return;
    }
    setSaving(true);
    try {
      await onSubmit(values);
    } finally {
      setSaving(false);
    }
  };

  return (
    // যেকোনো ঘরে Enter চাপলেই save হয়
    <form
      noValidate
      onSubmit={handleSubmit}
      // ঘর ভুল থাকলে Save বন্ধ থাকে, তখন browser Enter-এ কিছুই করে না; তাই এখানে ধরে কোন ঘর ভুল তা দেখায়
      onKeyDown={(e) => {
        if (e.key === "Enter" && e.target.tagName === "INPUT" && !isValid) {
          showAllErrors();
        }
      }}
      className={`border border-gray-200 rounded-xl p-4 ${className}`}
    >
      <div className="flex items-center justify-between mb-4">
        <p className="text-sm font-semibold text-gray-800">
          {isEditing ? "Update Address" : "Add New Address"}
        </p>
        <button
          type="button"
          onClick={onCancel}
          aria-label="Close address form"
          className="text-gray-400 hover:text-gray-600 cursor-pointer"
        >
          <X className="w-4 h-4" />
        </button>
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div className="sm:col-span-2">
          <Label className="text-xs text-gray-500 mb-1 block">
            Recipient Name
          </Label>
          <Input
            value={values.name}
            maxLength={60}
            autoComplete="name"
            onChange={set("name")}
          />
        </div>
        <div className="sm:col-span-2">
          <Label className="text-xs text-gray-500 mb-1 block">Address</Label>
          <Input value={values.address} onChange={set("address")} />
        </div>
        <div>
          <Label className="text-xs text-gray-500 mb-1 block">District</Label>
          {/* তালিকা থেকে বাছাই: বানান ভুলে delivery খরচ ভুল হয় না */}
          <Select
            value={values.city}
            onValueChange={(value) => setValues({ ...values, city: value })}
          >
            <SelectTrigger className="w-full" aria-label="District">
              <SelectValue placeholder="Select district" />
            </SelectTrigger>
            <SelectContent className="max-h-72">
              {BD_DISTRICTS.map((district) => (
                <SelectItem key={district} value={district}>
                  {district}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <div>
          <Label className="text-xs text-gray-500 mb-1 block">
            Postal Code
          </Label>
          <Input
            inputMode="numeric"
            maxLength={4}
            value={values.postalCode}
            onChange={set("postalCode")}
            onBlur={() => setPostalTouched(true)}
            aria-invalid={postalTouched && !postalIsValid}
            className={
              postalTouched && !postalIsValid
                ? "border-red-500 focus-visible:ring-red-200"
                : ""
            }
          />
          {postalTouched && !postalIsValid && (
            <p className="mt-1 text-xs text-red-600">
              Enter a 4-digit postal code (e.g. 1219).
            </p>
          )}
        </div>
        <div className="sm:col-span-2">
          <Label className="text-xs text-gray-500 mb-1 block">Phone</Label>
          <Input
            type="tel"
            inputMode="tel"
            value={values.phone}
            onChange={set("phone")}
            onBlur={() => setPhoneTouched(true)}
            aria-invalid={phoneTouched && !phoneIsValid}
            className={
              phoneTouched && !phoneIsValid
                ? "border-red-500 focus-visible:ring-red-200"
                : ""
            }
          />
          {phoneTouched && !phoneIsValid && (
            <p className="mt-1 text-xs text-red-600">
              Enter a valid Bangladeshi mobile number (e.g. 01712345678).
            </p>
          )}
        </div>
      </div>
      <div className="flex gap-2 mt-4">
        {/* edit-এ কিছু বদলালে তবেই Update দেখায় */}
        {hasChanges && (
          <Button
            type="submit"
            disabled={!isValid || saving}
            className="bg-[#00684a] hover:bg-[#00593f] text-white text-sm"
          >
            {isEditing ? "Update" : "Save Address"}
          </Button>
        )}
        <Button
          type="button"
          variant="outline"
          onClick={onCancel}
          className="text-sm"
        >
          Cancel
        </Button>
      </div>
    </form>
  );
};

export default AddressForm;
