import { useEffect } from "react";
import { useDispatch, useSelector } from "react-redux";
import { fetchRelatedProducts } from "@/store/shop/products-slice";
import ShoppingProductTile from "@/pages/shopping-view/product-tile";
import useAddToCart from "@/hooks/use-add-to-cart";

/**
 * Product page-এর নিচে "Similar Products": একই category-র (না থাকলে একই brand-এর) product।
 * listing-এর card-ই ব্যবহার করে। মিলে যাওয়া কিছু না থাকলে পুরো অংশটা লুকানো থাকে।
 */
const RelatedProducts = ({ productId }) => {
  const dispatch = useDispatch();
  const { relatedProducts } = useSelector((state) => state.shopProducts);
  const handleAddToCart = useAddToCart();

  useEffect(() => {
    if (productId) dispatch(fetchRelatedProducts(productId));
  }, [productId, dispatch]);

  // আগের product-এর তালিকা থেকে এই product-টা বাদ (store-এ পুরনো তালিকা থাকলে)
  const items = (relatedProducts || []).filter(
    (product) => product._id !== productId,
  );
  if (items.length === 0) return null;

  return (
    <section className="mt-12" aria-labelledby="similar-products-heading">
      <h2
        id="similar-products-heading"
        className="text-xl lg:text-2xl font-bold text-gray-900 mb-5"
      >
        Similar Products
      </h2>
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-3 sm:gap-4">
        {items.map((product) => (
          <ShoppingProductTile
            key={product._id}
            product={product}
            handleAddToCart={handleAddToCart}
          />
        ))}
      </div>
    </section>
  );
};

export default RelatedProducts;
