import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import LandingClient from "@/components/LandingClient";
import { redirectToEditor } from "@/lib/editor-redirect";
import { editorPublicUrl } from "@/lib/staff-login";

export default async function HomePage() {
  const session = await getServerSession(authOptions);
  if (session) await redirectToEditor();
  return <LandingClient afterLoginUrl={editorPublicUrl()} />;
}
