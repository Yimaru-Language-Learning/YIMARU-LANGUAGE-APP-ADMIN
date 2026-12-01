import type { UserApiDTO } from "../types/user.types"
import type { TeamMember } from "../types/team.types"
import type {
  BulkSendResult,
  PlatformRole,
  ScheduledNotification,
  TeamRole,
} from "../types/notification.types"
import { getUsers } from "../api/users.api"
import { getTeamMembers } from "../api/team.api"
import { formatAppDateTime, toRfc3339FromAppLocal } from "./datetime"
import { TEAM_ROLE_OPTIONS } from "./teamRoles"
import {
  platformAudienceFiltersToGetUsersParams,
  EMPTY_PLATFORM_AUDIENCE_FILTERS,
  type PlatformAudienceFilters,
} from "./platformAudienceFilters"

export const PLATFORM_ROLES: { value: PlatformRole; label: string }[] = [
  { value: "STUDENT", label: "Students" },
  { value: "OPEN_LEARNER", label: "Open learners" },
  { value: "INSTRUCTOR", label: "Instructors" },
  { value: "ADMIN", label: "Admins" },
  { value: "SUPER_ADMIN", label: "Super admins" },
  { value: "SUPPORT", label: "Support" },
]

export const TEAM_ROLES: { value: TeamRole; label: string }[] = TEAM_ROLE_OPTIONS.map(
  (option) => ({
    value: option.value as TeamRole,
    label: option.label,
  }),
)

export type NotificationAudienceMode =
  | "platform_selected"
  | "team_selected"
  | "direct"

export const IN_APP_TYPES = [
  { value: "system_alert", label: "System alert" },
  { value: "subscription_expiring", label: "Subscription expiring" },
  { value: "course_completed", label: "Course completed" },
  { value: "payment_verified", label: "Payment verified" },
] as const

export const IN_APP_LEVELS = [
  { value: "info", label: "Info" },
  { value: "warning", label: "Warning" },
  { value: "error", label: "Error" },
  { value: "success", label: "Success" },
] as const

function isRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === "object" && !Array.isArray(value)
}

export function isScheduledNotification(value: unknown): value is ScheduledNotification {
  if (!isRecord(value)) return false
  return typeof value.id === "number" && typeof value.scheduled_at === "string"
}

export function parseBulkResponseData(data: unknown): BulkSendResult | ScheduledNotification {
  if (isScheduledNotification(data)) return data
  if (!isRecord(data)) {
    return { sent: 0, failed: 0 }
  }
  return {
    total_recipients:
      data.total_recipients != null ? Number(data.total_recipients) : undefined,
    sent: Number(data.sent ?? 0),
    failed: Number(data.failed ?? 0),
    target_users: data.target_users != null ? Number(data.target_users) : undefined,
    devices_targeted:
      data.devices_targeted != null ? Number(data.devices_targeted) : undefined,
    image: data.image != null ? String(data.image) : undefined,
    failures: Array.isArray(data.failures)
      ? data.failures
          .filter(isRecord)
          .map((f) => ({
            user_id: Number(f.user_id ?? 0),
            token_preview: String(f.token_preview ?? ""),
            error: String(f.error ?? "Unknown error"),
            hint: f.hint != null ? String(f.hint) : undefined,
          }))
      : undefined,
  }
}

export function toRfc3339Utc(
  year: string,
  month: string,
  day: string,
  hour: string,
  minute: string,
): string | null {
  return toRfc3339FromAppLocal(year, month, day, hour, minute)
}

export function parseDirectRecipients(raw: string): string[] {
  return raw
    .split(/[\n,;]+/)
    .map((s) => s.trim())
    .filter(Boolean)
}

export function formatScheduledAtLabel(value: string): string {
  if (!value) return "Set date & time"
  const parsed = new Date(value)
  if (Number.isNaN(parsed.getTime())) return value
  return formatAppDateTime(value)
}

export function scheduledStatusBadgeVariant(
  status: string,
): "default" | "secondary" | "destructive" | "outline" {
  switch (status) {
    case "pending":
      return "secondary"
    case "processing":
      return "default"
    case "sent":
      return "default"
    case "failed":
      return "destructive"
    case "cancelled":
      return "outline"
    default:
      return "outline"
  }
}

export function channelLabel(channel: string): string {
  switch (channel) {
    case "sms":
      return "SMS"
    case "email":
      return "Email"
    case "push":
      return "Push"
    case "in_app":
      return "In-app"
    default:
      return channel
  }
}

export async function fetchPlatformUsersPage(
  filters: PlatformAudienceFilters,
  page: number,
  pageSize: number,
  query?: string,
): Promise<{ users: UserApiDTO[]; total: number }> {
  const params = platformAudienceFiltersToGetUsersParams(filters, {
    page,
    page_size: pageSize,
    query: query?.trim() || undefined,
  })
  const res = await getUsers(params)
  return {
    users: res.data?.data?.users ?? [],
    total: res.data?.data?.total ?? 0,
  }
}

export async function fetchAllPlatformUsersMatching(
  filters: PlatformAudienceFilters,
  query?: string,
): Promise<UserApiDTO[]> {
  const pageSize = 50
  const first = await fetchPlatformUsersPage(filters, 1, pageSize, query)
  const totalPages = Math.max(1, Math.ceil(first.total / pageSize))
  if (totalPages <= 1) return first.users

  const remaining = await Promise.all(
    Array.from({ length: totalPages - 1 }, (_, i) =>
      fetchPlatformUsersPage(filters, i + 2, pageSize, query),
    ),
  )
  return [...first.users, ...remaining.flatMap((page) => page.users)]
}

/** @deprecated Prefer fetchPlatformUsersPage with audience filters */
export async function fetchAllPlatformUsers(): Promise<UserApiDTO[]> {
  return fetchAllPlatformUsersMatching(EMPTY_PLATFORM_AUDIENCE_FILTERS)
}

export async function fetchAllTeamMembers(): Promise<TeamMember[]> {
  const pageSize = 50
  const firstRes = await getTeamMembers(1, pageSize)
  const firstBatch = firstRes.data?.data ?? []
  const total = firstRes.data?.metadata?.total ?? firstBatch.length
  const totalPages = Math.max(1, Math.ceil(total / pageSize))

  if (totalPages <= 1) return firstBatch

  const remaining = await Promise.all(
    Array.from({ length: totalPages - 1 }, (_, i) =>
      getTeamMembers(i + 2, pageSize),
    ),
  )
  const rest = remaining.flatMap((r) => r.data?.data ?? [])
  return [...firstBatch, ...rest]
}

export function channelSupportsTeamTargeting(channel: string): boolean {
  return channel === "email" || channel === "in_app"
}

export function isAudienceModeValidForChannel(
  mode: NotificationAudienceMode,
  channel: string,
): boolean {
  if (mode === "direct") return channel === "sms" || channel === "email"
  if (mode === "team_selected") {
    return channelSupportsTeamTargeting(channel)
  }
  return true
}

export function extractApiErrorMessage(err: unknown, fallback: string): string {
  if (isRecord(err) && isRecord(err.response) && isRecord(err.response.data)) {
    const data = err.response.data
    if (typeof data.message === "string" && data.message) return data.message
    if (typeof data.error === "string" && data.error) return data.error
  }
  return fallback
}
