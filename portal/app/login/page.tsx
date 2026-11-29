import { getServerSession } from "next-auth";
import { redirect } from "next/navigation";
import { authOptions } from "@/lib/auth";
import { resolveCallbackUrl } from "@/lib/callback-url";
import LoginClient from "@/components/LoginClient";
import { editorPublicUrl } from "@/lib/staff-login";

const PSS_SIGN_IN_ERROR = "Please sign in with your PSS Google account.";
const SIGNED_OUT_NOTICE =
  "You're signed out of BytePaper. On a shared computer, also sign out of your Google account.";

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ callbackUrl?: string; error?: string; signedOut?: string }>;
}) {
  const params = await searchParams;
  const nextAuthUrl = process.env.NEXTAUTH_URL ?? "http://localhost:3002/portal/api/auth";
  const destination = resolveCallbackUrl(params.callbackUrl, nextAuthUrl);
  const session = await getServerSession(authOptions);
  if (session) redirect(editorPublicUrl());
  return (
    <LoginClient
      callbackUrl={params.callbackUrl?.trim() ? params.callbackUrl : destination}
      errorMessage={params.error ? PSS_SIGN_IN_ERROR : null}
      signedOutMessage={params.signedOut === "1" ? SIGNED_OUT_NOTICE : null}
    />
  );
}
