import type { ReactNode } from "react";
import { requireAdmin } from "@/lib/auth-helpers";
import { redirectToEditor } from "@/lib/editor-redirect";
import AdminGuard from "./admin-guard";

export default async function AdminSectionLayout({ children }: { children: ReactNode }) {
  if (!(await requireAdmin())) await redirectToEditor();
  return <AdminGuard>{children}</AdminGuard>;
}
