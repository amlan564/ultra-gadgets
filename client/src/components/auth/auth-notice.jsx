import { AlertCircle, Info } from "lucide-react";

// login/register-এর heading-এর নিচের ছোট বার্তা:
// info (সবুজ): কেন login চাওয়া হচ্ছে; error (লাল): বারবার ভুলের পরে অপেক্ষা করতে হবে
const AuthNotice = ({ variant = "info", children }) => {
  const isError = variant === "error";
  const Icon = isError ? AlertCircle : Info;
  return (
    <div
      role={isError ? "alert" : "status"}
      className={`flex items-start gap-2.5 rounded-lg border px-3.5 py-3 text-sm ${
        isError
          ? "border-red-200 bg-red-50 text-red-700"
          : "border-[#00684a]/20 bg-[#00684a]/5 text-gray-800"
      }`}
    >
      <Icon
        className={`mt-0.5 size-4 shrink-0 ${isError ? "text-red-600" : "text-[#00684a]"}`}
      />
      <p>{children}</p>
    </div>
  );
};

export default AuthNotice;
