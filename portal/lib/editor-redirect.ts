import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { editorPublicUrl } from "@/lib/staff-login";

/**
 * Send the browser to the editor. A relative `redirect("/")` stays inside
 * `basePath` (`/portal`), so the target has to be an absolute site URL.
 */
export async function redirectToEditor(): Promise<never> {
  const configured = editorPublicUrl();
  if (configured.includes("://")) redirect(configured);

  const requestHeaders = await headers();
  const host = (requestHeaders.get("x-forwarded-host") ?? requestHeaders.get("host") ?? "")
    .split(",")[0]
    ?.trim();
  const proto = (requestHeaders.get("x-forwarded-proto") ?? "https").split(",")[0]?.trim() || "https";
  const path = configured.startsWith("/") ? configured : "/";
  if (host) redirect(`${proto}://${host}${path}`);
  redirect(path);
}
