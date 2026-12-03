import { useCallback, useEffect, useState } from "react"
import {
  ArrowLeft,
  BarChart3,
  MousePointerClick,
  Percent,
  RefreshCw,
  X,
  type LucideIcon,
} from "lucide-react"
import {
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts"
import { Link, useParams } from "react-router-dom"
import { getAdAnalytics } from "../../api/ads.api"
import { AdminPageHeader } from "../../components/admin/AdminPageHeader"
import { Button } from "../../components/ui/button"
import { Card, CardContent } from "../../components/ui/card"
import { Input } from "../../components/ui/input"
import { useTeamPermissions } from "../../hooks/useTeamPermissions"
import { useAdminAccess } from "../../hooks/useAdminAccess"
import { hasAdsPermission } from "../../lib/adsPermissions"
import { notifyApiError } from "../../lib/apiErrors"
import type { AdAnalytics } from "../../types/ad.types"

function dateInAddisAbaba(date: Date): string {
  const parts = new Intl.DateTimeFormat("en", {
    timeZone: "Africa/Addis_Ababa",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(date)
  const value = (type: Intl.DateTimeFormatPartTypes) =>
    parts.find((part) => part.type === type)?.value ?? ""
  return `${value("year")}-${value("month")}-${value("day")}`
}

function daysBefore(date: string, days: number): string {
  const [year, month, day] = date.split("-").map(Number)
  const result = new Date(Date.UTC(year, month - 1, day - days))
  return result.toISOString().slice(0, 10)
}

function defaultDateRange() {
  const to = dateInAddisAbaba(new Date())
  return { from: daysBefore(to, 29), to }
}

function formatChartDate(value: string): string {
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return value
  return new Intl.DateTimeFormat(undefined, {
    timeZone: "Africa/Addis_Ababa",
    month: "short",
    day: "numeric",
  }).format(date)
}

function formatCount(value: number): string {
  return Number(value || 0).toLocaleString()
}

function KpiCard({
  icon: Icon,
  label,
  value,
}: {
  icon: LucideIcon
  label: string
  value: string
}) {
  return (
    <Card className="border-grayScale-100 bg-white shadow-sm">
      <CardContent className="p-5">
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wide text-grayScale-400">{label}</p>
            <p className="mt-2 text-3xl font-semibold tracking-tight text-grayScale-800">{value}</p>
          </div>
          <span className="grid h-10 w-10 place-items-center rounded-xl bg-brand-100/60 text-brand-600">
            <Icon className="h-5 w-5" aria-hidden="true" />
          </span>
        </div>
      </CardContent>
    </Card>
  )
}

export function AdAnalyticsPage() {
  const { id: rawId } = useParams()
  const adId = Number(rawId)
  const { teamRole } = useAdminAccess()
  const { permissions, loading: permissionsLoading } = useTeamPermissions()
  const canRead = hasAdsPermission("ads.analytics", permissions, teamRole)
  const [initialRange] = useState(defaultDateRange)
  const [from, setFrom] = useState(initialRange.from)
  const [to, setTo] = useState(initialRange.to)
  const [appliedRange, setAppliedRange] = useState(initialRange)
  const [analytics, setAnalytics] = useState<AdAnalytics | null>(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState("")
  const [rangeError, setRangeError] = useState("")

  const loadAnalytics = useCallback(async (range: { from: string; to: string }) => {
    if (!Number.isSafeInteger(adId) || adId <= 0) {
      setError("Invalid campaign ID.")
      return
    }
    setLoading(true)
    setError("")
    try {
      setAnalytics(await getAdAnalytics(adId, range))
    } catch (requestError) {
      setError("Could not load campaign analytics.")
      notifyApiError(requestError, "Could not load campaign analytics")
    } finally {
      setLoading(false)
    }
  }, [adId])

  useEffect(() => {
    if (!permissionsLoading && canRead) void loadAnalytics(appliedRange)
  }, [appliedRange, canRead, loadAnalytics, permissionsLoading])

  const applyRange = () => {
    if (!from || !to || from > to) {
      setRangeError("Choose a valid date range.")
      return
    }
    if ((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / 86_400_000 > 365) {
      setRangeError("The date range cannot exceed 365 days.")
      return
    }
    setRangeError("")
    setAppliedRange({ from, to })
  }

  if (permissionsLoading) {
    return <p role="status" className="py-10 text-center text-sm text-grayScale-500">Checking permissions…</p>
  }

  if (!canRead) {
    return <p role="alert" className="py-10 text-center text-sm text-destructive">You do not have permission to view ad analytics.</p>
  }

  const chartData = analytics?.daily.map((point) => ({
    ...point,
    label: formatChartDate(point.date),
  })) ?? []

  return (
    <div className="mx-auto w-full max-w-7xl space-y-6">
      <AdminPageHeader
        eyebrow="Ads / Pop-ups"
        title={<h1 className="text-2xl font-semibold tracking-tight text-foreground">Campaign analytics</h1>}
        description={`Aggregate performance for campaign ${adId}. Daily reporting uses Africa/Addis Ababa time.`}
        actions={
          <>
            <Button asChild type="button" variant="outline">
              <Link to="/ads"><ArrowLeft className="h-4 w-4" aria-hidden="true" />Back to campaigns</Link>
            </Button>
            <Button type="button" variant="outline" onClick={() => void loadAnalytics(appliedRange)} disabled={loading}>
              <RefreshCw className="h-4 w-4" aria-hidden="true" />
              Refresh
            </Button>
          </>
        }
      />

      <Card className="border-grayScale-100 bg-white shadow-sm">
        <CardContent className="flex flex-col gap-3 p-4 sm:flex-row sm:items-end">
          <div>
            <label htmlFor="analytics-from" className="mb-1 block text-xs font-medium text-grayScale-600">From (EAT)</label>
            <Input id="analytics-from" type="date" value={from} max={to || undefined} onChange={(event) => setFrom(event.target.value)} />
          </div>
          <div>
            <label htmlFor="analytics-to" className="mb-1 block text-xs font-medium text-grayScale-600">To (EAT)</label>
            <Input id="analytics-to" type="date" value={to} min={from || undefined} onChange={(event) => setTo(event.target.value)} />
          </div>
          <Button type="button" variant="brand" onClick={applyRange} disabled={loading}>
            Apply range
          </Button>
          <p className="text-xs text-grayScale-500 sm:ml-auto">Events are aggregated; learner identities are not shown.</p>
        </CardContent>
      </Card>

      {rangeError && <p role="alert" className="text-sm text-destructive">{rangeError}</p>}
      {error && <div role="alert" className="rounded-xl border border-destructive/20 bg-destructive/5 p-4 text-sm text-destructive">{error}</div>}

      {loading && !analytics ? (
        <div role="status" className="flex items-center justify-center gap-2 py-16 text-sm text-grayScale-500">
          <RefreshCw className="h-4 w-4 animate-spin" aria-hidden="true" />
          Loading analytics…
        </div>
      ) : analytics ? (
        <>
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <KpiCard icon={BarChart3} label="Impressions" value={formatCount(analytics.impressions)} />
            <KpiCard icon={MousePointerClick} label="Clicks" value={formatCount(analytics.clicks)} />
            <KpiCard icon={Percent} label="Click-through rate" value={`${Number(analytics.ctr_percent || 0).toFixed(2)}%`} />
            <KpiCard icon={X} label="Dismissals" value={formatCount(analytics.dismissals)} />
          </div>

          <Card className="border-grayScale-100 bg-white shadow-sm">
            <CardContent className="p-5 sm:p-6">
              <div className="mb-5">
                <h2 className="font-semibold text-grayScale-800">Daily engagement</h2>
                <p className="mt-1 text-sm text-grayScale-500">Impressions, clicks, and dismissals by day.</p>
              </div>
              {chartData.length > 0 ? (
                <div className="h-[320px] w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <LineChart data={chartData} margin={{ top: 8, right: 12, left: 0, bottom: 4 }}>
                      <CartesianGrid stroke="#e5e7eb" strokeDasharray="3 3" vertical={false} />
                      <XAxis dataKey="label" tickLine={false} axisLine={false} tick={{ fontSize: 12, fill: "#737373" }} minTickGap={18} />
                      <YAxis allowDecimals={false} tickLine={false} axisLine={false} tick={{ fontSize: 12, fill: "#737373" }} width={48} />
                      <Tooltip
                        labelFormatter={(label) => String(label)}
                        formatter={(value, name) => [formatCount(Number(value)), String(name)]}
                        contentStyle={{ borderRadius: 12, borderColor: "#e5e7eb", boxShadow: "0 8px 24px rgba(0,0,0,0.08)" }}
                      />
                      <Legend />
                      <Line type="monotone" dataKey="impressions" name="Impressions" stroke="#9E2891" strokeWidth={2.5} dot={false} activeDot={{ r: 4 }} />
                      <Line type="monotone" dataKey="clicks" name="Clicks" stroke="#D39A00" strokeWidth={2} dot={false} activeDot={{ r: 4 }} />
                      <Line type="monotone" dataKey="dismissals" name="Dismissals" stroke="#64748b" strokeWidth={2} dot={false} activeDot={{ r: 4 }} />
                    </LineChart>
                  </ResponsiveContainer>
                </div>
              ) : (
                <div className="grid h-64 place-items-center rounded-lg border border-dashed border-grayScale-200 text-sm text-grayScale-500">
                  No daily activity in this date range.
                </div>
              )}
            </CardContent>
          </Card>
        </>
      ) : !error ? (
        <div role="status" className="py-10 text-center text-sm text-grayScale-500">
          Choose a date range and apply it to load campaign analytics.
        </div>
      ) : null}
    </div>
  )
}
