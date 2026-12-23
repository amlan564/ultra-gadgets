import { useNavigate } from "react-router-dom";

// category (আর চাইলে brand) বেছে listing-এ নিয়ে যায়: header menu আর home-এর banner দুটোই এটা ব্যবহার করে
const useCategoryNavigate = () => {
  const navigate = useNavigate();
  return (categoryId, brand) => {
    const filters = {
      category: [categoryId],
      ...(brand ? { brand: [brand] } : {}),
    };
    sessionStorage.setItem("filters", JSON.stringify(filters));
    const params = new URLSearchParams({ category: categoryId });
    if (brand) params.set("brand", brand);
    // menuClick: একই category-তে থাকলেও listing filter নতুন করে শুরু করে
    navigate(`/shop/listing?${params}`, { state: { menuClick: Date.now() } });
  };
};

export default useCategoryNavigate;
