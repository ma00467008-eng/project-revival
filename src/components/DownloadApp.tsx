import { useEffect, useState } from "react";

/** Path of the real Android app. Upload your APK to public/app.apk on GitHub. */
export const APK_URL = "/WinZO%20VIP.apk";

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

function DownloadGlyph({ className = "w-4 h-4" }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
      <path d="M12 3v12" /><path d="M7 10l5 5 5-5" /><path d="M5 20h14" />
    </svg>
  );
}

/** Header button that opens the Quick / Complete download sheet. Hidden inside the installed app. */
export function DownloadAppButton({ toast }: { toast: (m: string) => void }) {
  const [open, setOpen] = useState(false);
  const [hide, setHide] = useState(false);
  useEffect(() => setHide(isRunningAsApp()), []);
  if (hide) return null;
  return (
    <>
      <button
        onClick={() => setOpen(true)}
        className="h-9 pl-2.5 pr-3 rounded-full flex items-center gap-1 text-[11px] font-black text-[#15131E] bg-gradient-to-r from-[#21D9CC] to-[#BED921] shadow-[0_0_12px_rgba(33,217,204,0.35)] active:scale-95 transition"
        aria-label="Download app"
      >
        <DownloadGlyph className="w-3.5 h-3.5" />
        APP
      </button>
      {open && <DownloadSheet onClose={() => setOpen(false)} toast={toast} />}
    </>
  );
}

function DownloadSheet({ onClose, toast }: { onClose: () => void; toast: (m: string) => void }) {
  const [, force] = useState(0);
  const [iosHelp, setIosHelp] = useState(false);
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    const l = () => force((n) => n + 1);
    listeners.add(l);
    return () => { listeners.delete(l); };
  }, []);

  const quick = async () => {
    if (deferred) {
      const ev = deferred;
      await ev.prompt();
      const choice = await ev.userChoice.catch(() => ({ outcome: "dismissed" }));
      deferred = null;
      if (choice.outcome === "accepted") { toast("App added to your home screen"); onClose(); }
      return;
    }
    if (isIOS()) { setIosHelp(true); return; }
    let inFrame = false;
    try { inFrame = window.self !== window.top; } catch { inFrame = true; }
    if (inFrame) { toast("Open the published website on your phone to install"); return; }
    setIosHelp(true); // generic manual steps (already installed or browser without prompt)
  };

  const complete = async () => {
    if (isIOS()) { toast("The full APK is for Android. On iPhone use Quick download."); return; }
    setBusy(true);
    try {
      const r = await fetch(APK_URL, { method: "HEAD", cache: "no-store" });
      const type = r.headers.get("content-type") || "";
      if (!r.ok || type.includes("text/html")) { toast("Full APK is coming soon. Please use Quick download."); return; }
      const a = document.createElement("a");
      a.href = APK_URL;
      a.download = "WinZO.apk";
      document.body.appendChild(a);
      a.click();
      a.remove();
      toast("Download started. Open the file to install.");
      onClose();
    } catch {
      toast("Download failed. Please try again.");
    } finally {
      setBusy(false);
    }
  };

  const ios = isIOS();
  return (
    <div className="fixed inset-0 z-[300] flex items-end justify-center bg-black/65" onClick={onClose}>
      <div
        className="w-full max-w-md rounded-t-[22px] px-4 pt-3 pb-6 border-t border-white/[0.06]"
        style={{ background: "linear-gradient(180deg,#2A2537 0%,#1D1A28 100%)" }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mx-auto mb-3 h-1 w-10 rounded-full bg-white/15" />
        <div className="flex items-center gap-3 mb-4">
          <img src="/icon-192.png" alt="" className="w-12 h-12 rounded-[12px] ring-1 ring-white/10" />
          <div className="min-w-0 flex-1">
            <div className="text-white font-black text-[16px] leading-tight">Download WinZO App</div>
            <div className="text-[#9EA2A8] text-[11.5px] mt-0.5">Faster login, one-tap access, exclusive gifts</div>
          </div>
          <button onClick={onClose} className="w-8 h-8 rounded-full bg-white/[0.06] text-[#9EA2A8] text-lg leading-none" aria-label="Close">×</button>
        </div>

        {iosHelp ? (
          <div className="rounded-2xl bg-[#161420] border border-white/[0.06] p-4 text-[13px] text-[#D8DAE0] space-y-2.5">
            <div className="text-white font-black text-[14px] mb-1">Add to home screen</div>
            {ios ? (
              <>
                <div>1. Open this site in <b className="text-white">Safari</b>.</div>
                <div>2. Tap the <b className="text-white">Share</b> button at the bottom.</div>
                <div>3. Choose <b className="text-white">Add to Home Screen</b>, then <b className="text-white">Add</b>.</div>
              </>
            ) : (
              <>
                <div>1. Open this site in <b className="text-white">Chrome</b>.</div>
                <div>2. Tap the <b className="text-white">⋮ menu</b> at the top right.</div>
                <div>3. Choose <b className="text-white">Install app</b> or <b className="text-white">Add to Home screen</b>.</div>
              </>
            )}
            <button onClick={() => setIosHelp(false)} className="mt-2 w-full h-10 rounded-full bg-white/[0.06] text-white font-bold">Back</button>
          </div>
        ) : (
          <div className="space-y-3">
            <button onClick={quick} className="w-full flex items-center gap-3 rounded-2xl p-3.5 text-left bg-[#161420] border border-[#21D9CC]/30 active:scale-[0.99] transition">
              <div className="w-11 h-11 rounded-xl flex items-center justify-center bg-gradient-to-br from-[#21D9CC] to-[#BED921] text-[#15131E]">
                <svg viewBox="0 0 24 24" className="w-6 h-6" fill="currentColor"><path d="M13 2L4 14h7l-1 8 9-12h-7l1-8z" /></svg>
              </div>
              <div className="flex-1 min-w-0">
                <div className="text-white font-black text-[14.5px]">Quick download</div>
                <div className="text-[#9EA2A8] text-[11.5px] mt-0.5">Installs instantly as a home screen app. No storage needed.</div>
              </div>
              <span className="text-[10px] font-black px-2 py-1 rounded-full bg-[#21D9CC]/15 text-[#21D9CC]">FAST</span>
            </button>

            <button onClick={complete} disabled={busy} className="w-full flex items-center gap-3 rounded-2xl p-3.5 text-left bg-[#161420] border border-[#FFDE30]/30 active:scale-[0.99] transition disabled:opacity-60">
              <div className="w-11 h-11 rounded-xl flex items-center justify-center bg-gradient-to-br from-[#FFDE30] to-[#FFA500] text-[#15131E]">
                <DownloadGlyph className="w-6 h-6" />
              </div>
              <div className="flex-1 min-w-0">
                <div className="text-white font-black text-[14.5px]">{busy ? "Checking…" : "Complete download"}</div>
                <div className="text-[#9EA2A8] text-[11.5px] mt-0.5">Full Android APK. Runs as its own app, without the browser.</div>
              </div>
              <span className="text-[10px] font-black px-2 py-1 rounded-full bg-[#FFDE30]/15 text-[#FFDE30]">APK</span>
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

/**
 * PakVIP-style download bar pinned above the bottom navigation on the home page.
 * Closing it hides it until the user leaves home and comes back (the parent
 * only renders it on the home tab, so the closed state resets automatically).
 */
export function DownloadAppBar({ toast }: { toast: (m: string) => void }) {
  const [open, setOpen] = useState(false);
  const [closed, setClosed] = useState(false);
  const [hide, setHide] = useState(true);
  useEffect(() => setHide(isRunningAsApp()), []);
  if (hide || closed) return open ? <DownloadSheet onClose={() => setOpen(false)} toast={toast} /> : null;
  return (
    <>
      {/* spacer so the last home content isn't covered by the bar */}
      <div className="h-[58px]" aria-hidden />
      <div className="fixed left-1/2 -translate-x-1/2 w-full max-w-md z-40 px-2.5" style={{ bottom: "calc(62px + env(safe-area-inset-bottom, 0px))" }}>
        <div
          className="flex items-center gap-2.5 h-[52px] pl-2 pr-2 rounded-[12px] border border-white/[0.08] shadow-[0_-4px_18px_rgba(0,0,0,0.45)]"
          style={{ background: "linear-gradient(90deg,#2B2639 0%,#221F2E 100%)" }}
        >
          <button
            onClick={() => setClosed(true)}
            className="w-6 h-6 flex-shrink-0 rounded-full flex items-center justify-center text-[#9EA2A8] bg-white/[0.06] active:scale-90 transition"
            aria-label="Close"
          >
            <svg viewBox="0 0 24 24" className="w-3.5 h-3.5" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round"><path d="M6 6l12 12M18 6L6 18" /></svg>
          </button>
          <img src="/icon-192.png" alt="" className="w-9 h-9 rounded-[9px] flex-shrink-0 ring-1 ring-white/10" />
          <div className="flex-1 min-w-0 leading-tight">
            <div className="text-white font-black text-[13px] truncate">Download WinZO APP</div>
            <div className="text-[#9EA2A8] text-[10.5px] truncate">Faster login & exclusive gifts</div>
          </div>
          <button
            onClick={() => setOpen(true)}
            className="h-8 px-3.5 flex-shrink-0 rounded-full flex items-center gap-1 text-[12px] font-black text-[#15131E] bg-gradient-to-r from-[#21D9CC] to-[#BED921] shadow-[0_0_12px_rgba(33,217,204,0.35)] active:scale-95 transition"
          >
            <DownloadGlyph className="w-3.5 h-3.5" />
            Download
          </button>
        </div>
      </div>
      {open && <DownloadSheet onClose={() => setOpen(false)} toast={toast} />}
    </>
  );
}
