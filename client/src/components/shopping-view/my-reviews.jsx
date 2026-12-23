import { useEffect, useState } from "react";
import axios from "axios";
import { toast } from "sonner";
import { Link } from "react-router-dom";
import { Loader2, MessageSquareText, Pencil, Trash2 } from "lucide-react";
import ConfirmDialog from "../common/confirm-dialog";
import StarRating from "../common/star-rating";
import { Button } from "../ui/button";
import { Skeleton } from "../ui/skeleton";
import ReviewsToWrite from "./reviews-to-write";
import { authHeaders } from "@/lib/auth-headers";
import { formatOrderDate } from "@/lib/order-status";

// server-এর MAX_REVIEW_LENGTH-এর সাথে মেলানো
const MAX_REVIEW_LENGTH = 1000;
const API = `${import.meta.env.VITE_API_URL}/api/shop/review/mine`;

// review বদলালে পাশে "Edited" দেখায় (তৈরির পরে অন্তত এক মিনিট পরে বদলালে)
const wasEdited = (review) =>
  new Date(review.updatedAt) - new Date(review.createdAt) > 60 * 1000;

/**
 * Account-এর "Reviews" অংশ: উপরে যেসব জিনিসের review বাকি, নিচে নিজের দেওয়া সব review।
 * প্রতিটা review এখানেই বদলানো বা মোছা যায়; পণ্যের গড় rating server নতুন করে হিসাব করে
 */
const MyReviews = () => {
  const [reviews, setReviews] = useState(null);
  const [error, setError] = useState(false);
  const [reloadKey, setReloadKey] = useState(0);
  // মুছলে পণ্যটা আবার "review বাকি" তালিকায় ফেরে, তাই সেটাও নতুন করে আনে
  const [toReviewKey, setToReviewKey] = useState(0);
  const [editingId, setEditingId] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    let ignore = false;
    setError(false);
    axios
      .get(API, { headers: authHeaders() })
      .then(({ data }) => {
        if (!ignore) setReviews(data?.data || []);
      })
      .catch(() => {
        if (!ignore) setError(true);
      });
    return () => {
      ignore = true;
    };
  }, [reloadKey]);

  const handleSaved = (updated) => {
    setReviews((list) =>
      list.map((r) => (r._id === updated._id ? { ...r, ...updated } : r)),
    );
    setEditingId(null);
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await axios.delete(`${API}/${deleteTarget._id}`, {
        headers: authHeaders(),
      });
      setReviews((list) => list.filter((r) => r._id !== deleteTarget._id));
      setToReviewKey((k) => k + 1);
      toast.success("Review deleted");
      setDeleteTarget(null);
    } catch (err) {
      toast.error(
        err?.response?.data?.message || "Couldn't delete your review.",
      );
      // অন্য জায়গা থেকে আগেই মোছা হয়ে থাকলে তালিকা ঠিক করে নেয়
      if (err?.response?.status === 404) {
        setDeleteTarget(null);
        setReloadKey((k) => k + 1);
      }
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="flex flex-col gap-5">
      <ReviewsToWrite refreshKey={toReviewKey} />
      <section className="rounded-xl border border-gray-200 bg-white shadow-sm">
        <div className="border-b border-gray-100 px-4 sm:px-6 py-5">
          <h2 className="text-lg font-bold text-gray-900">My Reviews</h2>
          <p className="mt-1 text-sm text-gray-500">
            Reviews you&apos;ve written. You can edit or delete them anytime.
          </p>
        </div>

        <div className="p-4 sm:p-6">
          {error ? (
            <div className="py-10 text-center">
              <p className="text-gray-700">
                We couldn&apos;t load your reviews.
              </p>
              <Button
                variant="outline"
                className="mt-4"
                onClick={() => setReloadKey((k) => k + 1)}
              >
                Try again
              </Button>
            </div>
          ) : !reviews ? (
            <ReviewsSkeleton />
          ) : reviews.length === 0 ? (
            <div className="flex flex-col items-center py-12 text-center">
              <span className="grid size-14 place-items-center rounded-full bg-[#00684a]/10">
                <MessageSquareText className="size-7 text-[#00684a]" />
              </span>
              <p className="mt-4 font-semibold text-gray-900">
                You haven&apos;t written any reviews yet
              </p>
              <p className="mt-1 text-sm text-gray-500">
                Once an order is delivered, you can review the items you
                received.
              </p>
            </div>
          ) : (
            <ul className="flex flex-col gap-4">
              {reviews.map((review) => (
                <ReviewItem
                  key={review._id}
                  review={review}
                  editing={editingId === review._id}
                  onEdit={() => setEditingId(review._id)}
                  onCancelEdit={() => setEditingId(null)}
                  onSaved={handleSaved}
                  onDelete={() => setDeleteTarget(review)}
                />
              ))}
            </ul>
          )}
        </div>
      </section>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onOpenChange={(open) => !open && !deleting && setDeleteTarget(null)}
        title="Delete this review?"
        description="Your review and rating will be removed from the product page. You can write a new one later."
        cancelText="Keep review"
        confirmText="Delete review"
        onConfirm={handleDelete}
        loading={deleting}
        destructive
      />
    </div>
  );
};

const ReviewItem = ({
  review,
  editing,
  onEdit,
  onCancelEdit,
  onSaved,
  onDelete,
}) => {
  const { product } = review;
  const productLink = `/shop/product/${review.productId}`;

  return (
    <li className="rounded-lg border border-gray-200 p-4">
      <div className="flex items-start gap-3">
        {product ? (
          <Link to={productLink} className="shrink-0">
            <img
              src={product.image}
              alt=""
              loading="lazy"
              decoding="async"
              className="size-14 rounded-md bg-white object-contain"
            />
          </Link>
        ) : (
          <span className="size-14 shrink-0 rounded-md bg-gray-100" />
        )}
        <div className="min-w-0 flex-1">
          {product ? (
            <Link
              to={productLink}
              className="text-sm font-medium text-gray-900 line-clamp-2 hover:text-[#00684a]"
            >
              {product.title}
            </Link>
          ) : (
            // পণ্যটা দোকান থেকে সরিয়ে ফেলা হয়েছে
            <p className="text-sm text-gray-500">
              This product is no longer available
            </p>
          )}
          {!editing && (
            <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1">
              <span className="flex items-center gap-0.5">
                <StarRating rating={review.rating} />
              </span>
              <span className="text-xs text-gray-500">
                {formatOrderDate(review.createdAt)}
                {wasEdited(review) && " · Edited"}
              </span>
            </div>
          )}
        </div>
      </div>

      {editing ? (
        <ReviewEditor
          review={review}
          onCancel={onCancelEdit}
          onSaved={onSaved}
        />
      ) : (
        <>
          <p className="mt-3 whitespace-pre-line break-words text-sm text-gray-700">
            {review.reviewMessage}
          </p>
          <div className="mt-3 flex gap-2">
            {/* মুছে ফেলা পণ্যের review বদলে লাভ নেই, শুধু মোছা যায় */}
            {product && (
              <Button variant="outline" size="sm" onClick={onEdit}>
                <Pencil className="size-3.5" /> Edit
              </Button>
            )}
            <Button
              variant="outline"
              size="sm"
              onClick={onDelete}
              className="border-red-200 text-red-600 hover:bg-red-50 hover:text-red-700"
            >
              <Trash2 className="size-3.5" /> Delete
            </Button>
          </div>
        </>
      )}
    </li>
  );
};

const ReviewEditor = ({ review, onCancel, onSaved }) => {
  const [rating, setRating] = useState(review.rating);
  const [message, setMessage] = useState(review.reviewMessage);
  const [saving, setSaving] = useState(false);
  const trimmed = message.trim();
  const unchanged =
    rating === review.rating && trimmed === review.reviewMessage.trim();

  const save = async () => {
    if (!trimmed || !rating || unchanged) return;
    setSaving(true);
    try {
      const { data } = await axios.put(
        `${API}/${review._id}`,
        { rating, reviewMessage: trimmed },
        { headers: authHeaders() },
      );
      onSaved(data.data);
      toast.success("Review updated");
    } catch (err) {
      toast.error(
        err?.response?.data?.message || "Couldn't update your review.",
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="mt-3">
      <p className="text-sm font-medium text-gray-800">Your rating</p>
      <div className="mt-1 flex items-center gap-1 [&_svg]:size-6">
        <StarRating rating={rating} handleChangeRating={setRating} />
      </div>
      <label
        htmlFor={`review-${review._id}`}
        className="mt-3 block text-sm font-medium text-gray-800"
      >
        Your review
      </label>
      <textarea
        id={`review-${review._id}`}
        value={message}
        onChange={(e) => setMessage(e.target.value)}
        maxLength={MAX_REVIEW_LENGTH}
        rows={4}
        className="mt-1 w-full resize-y rounded-md border border-gray-200 px-3 py-2 text-sm outline-none focus:border-[#00684a] focus:ring-2 focus:ring-[#00684a]/15"
      />
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-xs text-gray-500">
          {message.length}/{MAX_REVIEW_LENGTH}
        </span>
        <div className="flex gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={onCancel}
            disabled={saving}
          >
            Cancel
          </Button>
          <Button
            size="sm"
            onClick={save}
            disabled={saving || !trimmed || unchanged}
            className="bg-[#00684a] hover:bg-[#00593f]"
          >
            {saving && <Loader2 className="size-4 animate-spin" />}
            Save changes
          </Button>
        </div>
      </div>
    </div>
  );
};

const ReviewsSkeleton = () => (
  <div className="flex flex-col gap-4" aria-label="Loading reviews">
    {[0, 1].map((i) => (
      <div key={i} className="rounded-lg border border-gray-200 p-4">
        <div className="flex items-center gap-3">
          <Skeleton className="size-14" />
          <div className="flex-1 space-y-2">
            <Skeleton className="h-4 w-2/3" />
            <Skeleton className="h-3 w-1/3" />
          </div>
        </div>
        <Skeleton className="mt-3 h-10 w-full" />
      </div>
    ))}
  </div>
);

export default MyReviews;
