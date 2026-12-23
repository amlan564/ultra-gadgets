import AuthNotice from "@/components/auth/auth-notice";
import CommonForm from "@/components/common/form";
import useRetryLock from "@/hooks/use-retry-lock";
import { isValidEmail } from "@/lib/account-rules";
import axios from "axios";
import { useEffect, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { toast } from "sonner";

const controls = [
  {
    name: "email",
    label: "Email",
    placeholder: "Enter your email",
    componentType: "input",
    type: "email",
    autoComplete: "email",
  },
];

// আবার পাঠানোর আগে কত সেকেন্ড অপেক্ষা
const RESEND_SECONDS = 60;

const validateEmail = (value) => {
  const email = value.trim();
  if (!email) return "Please enter your email.";
  if (!isValidEmail(email)) return "Please enter a valid email address.";
  return "";
};

// password ভুলে গেলে: email দিলে reset link যায় (account আছে কিনা বলা হয় না)
const ForgotPassword = () => {
  const { state } = useLocation();
  const [formData, setFormData] = useState(() => ({
    email: typeof state?.email === "string" ? state.email : "",
  }));
  const [showErrors, setShowErrors] = useState(false);
  const [serverError, setServerError] = useState("");
  const [sending, setSending] = useState(false);
  // link পাঠানো হয়ে গেলে কোন email-এ গেছে
  const [sentTo, setSentTo] = useState("");
  const [resendIn, setResendIn] = useState(0);
  const { locked, minutesLeft, lock } = useRetryLock();

  useEffect(() => {
    if (resendIn <= 0) return;
    const timer = setTimeout(() => setResendIn((s) => s - 1), 1000);
    return () => clearTimeout(timer);
  }, [resendIn]);

  useEffect(() => {
    if (!window.matchMedia("(min-width: 1024px)").matches) return;
    document.getElementById("email")?.focus();
  }, []);

  const localError = validateEmail(formData.email);

  const send = async (email) => {
    setSending(true);
    try {
      await axios.post(
        `${import.meta.env.VITE_API_URL}/api/auth/forgot-password`,
        { email },
      );
      setSentTo(email);
      setResendIn(RESEND_SECONDS);
    } catch (error) {
      const data = error?.response?.data;
      if (error?.response?.status === 429) {
        lock(error.response.headers?.["retry-after"]);
      } else if (data?.field === "email") {
        setServerError(data.message);
        document.getElementById("email")?.focus();
      } else {
        toast.error(data?.message || "Something went wrong. Please try again.");
      }
    } finally {
      setSending(false);
    }
  };

  const onSubmit = (e) => {
    e.preventDefault();
    if (locked || sending) return;
    if (localError) {
      setShowErrors(true);
      document.getElementById("email")?.focus();
      return;
    }
    send(formData.email.trim());
  };

  const updateForm = (next) => {
    setServerError("");
    setFormData(next);
  };

  const lockNotice = locked && (
    <div className="mb-5">
      <AuthNotice variant="error">
        Too many requests. Please try again in {minutesLeft}{" "}
        {minutesLeft === 1 ? "minute" : "minutes"}.
      </AuthNotice>
    </div>
  );

  return (
    <div className="mx-auto w-full max-w-md space-y-2">
      <div className="mb-6 text-left">
        <h1 className="text-xl sm:text-2xl font-bold text-gray-900">
          Forgot Password
        </h1>
      </div>

      {sentTo ? (
        <div className="space-y-5">
          {lockNotice}
          <AuthNotice>
            If an account exists for <strong>{sentTo}</strong>, we've sent a
            password reset link. It expires in 30 minutes. Check your spam
            folder too.
          </AuthNotice>
          <div className="flex flex-wrap items-center justify-between gap-3 text-sm">
            <button
              type="button"
              disabled={resendIn > 0 || sending || locked}
              onClick={() => send(sentTo)}
              className="font-semibold text-[#00684a] hover:underline disabled:cursor-not-allowed disabled:text-gray-400 disabled:no-underline"
            >
              {sending
                ? "Sending…"
                : resendIn > 0
                  ? `Resend link in ${resendIn}s`
                  : "Resend link"}
            </button>
            <button
              type="button"
              onClick={() => {
                setSentTo("");
                setResendIn(0);
              }}
              className="text-gray-600 hover:text-gray-900 hover:underline"
            >
              Use a different email
            </button>
          </div>
        </div>
      ) : (
        <>
          {lockNotice || (
            <p className="mb-5 text-sm text-gray-600">
              Enter the email you used to register and we'll send you a link to
              reset your password.
            </p>
          )}
          <CommonForm
            formControls={controls.map((control) => ({
              ...control,
              error: (showErrors && localError) || serverError,
            }))}
            buttonText={sending ? "Sending…" : "Send reset link"}
            isBtnDisabled={sending || locked}
            formData={formData}
            setFormData={updateForm}
            onSubmit={onSubmit}
            noValidate
          />
        </>
      )}

      <p className="pt-4 text-center">
        Remembered it?
        <Link
          to="/auth/login"
          state={
            formData.email.trim() ? { email: formData.email.trim() } : undefined
          }
          className="font-medium ml-2 text-[#00684a] hover:underline"
        >
          Back to login
        </Link>
      </p>
    </div>
  );
};

export default ForgotPassword;
