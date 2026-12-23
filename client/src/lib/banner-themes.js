// home banner-এর রং: admin এখান থেকে একটা বাছে (server-এর helpers/banners.js-এ একই নামগুলো)
const lightText = {
  text: "text-[#2b3a55]",
  muted: "text-[#3f4d6b]",
  accent: "text-[#2b3a55]",
  accentBg: "bg-[#2b3a55]",
  pill: "bg-white/45",
  btn: "bg-[#2b3a55] text-white hover:bg-[#1e293f]",
  badge: "bg-[#2b3a55] text-white",
  dot: "bg-[#2b3a55]",
};

export const BANNER_THEMES = {
  purple: {
    label: "Purple",
    bg: "bg-gradient-to-br from-[#e6d6ff] via-[#c7a6ff] to-[#a47bf6]",
    swatch: "bg-[#c7a6ff]",
    ...lightText,
  },
  blue: {
    label: "Blue",
    bg: "bg-gradient-to-br from-[#d6f0ff] via-[#a9dcfb] to-[#7cc6f2]",
    swatch: "bg-[#a9dcfb]",
    ...lightText,
  },
  green: {
    label: "Green",
    bg: "bg-gradient-to-br from-[#c8f5e8] via-[#7fdcc2] to-[#35b99b]",
    swatch: "bg-[#7fdcc2]",
    ...lightText,
  },
  orange: {
    label: "Orange",
    bg: "bg-gradient-to-br from-[#ffe8d1] via-[#ffc999] to-[#ffa463]",
    swatch: "bg-[#ffc999]",
    ...lightText,
  },
  pink: {
    label: "Pink",
    bg: "bg-gradient-to-br from-[#ffdcea] via-[#ffb3d1] to-[#f584b5]",
    swatch: "bg-[#ffb3d1]",
    ...lightText,
  },
  dark: {
    label: "Dark",
    bg: "bg-gradient-to-br from-[#3a4a6b] via-[#2b3a55] to-[#18203a]",
    swatch: "bg-[#2b3a55]",
    text: "text-white",
    muted: "text-white/80",
    accent: "text-white",
    accentBg: "bg-white",
    pill: "bg-white/15",
    btn: "bg-white text-[#2b3a55] hover:bg-gray-100",
    badge: "bg-[#ffc53d] text-[#2b3a55]",
    dot: "bg-white",
  },
};

export const themeOf = (name) => BANNER_THEMES[name] || BANNER_THEMES.purple;
