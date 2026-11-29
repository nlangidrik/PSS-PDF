/** Portal pathname, without the `/portal` base path Next has already stripped. */
export function isAdminSection(pathname: string): boolean {
  return pathname === "/dashboard/admin" || pathname.startsWith("/dashboard/admin/");
}
