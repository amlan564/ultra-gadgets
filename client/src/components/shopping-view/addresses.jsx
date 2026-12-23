import { useEffect, useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import { toast } from "sonner";
import { MapPin, Pencil, Phone, Plus, Trash2 } from "lucide-react";
import { Button } from "../ui/button";
import { Skeleton } from "../ui/skeleton";
import AddressForm from "./address-form";
import {
  EMPTY_ADDRESS,
  newAddressValues,
  MAX_ADDRESSES,
  toAddressFormValues,
} from "@/lib/address";
import {
  addAddress,
  deleteAddress,
  fetchAllAddress,
  updateAddress,
} from "@/store/shop/address-slice";

// Account-এর Addresses: রাখা ঠিকানা দেখা, যোগ করা, বদলানো, মোছা আর default করা
// (checkout-এর একই ফর্ম আর একই server; এখানে বদলালে checkout-এও সঙ্গে সঙ্গে দেখায়)
const ShoppingAddresses = () => {
  const dispatch = useDispatch();
  const { user } = useSelector((state) => state.auth);
  const { addressList } = useSelector((state) => state.shopAddress);
  const [loaded, setLoaded] = useState(false);
  // খোলা ফর্ম: null = বন্ধ, "new" = নতুন ঠিকানা, নইলে যে ঠিকানা বদলানো হচ্ছে তার id
  const [editing, setEditing] = useState(null);
  const [formInitial, setFormInitial] = useState(EMPTY_ADDRESS);
  const [confirmDeleteId, setConfirmDeleteId] = useState(null);

  useEffect(() => {
    if (!user?.id) return;
    dispatch(fetchAllAddress(user.id)).finally(() => setLoaded(true));
  }, [dispatch, user?.id]);

  const list = addressList || [];
  const atLimit = list.length >= MAX_ADDRESSES;
  const refresh = () => dispatch(fetchAllAddress(user?.id));

  const openNew = () => {
    setFormInitial(newAddressValues(user));
    setEditing("new");
  };

  const openEdit = (addr) => {
    setConfirmDeleteId(null);
    setFormInitial(toAddressFormValues(addr, user?.fullName || ""));
    setEditing(addr._id);
  };

  const handleSave = async (values) => {
    const isNew = editing === "new";
    const { payload } = await dispatch(
      isNew
        ? addAddress({ ...values, userId: user?.id })
        : updateAddress({
            userId: user?.id,
            addressId: editing,
            formData: values,
          }),
    );
    if (payload?.success) {
      await refresh();
      setEditing(null);
      toast.success(isNew ? "Address added" : "Address updated");
    } else {
      toast.error(payload?.message || "Could not save the address");
    }
  };

  const handleDelete = async (addr) => {
    const { payload } = await dispatch(
      deleteAddress({ userId: user?.id, addressId: addr._id }),
    );
    setConfirmDeleteId(null);
    if (payload?.success) {
      if (editing === addr._id) setEditing(null);
      await refresh();
      toast.success("Address deleted");
    } else {
      toast.error(payload?.message || "Could not delete the address");
    }
  };

  const handleSetDefault = async (addr) => {
    const { payload } = await dispatch(
      updateAddress({
        userId: user?.id,
        addressId: addr._id,
        formData: { isDefault: true },
      }),
    );
    if (payload?.success) {
      await refresh();
      toast.success("Default address updated");
    } else {
      toast.error(payload?.message || "Could not update the address");
    }
  };

  // default ঠিকানা সবার আগে
  const sorted = [...list].sort(
    (a, b) => Number(Boolean(b.isDefault)) - Number(Boolean(a.isDefault)),
  );

  return (
    <section className="rounded-xl border border-gray-200 bg-white shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-gray-100 px-4 sm:px-6 py-5">
        <div>
          <h2 className="text-lg font-bold text-gray-900">Addresses</h2>
          <p className="mt-0.5 text-sm text-gray-500">
            Your default address is selected automatically at checkout.
          </p>
        </div>
        {loaded && list.length > 0 && !atLimit && editing !== "new" && (
          <Button onClick={openNew} className="bg-[#00684a] hover:bg-[#00593f]">
            <Plus className="size-4" /> Add address
          </Button>
        )}
      </div>

      <div className="p-4 sm:p-6">
        {!loaded ? (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <Skeleton className="h-36 rounded-lg" />
            <Skeleton className="h-36 rounded-lg" />
          </div>
        ) : (
          <>
            {editing === "new" && (
              <AddressForm
                key="new"
                initialValues={formInitial}
                onSubmit={handleSave}
                onCancel={() => setEditing(null)}
                className="mb-4"
              />
            )}

            {list.length === 0 && editing !== "new" ? (
              <div className="flex flex-col items-center py-10 text-center">
                <span className="grid size-14 place-items-center rounded-full bg-[#00684a]/10">
                  <MapPin className="size-7 text-[#00684a]" />
                </span>
                <p className="mt-4 font-semibold text-gray-900">
                  No saved addresses yet
                </p>
                <p className="mt-1 text-sm text-gray-500">
                  Save an address to check out faster.
                </p>
                <Button
                  onClick={openNew}
                  className="mt-5 bg-[#00684a] hover:bg-[#00593f]"
                >
                  <Plus className="size-4" /> Add address
                </Button>
              </div>
            ) : (
              <ul className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {sorted.map((addr) =>
                  editing === addr._id ? (
                    // বদলানোর ফর্ম ঠিকানার জায়গাতেই খোলে
                    <li key={addr._id} className="md:col-span-2">
                      <AddressForm
                        key={addr._id}
                        initialValues={formInitial}
                        isEditing
                        onSubmit={handleSave}
                        onCancel={() => setEditing(null)}
                      />
                    </li>
                  ) : (
                    <li
                      key={addr._id}
                      className={`relative rounded-lg border p-4 ${
                        addr.isDefault
                          ? "border-[#00684a]/40 bg-[#00684a]/[0.03]"
                          : "border-gray-200"
                      }`}
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex min-w-0 items-center gap-2">
                          <p className="truncate font-semibold text-gray-900">
                            {addr.name || user?.fullName}
                          </p>
                          {addr.isDefault && (
                            <span className="shrink-0 rounded bg-[#00684a] px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-white">
                              Default
                            </span>
                          )}
                        </div>
                        <div className="flex shrink-0 gap-1">
                          <button
                            type="button"
                            onClick={() => openEdit(addr)}
                            aria-label="Edit address"
                            className="rounded p-1.5 text-gray-400 hover:bg-gray-100 hover:text-[#00684a] cursor-pointer"
                          >
                            <Pencil className="size-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(addr._id)}
                            aria-label="Delete address"
                            className="rounded p-1.5 text-gray-400 hover:bg-gray-100 hover:text-red-600 cursor-pointer"
                          >
                            <Trash2 className="size-4" />
                          </button>
                        </div>
                      </div>
                      <p className="mt-2 text-sm leading-relaxed text-gray-600">
                        {addr.address}
                        <br />
                        {addr.city} {addr.postalCode}
                      </p>
                      <p className="mt-2 flex items-center gap-1.5 text-sm text-gray-600">
                        <Phone className="size-3.5 text-gray-400" />
                        {addr.phone}
                      </p>
                      {!addr.isDefault && (
                        <button
                          type="button"
                          onClick={() => handleSetDefault(addr)}
                          className="mt-3 text-sm font-medium text-[#00684a] hover:underline cursor-pointer"
                        >
                          Set as default
                        </button>
                      )}

                      {/* মোছার আগে নিশ্চিত করা */}
                      {confirmDeleteId === addr._id && (
                        <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 rounded-lg bg-white/95 p-4 text-center">
                          <p className="text-sm font-medium text-gray-900">
                            Delete this address?
                          </p>
                          <div className="flex gap-2">
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={() => setConfirmDeleteId(null)}
                            >
                              Cancel
                            </Button>
                            <Button
                              size="sm"
                              onClick={() => handleDelete(addr)}
                              className="bg-red-600 hover:bg-red-700 text-white"
                            >
                              Delete
                            </Button>
                          </div>
                        </div>
                      )}
                    </li>
                  ),
                )}
              </ul>
            )}

            {atLimit && (
              <p className="mt-4 text-center text-sm text-gray-500">
                You can save up to {MAX_ADDRESSES} addresses. Delete one to add
                a new one.
              </p>
            )}
          </>
        )}
      </div>
    </section>
  );
};

export default ShoppingAddresses;
