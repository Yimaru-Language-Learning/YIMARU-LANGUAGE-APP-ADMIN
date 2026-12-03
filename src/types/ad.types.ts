export type AdAudience =
  | "ALL"
  | "FREE_USERS"
  | "PAID_USERS"
  | "SUBSCRIPTION_CATEGORIES"

export type AdFrequency =
  | "once_per_day"
  | "once_per_session"
  | "once_ever"

export type AdSubscriptionCategory = "LEARN_ENGLISH" | "IELTS" | "DUOLINGO"

export interface Ad {
  id: number
  title_en?: string
  body_en?: string
  cta_text_en?: string
  title_am?: string
  body_am?: string
  cta_text_am?: string
  languages: string[]
  image_url: string
  target_url: string
  target_audience: AdAudience
  target_subscription_categories: AdSubscriptionCategory[]
  frequency: AdFrequency
  priority: number
  is_active: boolean
  starts_at: string
  ends_at?: string | null
  created_at: string
  updated_at: string
  total_impressions: number
  unique_viewers: number
  total_clicks: number
  total_dismissals: number
  ctr_percent: number
}

export interface AdInput {
  title_en: string
  body_en: string
  cta_text_en: string
  title_am: string
  body_am: string
  cta_text_am: string
  languages: string[]
  image_url: string
  target_url: string
  target_audience: AdAudience
  target_subscription_categories: AdSubscriptionCategory[]
  frequency: AdFrequency
  priority: number
  is_active: boolean
  starts_at: string
  ends_at?: string
}

export interface AdsPageResponse {
  data: Ad[]
  page: number
  total: number
}

export interface AdDailyAnalytics {
  date: string
  impressions: number
  clicks: number
  dismissals: number
  ctr_percent: number
}

export interface AdAnalytics {
  ad_id: number
  from: string
  to: string
  impressions: number
  unique_viewers: number
  clicks: number
  dismissals: number
  ctr_percent: number
  daily: AdDailyAnalytics[]
}
