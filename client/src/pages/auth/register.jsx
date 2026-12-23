import AuthNotice from "@/components/auth/auth-notice";
import CommonForm from "@/components/common/form";
import useRetryLock from "@/hooks/use-retry-lock";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import { registerFormControls } from "@/config";
import { MAX_NAME_LENGTH, cleanName, isValidEmail } from "@/lib/account-rules";
import { MIN_PASSWORD_LENGTH } from "@/lib/password";
import { suggestEmail } from "@/lib/email-typo";
import { registerUser } from "@/store/auth-slice";
import { useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import { Link, useLocation } from "react-router-dom";
import { toast } from "sonner";

const initialState = {
  fullName: "",
  email: "",
  password: "",
};

// ঘরগুলো উপর থেকে নিচে (প্রথম ভুল ঘরে cursor পাঠানোর জন্য)
const FIELD_ORDER = ["fullName", "email", "password", "agreePrivacy"];

// প্রতিটা ঘরের ভুল (না থাকলে "")
const validate = (form, agreed) => {
  const name = cleanName(form.fullName);
  const email = form.email.trim();
  return {
    fullName: !name
      ? "Please enter your name."
      : name.length > MAX_NAME_LENGTH
        ? `Name must be ${MAX_NAME_LENGTH} characters or less.`
        : "",
    email: !email
      ? "Please enter your email."
      : !isValidEmail(email)
        ? "Please enter a valid email address."
        : "",
    password:
      form.password.length < MIN_PASSWORD_LENGTH
        ? `Password must be at least ${MIN_PASSWORD_LENGTH} characters.`
        : "",
    agreePrivacy: agreed
      ? ""
      : "Please agree to the Privacy Policy to continue.",
  };
};

const AuthRegister = () => {
  // login page-এর "Create an account" থেকে এলে email আগে থেকে বসানো থাকে
  const { state } = useLocation();
  // কেন account চাওয়া হচ্ছে (যেমন checkout): login পাতা থেকে সাথে আসে
  const reason = typeof state?.reason === "string" ? state.reason : "";
  // এক জায়গা থেকে খুব বেশি account খুললে server কিছুক্ষণ আটকায়
  const { locked, minutesLeft, lock } = useRetryLock();
  const [formData, setFormData] = useState(() => ({
    ...initialState,
    email: typeof state?.email === "string" ? state.email : "",
  }));
  const [agreed, setAgreed] = useState(false);
  // Continue চাপার পরেই ভুল দেখায় (লেখা শুরু করতেই লাল লেখা নয়); ঠিক হলেই সরে যায়
  const [showErrors, setShowErrors] = useState(false);
  // server-এর জানানো ভুল, ঘর অনুযায়ী; সেই ঘর বদলালে সরে যায়
  const [serverErrors, setServerErrors] = useState({});
  // যে email-এ আগেই account আছে (server জানালে); email বদলালে লেখাটা সরে যায়
  const [takenEmail, setTakenEmail] = useState("");
  // email ঘর থেকে বের হলে (বা Continue চাপলে) বানান ভুল খোঁজে; লিখতে থাকার সময় কিছু বলে না
  const [emailChecked, setEmailChecked] = useState(false);
  // বানান ভুল মনে হলে প্রথম Continue থামে; একই email-এ আবার চাপলে সেটাই রাখা হয়
  const [keptEmail, setKeptEmail] = useState("");
  const dispatch = useDispatch();
  // account তৈরি চলার সময় বোতাম বন্ধ আর "Creating account…"
  const { isLoading } = useSelector((state) => state.auth);

  const localErrors = validate(formData, agreed);
  const typedEmail = formData.email.trim().toLowerCase();
  const emailTaken = Boolean(takenEmail) && typedEmail === takenEmail;
  const suggestion = emailChecked ? suggestEmail(formData.email) : "";
  const askedToKeep = Boolean(keptEmail) && keptEmail === typedEmail;

  const focusField = (field) => document.getElementById(field)?.focus();

  // "Did you mean …@gmail.com?" চাপলে ঠিক করা email বসে, cursor পরের ঘরে
  const applySuggestion = () => {
    setServerErrors((prev) => {
      if (!prev.email) return prev;
      const rest = { ...prev };
      delete rest.email;
      return rest;
    });
    setFormData((prev) => ({ ...prev, email: suggestion }));
    setKeptEmail("");
    focusField("password");
  };

  const suggestionHint = suggestion && (
    <span className="text-sm text-gray-700">
      Did you mean{" "}
      <button
        type="button"
        onClick={applySuggestion}
        className="font-semibold text-[#00684a] underline-offset-2 hover:underline"
      >
        {suggestion}
      </button>
      ?
      {askedToKeep && (
        <span className="block text-gray-500">
          If your email is correct as typed, press Continue again.
        </span>
      )}
    </span>
  );

  const errorFor = (field) => {
    if (field === "email" && emailTaken) {
      return (
        <>
          An account with this email already exists.{" "}
          <Link
            to="/auth/login"
            state={{ email: formData.email.trim(), reason }}
            className="font-semibold text-[#00684a] hover:underline"
          >
            Log in instead
          </Link>
        </>
      );
    }
    return (showErrors && localErrors[field]) || serverErrors[field] || "";
  };

  const controls = registerFormControls.map((control) => ({
    ...control,
    error: errorFor(control.name),
    ...(control.name === "email" && suggestionHint
      ? { hint: suggestionHint }
      : {}),
  }));

  const updateForm = (next) => {
    // যে ঘর বদলাল, server-এর পুরোনো ভুল সেখান থেকে সরে যায়
    setServerErrors((prev) => {
      const changed = Object.keys(prev).filter(
        (field) => next[field] !== formData[field],
      );
      if (!changed.length) return prev;
      const rest = { ...prev };
      changed.forEach((field) => delete rest[field]);
      return rest;
    });
    if (next.email !== formData.email) setEmailChecked(false);
    setFormData(next);
  };

  const onSubmit = (e) => {
    e.preventDefault();
    if (locked) return;
    const firstError = FIELD_ORDER.find((field) => localErrors[field]);
    if (firstError) {
      setShowErrors(true);
      focusField(firstError);
      return;
    }
    // ভুল email-এ account খুললে reset link-ও ভুল ঠিকানায় যাবে: একবার থেমে জিজ্ঞেস করে
    setEmailChecked(true);
    if (suggestEmail(formData.email) && !askedToKeep) {
      setKeptEmail(typedEmail);
      focusField("email");
      return;
    }
    dispatch(registerUser({ ...formData, agreePrivacy: agreed })).then(
      (data) => {
        const payload = data?.payload;
        if (payload?.success) {
          // login হয়ে গেছে: CheckAuth আগের পাতায় (যেমন checkout) বা home-এ নিয়ে যায়
          toast.success(payload.message);
        } else if (payload?.status === 429) {
          lock(payload.retryAfter);
        } else if (
          payload?.field === "email" &&
          /exists/i.test(payload.message)
        ) {
          setTakenEmail(typedEmail);
          focusField("email");
        } else if (FIELD_ORDER.includes(payload?.field)) {
          setServerErrors((prev) => ({
            ...prev,
            [payload.field]: payload.message,
          }));
          focusField(payload.field);
        } else {
          toast.error(payload?.message);
        }
      },
    );
  };

  const privacyError = errorFor("agreePrivacy");

  const privacyCheckbox = (
    <div>
      <div className="flex items-start gap-2.5">
        <Checkbox
          id="agreePrivacy"
          checked={agreed}
          onCheckedChange={(value) => {
            setAgreed(value === true);
            setServerErrors((prev) => {
              const rest = { ...prev };
              delete rest.agreePrivacy;
              return rest;
            });
          }}
          aria-invalid={privacyError ? true : undefined}
          aria-describedby={privacyError ? "agreePrivacy-error" : undefined}
          className="mt-0.5 cursor-pointer data-[state=checked]:border-[#00684a] data-[state=checked]:bg-[#00684a]"
        />
        <Label
          htmlFor="agreePrivacy"
          className="inline cursor-pointer text-sm leading-snug font-normal text-gray-700"
        >
          I have read and agree to the{" "}
          {/* নতুন tab-এ খোলে, তাই লেখা form হারায় না */}
          <Link
            to="/shop/policies#privacy"
            target="_blank"
            rel="noopener noreferrer"
            className="font-medium text-[#00684a] hover:underline"
          >
            Privacy Policy
          </Link>
        </Label>
      </div>
      {privacyError && (
        <p
          id="agreePrivacy-error"
          role="alert"
          className="mt-1.5 text-sm text-red-600"
        >
          {privacyError}
        </p>
      )}
    </div>
  );

  return (
    <div className="mx-auto w-full max-w-md space-y-6">
      <div className="mb-6 text-left">
        <h1 className="text-xl sm:text-2xl font-bold text-gray-900">
          Register Account
        </h1>
      </div>
      {locked ? (
        <AuthNotice variant="error">
          Too many attempts. Please try again in {minutesLeft}{" "}
          {minutesLeft === 1 ? "minute" : "minutes"}.
        </AuthNotice>
      ) : (
        reason && <AuthNotice>{reason}</AuthNotice>
      )}
      <div
        onBlurCapture={(e) => {
          if (e.target.name === "email") setEmailChecked(true);
        }}
      >
        <CommonForm
          formControls={controls}
          buttonText={isLoading ? "Creating account…" : "Continue"}
          isBtnDisabled={isLoading || locked}
          formData={formData}
          setFormData={updateForm}
          onSubmit={onSubmit}
          beforeSubmit={privacyCheckbox}
          noValidate
        />
      </div>
      <p className="text-center">
        Already have an account?
        <Link
          to="/auth/login"
          state={reason ? { reason } : undefined}
          className="font-medium ml-2 text-[#00684a] hover:underline"
        >
          Login
        </Link>
      </p>
    </div>
  );
};

export default AuthRegister;
