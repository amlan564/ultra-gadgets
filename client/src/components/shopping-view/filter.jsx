import { availabilityOptions, PRICE_BOUNDS, ratingOptions } from "@/config";
import { ChevronDown, Star } from "lucide-react";
import { useEffect, useId, useState } from "react";
import { Checkbox } from "../ui/checkbox";
import { Slider } from "../ui/slider";
import useCategories from "@/hooks/use-categories";

const MIN_PRICE = PRICE_BOUNDS[0];

const sectionTitles = {
  category: "Category",
};

/* ------------------------ ভাঁজ করা যায় এমন অংশ ------------------------ */

// শিরোনামে click করলে অংশটা খোলে/বন্ধ হয়
const FilterSection = ({ title, defaultOpen = true, children }) => {
  const [open, setOpen] = useState(defaultOpen);
  const contentId = useId();

  return (
    <section>
      <h3>
        <button
          type="button"
          onClick={() => setOpen((o) => !o)}
          aria-expanded={open}
          aria-controls={contentId}
          className="w-full flex items-center justify-between px-4 py-3.5 text-sm font-semibold text-gray-900 hover:bg-gray-50 cursor-pointer"
        >
          {title}
          <ChevronDown
            className={`size-4 text-gray-500 transition-transform duration-200 ${
              open ? "rotate-180" : ""
            }`}
          />
        </button>
      </h3>
      {/* উচ্চতা আস্তে বাড়ে/কমে */}
      <div
        id={contentId}
        className={`grid transition-[grid-template-rows] duration-200 ${
          open ? "grid-rows-[1fr]" : "grid-rows-[0fr]"
        }`}
      >
        <div className="overflow-hidden" inert={!open}>
          <div className="px-4 pb-4">{children}</div>
        </div>
      </div>
    </section>
  );
};

/* -------------------------------- divider -------------------------------- */

// অংশগুলোর মাঝের দাগ: বাক্সের এক পাশ থেকে অন্য পাশ পর্যন্ত পুরো চওড়া
const Divider = () => <hr className="border-0 border-t border-gray-200" />;

/* ---------------------------- checkbox তালিকা ---------------------------- */

const OptionList = ({ section, options, filters, handleFilter }) => (
  <ul className="space-y-1">
    {options.map((option) => {
      const checked = filters[section]?.includes(option.id) || false;
      return (
        <li key={option.id}>
          <label className="flex items-center gap-2.5 rounded-md px-1.5 py-1.5 -mx-1.5 cursor-pointer hover:bg-gray-50">
            <Checkbox
              checked={checked}
              onCheckedChange={() => handleFilter(section, option.id)}
              className="data-[state=checked]:bg-[#00684a] data-[state=checked]:border-[#00684a] data-[state=checked]:text-white"
            />
            <span
              className={`flex-1 text-sm ${
                checked ? "font-medium text-gray-900" : "text-gray-700"
              }`}
            >
              {option.label}
            </span>
          </label>
        </li>
      );
    })}
  </ul>
);

/* --------------------------- rating filter --------------------------- */

// ★★★★☆ & Up — একটাই বাছা যায় (radio-র মতো), আবার চাপলে উঠে যায়
const RatingFilter = ({ value, handleFilter }) => (
  <ul className="space-y-0.5" role="radiogroup" aria-label="Customer rating">
    {ratingOptions.map((stars) => {
      const selected = value === String(stars);
      return (
        <li key={stars}>
          <button
            type="button"
            role="radio"
            aria-checked={selected}
            onClick={() => handleFilter("rating", stars)}
            className={`w-full flex items-center gap-2 rounded-md px-1.5 py-1.5 -mx-1.5 text-sm cursor-pointer transition-colors ${
              selected
                ? "bg-[#e6f4ef] font-medium text-gray-900"
                : "text-gray-700 hover:bg-gray-50"
            }`}
          >
            <span className="flex items-center gap-0.5" aria-hidden="true">
              {Array.from({ length: 5 }, (_, i) => (
                <Star
                  key={i}
                  className={`size-4 ${
                    i < stars
                      ? "fill-amber-400 text-amber-400"
                      : "fill-gray-200 text-gray-200"
                  }`}
                />
              ))}
            </span>
            <span>& Up</span>
            <span className="sr-only">{stars} stars and up</span>
          </button>
        </li>
      );
    })}
  </ul>
);

/* --------------------------- দামের filter --------------------------- */

// maxPrice: সবচেয়ে দামি product-এর দাম (server থেকে আসে)
const PriceFilter = ({ value, onCommit, maxPrice }) => {
  const clamp = (n) => Math.min(Math.max(n, MIN_PRICE), maxPrice);
  const committed = value
    ? [clamp(value[0]), clamp(value[1])]
    : [MIN_PRICE, maxPrice];

  // slider টানার সময়ের মান (ছেড়ে দিলে তবেই server-এ request যায়)
  const [range, setRange] = useState(committed);
  // বক্সে লেখার সময়ের মান
  const [inputs, setInputs] = useState(committed.map(String));

  // বাইরে থেকে বদলালে (Reset, chip-এর ✕, সর্বোচ্চ দাম আসা) slider আর বক্সও বদলায়
  const committedKey = `${committed.join(",")}|${maxPrice}`;
  useEffect(() => {
    setRange(committed);
    setInputs(committed.map(String));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [committedKey]);

  const commit = (next) => {
    const sorted = [clamp(next[0]), clamp(next[1])].sort((a, b) => a - b);
    setRange(sorted);
    setInputs(sorted.map(String));
    const isFullRange = sorted[0] === MIN_PRICE && sorted[1] === maxPrice;
    onCommit(isFullRange ? null : sorted);
  };

  const commitInputs = () => {
    const min = parseInt(inputs[0], 10);
    const max = parseInt(inputs[1], 10);
    commit([isNaN(min) ? MIN_PRICE : min, isNaN(max) ? maxPrice : max]);
  };

  const inputClass =
    "w-full h-9 rounded-md border border-gray-200 pl-8 pr-2 text-sm outline-none focus:border-[#00684a] focus:ring-2 focus:ring-[#00684a]/15";

  return (
    <div>
      <Slider
        value={range}
        onValueChange={(v) => {
          setRange(v);
          setInputs(v.map(String));
        }}
        onValueCommit={commit}
        min={MIN_PRICE}
        max={maxPrice}
        step={maxPrice <= 20000 ? 100 : 500}
        minStepsBetweenThumbs={1}
        className="mt-2 mb-5"
        aria-label="Price range"
      />
      <form
        className="flex items-center gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          commitInputs();
        }}
      >
        {["Min", "Max"].map((label, i) => (
          <label key={label} className="relative flex-1">
            <span className="sr-only">{label} price</span>
            <span className="absolute left-2.5 top-1/2 -translate-y-1/2 text-xs text-gray-400">
              Tk
            </span>
            <input
              type="number"
              inputMode="numeric"
              min={MIN_PRICE}
              max={maxPrice}
              value={inputs[i]}
              onChange={(e) =>
                setInputs((prev) =>
                  i === 0
                    ? [e.target.value, prev[1]]
                    : [prev[0], e.target.value],
                )
              }
              onBlur={commitInputs}
              placeholder={label}
              className={`${inputClass} [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none`}
            />
          </label>
        ))}
        {/* Enter চাপলে form submit হয়; বোতামটা চোখে দেখা যায় না */}
        <button type="submit" className="sr-only">
          Apply price
        </button>
      </form>
    </div>
  );
};

/* -------------------------- পুরো filter panel -------------------------- */

/**
 * Desktop-এর বাম পাশের sidebar আর mobile-এর drawer দুটোই এটা ব্যবহার করে।
 *  - filters: { category: ["laptop"], price: [0, 50000], availability: ["in-stock"] }
 *  - handleFilter(section, value): listing page-এর filter বদলানোর function
 *  - maxPrice: দামের slider-এর সর্বোচ্চ সীমা
 *  - showRating: Customer Rating অংশ দেখাবে কিনা
 *  - brands: Brand অংশের তালিকা (server থেকে আসে); খালি হলে অংশটা দেখায় না
 */
const ProductFilter = ({
  filters = {},
  handleFilter,
  maxPrice = PRICE_BOUNDS[1],
  showRating = false,
  brands = [],
  // mobile-এর panel নিজের শিরোনাম আর বোতাম দেখায়, তাই সেখানে এটা বন্ধ থাকে
  showHeader = true,
}) => {
  // category-র তালিকা admin panel থেকে
  const categories = useCategories();
  const filterOptions = {
    category: categories.map(({ id, label }) => ({ id, label })),
  };
  // বাছা brand তালিকায় না থাকলেও (যেমন category বদলালে) দেখায়, যাতে উঠিয়ে দেওয়া যায়
  const brandOptions = [...new Set([...brands, ...(filters.brand || [])])]
    .sort((a, b) => a.localeCompare(b))
    .map((name) => ({ id: name, label: name }));

  const hasActiveFilters =
    (filters.category?.length || 0) > 0 ||
    (filters.brand?.length || 0) > 0 ||
    (filters.availability?.length || 0) > 0 ||
    (filters.rating?.length || 0) > 0 ||
    Boolean(filters.price);

  return (
    <div>
      {/* "Filters" শিরোনাম: নিচে পুরো চওড়া দাগ, তাই বাকি অংশ থেকে আলাদা */}
      {showHeader && (
        <div className="flex items-center justify-between px-4 py-3.5 border-b border-gray-200 bg-gray-50/60">
          <h2 className="text-base font-bold text-gray-900">Filters</h2>
          {hasActiveFilters && (
            <button
              type="button"
              onClick={() => handleFilter("reset")}
              className="text-sm font-medium text-[#00684a] hover:underline cursor-pointer"
            >
              Reset all
            </button>
          )}
        </div>
      )}

      <FilterSection title="Price Range">
        <PriceFilter
          value={filters.price}
          maxPrice={maxPrice}
          onCommit={(range) => handleFilter("price", range)}
        />
      </FilterSection>

      <Divider />

      {/* শিরোনাম ছাড়া, শুধু checkbox */}
      <div className="px-4 py-2.5">
        <OptionList
          section="availability"
          options={availabilityOptions}
          filters={filters}
          handleFilter={handleFilter}
        />
      </div>

      {Object.keys(filterOptions).map((section) => (
        <div key={section}>
          <Divider />
          <FilterSection title={sectionTitles[section] || section}>
            <OptionList
              section={section}
              options={filterOptions[section]}
              filters={filters}
              handleFilter={handleFilter}
            />
          </FilterSection>
        </div>
      ))}

      {brandOptions.length > 0 && (
        <>
          <Divider />
          <FilterSection title="Brand">
            <OptionList
              section="brand"
              options={brandOptions}
              filters={filters}
              handleFilter={handleFilter}
            />
          </FilterSection>
        </>
      )}

      {/* review থাকা product না থাকলে এই অংশ দেখায় না (বাছলেও কিছু আসত না) */}
      {showRating && (
        <>
          <Divider />
          <FilterSection title="Customer Rating">
            <RatingFilter
              value={filters.rating?.[0]}
              handleFilter={handleFilter}
            />
          </FilterSection>
        </>
      )}
    </div>
  );
};

export default ProductFilter;
