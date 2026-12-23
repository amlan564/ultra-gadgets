import { Link } from "react-router-dom";
import BrandLogo from "./logo";
import { Button } from "../ui/button";

/**
 * পুরো পাতা জুড়ে ছোট একটা বার্তা (যেমন 404, অনুমতি নেই): উপরে logo, মাঝে লেখা, নিচে ফেরার বোতাম
 */
const SimpleMessagePage = ({
  code,
  title,
  description,
  actionText,
  actionTo,
}) => (
  <main className="flex min-h-screen flex-col items-center justify-center bg-gray-50 px-4 text-center">
    <Link to="/shop/home" aria-label="UltraGadgets home">
      <BrandLogo />
    </Link>
    {code && <p className="mt-10 text-6xl font-bold text-[#00684a]">{code}</p>}
    <h1 className="mt-4 text-2xl font-bold text-gray-900">{title}</h1>
    <p className="mt-2 max-w-md text-sm text-gray-600">{description}</p>
    <Button asChild className="mt-6 bg-[#00684a] hover:bg-[#00593f]">
      <Link to={actionTo}>{actionText}</Link>
    </Button>
  </main>
);

export default SimpleMessagePage;
