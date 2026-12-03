import http from "./http"
import type {
  Ad,
  AdAnalytics,
  AdInput,
  AdsPageResponse,
} from "../types/ad.types"

interface ApiResponse<T> {
  data: T
}

export async function listAds(page = 1, limit = 20) {
  const response = await http.get<AdsPageResponse>("/admin/ads", {
    params: { page, limit },
  })
  return response.data
}

export async function createAd(payload: AdInput) {
  const response = await http.post<ApiResponse<Ad>>("/admin/ads", payload)
  return response.data.data
}

export async function updateAd(id: number, payload: AdInput) {
  const response = await http.put<ApiResponse<Ad>>(`/admin/ads/${id}`, payload)
  return response.data.data
}

export async function getAdAnalytics(
  id: number,
  params: { from: string; to: string },
) {
  const response = await http.get<ApiResponse<AdAnalytics>>(
    `/admin/ads/${id}/analytics`,
    { params },
  )
  return response.data.data
}
