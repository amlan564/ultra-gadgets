import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from "@/components/ui/breadcrumb";
import { Button } from "@/components/ui/button";
import QuantityStepper from "@/components/shopping-view/quantity-stepper";
import { Separator } from "@/components/ui/separator";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { formatPrice } from "@/lib/product";
import { getCartTotals } from "@/lib/cart";
import {
  addToCart,
  deleteCartItem,
  fetchCartItems,
  updateCartQuantity,
} from "@/store/shop/cart-slice";
import { ArrowLeft, ShoppingCart, Trash2, X } from "lucide-react";
import { useState } from "react";
import usePageTitle from "@/hooks/use-page-title";
import { toast } from "sonner";
import { useDispatch, useSelector } from "react-redux";
import { Link, useNavigate } from "react-router-dom";

const ShoppingCartPage = () => {
  usePageTitle("Shopping Cart");
  const { cartItems, hasFetched } = useSelector((state) => state.shopCart);
  const { user } = useSelector((state) => state.auth);
  const dispatch = useDispatch();
  const navigate = useNavigate();

  // যে item-এর পরিবর্তন এখনো server-এ যাচ্ছে (ততক্ষণ তার বোতাম বন্ধ থাকে)
  const [pendingIds, setPendingIds] = useState(() => new Set());
  const setPending = (productId, isPending) =>
    setPendingIds((prev) => {
      const next = new Set(prev);
      if (isPending) next.add(productId);
      else next.delete(productId);
      return next;
    });

  const items = cartItems?.items || [];
  const hasItems = items.length > 0;
  // server থেকে cart আসার আগে "খালি" না দেখিয়ে skeleton দেখায়
  const isLoadingCart = !hasFetched;

  const handleUpdateQuantity = (getCartItem, typeofAction) => {
    const productId = getCartItem?.productId;
    if (pendingIds.has(productId)) return;

    // stock cart-এর সাথেই server থেকে আসে
    if (
      typeofAction === "plus" &&
      getCartItem?.quantity + 1 > (getCartItem?.totalStock ?? Infinity)
    ) {
      toast.error(
        `Only ${getCartItem?.quantity} quantity can be added for this product`,
      );
      return;
    }

    setPending(productId, true);
    dispatch(
      updateCartQuantity({
        userId: user?.id,
        productId,
        quantity:
          typeofAction === "plus"
            ? getCartItem?.quantity + 1
            : getCartItem?.quantity - 1,
      }),
    )
      .then((data) => {
        // সফল হলে toast দেখাই না (সংখ্যাটা বদলে যাওয়াই যথেষ্ট); শুধু সমস্যা হলে জানাই
        if (!data?.payload?.success) {
          toast.error(data?.payload?.message || "Could not update the cart");
        }
      })
      .finally(() => setPending(productId, false));
  };

  // মুছে ফেলা item একই পরিমাণে আবার cart-এ ফেরত আনে
  const handleUndoDelete = (removedItem) => {
    dispatch(
      addToCart({
        userId: user?.id,
        productId: removedItem?.productId,
        quantity: removedItem?.quantity || 1,
      }),
    ).then((data) => {
      if (data?.payload?.success) {
        dispatch(fetchCartItems(user?.id));
        toast.success("Item restored to your cart");
      } else {
        toast.error(data?.payload?.message || "Could not restore the item");
      }
    });
  };

  // "Removed" toast-এ Undo বোতাম (কয়েক সেকেন্ড থাকে)
  const showUndoToast = (removedItem) => {
    toast.success("Item removed from cart", {
      duration: 6000,
      action: {
        label: "Undo",
        onClick: () => handleUndoDelete(removedItem),
      },
    });
  };

  const handleCartItemDelete = (getCartItem) => {
    const productId = getCartItem?.productId;
    if (pendingIds.has(productId)) return;
    setPending(productId, true);
    dispatch(deleteCartItem({ userId: user?.id, productId }))
      .then((data) => {
        if (data?.payload?.success) {
          showUndoToast(getCartItem);
        } else {
          toast.error(data?.payload?.message || "Could not remove the item");
        }
      })
      .finally(() => setPending(productId, false));
  };

  // দাম, ছাড়, stock-এর সমস্যা আর মোট জিনিস (একই product ৩টা নিলে ৩ ধরা হয়)
  const {
    infos,
    subtotal: totalAmount,
    totalSaving,
    totalQuantity,
    hasIssues,
  } = getCartTotals(items);

  // দাম: ছাড় থাকলে আগের দাম কাটা দাগে
  const renderUnitPrice = (info) => (
    <div>
      <div className="flex flex-wrap items-baseline gap-x-1.5">
        <span>Tk {formatPrice(info.finalPrice)}</span>
        {info.hasDiscount && (
          <span className="text-xs text-gray-400 line-through">
            Tk {formatPrice(info.price)}
          </span>
        )}
      </div>
      {info.unitSaving > 0 && (
        <p className="mt-0.5 text-xs font-medium text-[#00684a]">
          Save Tk {formatPrice(info.unitSaving)}
        </p>
      )}
    </div>
  );

  // stock-এর সমস্যা (লাল) বা অল্প বাকি (কমলা)
  const renderStockNote = (info) => {
    if (info.issue) {
      return (
        <p className="mt-0.5 text-xs font-medium text-red-600">{info.issue}</p>
      );
    }
    if (info.lowStock) {
      return (
        <p className="mt-0.5 text-xs font-medium text-amber-600">
          Only {info.stock} left in stock
        </p>
      );
    }
    return null;
  };

  const renderStepper = (item, info) => (
    <QuantityStepper
      quantity={item?.quantity}
      onDecrease={() => handleUpdateQuantity(item, "minus")}
      onIncrease={() => handleUpdateQuantity(item, "plus")}
      maxReached={info.maxReached}
      disabled={pendingIds.has(item.productId)}
    />
  );

  const header = (
    <div className="px-4 sm:px-6 xl:px-30 pt-5 lg:pt-6 mb-6">
      {/* breadcrumb আর শিরোনাম: listing page-এর মতো সাধারণ পটভূমিতে */}
      <Breadcrumb>
        <BreadcrumbList className="text-xs sm:text-sm">
          <BreadcrumbItem>
            <BreadcrumbLink asChild>
              <Link to="/shop/home" className="hover:text-[#00684a]">
                Home
              </Link>
            </BreadcrumbLink>
          </BreadcrumbItem>
          <BreadcrumbSeparator />
          <BreadcrumbItem>
            <BreadcrumbPage>Shopping Cart</BreadcrumbPage>
          </BreadcrumbItem>
        </BreadcrumbList>
      </Breadcrumb>
      <h1 className="mt-3 text-xl sm:text-2xl font-bold text-gray-900">
        Shopping Cart
        {hasItems && !isLoadingCart && (
          <span className="ml-2 text-base sm:text-lg font-medium text-gray-500">
            ({totalQuantity} {totalQuantity === 1 ? "item" : "items"})
          </span>
        )}
      </h1>
    </div>
  );

  // cart আসার অপেক্ষায়
  if (isLoadingCart) {
    return (
      <div className="pb-10">
        {header}
        <div className="grid grid-cols-1 lg:grid-cols-3 2xl:grid-cols-4 gap-5 px-4 sm:px-6 xl:px-30">
          <div className="lg:col-span-2 2xl:col-span-3 space-y-4">
            {[0, 1].map((key) => (
              <div key={key} className="flex gap-4">
                <Skeleton className="size-20 shrink-0 rounded-md" />
                <div className="flex-1 space-y-2 py-1">
                  <Skeleton className="h-4 w-3/4" />
                  <Skeleton className="h-4 w-1/3" />
                  <Skeleton className="h-8 w-24" />
                </div>
              </div>
            ))}
          </div>
          <Skeleton className="h-64 rounded-lg" />
        </div>
      </div>
    );
  }

  // খালি cart: Order Summary দেখানোর মানে নেই
  if (!hasItems) {
    return (
      <div className="pb-10">
        {header}
        <div className="flex flex-col items-center text-center px-4 py-12">
          <div className="bg-[#d1ede4] p-4 mb-4 rounded-full">
            <ShoppingCart className="size-8 text-[#00684a]" />
          </div>
          <h2 className="font-bold text-lg mb-2">Your Cart is Empty!</h2>
          <p className="text-sm text-muted-foreground">
            Looks like you haven&apos;t added anything to your cart yet.
          </p>
          <Button
            onClick={() => navigate("/shop/listing")}
            className="mt-6 bg-[#00684a] hover:bg-[#00593f]"
          >
            Start Shopping
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="pb-10">
      {header}
      {/* বড় স্ক্রিনে: বামে তালিকা, ডানে Order Summary; তার নিচে একটার নিচে আরেকটা */}
      <div className="grid grid-cols-1 lg:grid-cols-3 2xl:grid-cols-4 gap-5 px-4 sm:px-6 xl:px-30 lg:items-start">
        <div className="lg:col-span-2 2xl:col-span-3 min-w-0">
          {/* বড় স্ক্রিন: table */}
          {/* হালকা হেডার: সবুজ রঙ শুধু আসল বোতামে থাকে */}
          <div className="hidden lg:block rounded-md overflow-hidden border border-gray-200 bg-white">
            <Table>
              <TableHeader className="[&_tr]:border-0">
                <TableRow className="bg-gray-100 hover:bg-gray-100 [&_th]:text-xs [&_th]:font-semibold [&_th]:uppercase [&_th]:tracking-wide [&_th]:text-gray-600">
                  <TableHead>
                    <span className="sr-only">Remove</span>
                  </TableHead>
                  <TableHead>Product</TableHead>
                  <TableHead>Unit Price</TableHead>
                  <TableHead>Quantity</TableHead>
                  <TableHead>Total</TableHead>
                </TableRow>
              </TableHeader>

              <TableBody>
                {items.map((item, index) => {
                  const info = infos[index];
                  return (
                    <TableRow
                      key={item.productId}
                      className={`border-gray-200 last:border-0 ${
                        info.issue ? "bg-red-50/60 hover:bg-red-50" : ""
                      }`}
                    >
                      <TableCell className="w-10">
                        <button
                          type="button"
                          onClick={() => handleCartItemDelete(item)}
                          disabled={pendingIds.has(item.productId)}
                          aria-label={`Remove ${item.title} from cart`}
                          className="ml-1 grid place-items-center size-7 rounded-md text-gray-600 hover:bg-red-50 hover:text-red-600 transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                        >
                          <X className="size-4" />
                        </button>
                      </TableCell>
                      <TableCell className="whitespace-normal">
                        <div className="flex items-center gap-4">
                          <Link
                            to={info.productUrl}
                            className="shrink-0 rounded-md overflow-hidden"
                          >
                            <img
                              src={item.image}
                              alt={item.title}
                              className="size-16 object-contain mix-blend-multiply"
                            />
                          </Link>
                          <div className="min-w-0 mr-6">
                            <Link
                              to={info.productUrl}
                              className="font-medium line-clamp-2 hover:text-[#00684a] hover:underline"
                            >
                              {item.title}
                            </Link>
                            {renderStockNote(info)}
                          </div>
                        </div>
                      </TableCell>

                      <TableCell>{renderUnitPrice(info)}</TableCell>

                      <TableCell>{renderStepper(item, info)}</TableCell>

                      <TableCell className="font-semibold">
                        Tk {formatPrice(info.lineTotal)}
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </div>

          {/* ছোট স্ক্রিন: প্রতিটা product একটা card (drawer-এর মতো) */}
          <ul className="lg:hidden divide-y divide-gray-200 border-y border-gray-200">
            {items.map((item, index) => {
              const info = infos[index];
              return (
                <li
                  key={item.productId}
                  className={`flex gap-3 py-4 ${
                    info.issue ? "bg-red-50/60 -mx-4 px-4 sm:-mx-6 sm:px-6" : ""
                  }`}
                >
                  <Link
                    to={info.productUrl}
                    className="shrink-0 rounded-md overflow-hidden"
                  >
                    <img
                      src={item.image}
                      alt={item.title}
                      className="size-20 object-contain mix-blend-multiply"
                    />
                  </Link>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-start gap-2">
                      <Link
                        to={info.productUrl}
                        className="flex-1 min-w-0 text-sm font-medium line-clamp-2 hover:text-[#00684a] hover:underline"
                      >
                        {item.title}
                      </Link>
                      <button
                        type="button"
                        onClick={() => handleCartItemDelete(item)}
                        disabled={pendingIds.has(item.productId)}
                        aria-label={`Remove ${item.title} from cart`}
                        className="shrink-0 -mt-1 -mr-1 grid place-items-center size-8 rounded-md text-red-500 hover:bg-red-50 hover:text-red-600 transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                      >
                        <Trash2 className="size-4" />
                      </button>
                    </div>
                    <div className="mt-1 text-sm text-gray-700">
                      {renderUnitPrice(info)}
                    </div>
                    {renderStockNote(info)}
                    <div className="mt-2 flex items-center justify-between gap-2">
                      {renderStepper(item, info)}
                      <span className="text-sm font-semibold whitespace-nowrap">
                        Tk {formatPrice(info.lineTotal)}
                      </span>
                    </div>
                  </div>
                </li>
              );
            })}
          </ul>

          <div className="mt-6">
            {/* হালকা বোতাম, যাতে "Proceed to Checkout" বেশি চোখে পড়ে */}
            <Button
              variant="outline"
              onClick={() => navigate("/shop/listing")}
              className="border-[#00684a] text-[#00684a] hover:bg-[#00684a]/5 hover:text-[#00684a]"
            >
              <ArrowLeft />
              Continue Shopping
            </Button>
          </div>
        </div>

        {/* order summary: বড় স্ক্রিনে scroll করলেও পাশে আটকে থাকে */}
        <div className="lg:col-span-1 2xl:col-span-1 lg:sticky lg:top-[132px] border border-gray-300 shadow-md rounded-lg flex flex-col gap-4 p-4 h-fit bg-white">
          <h2 className="font-bold text-sm">Order Summary</h2>
          <Separator />
          <div className="flex flex-col gap-2">
            <div className="flex items-center justify-between text-sm">
              <p className="text-muted-foreground">Items</p>
              <p>{totalQuantity}</p>
            </div>
            <div className="flex items-center justify-between text-sm">
              <p className="text-muted-foreground">Subtotal</p>
              <p>Tk {formatPrice(totalAmount)}</p>
            </div>
            {totalSaving > 0 && (
              <div className="flex items-center justify-between text-sm font-medium text-[#00684a]">
                <p>You save</p>
                <p>Tk {formatPrice(totalSaving)}</p>
              </div>
            )}
            <div className="flex items-center justify-between text-sm">
              <p className="text-muted-foreground">Shipping</p>
              <p>Calculated at checkout</p>
            </div>
          </div>
          <Separator />
          <div className="flex items-center justify-between text-sm font-bold">
            <p>Total</p>
            <p>Tk {formatPrice(totalAmount)}</p>
          </div>
          {hasIssues && (
            <p className="-mb-1 text-xs font-medium text-red-600">
              Some items are out of stock or exceed the available quantity.
              Please fix them to continue.
            </p>
          )}
          <Button
            onClick={() => navigate("/shop/checkout")}
            className="bg-[#00684a] hover:bg-[#00593f]"
            disabled={hasIssues}
          >
            Proceed to Checkout
          </Button>
        </div>
      </div>
    </div>
  );
};

export default ShoppingCartPage;
