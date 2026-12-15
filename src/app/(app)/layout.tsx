import { Suspense } from "react";
import { AppShell } from "@/components/layout/app-shell";
import { Splash } from "@/components/layout/logo";

export default function AppLayout({ children }: LayoutProps<"/">) {
  return (
    <Suspense fallback={<Splash />}>
      <AppShell>{children}</AppShell>
    </Suspense>
  );
}
