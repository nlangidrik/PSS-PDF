import { useTranslation } from "react-i18next";
import type {
  QuickNavAccountAction,
  QuickNavAccountHeader,
} from "@editor/contexts/QuickNavHostContext";
import {
  isPortalAdmin,
  usePortalSession,
} from "@editor/hooks/usePortalSession";

export interface AccountMenuState {
  header?: QuickNavAccountHeader;
  actions: QuickNavAccountAction[];
}

export function useAccountMenuState(): AccountMenuState {
  const { t } = useTranslation();
  const portal = usePortalSession();
  const actions: QuickNavAccountAction[] = [];
  if (portal && isPortalAdmin(portal.role)) {
    actions.push({
      id: "admin-dashboard",
      label: t("quickNav.accountMenu.adminDashboard", "Admin dashboard"),
      icon: "shield",
      onSelect: () => {
        window.location.assign("/portal/admin");
      },
    });
  }
  return { actions };
}
