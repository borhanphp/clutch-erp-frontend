import type { Metadata } from "next";
import { Suspense } from "react";
import { ArrowLeftRight, BarChart3, Building2, ShieldCheck } from "lucide-react";
import { LogoMark } from "@/components/layout/logo";
import { LoginForm } from "./login-form";

export const metadata: Metadata = { title: "Sign in" };

const features = [
  { icon: Building2, title: "One organization, many companies", text: "Separate catalogs, partners and numbering for every company." },
  { icon: ArrowLeftRight, title: "Branch-level stock", text: "Live on-hand per location with transfers that track goods in transit." },
  { icon: BarChart3, title: "Costing you can trust", text: "Weighted-average cost and a full movement ledger behind every number." },
  { icon: ShieldCheck, title: "Role-based access", text: "Admins, managers and staff only see the companies and branches they work in." },
];

export default function LoginPage() {
  return (
    <div className="flex min-h-screen">
      <section className="relative hidden w-[52%] overflow-hidden bg-sidebar text-white lg:flex lg:flex-col">

        <div className="relative flex items-center gap-3 px-12 pt-12">
          <LogoMark />
          <span className="text-lg font-bold tracking-tight">Clutch Inventory</span>
        </div>

        <div className="relative my-auto px-12 py-10">
          <p className="mb-4 inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/5 px-3 py-1 text-xs font-medium text-stone-300">
            <span className="h-1.5 w-1.5 rounded-full bg-[var(--sidebar-accent)]" /> Multi-company inventory cloud
          </p>
          <h1 className="max-w-lg text-[42px] leading-[1.08] font-bold tracking-tight">
            Every company. Every branch.{" "}
            <span className="text-[var(--sidebar-accent)]">One source of truth.</span>
          </h1>
          <p className="mt-4 max-w-md text-[15px] leading-relaxed text-stone-400">
            Purchasing, sales, transfers and stock control for your whole group — with the numbers rolled up exactly the way you need them.
          </p>

          <div className="mt-10 grid max-w-xl grid-cols-2 gap-x-8 gap-y-6 border-t border-[var(--sidebar-line)] pt-8">
            {features.map(({ icon: Icon, title, text }) => (
              <div key={title}>
                <Icon className="mb-2.5 h-[18px] w-[18px] text-[var(--sidebar-accent)]" />
                <p className="text-sm font-semibold">{title}</p>
                <p className="mt-1 text-xs leading-relaxed text-stone-400">{text}</p>
              </div>
            ))}
          </div>
        </div>

        <p className="relative px-12 pb-10 text-xs text-stone-500">© Clutch Group. All rights reserved.</p>
      </section>

      <section className="flex flex-1 items-center justify-center px-6 py-12">
        <div className="w-full max-w-[400px]">
          <div className="mb-8 flex items-center gap-3 lg:hidden">
            <LogoMark />
            <span className="text-lg font-bold">Clutch Inventory</span>
          </div>
          <h2 className="text-2xl font-bold tracking-tight">Welcome back</h2>
          <p className="mt-1.5 text-sm text-muted">Sign in to manage stock across your companies and branches.</p>
          <Suspense>
            <LoginForm />
          </Suspense>
        </div>
      </section>
    </div>
  );
}
