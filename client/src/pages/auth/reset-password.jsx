import AuthNotice from "@/components/auth/auth-notice";
import CommonForm from "@/components/common/form";
import { Skeleton } from "@/components/ui/skeleton";
import useRetryLock from "@/hooks/use-retry-lock";
import { resetPasswordWithToken } from "@/store/auth-slice";
import axios from "axios";
import { useEffect, useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import { Link, useSearchParams } from "react-router-dom";
import { toast } from "sonner";

const MIN_PASSWORD = 6;

const controls = [
  {
    name: "password",
    label: "New password",
    placeholder: "Enter a new password",
    componentType: "input",
    type: "password",
    autoComplete: "new-password",
  },
];

const BAD_LINK =
  "This reset link is invalid or has expired. Please request a new one.";

// email-এর link থেকে আসে: নতুন password দিলে সাথে সাথে login
const ResetPassword = () => {
  const [params] = useSearchParams();
  const token = params.get("token") || "";
  const tokenLooksRight = /^[a-f0-9]{64}$/i.test(token);
  // "checking" → "ok" অথবা "invalid"
  const [linkState, setLinkState] = useState(
    tokenLooksRight ? "checking" : "invalid",
  );
  const [formData, setFormData] = useState({ password: "" });
  const [showErrors, setShowErrors] = useState(false);
  const [serverError, setServerError] = useState("");
  const { locked, minutesLeft, lock } = useRetryLock();
  const dispatch = useDispatch();
  const { isLoading } = useSelector((state) => state.auth);

  // page খুললেই দেখে নেয় link-টা এখনো চলে কিনা (ঘর পূরণের আগেই জানানো ভালো)
  useEffect(() => {
    if (!tokenLooksRight) return;
    let cancelled = false;
    axios
      .post(`${import.meta.env.VITE_API_URL}/api/auth/reset-password/check`, {
        token,
      })
      .then(({ data }) => {
        if (!cancelled) setLinkState(data?.success ? "ok" : "invalid");
      })
      .catch((error) => {
        if (cancelled) return;
        if (error?.response?.status === 429) {
          lock(error.response.headers?.["retry-after"]);
          setLinkState("ok");
        } else {
          setLinkState("invalid");
        }
      });
    return () => {
      cancelled = true;
    };
  }, [token, tokenLooksRight, lock]);

  useEffect(() => {
    if (linkState !== "ok") return;
    if (!window.matchMedia("(min-width: 1024px)").matches) return;
    document.getElementById("password")?.focus();
  }, [linkState]);

  const localError = !formData.password
    ? "Please enter a new password."
    : formData.password.length < MIN_PASSWORD
      ? `Password must be at least ${MIN_PASSWORD} characters.`
      : "";

  const onSubmit = (e) => {
    e.preventDefault();
    if (locked || isLoading) return;
    if (localError) {
      setShowErrors(true);
      document.getElementById("password")?.focus();
      return;
    }
    dispatch(
      resetPasswordWithToken({ token, password: formData.password }),
    ).then(({ payload }) => {
      if (payload?.success) {
        // login হয়ে গেছে: CheckAuth নিজেই আগের page বা home-এ নিয়ে যায়
        toast.success(payload.message);
      } else if (payload?.status === 429) {
        lock(payload.retryAfter);
      } else if (payload?.field === "password") {
        setServerError(payload.message);
        document.getElementById("password")?.focus();
      } else if (payload?.code === "INVALID_RESET_LINK") {
        setLinkState("invalid");
      } else {
        toast.error(payload?.message || "Something went wrong.");
      }
    });
  };

  return (
    <div className="mx-auto w-full max-w-md space-y-2">
      <div className="mb-6 text-left">
        <h1 className="text-xl sm:text-2xl font-bold text-gray-900">
          Reset Password
        </h1>
      </div>

      {linkState === "checking" && (
        <div className="space-y-3" aria-busy="true">
          <Skeleton className="h-4 w-28" />
          <Skeleton className="h-10 w-full" />
          <Skeleton className="mt-5 h-10 w-full" />
        </div>
      )}

      {linkState === "invalid" && (
        <div className="space-y-5">
          <AuthNotice variant="error">{BAD_LINK}</AuthNotice>
          <Link
            to="/auth/forgot-password"
            className="inline-block text-sm font-semibold text-[#00684a] hover:underline"
          >
            Request a new link
          </Link>
        </div>
      )}

      {linkState === "ok" && (
        <>
          {locked ? (
            <div className="mb-5">
              <AuthNotice variant="error">
                Too many attempts. Please try again in {minutesLeft}{" "}
                {minutesLeft === 1 ? "minute" : "minutes"}.
              </AuthNotice>
            </div>
          ) : (
            <p className="mb-5 text-sm text-gray-600">
              Choose a new password for your account. You'll be logged in right
              after.
            </p>
          )}
          <CommonForm
            formControls={controls.map((control) => ({
              ...control,
              error: (showErrors && localError) || serverError,
            }))}
            buttonText={isLoading ? "Saving…" : "Reset password"}
            isBtnDisabled={isLoading || locked}
            formData={formData}
            setFormData={(next) => {
              setServerError("");
              setFormData(next);
            }}
            onSubmit={onSubmit}
            noValidate
          />
        </>
      )}

      <p className="pt-4 text-center">
        <Link
          to="/auth/login"
          className="font-medium text-[#00684a] hover:underline"
        >
          Back to login
        </Link>
      </p>
    </div>
  );
};

export default ResetPassword;
