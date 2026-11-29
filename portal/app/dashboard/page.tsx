import { requireAdmin, requireAuth } from "@/lib/auth-helpers";
import { redirectToEditor } from "@/lib/editor-redirect";
import { redirect } from "next/navigation";

export const dynamic = "force-dynamic";

export default async function DashboardPage() {
  const session = await requireAuth();
  if (!session) redirect("/login");
  if (await requireAdmin()) redirect("/dashboard/admin");
  await redirectToEditor();
}
