import { useState } from "react";
import axios from "axios";
import { toast } from "sonner";
import ConfirmDialog from "../common/confirm-dialog";
import { authHeaders } from "@/lib/auth-headers";
import { formatPrice } from "@/lib/product";
import { CANCEL_REASONS, MAX_CANCEL_NOTE_LENGTH } from "@/lib/cancel-reasons";

/**
 * অর্ডার বাতিলের dialog: কারণ বাছাই (না বাছলে বাতিল করা যায় না), "Other" হলে নিজের লেখা।
 * অর্ডারের পাতা আর My Orders দুই জায়গায় একই।
 * order: বাতিল করার অর্ডার (না থাকলে বন্ধ); onCancelled(নতুন অর্ডার): সফল হলে;
 * onFailed(): বাতিল না হলে (যেমন এর মধ্যে Shipped হয়ে গেছে), যাতে পাতা নতুন অবস্থা আনে
 */
const CancelOrderDialog = ({ order, onClose, onCancelled, onFailed }) => {
  const [reason, setReason] = useState("");
  const [note, setNote] = useState("");
  const [cancelling, setCancelling] = useState(false);
  const isCardPaid =
    order?.paymentMethod === "Stripe" && order?.paymentStatus === "Paid";

  const close = () => {
    setReason("");
    setNote("");
    onClose();
  };

  const handleCancel = async () => {
    if (!reason || !order) return;
    setCancelling(true);
    try {
      const { data } = await axios.post(
        `${import.meta.env.VITE_API_URL}/api/shop/order/cancel/${order._id}`,
        { reason, note: reason === "Other" ? note : "" },
        { headers: authHeaders() },
      );
      toast.success(
        data.data?.paymentStatus === "Refunded"
          ? "Order cancelled. Your refund is on its way."
          : "Your order has been cancelled.",
      );
      close();
      onCancelled?.(data.data);
    } catch (error) {
      toast.error(
        error?.response?.data?.message ||
          "Could not cancel the order. Please try again.",
      );
      close();
      onFailed?.();
    } finally {
      setCancelling(false);
    }
  };

  return (
    <ConfirmDialog
      open={Boolean(order)}
      onOpenChange={(open) => !open && close()}
      title="Cancel this order?"
      description={
        isCardPaid
          ? `Tk ${formatPrice(order?.totalAmount)} will be refunded to your card. It can take 5–10 business days to show on your statement.`
          : "Your order will be cancelled and won't be delivered."
      }
      cancelText="Keep order"
      confirmText={cancelling ? "Cancelling…" : "Yes, cancel order"}
      onConfirm={handleCancel}
      loading={cancelling}
      confirmDisabled={!reason}
      destructive
    >
      <fieldset disabled={cancelling}>
        <legend className="mb-2 text-sm font-medium text-gray-900">
          Why are you cancelling?
        </legend>
        <div className="flex flex-col gap-1">
          {CANCEL_REASONS.map((item) => (
            <label
              key={item}
              className={`flex items-center gap-2.5 rounded-md border px-3 py-2 text-sm cursor-pointer transition-colors ${
                reason === item
                  ? "border-[#00684a] bg-[#00684a]/[0.05] text-gray-900"
                  : "border-gray-200 text-gray-700 hover:bg-gray-50"
              }`}
            >
              <input
                type="radio"
                name="cancel-reason"
                value={item}
                checked={reason === item}
                onChange={() => setReason(item)}
                className="accent-[#00684a]"
              />
              {item}
            </label>
          ))}
        </div>
        {reason === "Other" && (
          <div className="mt-3">
            <textarea
              value={note}
              onChange={(e) =>
                setNote(e.target.value.slice(0, MAX_CANCEL_NOTE_LENGTH))
              }
              rows={3}
              placeholder="Tell us a little more (optional)"
              aria-label="Reason details"
              className="w-full resize-none rounded-md border border-gray-200 px-3 py-2 text-sm outline-none focus:border-[#00684a] focus:ring-2 focus:ring-[#00684a]/15"
            />
            <p className="text-right text-xs text-gray-400">
              {note.length}/{MAX_CANCEL_NOTE_LENGTH}
            </p>
          </div>
        )}
      </fieldset>
    </ConfirmDialog>
  );
};

export default CancelOrderDialog;
