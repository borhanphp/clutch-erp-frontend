import { cn } from "@/lib/utils";

/** The organization's logo when one is uploaded, otherwise the app's mark. */
export function LogoMark({ className, src }: { className?: string; src?: string | null }) {
  if (src) {
    return (
      <div className={cn("relative flex h-9 w-9 shrink-0 items-center justify-center overflow-hidden rounded-lg bg-white", className)}>
        {/* Plain img: logos are served from the API's storage, whose host differs per deployment. */}
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={src} alt="" className="h-full w-full object-contain" />
      </div>
    );
  }
  return (
    <div className={cn("relative flex h-9 w-9 items-center justify-center rounded-lg bg-brand text-on-brand", className)}>
      <svg viewBox="0 0 24 24" fill="none" className="h-5 w-5" aria-hidden>
        <path d="M12 2.5 20.5 7v10L12 21.5 3.5 17V7L12 2.5Z" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" />
        <path d="M3.8 7.2 12 11.6l8.2-4.4M12 11.6v9.6" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" opacity=".7" />
        <path d="M16 9.4 7.8 4.9" stroke="currentColor" strokeWidth="1.8" opacity=".45" />
      </svg>
    </div>
  );
}

/** Full-screen placeholder shown while the browser-only shell loads. */
export function Splash() {
  return (
    <div className="flex min-h-screen items-center justify-center">
      <div className="flex flex-col items-center gap-4">
        <LogoMark className="h-12 w-12 animate-pulse" />
        <div className="h-1 w-40 overflow-hidden rounded-full bg-surface-3">
          <div className="skeleton h-full w-full" />
        </div>
      </div>
    </div>
  );
}
