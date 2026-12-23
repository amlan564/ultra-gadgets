/**
 * Quick Overview-তে কোন specs আগে দেখাবে, category অনুযায়ী।
 * admin যে ক্রমেই লিখুক, এখানের ক্রমে দরকারি specs উপরে আসে।
 * label-এর নাম একটু আলাদা হলেও ধরতে পারে (যেমন "CPU" আর "Processor" একই)।
 */

// প্রতিটা category-র জন্য: ক্রেতা সবার আগে যা দেখতে চায়, সেই ক্রমে
const KEY_SPECS = {
  laptop: [
    /processor|cpu|^chipset/i,
    /\bram\b|^memory/i,
    /storage|ssd|hdd/i,
    /display|screen/i,
    // integrated হলে "Shared", আলাদা card থাকলে তার size (যেমন 6GB GDDR6)
    /graphics? memory|vram|gpu memory/i,
    /graphic(?!s? memory)|gpu(?! memory)/i,
  ],
  monitor: [
    /size/i,
    /resolution/i,
    /panel/i,
    /refresh/i,
    /response/i,
    /hdmi|port|connect/i,
  ],
  camera: [
    /sensor/i,
    /megapixel|resolution|\bmp\b/i,
    /lens|mount/i,
    /video/i,
    /\biso\b/i,
    /focus|\baf\b/i,
  ],
  phone: [
    /display|screen/i,
    /processor|chipset|cpu/i,
    /\bram\b|^memory/i,
    /storage|\brom\b/i,
    /camera/i,
    /battery/i,
  ],
  headphone: [
    /^(headphone )?type|form factor/i,
    /connect|bluetooth|wireless/i,
    /driver/i,
    // wired হলে Cable Length, wireless হলে Playtime — যেটা আছে সেটা দেখায়
    /cable|playtime|battery/i,
    /noise|\banc\b/i,
    /mic/i,
  ],
};

// প্রথমে দরকারি specs ক্রমমতো, তারপর বাকিগুলো admin-এর ক্রমে, মোট count টা
export const getKeySpecs = (category, specs, count = 6) => {
  const patterns = KEY_SPECS[category?.toLowerCase()] || [];
  const picked = [];
  const used = new Set();

  for (const pattern of patterns) {
    const index = specs.findIndex(
      (row, i) => !used.has(i) && pattern.test(row.label),
    );
    if (index !== -1) {
      used.add(index);
      picked.push(specs[index]);
    }
  }

  specs.forEach((row, i) => {
    if (!used.has(i)) picked.push(row);
  });

  return picked.slice(0, count);
};
