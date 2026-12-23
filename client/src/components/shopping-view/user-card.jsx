import { CircleUser } from "lucide-react";
import { useSelector } from "react-redux";

const UserCard = () => {
  const { user } = useSelector((state) => state.auth);

  return (
    <div className="flex items-center gap-4 rounded-xl border border-gray-200 bg-white p-4 shadow-sm">
      <div className="size-14 shrink-0 overflow-hidden rounded-full bg-[#00684a]/10">
        {user?.profileImage ? (
          <img
            src={user.profileImage}
            alt=""
            className="size-full object-cover"
          />
        ) : (
          <CircleUser
            className="size-full p-2 text-[#00684a]"
            strokeWidth={1.5}
          />
        )}
      </div>
      <div className="min-w-0">
        <p className="truncate font-bold text-gray-900">{user?.fullName}</p>
        <p className="truncate text-sm text-gray-500">{user?.email}</p>
      </div>
    </div>
  );
};

export default UserCard;
