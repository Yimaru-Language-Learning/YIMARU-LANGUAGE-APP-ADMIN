import { useCallback, useEffect, useState } from "react"
import { BarChart3, Megaphone, Pencil, Plus, RefreshCw } from "lucide-react"
import { Link } from "react-router-dom"
import { listAds } from "../../api/ads.api"
import { AdminPageHeader } from "../../components/admin/AdminPageHeader"
import { AdCampaignModal } from "../../components/ads/AdCampaignModal"
import { Badge } from "../../components/ui/badge"
import { Button } from "../../components/ui/button"
import { Card, CardContent } from "../../components/ui/card"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "../../components/ui/table"
import { useTeamPermissions } from "../../hooks/useTeamPermissions"
import { useAdminAccess } from "../../hooks/useAdminAccess"
import { hasAdsPermission } from "../../lib/adsPermissions"
import { notifyApiError } from "../../lib/apiErrors"
import type { Ad } from "../../types/ad.types"

const PAGE_SIZE = 20

const AUDIENCE_LABELS: Record<Ad["target_audience"], string> = {
  ALL: "All users",
  FREE_USERS: "Free users",
  PAID_USERS: "Paid users",
  SUBSCRIPTION_CATEGORIES: "Selected plans",
}

const FREQUENCY_LABELS: Record<Ad["frequency"], string> = {
  once_per_day: "Daily",
  once_per_session: "Per session",
  once_ever: "Once ever",
}

function formatNumber(value: number): string {
  return Number(value || 0).toLocaleString()
}

function formatCTR(value: number): string {
  return `${Number(value || 0).toFixed(2)}%`
}

function formatDate(value: string): string {
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return "—"
  return new Intl.DateTimeFormat(undefined, {
    dateStyle: "medium",
    timeZone: "Africa/Addis_Ababa",
  }).format(date)
}

export function AdsListPage() {
  const { teamRole } = useAdminAccess()
  const { permissions, loading: permissionsLoading } = useTeamPermissions()
  const canList = hasAdsPermission("ads.list", permissions, teamRole)
  const canCreate = hasAdsPermission("ads.create", permissions, teamRole)
  const canUpdate = hasAdsPermission("ads.update", permissions, teamRole)
  const canViewAnalytics = hasAdsPermission("ads.analytics", permissions, teamRole)
  const [ads, setAds] = useState<Ad[]>([])
  const [total, setTotal] = useState(0)
  const [page, setPage] = useState(1)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState("")
  const [modalOpen, setModalOpen] = useState(false)
  const [editingAd, setEditingAd] = useState<Ad | null>(null)

  const loadAds = useCallback(async () => {
    setLoading(true)
    setError("")
    try {
      const response = await listAds(page, PAGE_SIZE)
      setAds(response.data)
      setTotal(response.total)
    } catch (requestError) {
      setError("Could not load ad campaigns.")
      notifyApiError(requestError, "Could not load ad campaigns")
    } finally {
      setLoading(false)
    }
  }, [page])

  useEffect(() => {
    if (!permissionsLoading && canList) void loadAds()
  }, [canList, loadAds, permissionsLoading])

  const openCreate = () => {
    setEditingAd(null)
    setModalOpen(true)
  }

  const openEdit = (ad: Ad) => {
    setEditingAd(ad)
    setModalOpen(true)
  }

  const handleSaved = () => {
    void loadAds()
  }

  const pageCount = Math.max(1, Math.ceil(total / PAGE_SIZE))

  if (permissionsLoading) {
    return <p role="status" className="py-10 text-center text-sm text-grayScale-500">Checking permissions…</p>
  }

  if (!canList) {
    return <p role="alert" className="py-10 text-center text-sm text-destructive">You do not have permission to view ad campaigns.</p>
  }

  return (
    <div className="mx-auto w-full max-w-7xl space-y-6">
      <AdminPageHeader
        eyebrow="Operations"
        title={<h1 className="text-2xl font-semibold tracking-tight text-foreground">Ads / Pop-ups</h1>}
        description="Manage study-abroad campaigns shown to eligible learners and review aggregate engagement."
        actions={
          <>
            <Button type="button" variant="outline" onClick={() => void loadAds()} disabled={loading}>
              <RefreshCw className="h-4 w-4" aria-hidden="true" />
              Refresh
            </Button>
            {canCreate && (
              <Button type="button" variant="brand" onClick={openCreate}>
                <Plus className="h-4 w-4" aria-hidden="true" />
                Create campaign
              </Button>
            )}
          </>
        }
      />

      {error && <div role="alert" className="rounded-xl border border-destructive/20 bg-destructive/5 p-4 text-sm text-destructive">{error}</div>}

      <Card className="overflow-hidden border-grayScale-100 bg-white shadow-sm">
        <CardContent className="p-0">
          {loading ? (
            <div role="status" className="flex items-center justify-center gap-2 py-16 text-sm text-grayScale-500">
              <RefreshCw className="h-4 w-4 animate-spin" aria-hidden="true" />
              Loading campaigns…
            </div>
          ) : ads.length === 0 ? (
            <div className="flex flex-col items-center gap-3 px-6 py-16 text-center">
              <span className="grid h-12 w-12 place-items-center rounded-full bg-brand-100 text-brand-600">
                <Megaphone className="h-6 w-6" aria-hidden="true" />
              </span>
              <div>
                <h2 className="font-semibold text-grayScale-800">No ad campaigns yet</h2>
                <p className="mt-1 text-sm text-grayScale-500">Create a campaign to start promoting your study-abroad services.</p>
              </div>
              {canCreate && <Button type="button" variant="brand" onClick={openCreate}>Create campaign</Button>}
            </div>
          ) : (
            <>
              <Table>
                <TableHeader>
                  <TableRow className="bg-grayScale-50 hover:bg-grayScale-50">
                    <TableHead>Campaign</TableHead>
                    <TableHead>Audience</TableHead>
                    <TableHead>Frequency</TableHead>
                    <TableHead>Schedule</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead className="text-right">Impressions</TableHead>
                    <TableHead className="text-right">Clicks</TableHead>
                    <TableHead className="text-right">CTR</TableHead>
                    <TableHead className="text-right">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {ads.map((ad) => (
                    <TableRow key={ad.id}>
                      <TableCell className="min-w-48">
                        <div className="font-medium text-grayScale-800">
                          {ad.title_en || ad.title_am || `Campaign ${ad.id}`}
                        </div>
                        <div className="mt-1 flex flex-wrap gap-1">
                          {ad.languages.map((language) => (
                            <Badge key={language} variant="outline" className="px-1.5 py-0 text-[10px] uppercase">
                              {language}
                            </Badge>
                          ))}
                        </div>
                      </TableCell>
                      <TableCell className="whitespace-nowrap">
                        {AUDIENCE_LABELS[ad.target_audience]}
                        {ad.target_audience === "SUBSCRIPTION_CATEGORIES" && (
                          <span className="mt-1 block max-w-48 truncate text-xs text-grayScale-500">
                            {ad.target_subscription_categories.join(", ")}
                          </span>
                        )}
                      </TableCell>
                      <TableCell className="whitespace-nowrap">{FREQUENCY_LABELS[ad.frequency]}</TableCell>
                      <TableCell className="whitespace-nowrap text-xs text-grayScale-600">
                        <span className="block">From {formatDate(ad.starts_at)}</span>
                        {ad.ends_at && <span className="block">To {formatDate(ad.ends_at)}</span>}
                      </TableCell>
                      <TableCell>
                        <Badge variant={ad.is_active ? "success" : "secondary"}>
                          {ad.is_active ? "Active" : "Paused"}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-right tabular-nums">{formatNumber(ad.total_impressions)}</TableCell>
                      <TableCell className="text-right tabular-nums">{formatNumber(ad.total_clicks)}</TableCell>
                      <TableCell className="text-right tabular-nums">{formatCTR(ad.ctr_percent)}</TableCell>
                      <TableCell>
                        <div className="flex justify-end gap-2">
                          {canViewAnalytics && (
                            <Button asChild type="button" variant="outline" size="sm" aria-label={`View analytics for campaign ${ad.id}`}>
                              <Link to={`/ads/${ad.id}/analytics`}>
                                <BarChart3 className="h-4 w-4" aria-hidden="true" />
                                <span className="hidden xl:inline">Analytics</span>
                              </Link>
                            </Button>
                          )}
                          {canUpdate && (
                            <Button type="button" variant="outline" size="sm" onClick={() => openEdit(ad)} aria-label={`Edit campaign ${ad.id}`}>
                              <Pencil className="h-4 w-4" aria-hidden="true" />
                              <span className="hidden xl:inline">Edit</span>
                            </Button>
                          )}
                        </div>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>

              <div className="flex flex-col gap-3 border-t border-grayScale-100 px-4 py-3 text-sm text-grayScale-500 sm:flex-row sm:items-center sm:justify-between">
                <span>
                  Showing {total === 0 ? 0 : (page - 1) * PAGE_SIZE + 1}–{Math.min(page * PAGE_SIZE, total)} of {formatNumber(total)} campaigns
                </span>
                <div className="flex items-center gap-2">
                  <Button type="button" variant="outline" size="sm" disabled={page <= 1 || loading} onClick={() => setPage((current) => Math.max(1, current - 1))}>Previous</Button>
                  <span aria-live="polite">Page {page} of {pageCount}</span>
                  <Button type="button" variant="outline" size="sm" disabled={page >= pageCount || loading} onClick={() => setPage((current) => Math.min(pageCount, current + 1))}>Next</Button>
                </div>
              </div>
            </>
          )}
        </CardContent>
      </Card>

      <AdCampaignModal
        open={modalOpen}
        ad={editingAd}
        onClose={() => setModalOpen(false)}
        onSaved={handleSaved}
      />
    </div>
  )
}
