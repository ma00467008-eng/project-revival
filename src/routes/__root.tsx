import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  Outlet,
  Link,
  createRootRouteWithContext,
  useRouter,
  HeadContent,
  Scripts,
  type ErrorComponentProps,
} from "@tanstack/react-router";
import { useEffect, type ReactNode } from "react";

import appCss from "../styles.css?url";
import { reportLovableError } from "../lib/lovable-error-reporting";

function NotFoundComponent() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4">
      <div className="max-w-md text-center">
        <h1 className="text-7xl font-bold text-foreground">404</h1>
        <h2 className="mt-4 text-xl font-semibold text-foreground">Page not found</h2>
        <p className="mt-2 text-sm text-muted-foreground">
          The page you're looking for doesn't exist or has been moved.
        </p>
        <div className="mt-6">
          <Link
            to="/$" params={{ _splat: "" }}
            className="inline-flex items-center justify-center rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90"
          >
            Go home
          </Link>
        </div>
      </div>
    </div>
  );
}

function ErrorComponent({ error, reset }: ErrorComponentProps) {
  console.error(error);
  const router = useRouter();
  useEffect(() => {
    reportLovableError(error, { boundary: "tanstack_root_error_component" });
  }, [error]);

  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4">
      <div className="max-w-md text-center">
        <h1 className="text-xl font-semibold tracking-tight text-foreground">
          This page didn't load
        </h1>
        <p className="mt-2 text-sm text-muted-foreground">
          Something went wrong on our end. You can try refreshing or head back home.
        </p>
        <div className="mt-6 flex flex-wrap justify-center gap-2">
          <button
            onClick={() => {
              router.invalidate();
              reset();
            }}
            className="inline-flex items-center justify-center rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90"
          >
            Try again
          </button>
          <a
            href="/"
            className="inline-flex items-center justify-center rounded-md border border-input bg-background px-4 py-2 text-sm font-medium text-foreground transition-colors hover:bg-accent"
          >
            Go home
          </a>
        </div>
      </div>
    </div>
  );
}

export const Route = createRootRouteWithContext<{ queryClient: QueryClient }>()({
  head: () => ({
    // Each content route, / included, must still set its own head(). Never add og:image or
    // twitter:image here: every page without its own would inherit the root's preview image.
    meta: [
      { charSet: "utf-8" },
      { name: "viewport", content: "width=device-width, initial-scale=1, maximum-scale=1, minimum-scale=1, user-scalable=no, viewport-fit=cover" },
      { title: "Star Club - Best Online Gaming in Pakistan, Free bonus games Pakistan" },
      {
        name: "description",
        content: "Star Club - Best Online Gaming in Pakistan, Free bonus games Pakistan",
      },
      { name: "author", content: "Star Club" },
      { name: "theme-color", content: "#1A1918" },
      { name: "mobile-web-app-capable", content: "yes" },
      { name: "apple-mobile-web-app-capable", content: "yes" },
      { name: "apple-mobile-web-app-title", content: "Star Club" },
      { name: "apple-mobile-web-app-status-bar-style", content: "black-translucent" },
      {
        property: "og:title",
        content: "Star Club - Best Online Gaming in Pakistan, Free bonus games Pakistan",
      },
      {
        property: "og:description",
        content: "Star Club - Best Online Gaming in Pakistan, Free bonus games Pakistan",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
    links: [
      {
        rel: "stylesheet",
        href: appCss,
      },
      { rel: "icon", href: "/icon-192.png", type: "image/png" },
      { rel: "manifest", href: "/manifest.webmanifest" },
      { rel: "apple-touch-icon", href: "/apple-touch-icon.png" },
    ],
  }),
  shellComponent: RootShell,
  component: RootComponent,
  notFoundComponent: NotFoundComponent,
  errorComponent: ErrorComponent,
});

// Phones narrower than this (in CSS pixels) get the whole site scaled down to fit.
const MOBILE_DESIGN_WIDTH = 430;

function RootShell({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <head>
        <HeadContent />
        {/* Mobile size: phones narrower than the design width show the whole app scaled down
            evenly, like other mobile game sites. Wider screens keep their normal size. */}
        <script
          dangerouslySetInnerHTML={{
            __html: `(function(){var W=MOBILE_DESIGN_WIDTH;function want(){var sw=Math.min(screen.width,screen.height);if(window.matchMedia&&matchMedia('(orientation: landscape)').matches)sw=Math.max(screen.width,screen.height);return sw<W?'width='+W+', user-scalable=no, viewport-fit=cover':'width=device-width, initial-scale=1, maximum-scale=1, minimum-scale=1, user-scalable=no, viewport-fit=cover';}function fit(){var c=want();var ms=document.querySelectorAll('meta[name="viewport"]');for(var i=0;i<ms.length;i++){if(ms[i].getAttribute('content')!==c)ms[i].setAttribute('content',c);}}fit();try{new MutationObserver(fit).observe(document.head,{childList:true,subtree:true,attributes:true,attributeFilter:['content']});}catch(e){}window.addEventListener('orientationchange',function(){setTimeout(fit,150);});})();`.replace("MOBILE_DESIGN_WIDTH", String(MOBILE_DESIGN_WIDTH)),
          }}
        />
      </head>
      <body>
        {children}
        <Scripts />
      </body>
    </html>
  );
}

// Keeps the site at its normal size on phones: blocks two-finger pinch zoom,
// and the iPhone gesture zoom; double-tap zoom is off through CSS touch-action (iOS ignores user-scalable=no).
function useNoZoom() {
  useEffect(() => {
    const stop = (e: Event) => e.preventDefault();
    const pinch = (e: TouchEvent) => { if (e.touches.length > 1) e.preventDefault(); };
    const ctrlWheel = (e: WheelEvent) => { if (e.ctrlKey) e.preventDefault(); };
    document.addEventListener("gesturestart", stop, { passive: false } as AddEventListenerOptions);
    document.addEventListener("gesturechange", stop, { passive: false } as AddEventListenerOptions);
    document.addEventListener("touchstart", pinch, { passive: false });
    document.addEventListener("touchmove", pinch, { passive: false });
    document.addEventListener("wheel", ctrlWheel, { passive: false });
    return () => {
      document.removeEventListener("gesturestart", stop);
      document.removeEventListener("gesturechange", stop);
      document.removeEventListener("touchstart", pinch);
      document.removeEventListener("touchmove", pinch);
      document.removeEventListener("wheel", ctrlWheel);
    };
  }, []);
}

function RootComponent() {
  const { queryClient } = Route.useRouteContext();
  useNoZoom();

  return (
    <QueryClientProvider client={queryClient}>
      {/* Required: nested routes render here. Removing <Outlet /> breaks all child routes. */}
      <Outlet />
    </QueryClientProvider>
  );
}
