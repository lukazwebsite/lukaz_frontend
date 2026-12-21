"use client";

import { useCallback, useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import axiosInstance from "@/utils/axiosInstance";

// "Website On/Off" from the admin panel.
//
// Asks GET /api/site-status (never cached by the backend) when the page opens
// and then every minute. While the admin has the website switched off, a full
// screen message replaces the shop and the visitor can read why. It goes away
// by itself when the website is switched on again, or when the reopen time the
// admin set has passed. Checking in the browser keeps the 10 minute page cache
// (and the Vercel bill) exactly as it was.
//
// The backend also refuses new orders while the site is off, and axiosInstance
// fires "site-status-refresh" when that happens, so a checkout that was already
// open shows the message at once.

const POLL_MS = 60 * 1000;
const MESSENGER_LINK = "https://m.me/Lukazshopp";

// A customer coming back from the payment page must still see the result of
// the payment, even while the shop is closed.
const ALWAYS_OPEN_PATHS = ["/order-success", "/order-failed", "/international-order-success"];

const formatBack = (iso) => {
  try {
    return new Date(iso).toLocaleString("en-GB", {
      timeZone: "Asia/Dhaka",
      day: "numeric",
      month: "short",
      hour: "numeric",
      minute: "2-digit",
      hour12: true,
    });
  } catch {
    return "";
  }
};

export default function MaintenanceGate() {
  const pathname = usePathname();
  const [status, setStatus] = useState(null);

  const load = useCallback(async () => {
    try {
      const res = await axiosInstance.get("/site-status", {
        headers: { "Content-Type": "application/json" },
        params: { t: Date.now() },
      });
      const data = res?.data;

      if (data && typeof data.is_off === "boolean") {
        setStatus(data);
      }
    } catch {
      // The backend could not be reached: leave the shop as it is.
    }
  }, []);

  useEffect(() => {
    load();
    const timer = setInterval(load, POLL_MS);
    const onRefresh = () => load();
    const onVisible = () => {
      if (document.visibilityState === "visible") load();
    };

    window.addEventListener("site-status-refresh", onRefresh);
    document.addEventListener("visibilitychange", onVisible);

    return () => {
      clearInterval(timer);
      window.removeEventListener("site-status-refresh", onRefresh);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [load]);

  const closed = Boolean(status?.is_off) && !ALWAYS_OPEN_PATHS.some((p) => pathname?.startsWith(p));

  useEffect(() => {
    if (!closed) return undefined;

    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    return () => {
      document.body.style.overflow = previous;
    };
  }, [closed]);

  if (!closed) return null;

  return (
    <div
      role="alertdialog"
      aria-modal="true"
      aria-labelledby="site-off-title"
      className="fixed inset-0 z-[99999] flex items-center justify-center overflow-y-auto bg-[#1D5E41] px-6 py-10 text-center text-white"
    >
      <div className="w-full max-w-xl">
        <h1 id="site-off-title" className="text-3xl font-bold sm:text-4xl">
          {status.title || "We'll be right back"}
        </h1>

        {status.message && (
          <p className="mt-5 whitespace-pre-line text-base leading-relaxed sm:text-lg">{status.message}</p>
        )}

        {status.ends_at && (
          <p className="mt-6 inline-block rounded-full bg-white/15 px-5 py-2 text-sm font-semibold sm:text-base">
            We will be back at {formatBack(status.ends_at)}
          </p>
        )}

        <div className="mt-8">
          <a
            href={MESSENGER_LINK}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-block rounded-md border border-white/60 px-5 py-2 text-sm font-semibold hover:bg-white hover:text-[#1D5E41]"
          >
            Message us on Messenger
          </a>
        </div>
      </div>
    </div>
  );
}
