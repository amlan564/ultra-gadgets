import AuthNotice from "@/components/auth/auth-notice";
import CommonForm from "@/components/common/form";
import useRetryLock from "@/hooks/use-retry-lock";
import { loginFormControls } from "@/config";
import { isValidEmail } from "@/lib/account-rules";
import { suggestEmail } from "@/lib/email-typo";
import { loginUser } from "@/store/auth-slice";
import { useEffect, useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import { Link, useLocation } from "react-router-dom";
import { toast } from "sonner";

const initialState = {
  email: "",
  password: "",
};

// ঘরগুলো উপর থেকে নিচে (প্রথম ভুল ঘরে cursor পাঠানোর জন্য)
const FIELD_ORDER = ["email", "password"];

// প্রতিটা ঘরের ভুল (না থাকলে "")
const validate = (form) => {
  const email = form.email.trim();
  return {
    email: !email
      ? "Please enter your email."
      : !isValidEmail(email)
        ? "Please enter a valid email address."
        : "",
    password: form.password ? "" : "Please enter your password.",
  };
};

const AuthLogin = () => {
  // register page-এর "Log in instead" থেকে এলে email আগে থেকে বসানো থাকে
  const { state } = useLocation();
  // কেন login চাওয়া হচ্ছে (checkout, wishlist, মেয়াদ শেষ…): heading-এর নিচে দেখায়
  const reason = typeof state?.reason === "string" ? state.reason : "";
  const [formData, setFormData] = useState(() => ({
    ...initialState,
    email: typeof state?.email === "string" ? state.email : "",
  }));
  // বারবার ভুলের পরে server কিছুক্ষণ আটকায়: তখন লাল বার্তা আর Login বোতাম বন্ধ
  const { locked, minutesLeft, lock } = useRetryLock();
  // Login চাপার পরেই ভুল দেখায় (লেখা শুরু করতেই লাল লেখা নয়); ঠিক হলেই সরে যায়
  const [showErrors, setShowErrors] = useState(false);
  // server-এর জানানো ভুল, ঘর অনুযায়ী; সেই ঘর বদলালে সরে যায়
  const [serverErrors, setServerErrors] = useState({});
  // যে email-এ কোনো account নেই (server জানালে); email বদলালে লেখাটা সরে যায়
  const [unknownEmail, setUnknownEmail] = useState("");
  // email ঘর থেকে বের হলে (বা Login চাপলে) বানান ভুল খোঁজে; লিখতে থাকার সময় কিছু বলে না
  const [emailChecked, setEmailChecked] = useState(false);
  const dispatch = useDispatch();
  // login চলার সময় বোতাম বন্ধ আর "Logging in…" (পুরো page আর সরে যায় না)
  const { isLoading } = useSelector((state) => state.auth);

  const localErrors = validate(formData);
  const typedEmail = formData.email.trim().toLowerCase();
  const noAccount = Boolean(unknownEmail) && typedEmail === unknownEmail;
  const suggestion =
    emailChecked || noAccount ? suggestEmail(formData.email) : "";

  // "Did you mean …@gmail.com?" চাপলে ঠিক করা email বসে, cursor password-এ
  const applySuggestion = () => {
    setServerErrors((prev) => {
      if (!prev.email) return prev;
      const rest = { ...prev };
      delete rest.email;
      return rest;
    });
    setFormData((prev) => ({ ...prev, email: suggestion }));
    focusField("password");
  };

  const suggestionText = suggestion && (
    <>
      Did you mean{" "}
      <button
        type="button"
        onClick={applySuggestion}
        className="font-semibold text-[#00684a] underline-offset-2 hover:underline"
      >
        {suggestion}
      </button>
      ?
    </>
  );

  const errorFor = (field) => {
    if (field === "email" && noAccount) {
      if (suggestion) {
        return <>No account found with this email. {suggestionText}</>;
      }
      return (
        <>
          No account found with this email.{" "}
          <Link
            to="/auth/register"
            state={{ email: formData.email.trim(), reason }}
            className="font-semibold text-[#00684a] hover:underline"
          >
            Create an account
          </Link>
        </>
      );
    }
    return (showErrors && localErrors[field]) || serverErrors[field] || "";
  };

  // password লেখার ডান পাশে (লেখা email পরের page-এ আগে থেকে বসানো থাকে)
  const forgotLink = (
    <Link
      to="/auth/forgot-password"
      state={
        formData.email.trim() ? { email: formData.email.trim() } : undefined
      }
      className="text-sm font-medium text-[#00684a] hover:underline"
    >
      Forgot password?
    </Link>
  );

  const controls = loginFormControls.map((control) => ({
    ...control,
    error: errorFor(control.name),
    labelAction: control.name === "password" ? forgotLink : undefined,
    hint:
      control.name === "email" && suggestionText ? (
        <span className="text-sm text-gray-700">{suggestionText}</span>
      ) : undefined,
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

  const focusField = (field) => document.getElementById(field)?.focus();

  // পাতা খুললেই cursor ঘরে (শুধু বড় screen-এ; phone-এ নিজে থেকে keyboard খোলা বিরক্তিকর)।
  // email আগে থেকে বসানো থাকলে সোজা password-এ
  useEffect(() => {
    if (!window.matchMedia("(min-width: 1024px)").matches) return;
    focusField(state?.email ? "password" : "email");
  }, [state?.email]);

  const onSubmit = (e) => {
    e.preventDefault();
    if (locked) return;
    setEmailChecked(true);
    const firstError = FIELD_ORDER.find((field) => localErrors[field]);
    if (firstError) {
      setShowErrors(true);
      focusField(firstError);
      return;
    }

    dispatch(loginUser(formData)).then((data) => {
      const payload = data?.payload;
      if (payload?.success) {
        toast.success(payload.message);
      } else if (payload?.status === 429) {
        lock(payload.retryAfter);
      } else if (
        payload?.field === "email" &&
        /no account/i.test(payload.message)
      ) {
        setUnknownEmail(typedEmail);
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
    });
  };

  return (
    <div className="mx-auto w-full max-w-md space-y-2">
      <div className="mb-6 text-left">
        <h1 className="text-xl sm:text-2xl font-bold text-gray-900">
          Account Login
        </h1>
      </div>
      {locked ? (
        <div className="mb-5">
          <AuthNotice variant="error">
            Too many login attempts. Please try again in {minutesLeft}{" "}
            {minutesLeft === 1 ? "minute" : "minutes"}.
          </AuthNotice>
        </div>
      ) : (
        reason && (
          <div className="mb-5">
            <AuthNotice>{reason}</AuthNotice>
          </div>
        )
      )}
      <div
        onBlurCapture={(e) => {
          if (e.target.name === "email") setEmailChecked(true);
        }}
      >
        <CommonForm
          formControls={controls}
          buttonText={isLoading ? "Logging in…" : "Login"}
          isBtnDisabled={isLoading || locked}
          formData={formData}
          setFormData={updateForm}
          onSubmit={onSubmit}
          noValidate
        />
      </div>

      <p className="pt-4 text-center">
        Don't have an account?
        <Link
          to="/auth/register"
          state={reason ? { reason } : undefined}
          className="font-medium ml-2 text-[#00684a] hover:underline"
        >
          Register
        </Link>
      </p>
    </div>
  );
};

export default AuthLogin;
