// Facebook, WhatsApp, Messenger-এর মতো "link preview" bot-দের জন্য product page।
// এরা React চালায় না, শুধু প্রথম HTML পড়ে; তাই এখানে product-এর নাম, ছবি আর দাম
// HTML-এর <head>-এ বসিয়ে দেওয়া হয়। সাধারণ ক্রেতারা এখানে আসেন না (vercel.json দেখুন)।

const SITE_NAME = "UltraGadgets";
const TIMEOUT_MS = 4000;

const escapeHtml = (value) =>
  String(value ?? "").replace(
    /[&<>"']/g,
    (c) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        c
      ],
  );

const formatTaka = (value) =>
  `Tk ${Number(value || 0).toLocaleString("en-IN", { maximumFractionDigits: 0 })}`;

// Cloudinary-র ছবি: share card-এর মাপে (1200×630, চারপাশে সাদা), jpg (সব app দেখাতে পারে)
const shareImage = (url) => {
  if (!url) return "";
  const secure = String(url).replace(/^http:\/\//, "https://");
  if (!secure.includes("res.cloudinary.com") || !secure.includes("/upload/")) {
    return secure;
  }
  return secure
    .replace("/upload/", "/upload/c_pad,b_white,w_1200,h_630,q_auto/")
    .replace(/\.(webp|png|avif|gif|jpeg)$/i, ".jpg");
};

// দামের লাইন, যেমন "৳12,500 (was ৳14,000) · In stock"
const describe = (product) => {
  const hasSale =
    Number(product.salePrice) > 0 &&
    Number(product.salePrice) < Number(product.price);
  const price = hasSale
    ? `${formatTaka(product.salePrice)} (was ${formatTaka(product.price)})`
    : formatTaka(product.price);
  const stock = Number(product.totalStock) > 0 ? "In stock" : "Out of stock";
  return `Price: ${price} · ${stock} · Buy online from ${SITE_NAME} with delivery all over Bangladesh.`;
};

const fetchWithTimeout = async (url) => {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
  try {
    return await fetch(url, { signal: controller.signal });
  } finally {
    clearTimeout(timer);
  }
};

const productTags = ({ product, pageUrl }) => {
  const title = `${product.title} Price in Bangladesh | ${SITE_NAME}`;
  const description = describe(product);
  const image = shareImage(product.images?.[0]);
  const price = Number(product.salePrice) > 0 ? product.salePrice : product.price;
  const tags = [
    ["property", "og:type", "product"],
    ["property", "og:site_name", SITE_NAME],
    ["property", "og:title", product.title],
    ["property", "og:description", description],
    ["property", "og:url", pageUrl],
    ["property", "product:price:amount", String(price ?? "")],
    ["property", "product:price:currency", "BDT"],
    ["name", "description", description],
    ["name", "twitter:card", image ? "summary_large_image" : "summary"],
    ["name", "twitter:title", product.title],
    ["name", "twitter:description", description],
  ];
  if (image) {
    tags.push(
      ["property", "og:image", image],
      ["property", "og:image:width", "1200"],
      ["property", "og:image:height", "630"],
      ["property", "og:image:alt", product.title],
      ["name", "twitter:image", image],
    );
  }
  const meta = tags
    .map(
      ([attr, key, value]) =>
        `<meta ${attr}="${key}" content="${escapeHtml(value)}" />`,
    )
    .join("\n    ");
  return {
    title,
    head: `${meta}\n    <link rel="canonical" href="${escapeHtml(pageUrl)}" />`,
  };
};

// index.html-এর <title> বদলায় আর আগের সাধারণ share লেখাগুলো সরিয়ে product-এরগুলো বসায়
export const injectTags = (html, { title, head }) =>
  html
    .replace(/<title>[\s\S]*?<\/title>/, `<title>${escapeHtml(title)}</title>`)
    .replace(
      /\s*<meta\s+(?:property="og:[^"]*"|name="(?:description|twitter:[^"]*)")[^>]*>/g,
      "",
    )
    .replace("</head>", `    ${head}\n  </head>`);

export default async function handler(req, res) {
  const host = req.headers["x-forwarded-host"] || req.headers.host;
  const proto =
    req.headers["x-forwarded-proto"] ||
    (String(host).startsWith("localhost") ? "http" : "https");
  const origin = `${proto}://${host}`;
  const id = String(req.query?.id || "");
  const pageUrl = `${origin}/shop/product/${id}`;

  let html;
  try {
    const page = await fetchWithTimeout(`${origin}/index.html`);
    html = await page.text();
  } catch {
    // সাইটের পাতাই না পেলে: সাধারণ page-এ পাঠিয়ে দেয়
    res.statusCode = 302;
    res.setHeader("Location", "/");
    return res.end();
  }

  try {
    const api = String(process.env.VITE_API_URL || "").trim().replace(/\/$/, "");
    if (!/^[a-f0-9]{24}$/i.test(id) || !api) throw new Error("skip");
    const response = await fetchWithTimeout(`${api}/api/shop/products/get/${id}`);
    const body = await response.json();
    if (!body?.success || !body.data) throw new Error("not found");
    html = injectTags(html, productTags({ product: body.data, pageUrl }));
    // একই product বারবার চাইলে Vercel-এর cache থেকে দেয় (১০ মিনিট; পুরোনো হলেও ১ দিন চলবে)
    res.setHeader(
      "Cache-Control",
      "public, max-age=0, s-maxage=600, stale-while-revalidate=86400",
    );
  } catch {
    // product না পেলে বা server সাড়া না দিলে: সাইটের সাধারণ preview
    res.setHeader("Cache-Control", "public, max-age=0, s-maxage=60");
  }

  res.statusCode = 200;
  res.setHeader("Content-Type", "text/html; charset=utf-8");
  res.end(html);
}
