import { Loader2 } from "lucide-react";
import { Button } from "../ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "../ui/dialog";

/**
 * "নিশ্চিত তো?" জিজ্ঞেস করার ছোট dialog (যেমন অর্ডার বাতিল, না-save করা বদল ফেলে যাওয়া)।
 * destructive: নিশ্চিত করার বোতাম লাল; loading: কাজ চলার সময় বোতাম বন্ধ আর ঘুরন্ত চিহ্ন
 */
const ConfirmDialog = ({
  open,
  onOpenChange,
  title,
  description,
  children,
  confirmText = "Confirm",
  cancelText = "Cancel",
  onConfirm,
  loading = false,
  destructive = false,
  // নিশ্চিত করার বোতাম বন্ধ (যেমন কারণ বাছা না হলে)
  confirmDisabled = false,
}) => (
  <Dialog
    open={open}
    // কাজ চলার সময় বাইরে চাপলে বা Esc-এ বন্ধ হয় না
    onOpenChange={(next) => !loading && onOpenChange(next)}
  >
    <DialogContent
      showCloseButton={false}
      className="sm:max-w-md max-h-[90vh] overflow-y-auto"
    >
      <DialogHeader>
        <DialogTitle>{title}</DialogTitle>
        {description && <DialogDescription>{description}</DialogDescription>}
      </DialogHeader>
      {children}
      <DialogFooter>
        <Button
          variant="outline"
          onClick={() => onOpenChange(false)}
          disabled={loading}
        >
          {cancelText}
        </Button>
        <Button
          onClick={onConfirm}
          disabled={loading || confirmDisabled}
          className={
            destructive
              ? "bg-red-600 hover:bg-red-700"
              : "bg-[#00684a] hover:bg-[#00593f]"
          }
        >
          {loading && <Loader2 className="size-4 animate-spin" />}
          {confirmText}
        </Button>
      </DialogFooter>
    </DialogContent>
  </Dialog>
);

export default ConfirmDialog;
