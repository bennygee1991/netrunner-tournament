"use client";

import { useEffect, useState } from "react";

/** "🏆 X wins the night!" for a few seconds, if the night was finished just now. */
export function WinToast({ winner, finishedAt }: { winner: string; finishedAt: string }) {
  const [show, setShow] = useState(false);
  useEffect(() => {
    if (Date.now() - Date.parse(finishedAt) > 2 * 60 * 1000) return;
    const key = `won:${finishedAt}`;
    try {
      if (sessionStorage.getItem(key)) return;
      sessionStorage.setItem(key, "1");
    } catch {
      // Private mode: show it anyway.
    }
    const open = setTimeout(() => setShow(true), 0);
    const close = setTimeout(() => setShow(false), 8000);
    return () => {
      clearTimeout(open);
      clearTimeout(close);
    };
  }, [finishedAt]);
  if (!show) return null;
  return (
    <div
      role="status"
      className="fixed inset-x-4 bottom-20 z-50 mx-auto max-w-md rounded border-2 border-warn bg-surface px-4 py-3 text-center font-bold text-warn shadow-lg"
    >
      🏆 {winner} wins the night!
    </div>
  );
}
