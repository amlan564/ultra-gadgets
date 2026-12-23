import SimpleMessagePage from "@/components/common/simple-message-page";
import usePageTitle from "@/hooks/use-page-title";

// সাধারণ ক্রেতা admin-এর পাতায় ঢুকতে চাইলে (check-auth এখানে পাঠায়)
const UnauthPage = () => {
  usePageTitle("Access Denied");
  return (
    <SimpleMessagePage
      title="You don't have access to this page"
      description="This area is only for store admins. You can keep shopping from the home page."
      actionText="Go to shop"
      actionTo="/shop/home"
    />
  );
};

export default UnauthPage;
