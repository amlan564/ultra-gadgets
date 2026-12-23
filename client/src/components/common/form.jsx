import { useState } from "react";
import { Eye, EyeOff } from "lucide-react";
import { Button } from "../ui/button";
import { Input } from "../ui/input";
import { Label } from "../ui/label";
import { Textarea } from "../ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "../ui/select";

const CommonForm = ({
  formControls,
  formData,
  setFormData,
  onSubmit,
  buttonText,
  isBtnDisabled,
  // বোতামের ঠিক উপরে বাড়তি কিছু (যেমন register-এর Privacy Policy checkbox)
  beforeSubmit,
  // true: browser-এর নিজস্ব ধূসর বুদবুদ বন্ধ, page নিজেই ঘরের নিচে ভুল দেখায়
  noValidate = false,
}) => {
  // কোন password ঘরগুলো এখন খোলা (চোখের বোতাম চাপলে লেখা দেখা যায়)
  const [shownPasswords, setShownPasswords] = useState(() => new Set());
  const togglePassword = (name) =>
    setShownPasswords((prev) => {
      const next = new Set(prev);
      if (next.has(name)) next.delete(name);
      else next.add(name);
      return next;
    });

  const renderInputsByComponentType = (getControlItem) => {
    let element = null;

    const value = formData[getControlItem.name] || "";

    const types = {
      INPUT: "input",
      SELECT: "select",
      TEXTAREA: "textarea",
    };

    switch (getControlItem.componentType) {
      case types.INPUT: {
        // suggestions থাকলে লেখার সময় নিচে তালিকা দেখায় (যেমন আগে ব্যবহার করা brand)
        const suggestionListId = getControlItem.suggestions?.length
          ? `${getControlItem.name}-suggestions`
          : undefined;
        const isPassword = getControlItem.type === "password";
        const passwordShown = shownPasswords.has(getControlItem.name);
        const isEmail = getControlItem.type === "email";
        element = (
          <div className={isPassword ? "relative" : undefined}>
            <Input
              id={getControlItem.name}
              name={getControlItem.name}
              placeholder={getControlItem.placeholder}
              type={isPassword && passwordShown ? "text" : getControlItem.type}
              className={isPassword ? "pr-10" : undefined}
              // ভুল থাকলে ঘরের দাগ লাল হয়
              aria-invalid={getControlItem.error ? true : undefined}
              // browser-এর autofill: নাম/email বসানো, password মনে রাখা ও নতুন password সাজেস্ট করা
              autoCapitalize={isEmail || isPassword ? "none" : undefined}
              spellCheck={isEmail || isPassword ? false : undefined}
              value={value}
              onChange={(e) =>
                setFormData({
                  ...formData,
                  [getControlItem.name]: e.target.value,
                })
              }
              readOnly={getControlItem.readOnly}
              disabled={getControlItem.readOnly}
              list={suggestionListId}
              autoComplete={
                suggestionListId ? "off" : getControlItem.autoComplete
              }
            />
            {isPassword && (
              <button
                type="button"
                onClick={() => togglePassword(getControlItem.name)}
                aria-label={passwordShown ? "Hide password" : "Show password"}
                aria-pressed={passwordShown}
                className="absolute inset-y-0 right-0 grid w-10 place-items-center text-gray-400 hover:text-gray-600 cursor-pointer"
              >
                {passwordShown ? (
                  <EyeOff className="size-4" />
                ) : (
                  <Eye className="size-4" />
                )}
              </button>
            )}
            {suggestionListId && (
              <datalist id={suggestionListId}>
                {getControlItem.suggestions.map((item) => (
                  <option key={item} value={item} />
                ))}
              </datalist>
            )}
          </div>
        );

        break;
      }

      case types.SELECT:
        element = (
          <Select
            onValueChange={(value) =>
              setFormData({
                ...formData,
                [getControlItem.name]: value,
              })
            }
            value={value}
          >
            <SelectTrigger className="w-full">
              <SelectValue placeholder={getControlItem.placeholder} />
            </SelectTrigger>
            <SelectContent className="bg-white">
              {getControlItem.options && getControlItem.options.length > 0
                ? getControlItem.options.map((optionItem) => (
                    <SelectItem key={optionItem.id} value={optionItem.label}>
                      {optionItem.label}
                    </SelectItem>
                  ))
                : null}
            </SelectContent>
          </Select>
        );

        break;

      case types.TEXTAREA:
        element = (
          <Textarea
            name={getControlItem.name}
            placeholder={getControlItem.placeholder}
            id={getControlItem.name}
            value={value}
            onChange={(e) =>
              setFormData({
                ...formData,
                [getControlItem.name]: e.target.value,
              })
            }
          />
        );

        break;

      default:
        element = (
          <Input
            id={getControlItem.name}
            name={getControlItem.name}
            placeholder={getControlItem.placeholder}
            type="text"
            value={value}
            onChange={(e) =>
              setFormData({
                ...formData,
                [getControlItem.name]: e.target.value,
              })
            }
          />
        );

        break;
    }

    return element;
  };

  return (
    <form onSubmit={onSubmit} noValidate={noValidate}>
      <div className="flex flex-col gap-4">
        {formControls.map((controlItem, index) => (
          <div key={controlItem.name} className="grid w-full gap-1.5">
            {/* section বদলালে উপরে ছোট শিরোনাম (যেমন product form-এর "Price & stock") */}
            {controlItem.section &&
              controlItem.section !== formControls[index - 1]?.section && (
                <h3
                  className={`text-sm font-semibold text-gray-900 border-b border-gray-200 pb-1.5 mb-1 ${
                    index > 0 ? "mt-4" : ""
                  }`}
                >
                  {controlItem.section}
                </h3>
              )}
            {/* label-এর ডান পাশে ছোট link রাখা যায় (যেমন "Forgot password?") */}
            <div className="mb-1 flex items-center justify-between gap-3">
              <Label htmlFor={controlItem.name}>{controlItem.label}</Label>
              {controlItem.labelAction}
            </div>
            {renderInputsByComponentType(controlItem)}
            {/* ঘরের নিচে লাল সতর্কবার্তা (যেমন ভুল sale price) */}
            {controlItem.error ? (
              <p role="alert" className="text-sm text-red-600">
                {controlItem.error}
              </p>
            ) : (
              // ঘরের নিচে ছোট নির্দেশনা (যেমন password কত অক্ষরের হতে হবে)
              controlItem.hint && (
                <p className="text-xs text-gray-500">{controlItem.hint}</p>
              )
            )}
          </div>
        ))}
      </div>
      {beforeSubmit && <div className="mt-5">{beforeSubmit}</div>}
      <Button
        disabled={isBtnDisabled}
        type="submit"
        className="mt-6 w-full bg-[#00684a] hover:bg-[#00593f] text-white cursor-pointer"
      >
        {buttonText || "Submit"}
      </Button>
    </form>
  );
};

export default CommonForm;
