/**
 * UltraGadgets logo
 * - সবুজ শপিং ব্যাগ (হাতলের উপরে প্লাগের পিন), ভেতরে সাদা "U" + হলুদ বিদ্যুৎ চমক
 * - পাশে বড় মোটা অক্ষরে "ltra" → একসাথে পড়লে "Ultra"
 * - নিচে ডান দিকে সবুজ অক্ষরে "GADGETS"
 * - font: Outfit (index.css-এ load করা)
 *
 * props:
 *  - size: "sm" | "md" | "lg"
 *  - variant: "default" (সাদা background-এর জন্য) | "light" (সবুজ/গাঢ় background-এর জন্য)
 */

// শপিং ব্যাগ (হাতলের উপরে প্লাগের দুটো পিন), ভেতরে "U" + বিদ্যুৎ চমক
export const LogoBag = ({ className = "h-[1.22em] w-auto", light = false }) => {
  const bag = light ? "#fff" : "#00684a";
  const u = light ? "#00684a" : "#fff";
  return (
    <svg
      viewBox="0 -1 34 41"
      className={className}
      aria-hidden="true"
      focusable="false"
    >
      {/* plug pins */}
      <path
        d="M14.2 0.2 V3.6 M19.8 0.2 V3.6"
        stroke={bag}
        strokeWidth="2.2"
        strokeLinecap="round"
      />
      {/* handle */}
      <path
        d="M10.5 13 V10 a6.5 6.5 0 0 1 13 0 V13"
        stroke={bag}
        strokeWidth="3"
        strokeLinecap="round"
        fill="none"
      />
      {/* bag body */}
      <path
        d="M5 12 H29 a2 2 0 0 1 2 1.9 L32.6 37 a2.8 2.8 0 0 1 -2.8 3 H4.2 a2.8 2.8 0 0 1 -2.8 -3 L3 13.9 A2 2 0 0 1 5 12 Z"
        fill={bag}
      />
      {/* U */}
      <path
        d="M9.6 16.2 V26.4 a7.4 7.4 0 0 0 14.8 0 V16.2"
        stroke={u}
        strokeWidth="4.6"
        fill="none"
      />
      {/* lightning bolt */}
      <path
        d="M19.2 15 L13.4 25.2 H16.9 L15.5 32.4 L21.3 22 H17.8 Z"
        fill="#ffc53d"
        stroke="#00553c"
        strokeWidth=".6"
        strokeLinejoin="round"
      />
    </svg>
  );
};

const sizes = {
  sm: "text-[22px]",
  md: "text-[25px]",
  lg: "text-[32px]",
};

const Logo = ({ size = "md", variant = "default", className = "" }) => {
  const light = variant === "light";
  return (
    <span
      className={`inline-flex flex-col leading-none font-[Outfit] ${
        sizes[size] || sizes.md
      } ${className}`}
    >
      <span className="inline-flex items-end" aria-hidden="true">
        <LogoBag
          light={light}
          className="h-[1.22em] w-auto mr-[0.02em] shrink-0"
        />
        <span
          className={`font-extrabold tracking-[-0.02em] ${
            light ? "text-white" : "text-gray-900"
          }`}
        >
          ltra
        </span>
      </span>
      <span
        className={`self-end mt-[0.06em] -mr-[0.14em] text-[0.46em] font-bold tracking-[0.14em] ${
          light ? "text-[#ffc53d]" : "text-[#00684a]"
        }`}
        aria-hidden="true"
      >
        GADGETS
      </span>
      <span className="sr-only">UltraGadgets</span>
    </span>
  );
};

export default Logo;
