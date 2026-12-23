import { Toaster as Sonner } from "sonner";

/**
 * shadcn-এর Sonner toaster। site-এ dark theme নেই, তাই device dark mode-এ থাকলেও toast সাদাই থাকে
 * (shadcn-এর আসল file next-themes দিয়ে theme বদলায়, এখানে তার দরকার নেই)।
 * রঙ index.css-এর shadcn রঙ থেকে নেওয়া; জায়গা নিচে ডানে (header/search/Cart ঢাকে না; ছোট পর্দায় নিচে পুরো চওড়া)
 */
const Toaster = (props) => (
  <Sonner
    theme="light"
    position="bottom-right"
    className="toaster group"
    style={{
      "--normal-bg": "var(--color-popover)",
      "--normal-text": "var(--color-popover-foreground)",
      "--normal-border": "var(--color-border)",
    }}
    toastOptions={{
      classNames: {
        // Undo-র মতো বোতাম site-এর সবুজ রঙে
        actionButton: "!bg-[#00684a] !text-white",
      },
    }}
    {...props}
  />
);

export { Toaster };
