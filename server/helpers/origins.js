// যে ঠিকানাগুলো থেকে সাইট (client) এই API ডাকতে পারে
const allowedOrigins = [
  "https://ultra-gadgets.vercel.app",
  "http://localhost:5173",
];

// email-এর link কোন সাইটে যাবে: যে সাইট থেকে অনুরোধ এসেছে (local হলে local), না হলে আসল সাইট
const clientUrlFor = (req) => {
  const origin = req.headers.origin;
  return allowedOrigins.includes(origin) ? origin : allowedOrigins[0];
};

module.exports = { allowedOrigins, clientUrlFor };
