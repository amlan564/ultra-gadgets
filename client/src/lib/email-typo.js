// email-এর domain-এ বানান ভুল ধরা (যেমন gmial.com → gmail.com)।
// শুধু পরিচিত বড় email সেবাগুলোর সাথে মেলায়; অচেনা domain হলে কিছু বলে না।
const POPULAR_DOMAINS = [
  "gmail.com",
  "yahoo.com",
  "hotmail.com",
  "outlook.com",
  "icloud.com",
  "live.com",
  "ymail.com",
  "aol.com",
  "proton.me",
  "protonmail.com",
];

// এগুলো নিজেরাই আসল email সেবা: বড়গুলোর কাছাকাছি বানান হলেও ভুল ধরা হয় না
const KNOWN_DOMAINS = new Set([
  "mail.com",
  "email.com",
  "gmx.com",
  "gmx.net",
  "msn.com",
  "me.com",
  "mac.com",
  "zoho.com",
  "yandex.com",
  "rocketmail.com",
  "hotmail.co.uk",
  "yahoo.co.uk",
  "yahoo.co.in",
  "outlook.in",
  "live.co.uk",
]);

// দুটো লেখার মধ্যে কয়টা অক্ষর বদলালে মেলে (পাশাপাশি দুটো অক্ষর উল্টে গেলে ১ ধরা হয়)
const editDistance = (a, b) => {
  const d = Array.from({ length: a.length + 1 }, (_, i) => [i]);
  for (let j = 1; j <= b.length; j++) d[0][j] = j;
  for (let i = 1; i <= a.length; i++) {
    for (let j = 1; j <= b.length; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      d[i][j] = Math.min(
        d[i - 1][j] + 1,
        d[i][j - 1] + 1,
        d[i - 1][j - 1] + cost,
      );
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) {
        d[i][j] = Math.min(d[i][j], d[i - 2][j - 2] + 1);
      }
    }
  }
  return d[a.length][b.length];
};

/** ঠিক করা email (যেমন "rahim@gmail.com"), না হলে "" */
export const suggestEmail = (value) => {
  const email = String(value || "").trim();
  const at = email.lastIndexOf("@");
  if (at < 1) return "";
  const local = email.slice(0, at);
  const domain = email.slice(at + 1).toLowerCase();
  if (
    domain.length < 3 ||
    POPULAR_DOMAINS.includes(domain) ||
    KNOWN_DOMAINS.has(domain)
  ) {
    return "";
  }

  let best = "";
  let bestDistance = Infinity;
  for (const candidate of POPULAR_DOMAINS) {
    const distance = editDistance(domain, candidate);
    if (distance < bestDistance) {
      best = candidate;
      bestDistance = distance;
    }
  }
  // "gmail" (.com ছাড়া) বা ১-২ অক্ষরের ভুল হলে বলে; বেশি আলাদা হলে অন্য কোনো domain ধরে নেয়
  const missingTld = !domain.includes(".") && best.startsWith(domain + ".");
  return missingTld || bestDistance <= 2 ? `${local}@${best}` : "";
};
