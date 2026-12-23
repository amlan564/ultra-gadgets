import { useCallback, useEffect, useState } from "react";

const MINUTE = 60 * 1000;

/**
 * বারবার ভুলের পরে server 429 দিলে কতক্ষণ অপেক্ষা করতে হবে তার হিসাব।
 * lock(seconds): অপেক্ষা শুরু; locked: এখনো অপেক্ষার মধ্যে কিনা;
 * minutesLeft: বাকি মিনিট (প্রতি কয়েক সেকেন্ডে বদলায়, শেষ হলে নিজে থেকে খুলে যায়)
 */
const useRetryLock = () => {
  const [until, setUntil] = useState(0);
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    if (!until) return;
    const timer = setInterval(() => {
      const current = Date.now();
      setNow(current);
      if (current >= until) setUntil(0);
    }, 5000);
    return () => clearInterval(timer);
  }, [until]);

  const lock = useCallback((seconds) => {
    const current = Date.now();
    setNow(current);
    setUntil(current + Math.max(60, Number(seconds) || 15 * 60) * 1000);
  }, []);

  const locked = until > now;
  const minutesLeft = locked
    ? Math.max(1, Math.ceil((until - now) / MINUTE))
    : 0;
  return { locked, minutesLeft, lock };
};

export default useRetryLock;
