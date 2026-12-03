import { useEffect, useState, type FormEvent } from "react"
import { toast } from "sonner"
import { resolveFileUrl, uploadImageFilePresigned } from "../../api/files.api"
import { createAd, updateAd } from "../../api/ads.api"
import { Button } from "../ui/button"
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "../ui/dialog"
import { FileUpload } from "../ui/file-upload"
import { Input } from "../ui/input"
import { Select } from "../ui/select"
import { SpinnerIcon } from "../ui/spinner-icon"
import { Textarea } from "../ui/textarea"
import { notifyApiError } from "../../lib/apiErrors"
import type {
  Ad,
  AdAudience,
  AdFrequency,
  AdInput,
  AdSubscriptionCategory,
} from "../../types/ad.types"

interface AdCampaignModalProps {
  open: boolean
  ad: Ad | null
  onClose: () => void
  onSaved: () => void
}

const CATEGORY_OPTIONS: { value: AdSubscriptionCategory; label: string }[] = [
  { value: "LEARN_ENGLISH", label: "Learn English" },
  { value: "IELTS", label: "IELTS" },
  { value: "DUOLINGO", label: "Duolingo" },
]

const FREQUENCY_OPTIONS: { value: AdFrequency; label: string }[] = [
  { value: "once_per_day", label: "Once per day (EAT)" },
  { value: "once_per_session", label: "Once per app session" },
  { value: "once_ever", label: "Once ever" },
]

function localDateTimeValue(value: string | Date): string {
  const date = value instanceof Date ? value : new Date(value)
  if (Number.isNaN(date.getTime())) return ""
  const local = new Date(date.getTime() - date.getTimezoneOffset() * 60_000)
  return local.toISOString().slice(0, 16)
}

async function resolveAdImagePreview(reference: string): Promise<string> {
  if (!reference.startsWith("minio://")) return reference
  const key = reference.slice("minio://".length)
  const response = await resolveFileUrl(key)
  const url = response.data.data?.url
  if (!url) throw new Error("The image preview URL was not returned")
  return url
}

export function AdCampaignModal({
  open,
  ad,
  onClose,
  onSaved,
}: AdCampaignModalProps) {
  const [titleEN, setTitleEN] = useState("")
  const [bodyEN, setBodyEN] = useState("")
  const [ctaTextEN, setCtaTextEN] = useState("")
  const [titleAM, setTitleAM] = useState("")
  const [bodyAM, setBodyAM] = useState("")
  const [ctaTextAM, setCtaTextAM] = useState("")
  const [languages, setLanguages] = useState<string[]>(["en"])
  const [imageReference, setImageReference] = useState("")
  const [imagePreview, setImagePreview] = useState("")
  const [selectedFile, setSelectedFile] = useState<File | null>(null)
  const [uploadProgress, setUploadProgress] = useState<number | null>(null)
  const [uploadError, setUploadError] = useState("")
  const [targetURL, setTargetURL] = useState("")
  const [audience, setAudience] = useState<AdAudience>("ALL")
  const [categories, setCategories] = useState<AdSubscriptionCategory[]>([])
  const [frequency, setFrequency] = useState<AdFrequency>("once_per_day")
  const [priority, setPriority] = useState("0")
  const [isActive, setIsActive] = useState(true)
  const [startsAt, setStartsAt] = useState("")
  const [endsAt, setEndsAt] = useState("")
  const [saving, setSaving] = useState(false)
  const [uploading, setUploading] = useState(false)
  const [formError, setFormError] = useState("")

  useEffect(() => {
    if (!open) return
    let active = true
    setTitleEN(ad?.title_en ?? "")
    setBodyEN(ad?.body_en ?? "")
    setCtaTextEN(ad?.cta_text_en ?? "")
    setTitleAM(ad?.title_am ?? "")
    setBodyAM(ad?.body_am ?? "")
    setCtaTextAM(ad?.cta_text_am ?? "")
    setLanguages(ad?.languages?.length ? ad.languages : ["en"])
    setImageReference(ad?.image_url ?? "")
    setImagePreview("")
    setSelectedFile(null)
    setUploadProgress(null)
    setUploadError("")
    setTargetURL(ad?.target_url ?? "")
    setAudience(ad?.target_audience ?? "ALL")
    setCategories(ad?.target_subscription_categories ?? [])
    setFrequency(ad?.frequency ?? "once_per_day")
    setPriority(String(ad?.priority ?? 0))
    setIsActive(ad?.is_active ?? true)
    setStartsAt(ad?.starts_at ? localDateTimeValue(ad.starts_at) : localDateTimeValue(new Date()))
    setEndsAt(ad?.ends_at ? localDateTimeValue(ad.ends_at) : "")
    setSaving(false)
    setUploading(false)
    setFormError("")

    if (ad?.image_url) {
      void resolveAdImagePreview(ad.image_url)
        .then((url) => {
          if (active) setImagePreview(url)
        })
        .catch(() => {
          if (active) setUploadError("Saved image preview could not be loaded.")
        })
    }

    return () => {
      active = false
    }
  }, [ad, open])

  const toggleLanguage = (language: "en" | "am") => {
    setLanguages((current) =>
      current.includes(language)
        ? current.filter((value) => value !== language)
        : [...current, language],
    )
    setFormError("")
  }

  const toggleCategory = (category: AdSubscriptionCategory) => {
    setCategories((current) =>
      current.includes(category)
        ? current.filter((value) => value !== category)
        : [...current, category],
    )
    setFormError("")
  }

  const handleImageSelect = async (file: File | null) => {
    if (!file) return
    setSelectedFile(file)
    setUploadError("")
    setUploadProgress(0)
    setUploading(true)
    try {
      const uploaded = await uploadImageFilePresigned(file, setUploadProgress)
      setImageReference(uploaded.reference)
      setImagePreview(uploaded.previewUrl)
      setSelectedFile(null)
      setUploadProgress(null)
    } catch (error) {
      setSelectedFile(null)
      setUploadProgress(null)
      setUploadError(
        error instanceof Error ? error.message : "The image could not be uploaded.",
      )
    } finally {
      setUploading(false)
    }
  }

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setFormError("")

    if (languages.length === 0) {
      setFormError("Select at least one campaign language.")
      return
    }
    if (languages.includes("en") && (!titleEN.trim() || !bodyEN.trim() || !ctaTextEN.trim())) {
      setFormError("Complete the English title, body, and CTA text.")
      return
    }
    if (languages.includes("am") && (!titleAM.trim() || !bodyAM.trim() || !ctaTextAM.trim())) {
      setFormError("Complete the Amharic title, body, and CTA text.")
      return
    }
    if (!imageReference) {
      setFormError("Upload an image for this campaign.")
      return
    }

    let target: URL
    try {
      target = new URL(targetURL.trim())
    } catch {
      setFormError("Enter a valid HTTPS destination URL.")
      return
    }
    if (target.protocol !== "https:" || target.username || target.password) {
      setFormError("The destination URL must use HTTPS and cannot contain credentials.")
      return
    }

    const startDate = new Date(startsAt)
    const endDate = endsAt ? new Date(endsAt) : null
    const priorityNumber = Number(priority)
    if (Number.isNaN(startDate.getTime())) {
      setFormError("Choose a valid campaign start date and time.")
      return
    }
    if (endDate && (Number.isNaN(endDate.getTime()) || endDate <= startDate)) {
      setFormError("The end date must be later than the start date.")
      return
    }
    if (!Number.isInteger(priorityNumber) || priorityNumber < 0 || priorityNumber > 1000) {
      setFormError("Priority must be a whole number between 0 and 1000.")
      return
    }
    if (audience === "SUBSCRIPTION_CATEGORIES" && categories.length === 0) {
      setFormError("Select at least one subscription category.")
      return
    }

    const payload: AdInput = {
      title_en: titleEN.trim(),
      body_en: bodyEN.trim(),
      cta_text_en: ctaTextEN.trim(),
      title_am: titleAM.trim(),
      body_am: bodyAM.trim(),
      cta_text_am: ctaTextAM.trim(),
      languages,
      image_url: imageReference,
      target_url: target.toString(),
      target_audience: audience,
      target_subscription_categories:
        audience === "SUBSCRIPTION_CATEGORIES" ? categories : [],
      frequency,
      priority: priorityNumber,
      is_active: isActive,
      starts_at: startDate.toISOString(),
      ...(endDate ? { ends_at: endDate.toISOString() } : {}),
    }

    setSaving(true)
    try {
      if (ad) {
        await updateAd(ad.id, payload)
        toast.success("Ad campaign updated")
      } else {
        await createAd(payload)
        toast.success("Ad campaign created")
      }
      onSaved()
      onClose()
    } catch (error) {
      notifyApiError(error, `Could not ${ad ? "update" : "create"} the ad campaign`)
    } finally {
      setSaving(false)
    }
  }

  const busy = saving || uploading

  return (
    <Dialog open={open} onOpenChange={(nextOpen) => !nextOpen && !busy && onClose()}>
      <DialogContent className="max-w-3xl">
        <DialogHeader>
          <DialogTitle>{ad ? "Edit ad campaign" : "Create ad campaign"}</DialogTitle>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-5">
          <section className="space-y-3">
            <h2 className="text-sm font-semibold text-grayScale-800">Campaign image</h2>
            <div className="grid gap-4 sm:grid-cols-[minmax(0,1fr)_180px]">
              <div>
                <FileUpload
                  value={selectedFile}
                  onFileSelect={(file) => void handleImageSelect(file)}
                  accept="image/jpeg,image/png,image/webp"
                  disabled={busy}
                  label="Upload pop-up image"
                  description="JPEG, PNG, or WebP; maximum 10 MB"
                  variant="compact"
                />
                {uploadProgress !== null && (
                  <div className="mt-2" role="status" aria-live="polite">
                    <div className="mb-1 flex justify-between text-xs text-grayScale-500">
                      <span>Uploading image</span>
                      <span>{uploadProgress}%</span>
                    </div>
                    <progress className="h-2 w-full accent-brand-500" value={uploadProgress} max={100} />
                  </div>
                )}
                {uploadError && <p className="mt-2 text-sm text-destructive" role="alert">{uploadError}</p>}
              </div>
              <div className="flex min-h-28 items-center justify-center overflow-hidden rounded-lg border border-grayScale-200 bg-grayScale-50 p-2">
                {imagePreview ? (
                  <img
                    src={imagePreview}
                    alt="Campaign preview"
                    className="max-h-40 w-full rounded object-contain"
                  />
                ) : (
                  <p className="text-center text-xs text-grayScale-500">Image preview</p>
                )}
              </div>
            </div>
          </section>

          <section className="space-y-3">
            <div>
              <h2 className="text-sm font-semibold text-grayScale-800">Campaign copy</h2>
              <p className="text-xs text-grayScale-500">Choose which languages the mobile app may display.</p>
            </div>
            <div className="flex flex-wrap gap-4">
              {(["en", "am"] as const).map((language) => (
                <label key={language} className="inline-flex items-center gap-2 text-sm text-grayScale-700">
                  <input
                    type="checkbox"
                    checked={languages.includes(language)}
                    disabled={busy}
                    onChange={() => toggleLanguage(language)}
                    className="h-4 w-4 accent-brand-500"
                  />
                  {language === "en" ? "English" : "Amharic"}
                </label>
              ))}
            </div>
            {languages.includes("en") && (
              <div className="grid gap-3 rounded-lg border border-grayScale-200 p-3 sm:grid-cols-2">
                <div>
                  <label htmlFor="ad-title-en" className="mb-1 block text-xs font-medium text-grayScale-600">English title</label>
                  <Input id="ad-title-en" value={titleEN} onChange={(event) => setTitleEN(event.target.value)} required disabled={busy} maxLength={160} />
                </div>
                <div>
                  <label htmlFor="ad-cta-en" className="mb-1 block text-xs font-medium text-grayScale-600">English CTA text</label>
                  <Input id="ad-cta-en" value={ctaTextEN} onChange={(event) => setCtaTextEN(event.target.value)} required disabled={busy} maxLength={80} />
                </div>
                <div className="sm:col-span-2">
                  <label htmlFor="ad-body-en" className="mb-1 block text-xs font-medium text-grayScale-600">English body</label>
                  <Textarea id="ad-body-en" value={bodyEN} onChange={(event) => setBodyEN(event.target.value)} required disabled={busy} rows={2} maxLength={1000} />
                </div>
              </div>
            )}
            {languages.includes("am") && (
              <div className="grid gap-3 rounded-lg border border-grayScale-200 p-3 sm:grid-cols-2">
                <div>
                  <label htmlFor="ad-title-am" className="mb-1 block text-xs font-medium text-grayScale-600">Amharic title</label>
                  <Input id="ad-title-am" value={titleAM} onChange={(event) => setTitleAM(event.target.value)} required disabled={busy} maxLength={160} />
                </div>
                <div>
                  <label htmlFor="ad-cta-am" className="mb-1 block text-xs font-medium text-grayScale-600">Amharic CTA text</label>
                  <Input id="ad-cta-am" value={ctaTextAM} onChange={(event) => setCtaTextAM(event.target.value)} required disabled={busy} maxLength={80} />
                </div>
                <div className="sm:col-span-2">
                  <label htmlFor="ad-body-am" className="mb-1 block text-xs font-medium text-grayScale-600">Amharic body</label>
                  <Textarea id="ad-body-am" value={bodyAM} onChange={(event) => setBodyAM(event.target.value)} required disabled={busy} rows={2} maxLength={1000} />
                </div>
              </div>
            )}
          </section>

          <section className="grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="ad-target-url" className="mb-1 block text-sm font-medium text-grayScale-700">HTTPS destination URL</label>
              <Input id="ad-target-url" type="url" value={targetURL} onChange={(event) => setTargetURL(event.target.value)} placeholder="https://consulting.example.com/" required disabled={busy} />
              <p className="mt-1 text-xs text-grayScale-500">The mobile app opens this link in the user’s browser.</p>
            </div>
            <div>
              <label htmlFor="ad-audience" className="mb-1 block text-sm font-medium text-grayScale-700">Target audience</label>
              <Select
                id="ad-audience"
                value={audience}
                disabled={busy}
                onChange={(event) => {
                  const value = event.target.value as AdAudience
                  setAudience(value)
                  if (value !== "SUBSCRIPTION_CATEGORIES") setCategories([])
                }}
              >
                <option value="ALL">All users</option>
                <option value="FREE_USERS">Free users</option>
                <option value="PAID_USERS">Paid users</option>
                <option value="SUBSCRIPTION_CATEGORIES">Selected subscription categories</option>
              </Select>
            </div>
            {audience === "SUBSCRIPTION_CATEGORIES" && (
              <fieldset className="rounded-lg border border-grayScale-200 p-3 sm:col-span-2">
                <legend className="px-1 text-xs font-medium text-grayScale-600">Subscription categories</legend>
                <div className="flex flex-wrap gap-4">
                  {CATEGORY_OPTIONS.map((category) => (
                    <label key={category.value} className="inline-flex items-center gap-2 text-sm text-grayScale-700">
                      <input
                        type="checkbox"
                        checked={categories.includes(category.value)}
                        disabled={busy}
                        onChange={() => toggleCategory(category.value)}
                        className="h-4 w-4 accent-brand-500"
                      />
                      {category.label}
                    </label>
                  ))}
                </div>
              </fieldset>
            )}
          </section>

          <section className="grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="ad-frequency" className="mb-1 block text-sm font-medium text-grayScale-700">Frequency cap</label>
              <Select id="ad-frequency" value={frequency} onChange={(event) => setFrequency(event.target.value as AdFrequency)} disabled={busy}>
                {FREQUENCY_OPTIONS.map((option) => (
                  <option key={option.value} value={option.value}>{option.label}</option>
                ))}
              </Select>
            </div>
            <div>
              <label htmlFor="ad-priority" className="mb-1 block text-sm font-medium text-grayScale-700">Priority</label>
              <Input id="ad-priority" type="number" min={0} max={1000} step={1} value={priority} onChange={(event) => setPriority(event.target.value)} disabled={busy} />
            </div>
            <div>
              <label htmlFor="ad-starts-at" className="mb-1 block text-sm font-medium text-grayScale-700">Starts at</label>
              <Input id="ad-starts-at" type="datetime-local" value={startsAt} onChange={(event) => setStartsAt(event.target.value)} required disabled={busy} />
            </div>
            <div>
              <label htmlFor="ad-ends-at" className="mb-1 block text-sm font-medium text-grayScale-700">Ends at (optional)</label>
              <Input id="ad-ends-at" type="datetime-local" value={endsAt} onChange={(event) => setEndsAt(event.target.value)} disabled={busy} />
            </div>
          </section>

          <label className="inline-flex items-center gap-2 text-sm font-medium text-grayScale-700">
            <input
              type="checkbox"
              checked={isActive}
              onChange={(event) => setIsActive(event.target.checked)}
              disabled={busy}
              className="h-4 w-4 accent-brand-500"
            />
            Campaign is active
          </label>

          {formError && <p role="alert" className="rounded-lg border border-destructive/20 bg-destructive/5 p-3 text-sm text-destructive">{formError}</p>}

          <DialogFooter className="gap-2">
            <Button type="button" variant="outline" onClick={onClose} disabled={busy}>Cancel</Button>
            <Button type="submit" variant="brand" disabled={busy}>
              {saving && <SpinnerIcon className="h-4 w-4" />}
              {ad ? "Save changes" : "Create campaign"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
