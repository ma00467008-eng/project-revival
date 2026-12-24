import { useEffect, useRef, useState } from "react";

/** Path of the real Android app (public/92flash.apk on GitHub, built for 92flash11.site). */
export const APK_URL = "/star-club.apk";
const BANNER = "/pakvip/download-banner.png";

type InstallEvent = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: string }> };

// Chrome fires this once, often before React mounts, so catch it at load time.
let deferred: InstallEvent | null = null;
const listeners = new Set<() => void>();
if (typeof window !== "undefined") {
  window.addEventListener("beforeinstallprompt", (e) => {
    e.preventDefault();
    deferred = e as InstallEvent;
    listeners.forEach((l) => l());
  });
  window.addEventListener("appinstalled", () => {
    deferred = null;
    listeners.forEach((l) => l());
  });
}

/** Registers the service worker (skipped inside the Lovable editor preview). */
export function useRegisterAppWorker() {
  useEffect(() => {
    if (typeof window === "undefined" || !("serviceWorker" in navigator)) return;
    let inFrame = false;
    try { inFrame = window.self !== window.top; } catch { inFrame = true; }
    if (inFrame) return;
    navigator.serviceWorker.register("/sw.js").catch(() => {});
  }, []);
}

const isIOS = () =>
  typeof navigator !== "undefined" &&
  (/iphone|ipad|ipod/i.test(navigator.userAgent) ||
    (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1));

export const isRunningAsApp = () =>
  typeof window !== "undefined" &&
  (window.matchMedia?.("(display-mode: standalone)").matches ||
    (navigator as unknown as { standalone?: boolean }).standalone === true ||
    /wv\)|; wv/.test(navigator.userAgent) ||
    document.referrer.startsWith("android-app://"));

/** Full-screen download page, modelled on PakVIP's Download Center (without Version history). */
function DownloadCenter({ onClose, toast }: { onClose: () => void; toast: (m: string) => void }) {
  const [busy, setBusy] = useState(false);
  const closeRef = useRef(onClose);
  closeRef.current = onClose;

  // Close with the phone's back button too.
  useEffect(() => {
    if (typeof window === "undefined") return;
    window.history.pushState({ dlc: 1 }, "");
    const onPop = () => closeRef.current();
    window.addEventListener("popstate", onPop);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("popstate", onPop);
      document.body.style.overflow = prev;
    };
  }, []);
  const back = () => {
    if (typeof window !== "undefined" && window.history.state?.dlc) window.history.back();
    else closeRef.current();
  };

  const quick = async () => {
    if (deferred) {
      const ev = deferred;
      await ev.prompt();
      const choice = await ev.userChoice.catch(() => ({ outcome: "dismissed" }));
      deferred = null;
      if (choice.outcome === "accepted") toast("App added to your home screen");
      return;
    }
    let inFrame = false;
    try { inFrame = window.self !== window.top; } catch { inFrame = true; }
    if (inFrame) { toast("Open the published website on your phone to install"); return; }
    if (isRunningAsApp()) { toast("The app is already installed"); return; }
    if (isIOS()) { toast("In Safari tap Share, then Add to Home Screen"); return; }
    toast("Open the browser menu ⋮ and tap Install app / Add to Home screen");
  };

  const complete = async () => {
    if (isIOS()) { toast("Complete installation is for Android. On iPhone use Quick installation."); return; }
    setBusy(true);
    try {
      const r = await fetch(APK_URL, { method: "HEAD", cache: "no-store" });
      const type = r.headers.get("content-type") || "";
      if (!r.ok || type.includes("text/html")) { toast("Complete installation is coming soon. Please use Quick installation."); return; }
      const a = document.createElement("a");
      a.href = APK_URL;
      a.download = "Star Club.apk";
      document.body.appendChild(a);
      a.click();
      a.remove();
      toast("Download started. Open the file to install.");
    } catch {
      toast("Download failed. Please try again.");
    } finally {
      setBusy(false);
    }
  };

  const btn =
    "mx-auto flex items-center justify-center gap-[6px] w-[78.75%] h-[47px] rounded-full text-[#FFFFFF] text-[15px] font-semibold active:opacity-80 transition disabled:opacity-60";

  return (
    <div className="fixed inset-0 z-[300] flex justify-center bg-[#1A1918]">
      <div className="relative w-full max-w-md h-full overflow-y-auto bg-[#1A1918]">
        <div className="sticky top-0 z-10 h-[49px] flex items-center justify-center bg-[#222121]">
          <button onClick={back} aria-label="Back" className="absolute left-[13px] top-0 h-[49px] w-8 flex items-center text-[#F5F3F0]">
            <svg viewBox="0 0 24 24" className="w-[19px] h-[19px]" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><path d="M15 5l-7 7 7 7" /></svg>
          </button>
          <div className="text-[#F5F3F0] text-[19px] leading-none">Download page</div>
        </div>

        <div className="px-[13px] pt-[28px]">
          <img src={BANNER} alt="Download popular app games" className="block w-full h-auto rounded-[10px]" />
        </div>

        <div className="mt-[32px] space-y-[17px]">
          <button onClick={quick} className={btn} style={{ background: "#F6AF0B" }}>
            <svg viewBox="0 0 24 24" className="w-[15px] h-[15px]" fill="currentColor"><path d="M14 2L4.5 13.5h6.5L9.5 22 19.5 10H13l1-8z" /></svg>
            Quick installation
          </button>
          <button onClick={complete} disabled={busy} className={btn} style={{ background: "linear-gradient(180deg,#F95959 0%,#F95959 100%)" }}>
            <svg viewBox="0 0 24 24" className="w-[15px] h-[15px]" fill="currentColor"><path d="M11 3h2v9.2l3.3-3.3 1.4 1.4L12 16l-5.7-5.7 1.4-1.4 3.3 3.3V3z" /><path d="M4 15h2v4h12v-4h2v6H4v-6z" /></svg>
            {busy ? "Checking…" : "Complete installation"}
          </button>
        </div>
      </div>
    </div>
  );
}

/**
 * PakVIP-style "Add to desktop" pill above the bottom navigation on the home page.
 * Closing it hides it until the user leaves home and comes back (the parent
 * only renders it on the home tab, so the closed state resets automatically).
 */
export function DownloadAppBar({ toast }: { toast: (m: string) => void }) {
  const [page, setPage] = useState(false);
  const [closed, setClosed] = useState(false);
  const [hide, setHide] = useState(true);
  useEffect(() => setHide(isRunningAsApp()), []);
  const center = page ? <DownloadCenter onClose={() => setPage(false)} toast={toast} /> : null;
  if (hide || closed) return center;
  return (
    <>
      {/* spacer so the last home content isn't covered by the pill */}
      <div className="h-[56px]" aria-hidden />
      <div className="fixed left-1/2 -translate-x-1/2 z-40" style={{ bottom: "calc(74px + env(safe-area-inset-bottom, 0px))" }}>
        <div className="relative">
          <button
            onClick={() => setPage(true)}
            className="flex items-center gap-[6px] h-[43px] px-[11px] rounded-full whitespace-nowrap shadow-[0_4px_14px_rgba(0,0,0,0.35)] active:scale-95 transition"
            style={{ background: "linear-gradient(180deg,#F0960E 0%,#F5B73B 100%)", minWidth: 196 }}
          >
            <img src="/icon-192.png" alt="Star Club" className="w-[26px] h-[26px] rounded-[6px] flex-shrink-0" />
            <span className="flex-1 text-center text-[#F5F3F0] text-[13px] font-bold">Add to desktop</span>
          </button>
          <button
            onClick={() => setClosed(true)}
            aria-label="Close"
            className="absolute -top-[7px] -right-[7px] w-[18px] h-[18px] rounded-full flex items-center justify-center bg-[#222121] text-[#F5F3F0] border border-[#454037] active:scale-90"
          >
            <svg viewBox="0 0 24 24" className="w-[10px] h-[10px]" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round"><path d="M6 6l12 12M18 6L6 18" /></svg>
          </button>
        </div>
      </div>
      {center}
    </>
  );
}
