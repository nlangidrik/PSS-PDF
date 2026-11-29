"use client";

import type { ReactNode } from "react";
import { useEffect } from "react";
import { useSession } from "next-auth/react";

export default function AdminGuard({ children }: { children: ReactNode }) {
  const { data: session, status } = useSession();
  const role = session?.user?.role;

  useEffect(() => {
    if (status === "authenticated" && role !== "ADMIN") {
      // router.push stays inside basePath, and the editor is the site root.
      // eslint-disable-next-line @next/next/no-location-assign-relative-destination -- leaves /portal
      window.location.assign(`${window.location.origin}/`);
    }
  }, [status, role]);

  if (status !== "authenticated" || role !== "ADMIN") return null;
  return <>{children}</>;
}
