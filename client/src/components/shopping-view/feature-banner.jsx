import { useEffect, useRef, useState } from "react";
import { ArrowRight, ChevronLeft, ChevronRight } from "lucide-react";

import useBanners from "@/hooks/use-banners";
import { themeOf } from "@/lib/banner-themes";

// banner-গুলো admin panel থেকে আসে (Admin → Banners); design এখানেই

export const Slide = ({ slide, active, onShopNow }) => {
  const t = themeOf(slide.theme);

  return (
    <div
      className={`${t.bg} col-start-1 row-start-1 relative overflow-hidden transition-opacity duration-1000 ${
        active ? "opacity-100 z-10" : "opacity-0 pointer-events-none"
      }`}
      aria-hidden={!active}
    >
      <div
        className={`relative mx-auto max-w-7xl px-12 sm:px-16 md:px-16 lg:px-20 pt-8 pb-14 sm:pt-10 sm:pb-16 md:py-14 lg:py-16 xl:py-20 flex flex-col-reverse items-center gap-6 sm:gap-8 md:gap-10 lg:gap-12 ${
          slide.imageLeft ? "md:flex-row-reverse" : "md:flex-row"
        }`}
      >
        {/* ---------- text side ---------- */}
        <div className="w-full md:w-1/2 text-center md:text-left">
          {slide.eyebrow && (
            <span
              className={`${t.pill} ${t.accent} inline-flex items-center gap-2 rounded-full px-3 py-1 sm:px-4 sm:py-1.5 text-[10px] sm:text-xs font-bold uppercase tracking-[0.18em] sm:tracking-[0.2em]`}
            >
              <span className={`${t.accentBg} size-1.5 rounded-full`} />
              {slide.eyebrow}
            </span>
          )}

          <h2
            className={`${t.text} mt-3 sm:mt-5 leading-[1.08] tracking-tight`}
          >
            {slide.titleLight && (
              <span className="block text-[26px] sm:text-4xl md:text-[40px] lg:text-5xl xl:text-6xl font-light">
                {slide.titleLight}
              </span>
            )}
            <span className="block text-[26px] sm:text-4xl md:text-[40px] lg:text-5xl xl:text-6xl font-extrabold">
              {slide.titleBold}
            </span>
          </h2>

          <div
            className={`${t.accentBg} mt-3 sm:mt-5 h-1 w-10 sm:w-12 rounded-full mx-auto md:mx-0`}
          />

          {slide.description && (
            <p
              className={`${t.muted} mt-3 sm:mt-5 text-sm sm:text-base lg:text-lg max-w-md mx-auto md:mx-0`}
            >
              {slide.description}
            </p>
          )}

          <div className="mt-5 sm:mt-7 flex flex-wrap items-center justify-center md:justify-start gap-x-5 gap-y-3">
            <button
              onClick={() => onShopNow(slide)}
              className={`${t.btn} group inline-flex items-center gap-2 rounded-full px-5 py-2.5 sm:px-6 sm:py-3 text-xs sm:text-sm font-bold uppercase tracking-wider shadow-lg transition cursor-pointer`}
            >
              Shop Now
              <ArrowRight className="size-4 transition-transform group-hover:translate-x-1" />
            </button>
          </div>
        </div>

        {/* ---------- image side ---------- */}
        <div className="relative w-full md:w-1/2 flex justify-center">
          <div className="relative w-full max-w-[260px] sm:max-w-sm md:max-w-md lg:max-w-lg xl:max-w-xl">
            <img
              src={slide.image}
              alt={[slide.titleLight, slide.titleBold]
                .filter(Boolean)
                .join(" ")}
              className="relative z-10 w-full h-40 sm:h-56 md:h-64 lg:h-80 xl:h-96 object-contain drop-shadow-[0_25px_25px_rgba(0,0,0,0.25)]"
            />
            {/* floor shadow (reference-এর মতো product-এর নিচে হালকা ছায়া) */}
            <div className="absolute -bottom-2 left-1/2 -translate-x-1/2 h-3 sm:h-5 w-3/4 rounded-[50%] bg-black/25 blur-md sm:blur-lg" />

            {/* discount badge (ছাড় লেখা থাকলে) */}
            {slide.discount && (
              <div
                className={`${t.badge} absolute z-20 -top-1 -right-1 sm:top-0 sm:right-0 size-14 sm:size-20 lg:size-24 rounded-full grid place-items-center text-center shadow-xl`}
              >
                <div className="leading-none">
                  <span className="block text-[7px] sm:text-[9px] lg:text-[10px] font-semibold tracking-[0.2em]">
                    UP TO
                  </span>
                  <span className="block text-base sm:text-xl lg:text-2xl font-extrabold my-0.5 sm:my-1">
                    {slide.discount}
                  </span>
                  <span className="block text-[7px] sm:text-[9px] lg:text-[10px] font-semibold tracking-[0.25em]">
                    OFF
                  </span>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

const FeatureBanner = ({ onShopNow, interval = 5000 }) => {
  const slides = useBanners();
  const [rawCurrent, setCurrent] = useState(0);
  // database থেকে নতুন তালিকা এলে সংখ্যা কমলেও ঠিক slide-এ থাকে
  const current = slides.length ? rawCurrent % slides.length : 0;

  // প্রতি ৫ সেকেন্ড পর পর পরের slide-এ যায়।
  // arrow/dot চাপলে current বদলায়, তাই timer আবার ০ থেকে গোনা শুরু করে।
  useEffect(() => {
    if (slides.length < 2) return undefined;
    const timer = setTimeout(
      () => setCurrent((current + 1) % slides.length),
      interval,
    );
    return () => clearTimeout(timer);
  }, [current, interval, slides.length]);

  const goTo = (index) => setCurrent((index + slides.length) % slides.length);

  // mobile/tablet: আঙুল দিয়ে বামে-ডানে swipe করলে slide বদলায়
  const touchStartX = useRef(null);
  const handleTouchStart = (e) => {
    touchStartX.current = e.touches[0].clientX;
  };
  const handleTouchEnd = (e) => {
    if (touchStartX.current === null) return;
    const diff = touchStartX.current - e.changedTouches[0].clientX;
    if (Math.abs(diff) > 50) goTo(current + (diff > 0 ? 1 : -1));
    touchStartX.current = null;
  };

  // admin সব banner বন্ধ/মুছে দিলে slider-ই দেখায় না
  if (!slides.length) return null;
  const dotColor = themeOf(slides[current].theme).dot;
  const many = slides.length > 1;

  return (
    <section
      className="relative w-full overflow-hidden"
      onTouchStart={handleTouchStart}
      onTouchEnd={handleTouchEnd}
    >
      {/* all slides are stacked on the same grid cell → height = tallest slide */}
      <div className="grid">
        {slides.map((slide, index) => (
          <Slide
            key={slide._id}
            slide={slide}
            active={index === current}
            onShopNow={onShopNow}
          />
        ))}
      </div>

      {/* arrows আর dots: একটার বেশি banner থাকলে */}
      {many && (
        <>
          {/* arrows */}
          <button
            onClick={() => goTo(current - 1)}
            aria-label="Previous slide"
            className="absolute left-2 sm:left-3 lg:left-5 top-1/2 -translate-y-1/2 z-20 grid place-items-center size-8 sm:size-9 lg:size-10 rounded-full bg-white/80 text-neutral-800 shadow-md backdrop-blur hover:bg-white transition cursor-pointer"
          >
            <ChevronLeft className="size-4 sm:size-5" />
          </button>
          <button
            onClick={() => goTo(current + 1)}
            aria-label="Next slide"
            className="absolute right-2 sm:right-3 lg:right-5 top-1/2 -translate-y-1/2 z-20 grid place-items-center size-8 sm:size-9 lg:size-10 rounded-full bg-white/80 text-neutral-800 shadow-md backdrop-blur hover:bg-white transition cursor-pointer"
          >
            <ChevronRight className="size-4 sm:size-5" />
          </button>

          {/* dots */}
          <div className="absolute bottom-4 sm:bottom-5 left-1/2 -translate-x-1/2 z-20 flex gap-2">
            {slides.map((slide, index) => (
              <button
                key={slide._id}
                onClick={() => goTo(index)}
                aria-label={`Go to slide ${index + 1}`}
                className={`h-2 rounded-full transition-all cursor-pointer ${
                  index === current ? "w-8" : "w-2 opacity-50"
                } ${dotColor}`}
              />
            ))}
          </div>
        </>
      )}
    </section>
  );
};

export default FeatureBanner;
