import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { useAuth } from "@editor/auth/UseSession";
import {
  useProfilePictureLoading,
  useProfilePictureUrl,
} from "@editor/hooks/useProfilePictureUrl";
import { useAppConfig } from "@editor/contexts/AppConfigContext";
import { accountService } from "@editor/services/accountService";
import {
  portalDisplayName,
  usePortalSession,
} from "@editor/hooks/usePortalSession";

export interface AccountIdentity {
  /** Never empty — falls back to a generic "User" so a row is never blank. */
  displayName: string;
  profilePictureUrl: string | null;
  /** Portal mailbox, when the portal session supplied the name. */
  email: string | null;
  isAnonymous: boolean;
  /** Display values may be placeholders until the session, name and picture resolve. */
  loading: boolean;
}

/**
 * The signed-in identity as the UI should draw it: one name and one picture,
 * resolved the same way everywhere. Every surface that shows "who am I" (the
 * editor and processor sidebar footers, the account settings page) reads this,
 * so a user can't see one initial in the sidebar and a different one in
 * settings.
 *
 * Resolution order for the name: the auth layer's own displayName, then the
 * portal session, then the proprietary REST endpoint, then a generic last
 * resort. A failed portal session leaves that generic name in place.
 */
export function useAccountIdentity(): AccountIdentity {
  const { t } = useTranslation();
  const { config, loading: configLoading } = useAppConfig();
  const {
    displayName: authDisplayName,
    isAnonymous,
    loading: authLoading,
  } = useAuth();
  const profilePictureUrl = useProfilePictureUrl();
  const profilePictureLoading = useProfilePictureLoading();
  const portalUser = usePortalSession();
  const portalName = portalUser ? portalDisplayName(portalUser) : null;
  const portalIdentity = !authDisplayName && Boolean(portalName);
  const [accountUsername, setAccountUsername] = useState<
    string | null | undefined
  >(undefined);

  useEffect(() => {
    if (authLoading || !config?.enableLogin || authDisplayName) {
      setAccountUsername(undefined);
      return;
    }
    let active = true;
    accountService
      .getAccountData()
      .then((data) => {
        if (active) setAccountUsername(data?.username ?? null);
      })
      .catch(() => {
        if (active) setAccountUsername(null);
      });
    return () => {
      active = false;
    };
  }, [config?.enableLogin, authDisplayName, authLoading]);

  return {
    displayName:
      authDisplayName ??
      portalName ??
      accountUsername ??
      t("auth.displayName.user", "User"),
    profilePictureUrl:
      profilePictureUrl ?? (portalIdentity ? (portalUser?.image ?? null) : null),
    email: portalIdentity ? (portalUser?.email ?? null) : null,
    isAnonymous,
    loading:
      authLoading ||
      profilePictureLoading ||
      (!authDisplayName &&
        (configLoading ||
          (config?.enableLogin === true && accountUsername === undefined))),
  };
}
