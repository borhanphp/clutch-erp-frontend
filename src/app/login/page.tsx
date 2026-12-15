import type { Metadata } from "next";
import { Suspense } from "react";
import { LogoMark } from "@/components/layout/logo";
import { LoginForm } from "./login-form";

export const metadata: Metadata = { title: "Sign in" };

export default function LoginPage() {
  return (
    <div className="relative isolate flex min-h-screen flex-col items-center justify-center overflow-hidden px-4 py-10 sm:px-6">
      {/* Soft brand glow and a faint dot grid that fades towards the edges. */}
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 -z-10"
        style={{
          background:
            "radial-gradient(60rem 32rem at 50% -8rem, color-mix(in oklab, var(--brand) 18%, transparent), transparent 70%), radial-gradient(28rem 20rem at 100% 100%, color-mix(in oklab, var(--accent) 10%, transparent), transparent 70%)",
        }}
      />
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 -z-10 opacity-60"
        style={{
          backgroundImage: "radial-gradient(color-mix(in oklab, var(--ink) 14%, transparent) 1px, transparent 1px)",
          backgroundSize: "22px 22px",
          maskImage: "radial-gradient(ellipse 70% 60% at 50% 35%, black, transparent 75%)",
          WebkitMaskImage: "radial-gradient(ellipse 70% 60% at 50% 35%, black, transparent 75%)",
        }}
      />

      <main className="w-full max-w-[440px]">
        <div className="mb-7 flex flex-col items-center text-center">
          <LogoMark className="h-12 w-12 rounded-2xl shadow-[0_8px_24px_-6px_color-mix(in_oklab,var(--brand)_55%,transparent)] [&_svg]:h-6 [&_svg]:w-6" />
          <p className="mt-3 text-sm font-semibold tracking-tight text-ink-2">Clutch Inventory</p>
        </div>

        <div className="rounded-3xl border border-line bg-surface/90 p-6 shadow-pop backdrop-blur-sm sm:p-9">
          <div className="text-center">
            <h1 className="text-2xl font-bold tracking-tight text-ink sm:text-[28px]">Welcome back</h1>
            <p className="mt-1.5 text-sm text-muted">Sign in to manage your stock, repairs and orders.</p>
          </div>
          <Suspense>
            <LoginForm />
          </Suspense>
        </div>

        <p className="mt-6 text-center text-xs text-muted">© Clutch Inventory. All rights reserved.</p>
      </main>
    </div>
  );
}
