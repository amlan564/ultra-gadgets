import { Minus, Plus } from "lucide-react";

/**
 * − 1 + একসাথে একটা বাক্সে (কোণ অল্প গোল, product page-এর মতো) (cart drawer আর cart page দুই জায়গায় একই রকম)।
 * পরিমাণ 1 হলে − বন্ধ; stock শেষ হলে (maxReached) + বন্ধ।
 * disabled: আগের পরিবর্তন server-এ পৌঁছানো পর্যন্ত দুটোই বন্ধ (পরপর চাপলে সংখ্যা উল্টাপাল্টা হয় না)।
 */
const QuantityStepper = ({
  quantity,
  onDecrease,
  onIncrease,
  maxReached,
  disabled = false,
}) => {
  const buttonClass =
    "grid place-items-center w-8 h-full text-gray-700 transition-colors hover:bg-gray-100 active:bg-gray-200 cursor-pointer disabled:cursor-not-allowed disabled:text-gray-300 disabled:hover:bg-transparent";

  return (
    <div
      className={`inline-flex items-center h-8 rounded-md border border-gray-300 bg-white overflow-hidden transition-opacity ${
        disabled ? "opacity-60" : ""
      }`}
      aria-busy={disabled}
    >
      <button
        type="button"
        onClick={onDecrease}
        disabled={disabled || quantity <= 1}
        aria-label="Decrease quantity"
        className={buttonClass}
      >
        <Minus className="size-3.5" />
      </button>
      <span
        className="min-w-7 text-center text-sm font-medium tabular-nums text-gray-900"
        aria-live="polite"
      >
        {quantity}
      </span>
      <button
        type="button"
        onClick={onIncrease}
        disabled={disabled || maxReached}
        aria-label="Increase quantity"
        title={maxReached ? "No more stock available" : undefined}
        className={buttonClass}
      >
        <Plus className="size-3.5" />
      </button>
    </div>
  );
};

export default QuantityStepper;
