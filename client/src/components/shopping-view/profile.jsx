import { useEffect, useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "../ui/card";
import { Button } from "../ui/button";
import { Input } from "../ui/input";
import { Label } from "../ui/label";
import CommonForm from "../common/form";
import { profileFormControls } from "@/config";
import { useDispatch, useSelector } from "react-redux";
import { updateUserPassword, updateUserProfile } from "@/store/auth-slice";
import { toast } from "sonner";
import { Eye, EyeOff, Loader2 } from "lucide-react";
import ProfileImageUpload from "./image-upload";
import { MIN_PASSWORD_LENGTH } from "@/lib/password";
import { MAX_NAME_LENGTH, cleanName } from "@/lib/account-rules";
import { normalizeBdPhone } from "@/lib/phone";
import ConfirmDialog from "@/components/common/confirm-dialog";
import { deleteUserAccount } from "@/store/auth-slice";
import { useNavigate } from "react-router-dom";

const PHONE_ERROR =
  "Enter a valid Bangladeshi mobile number (e.g. 01712345678).";

const EMPTY_PASSWORDS = {
  oldPassword: "",
  newPassword: "",
  confirmPassword: "",
};

// onDirtyChange: কিছু বদলে save না করা থাকলে true জানায় (Account পাতা অন্য দিকে যাওয়ার আগে সতর্ক করে)
const Profile = ({ onDirtyChange }) => {
  const dispatch = useDispatch();
  const { user } = useSelector((state) => state.auth);
  const [uploadedImageUrl, setUploadedImageUrl] = useState("");
  const [imageLoadingState, setImageLoadingState] = useState(false);
  const [savingProfile, setSavingProfile] = useState(false);
  const [userFormData, setUserFormData] = useState({
    name: user?.fullName || "",
    email: user?.email || "",
    phone: user?.phone || "",
  });
  const [phoneError, setPhoneError] = useState("");
  const [passwordDirty, setPasswordDirty] = useState(false);

  useEffect(() => {
    if (user) {
      setUserFormData({
        name: user.fullName,
        email: user.email,
        phone: user.phone || "",
      });
      setUploadedImageUrl(user.profileImage || "");
      setPhoneError("");
    }
  }, [user]);

  // ফোনের ঘরে লিখলে পুরনো ভুলের লেখা সরে যায়
  const changeFormData = (next) => {
    if (next.phone !== userFormData.phone) setPhoneError("");
    setUserFormData(next);
  };

  // কিছু না বদলালে, বা ছবি upload চলার সময়, "Update Information" চাপা যায় না
  const nameChanged =
    userFormData.name.trim() !== (user?.fullName || "").trim();
  const imageChanged = uploadedImageUrl !== (user?.profileImage || "");
  // "01712-345678" আর "01712345678" একই নম্বর, তাই তুলনা ঠিক করা আকারে
  const phoneInput = userFormData.phone.trim();
  const cleanPhone = phoneInput ? normalizeBdPhone(phoneInput) : "";
  const phoneChanged = (cleanPhone ?? phoneInput) !== (user?.phone || "");
  const profileDirty = nameChanged || imageChanged || phoneChanged;
  // নাম খুব লম্বা হলে ঘরের নিচে জানায় আর save করা যায় না (server-এরও একই সীমা)
  const nameTooLong = cleanName(userFormData.name).length > MAX_NAME_LENGTH;
  const canSaveProfile =
    Boolean(userFormData.name.trim()) &&
    !nameTooLong &&
    profileDirty &&
    !imageLoadingState &&
    !savingProfile;

  const dirty = profileDirty || passwordDirty;
  useEffect(() => {
    onDirtyChange?.(dirty);
  }, [dirty, onDirtyChange]);
  // পাতা থেকে চলে গেলে আর "বদল আছে" নয়
  useEffect(() => () => onDirtyChange?.(false), [onDirtyChange]);

  const handleProfileUpdate = (e) => {
    e.preventDefault();
    if (!canSaveProfile) return;
    if (cleanPhone === null) {
      setPhoneError(PHONE_ERROR);
      return;
    }
    setSavingProfile(true);
    dispatch(
      updateUserProfile({
        userId: user?.id,
        formData: {
          fullName: cleanName(userFormData.name),
          profileImage: uploadedImageUrl,
          phone: cleanPhone,
        },
      }),
    )
      .then((data) => {
        if (data.payload?.success) {
          toast.success("Profile updated successfully");
        } else if (data.payload?.field === "phone") {
          setPhoneError(PHONE_ERROR);
        } else {
          toast.error(data.payload?.message || "Failed to update profile");
        }
      })
      .finally(() => setSavingProfile(false));
  };

  return (
    <div className="flex flex-col gap-6">
      <Card className="shadow-sm border border-gray-200">
        <CardHeader>
          <CardTitle className="font-bold">Account Information</CardTitle>
        </CardHeader>
        <CardContent className="space-y-5">
          <ProfileImageUpload
            imageUrl={uploadedImageUrl}
            setImageUrl={setUploadedImageUrl}
            loading={imageLoadingState}
            setLoading={setImageLoadingState}
            savedImageUrl={user?.profileImage}
          />
          <CommonForm
            formControls={[
              ...profileFormControls.map((control) => ({
                ...control,
                readOnly: control.name === "email",
                error:
                  control.name === "name" && nameTooLong
                    ? `Name must be ${MAX_NAME_LENGTH} characters or less.`
                    : control.error,
              })),
              {
                label: "Mobile number",
                name: "phone",
                componentType: "input",
                type: "tel",
                placeholder: "01XXXXXXXXX",
                hint: "We'll fill this in for you when you add a new delivery address.",
                error: phoneError,
              },
            ]}
            formData={userFormData}
            setFormData={changeFormData}
            buttonText={savingProfile ? "Saving…" : "Update Information"}
            onSubmit={handleProfileUpdate}
            isBtnDisabled={!canSaveProfile}
          />
        </CardContent>
      </Card>
      <PasswordCard onDirtyChange={setPasswordDirty} />
      <DeleteAccountCard />
    </div>
  );
};

const DeleteAccountCard = () => {
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const handleDelete = () => {
    if (deleting) return;
    setDeleting(true);
    dispatch(deleteUserAccount())
      .unwrap()
      .then(() => {
        toast.success("Your account has been deleted");
        setConfirmOpen(false);
        navigate("/shop/home");
      })
      .catch((error) => {
        toast.error(
          error?.message || "Could not delete your account. Please try again.",
        );
      })
      .finally(() => setDeleting(false));
  };

  return (
    <>
      <Card className="border border-red-200 shadow-sm">
        <CardHeader>
          <CardTitle className="font-bold text-red-600">Delete Account</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <p className="text-sm text-gray-600">
            Permanently delete your profile and personal account data. Order
            records will be kept without your personal information.
          </p>
          <Button
            type="button"
            variant="outline"
            onClick={() => setConfirmOpen(true)}
            className="border-red-300 text-red-600 hover:bg-red-50 hover:text-red-700"
          >
            Delete my account
          </Button>
        </CardContent>
      </Card>
      <ConfirmDialog
        open={confirmOpen}
        onOpenChange={(open) => !deleting && setConfirmOpen(open)}
        title="Delete your account?"
        description="This action cannot be undone. Your cart, addresses, wishlist, reviews and account information will be removed."
        cancelText="Keep account"
        confirmText={deleting ? "Deleting…" : "Delete account"}
        onConfirm={handleDelete}
        loading={deleting}
        destructive
      />
    </>
  );
};

// password বদলানো: লেখা দেখা/লুকানো, নিয়ম আগে থেকে জানানো, ভুল ঠিক সেই ঘরের নিচে
const PasswordCard = ({ onDirtyChange }) => {
  const dispatch = useDispatch();
  const { user } = useSelector((state) => state.auth);
  const [values, setValues] = useState(EMPTY_PASSWORDS);
  // কোন ঘর থেকে একবার বের হয়েছে (তার আগে ভুল দেখায় না)
  const [touched, setTouched] = useState({});
  // server-এর জানানো ভুল (যেমন বর্তমান password ভুল), ঘর অনুযায়ী
  const [serverErrors, setServerErrors] = useState({});
  const [saving, setSaving] = useState(false);

  const localErrors = {
    newPassword:
      values.newPassword && values.newPassword.length < MIN_PASSWORD_LENGTH
        ? `Use at least ${MIN_PASSWORD_LENGTH} characters.`
        : values.newPassword && values.newPassword === values.oldPassword
          ? "New password must be different from your current password."
          : "",
    confirmPassword:
      values.confirmPassword && values.confirmPassword !== values.newPassword
        ? "Passwords do not match."
        : "",
  };
  const errorFor = (name) =>
    serverErrors[name] || (touched[name] ? localErrors[name] : "");
  const allFilled = Object.values(values).every(Boolean);
  const anyFilled = Object.values(values).some(Boolean);
  useEffect(() => {
    onDirtyChange(anyFilled);
  }, [anyFilled, onDirtyChange]);
  const canSubmit =
    allFilled &&
    !localErrors.newPassword &&
    !localErrors.confirmPassword &&
    !saving;

  const change = (name) => (e) => {
    setValues({ ...values, [name]: e.target.value });
    // লেখা বদলালে server-এর পুরনো ভুল সরে যায়
    if (serverErrors[name]) setServerErrors({ ...serverErrors, [name]: "" });
  };
  const blur = (name) => () => setTouched({ ...touched, [name]: true });

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!canSubmit) {
      setTouched({
        oldPassword: true,
        newPassword: true,
        confirmPassword: true,
      });
      return;
    }
    setSaving(true);
    dispatch(updateUserPassword({ userId: user?.id, formData: values }))
      .then((data) => {
        const payload = data?.payload;
        if (payload?.success) {
          toast.success("Password updated successfully");
          setValues(EMPTY_PASSWORDS);
          setTouched({});
          setServerErrors({});
        } else if (payload?.field) {
          setServerErrors({ [payload.field]: payload.message });
        } else {
          toast.error(payload?.message || "Could not update your password");
        }
      })
      .finally(() => setSaving(false));
  };

  return (
    <Card className="shadow-sm border border-gray-200">
      <CardHeader>
        <CardTitle className="font-bold">Password</CardTitle>
      </CardHeader>
      <CardContent>
        <form noValidate onSubmit={handleSubmit} className="space-y-4">
          <PasswordField
            id="oldPassword"
            label="Current password"
            autoComplete="current-password"
            value={values.oldPassword}
            onChange={change("oldPassword")}
            onBlur={blur("oldPassword")}
            error={errorFor("oldPassword")}
          />
          <PasswordField
            id="newPassword"
            label="New password"
            autoComplete="new-password"
            value={values.newPassword}
            onChange={change("newPassword")}
            onBlur={blur("newPassword")}
            error={errorFor("newPassword")}
            hint={`At least ${MIN_PASSWORD_LENGTH} characters.`}
          />
          <PasswordField
            id="confirmPassword"
            label="Confirm new password"
            autoComplete="new-password"
            value={values.confirmPassword}
            onChange={change("confirmPassword")}
            onBlur={blur("confirmPassword")}
            error={errorFor("confirmPassword")}
          />
          <Button
            type="submit"
            disabled={!canSubmit}
            className="w-full bg-[#00684a] hover:bg-[#00593f]"
          >
            {saving && <Loader2 className="size-4 animate-spin" />}
            Update Password
          </Button>
        </form>
      </CardContent>
    </Card>
  );
};

// চোখের বোতামসহ password-এর ঘর
const PasswordField = ({ id, label, error, hint, ...inputProps }) => {
  const [visible, setVisible] = useState(false);
  return (
    <div>
      <Label htmlFor={id} className="mb-1.5 block">
        {label}
      </Label>
      <div className="relative">
        <Input
          id={id}
          type={visible ? "text" : "password"}
          aria-invalid={Boolean(error)}
          aria-describedby={error || hint ? `${id}-help` : undefined}
          className={`pr-10 ${
            error ? "border-red-500 focus-visible:ring-red-200" : ""
          }`}
          {...inputProps}
        />
        <button
          type="button"
          onClick={() => setVisible((v) => !v)}
          aria-label={visible ? "Hide password" : "Show password"}
          className="absolute inset-y-0 right-0 grid w-10 place-items-center text-gray-400 hover:text-gray-600 cursor-pointer"
        >
          {visible ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
        </button>
      </div>
      {(error || hint) && (
        <p
          id={`${id}-help`}
          className={`mt-1 text-xs ${error ? "text-red-600" : "text-gray-500"}`}
        >
          {error || hint}
        </p>
      )}
    </div>
  );
};

export default Profile;
