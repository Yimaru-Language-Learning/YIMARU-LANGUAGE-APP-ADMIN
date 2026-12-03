import http from "./http"

export type UploadMediaType = "image" | "audio" | "video" | "pdf"
export type UploadProvider = "MINIO" | "VIMEO"

export interface UploadMediaResponse {
  message: string
  data?: {
    object_key?: string
    url?: string
    upload_url?: string
    reference?: string
    content_type?: string
    media_type?: UploadMediaType
    provider?: UploadProvider
    vimeo_id?: string
    embed_url?: string
    expires_in?: number
  }
  success?: boolean
}

export interface ResolveFileUrlResponse {
  message: string
  data?: {
    url?: string
  }
  success?: boolean
}

export interface RefreshFileUrlResponse {
  message: string
  data?: {
    object_key?: string
    url?: string
    expires_in?: number
  }
  success?: boolean
}

export interface UploadMediaOptions {
  title?: string
  description?: string
}

export interface UploadMediaFromUrlPayload extends UploadMediaOptions {
  sourceUrl: string
}

const GOOGLE_DRIVE_HOSTS = new Set([
  "drive.google.com",
  "www.drive.google.com",
])

const getGoogleDriveFileId = (rawUrl: string): string | null => {
  try {
    const url = new URL(rawUrl.trim())
    if (!GOOGLE_DRIVE_HOSTS.has(url.hostname.toLowerCase())) return null
    const fromQuery = url.searchParams.get("id")?.trim()
    if (fromQuery) return fromQuery
    const fileMatch = url.pathname.match(/\/file\/d\/([^/]+)/i)
    return fileMatch?.[1]?.trim() || null
  } catch {
    return null
  }
}

const normalizeSourceUrlForUpload = (
  mediaType: UploadMediaType,
  sourceUrl: string,
): string => {
  const trimmed = sourceUrl.trim()
  if (mediaType !== "image") return trimmed
  const fileId = getGoogleDriveFileId(trimmed)
  if (!fileId) return trimmed
  // Use Drive thumbnail endpoint so backend receives actual image bytes, not HTML viewer.
  return `https://drive.google.com/thumbnail?id=${encodeURIComponent(fileId)}&sz=w2048`
}

export const uploadMediaFile = (
  mediaType: UploadMediaType,
  file: File,
  options?: UploadMediaOptions,
) => {
  const formData = new FormData()
  formData.append("media_type", mediaType)
  formData.append("file", file)
  if (mediaType === "video") {
    if (options?.title) formData.append("title", options.title)
    if (options?.description) formData.append("description", options.description)
  }

  // Let Axios set the correct multipart boundary.
  return http.post<UploadMediaResponse>("/files/upload", formData)
}

export const uploadMediaFromUrl = (
  mediaType: UploadMediaType,
  payload: UploadMediaFromUrlPayload,
) =>
  http.post<UploadMediaResponse>("/files/upload", {
    media_type: mediaType,
    source_url: normalizeSourceUrlForUpload(mediaType, payload.sourceUrl),
    ...(mediaType === "video" && payload.title ? { title: payload.title } : {}),
    ...(mediaType === "video" && payload.description ? { description: payload.description } : {}),
  })

export const uploadAudioFile = (fileOrUrl: File | string) =>
  typeof fileOrUrl === "string"
    ? uploadMediaFromUrl("audio", { sourceUrl: fileOrUrl })
    : uploadMediaFile("audio", fileOrUrl)

export const uploadImageFile = (fileOrUrl: File | string) =>
  typeof fileOrUrl === "string"
    ? uploadMediaFromUrl("image", { sourceUrl: fileOrUrl })
    : uploadMediaFile("image", fileOrUrl)

export interface PresignedImageUpload {
  reference: string
  previewUrl: string
}

function putImageWithProgress(
  uploadUrl: string,
  file: File,
  contentType: string,
  onProgress?: (percent: number) => void,
): Promise<void> {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest()
    xhr.open("PUT", uploadUrl)
    xhr.setRequestHeader("Content-Type", contentType)
    xhr.upload.onprogress = (event) => {
      if (event.lengthComputable && event.total > 0) {
        onProgress?.(Math.round((event.loaded / event.total) * 100))
      }
    }
    xhr.onload = () => {
      if (xhr.status >= 200 && xhr.status < 300) {
        resolve()
      } else {
        reject(new Error(`Image upload failed with status ${xhr.status}`))
      }
    }
    xhr.onerror = () => reject(new Error("Network error while uploading image"))
    xhr.onabort = () => reject(new Error("Image upload was cancelled"))
    onProgress?.(0)
    xhr.send(file)
  })
}

export async function uploadImageFilePresigned(
  file: File,
  onProgress?: (percent: number) => void,
): Promise<PresignedImageUpload> {
  const allowedTypes = new Set(["image/jpeg", "image/png", "image/webp"])
  const maxBytes = 10 * 1024 * 1024
  if (!allowedTypes.has(file.type)) {
    throw new Error("Choose a JPEG, PNG, or WebP image")
  }
  if (file.size <= 0 || file.size > maxBytes) {
    throw new Error("Image must be larger than 0 bytes and no more than 10 MB")
  }

  const presignResponse = await http.post<UploadMediaResponse>(
    "/files/presign-upload",
    {
      media_type: "image",
      filename: file.name,
      content_type: file.type,
      file_size: file.size,
    },
  )
  const presign = presignResponse.data.data
  if (!presign?.object_key || !presign.upload_url || !presign.content_type) {
    throw new Error("The server returned an incomplete image upload request")
  }

  await putImageWithProgress(
    presign.upload_url,
    file,
    presign.content_type,
    onProgress,
  )

  const completeResponse = await http.post<UploadMediaResponse>(
    "/files/complete-upload",
    {
      object_key: presign.object_key,
      media_type: "image",
      file_size: file.size,
    },
  )
  const completed = completeResponse.data.data
  if (!completed?.url) {
    throw new Error("The server could not confirm the uploaded image")
  }

  return {
    reference:
      completed.reference ??
      presign.reference ??
      `minio://${presign.object_key}`,
    previewUrl: completed.url,
  }
}

export const uploadVideoFile = (fileOrUrl: File | string, options?: UploadMediaOptions) =>
  typeof fileOrUrl === "string"
    ? uploadMediaFromUrl("video", {
        sourceUrl: fileOrUrl,
        title: options?.title,
        description: options?.description,
      })
    : uploadMediaFile("video", fileOrUrl, options)

export const uploadPdfFile = (file: File) => uploadMediaFile("pdf", file)

export const resolveFileUrl = (key: string) =>
  http.get<ResolveFileUrlResponse>("/files/url", {
    params: { key },
  })

export const refreshFileUrl = (reference: string) =>
  http.post<RefreshFileUrlResponse>("/files/refresh-url", {
    reference,
  })

