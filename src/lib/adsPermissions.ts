const ADS_BYPASS_TEAM_ROLES = new Set(["SUPER_ADMIN", "ADMIN"])

export function hasAdsPermission(
  permission: string,
  permissions: string[],
  teamRole = localStorage.getItem("role")?.trim() ?? "",
): boolean {
  if (ADS_BYPASS_TEAM_ROLES.has(teamRole.toUpperCase())) return true
  return permissions.includes(permission)
}
