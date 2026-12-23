import SimpleMessagePage from "@/components/common/simple-message-page";
import usePageTitle from "@/hooks/use-page-title";

const NotFound = () => {
  usePageTitle("Page Not Found");
  return (
    <SimpleMessagePage
      code="404"
      title="Page not found"
      description="The page you're looking for doesn't exist or may have been moved."
      actionText="Back to home"
      actionTo="/shop/home"
    />
  );
};

export default NotFound;
