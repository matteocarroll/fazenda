"use client"

import Image, { type ImageLoader } from "next/image"
import { useRef, useState, useEffect, useCallback, type ChangeEvent } from "react"
import type { Product, CollectionItem } from "@/lib/virtualstore"

// Shopify's CDN resizes on its own, so skip Next's optimiser and ask it for the width.
// Our own photos in /public still go through Next.
const shopifyLoader: ImageLoader = ({ src, width }) =>
  `${src}${src.includes("?") ? "&" : "?"}width=${width}`

const WHATSAPP = "19298408626"

export default function ProductCard({
  product,
  checkSaved,
  onSave,
}: {
  product: Product
  checkSaved: (tryOnImage: string) => boolean
  onSave: (item: CollectionItem) => void
}) {
  const scroller = useRef<HTMLDivElement>(null)
  const fileInputRef = useRef<HTMLInputElement>(null)
  const [index, setIndex] = useState(0)
  const [lightbox, setLightbox] = useState<number | null>(null)
  const [tryOnResult, setTryOnResult] = useState<string | null>(null)
  const [tryOnLoading, setTryOnLoading] = useState(false)
  const [tryOnError, setTryOnError] = useState<string | null>(null)
  const [tryOnSecs, setTryOnSecs] = useState(0)
  const [tryOnModal, setTryOnModal] = useState(false)
  const [dragging, setDragging] = useState(false)
  const [webcamActive, setWebcamActive] = useState(false)
  const [webcamStream, setWebcamStream] = useState<MediaStream | null>(null)
  const videoRef = useRef<HTMLVideoElement>(null)
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const cameraInputRef = useRef<HTMLInputElement>(null)

  const startWebcam = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "user" }, audio: false })
      setWebcamStream(stream)
      setWebcamActive(true)
      setTimeout(() => { if (videoRef.current) videoRef.current.srcObject = stream }, 100)
    } catch {
      cameraInputRef.current?.click()
    }
  }

  const captureWebcam = () => {
    const video = videoRef.current
    const canvas = canvasRef.current
    if (!video || !canvas) return
    canvas.width = video.videoWidth
    canvas.height = video.videoHeight
    canvas.getContext("2d")?.drawImage(video, 0, 0)
    canvas.toBlob((blob) => {
      if (!blob) return
      const file = new File([blob], "selfie.jpg", { type: "image/jpeg" })
      stopWebcam()
      setTryOnModal(false)
      handleTryOn(file)
    }, "image/jpeg", 0.9)
  }

  const stopWebcam = () => {
    webcamStream?.getTracks().forEach(t => t.stop())
    setWebcamStream(null)
    setWebcamActive(false)
  }
  const { images } = product
  const count = images.length

  const handleTryOn = async (file: File) => {
    if (images.length === 0) return
    setTryOnLoading(true)
    setTryOnError(null)
    setTryOnResult(null)
    setTryOnSecs(0)
    const timer = setInterval(() => setTryOnSecs((s) => s + 1), 1000)
    try {
      // Map product category to Fashn.ai category
      const fashnCategory =
        product.category === "Trousers" ? "bottoms" : "tops"

      const form = new FormData()
      form.append("userPhoto", file)
      form.append("productImageUrl", images[0])
      form.append("category", fashnCategory)

      const res = await fetch("/api/tryon", { method: "POST", body: form })
      if (!res.ok) {
        const err = await res.json().catch(() => ({}))
        throw new Error(err.error || "Try-on failed")
      }
      const data = await res.json()
      setTryOnResult(data.image)
      setLightbox(-1)
    } catch (e) {
      setTryOnError(e instanceof Error ? e.message : "Something went wrong")
    } finally {
      clearInterval(timer)
      setTryOnLoading(false)
    }
  }

  const onFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (file) { setTryOnModal(false); handleTryOn(file) }
    e.target.value = ""
  }

  const onDrop = (e: React.DragEvent) => {
    e.preventDefault()
    setDragging(false)
    const file = e.dataTransfer.files?.[0]
    if (file) { setTryOnModal(false); handleTryOn(file) }
  }

  const goTo = (i: number) => {
    const el = scroller.current
    if (!el) return
    const next = Math.max(0, Math.min(count - 1, i))
    el.scrollTo({ left: next * el.clientWidth, behavior: "smooth" })
  }

  const onScroll = () => {
    const el = scroller.current
    if (!el || !el.clientWidth) return
    setIndex(Math.round(el.scrollLeft / el.clientWidth))
  }

  const lbPrev = useCallback(() => setLightbox((i) => (i !== null && i > 0 ? i - 1 : i)), [])
  const lbNext = useCallback(() => setLightbox((i) => (i !== null && i >= 0 && i < count - 1 ? i + 1 : i)), [count])
  const lbClose = useCallback(() => setLightbox(null), [])

  useEffect(() => {
    if (lightbox === null) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") lbClose()
      if (e.key === "ArrowLeft") lbPrev()
      if (e.key === "ArrowRight") lbNext()
    }
    window.addEventListener("keydown", onKey)
    document.body.style.overflow = "hidden"
    return () => {
      window.removeEventListener("keydown", onKey)
      document.body.style.overflow = ""
    }
  }, [lightbox, lbClose, lbPrev, lbNext])

  const label = [product.brand, product.name, product.color].filter(Boolean).join(" ")
  const message = `Hi Fazenda, I'm interested in the ${label}.`
  const href = `https://wa.me/${WHATSAPP}?text=${encodeURIComponent(message)}`

  return (
    <>
      <figure className="group flex flex-col bg-white">
        <div className="relative overflow-hidden bg-[#f5f5f5]">
          {count === 0 ? (
            <div className="flex aspect-[4/5] w-full flex-col items-center justify-center gap-1 px-4 text-center">
              <span className="text-[11px] opacity-40">{product.brand}</span>
              <span className="text-[11px]">{product.name}</span>
            </div>
          ) : (
            <div
              ref={scroller}
              onScroll={onScroll}
              className="flex w-full snap-x snap-mandatory overflow-x-auto scroll-smooth [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
            >
              {images.map((src, i) => (
                <button
                  key={src}
                  type="button"
                  onClick={() => setLightbox(i)}
                  aria-label={`Zoom image ${i + 1}`}
                  className="relative aspect-[4/5] w-full flex-none snap-center cursor-zoom-in"
                >
                  <Image
                    loader={src.startsWith("https://") ? shopifyLoader : undefined}
                    src={src}
                    alt={`${label} — image ${i + 1} of ${count}`}
                    fill
                    sizes="(max-width: 640px) 50vw, (max-width: 1024px) 33vw, 300px"
                    className="object-cover"
                  />
                </button>
              ))}
            </div>
          )}

          {count > 1 && (
            <>
              <button
                type="button"
                onClick={() => goTo(index - 1)}
                disabled={index === 0}
                aria-label="Previous image"
                className="absolute left-1.5 top-1/2 hidden h-7 w-7 -translate-y-1/2 items-center justify-center rounded-full bg-white/80 text-black text-xs opacity-0 transition-opacity group-hover:opacity-100 disabled:!opacity-0 sm:flex"
              >
                &#8592;
              </button>
              <button
                type="button"
                onClick={() => goTo(index + 1)}
                disabled={index === count - 1}
                aria-label="Next image"
                className="absolute right-1.5 top-1/2 hidden h-7 w-7 -translate-y-1/2 items-center justify-center rounded-full bg-white/80 text-black text-xs opacity-0 transition-opacity group-hover:opacity-100 disabled:!opacity-0 sm:flex"
              >
                &#8594;
              </button>
              <div className="pointer-events-none absolute inset-x-0 bottom-2 flex justify-center gap-1.5">
                {images.map((src, i) => (
                  <button
                    key={src}
                    type="button"
                    onClick={() => goTo(i)}
                    aria-label={`Go to image ${i + 1}`}
                    aria-current={i === index}
                    className={`pointer-events-auto h-1.5 w-1.5 rounded-full bg-black transition-opacity ${
                      i === index ? "opacity-90" : "opacity-25"
                    }`}
                  />
                ))}
              </div>
            </>
          )}
        </div>

        <figcaption className="px-0 py-2" style={{ fontFamily: "Helvetica, Arial, sans-serif", color: "#000" }}>
          {/* Row 1: name left, brand right — truncate on tiny cards */}
          <div className="flex items-baseline justify-between gap-1">
            <span className="min-w-0 truncate text-[11px] leading-snug">
              {product.name}{product.color ? ` — ${product.color}` : ""}
            </span>
            <span className="ml-1 shrink-0 text-[10px] opacity-40">{product.brand}</span>
          </div>
          {/* Row 2: price + sizes */}
          {(product.price !== "0" || product.sizes.length > 0) && (
            <div className="mt-0.5 flex items-baseline justify-between gap-1">
              {product.price !== "0" && (
                <span className="text-[11px] opacity-60">
                  {new Intl.NumberFormat("en-US", { style: "currency", currency: product.currencyCode, maximumFractionDigits: 0 }).format(Number(product.price))}
                </span>
              )}
              {product.sizes.length > 0 && (
                <span className="text-[10px] opacity-30 truncate">{product.sizes.join(" · ")}</span>
              )}
            </div>
          )}
          {/* Row 3: action links — each has a generous tap target */}
          <div className="mt-0.5 flex flex-wrap items-center gap-x-3 gap-y-0">
            <a
              href={href}
              target="_blank"
              rel="noopener noreferrer"
              className="py-1.5 text-[11px] underline underline-offset-2 active:opacity-50 sm:py-1 sm:hover:opacity-50"
            >
              WhatsApp
            </a>
            {count > 0 && (
              <>
                <input ref={fileInputRef} type="file" accept="image/*" onChange={onFileChange} className="hidden" />
                <input ref={cameraInputRef} type="file" accept="image/*" capture="user" onChange={onFileChange} className="hidden" />

                {tryOnResult ? (
                  <button
                    type="button"
                    onClick={() => setLightbox(-1)}
                    className="py-1.5 text-[11px] underline underline-offset-2 active:opacity-50 sm:py-1 sm:hover:opacity-50"
                  >
                    View try-on
                  </button>
                ) : tryOnLoading ? (
                  <span className="flex flex-col gap-1 py-1">
                    <span className="text-[11px] opacity-50">{tryOnSecs}s — generating…</span>
                    <span className="block h-px w-16 overflow-hidden bg-black/10">
                      <span
                        className="block h-full bg-black/40"
                        style={{ width: `${Math.min((tryOnSecs / 30) * 100, 95)}%`, transition: "width 1s linear" }}
                      />
                    </span>
                  </span>
                ) : (
                  <button
                    type="button"
                    onClick={() => setTryOnModal(true)}
                    className="py-1.5 text-[11px] underline underline-offset-2 active:opacity-50 sm:py-1 sm:hover:opacity-50"
                  >
                    Try on
                  </button>
                )}
                {tryOnError && (
                  <span className="text-[10px] text-red-500">{tryOnError}</span>
                )}
              </>
            )}
          </div>
        </figcaption>
      </figure>

      {/* Lightbox */}
      {lightbox !== null && (
        <div
          role="dialog"
          aria-modal
          aria-label={label}
          onClick={lbClose}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/90"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="relative flex max-h-screen max-w-3xl w-full items-center justify-center p-4"
          >
            {lightbox === -1 && tryOnResult ? (
              /* Try-on result */
              <>
                <div className="relative w-full" style={{ aspectRatio: "1/1", maxHeight: "80vh" }}>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={tryOnResult} alt={`Try-on: ${label}`} className="h-full w-full object-contain" />
                </div>
                <div className="absolute bottom-0 left-0 right-0 flex items-center justify-between gap-3 px-4 pb-safe pb-6">
                  <span className="text-white/40 text-[11px]">AI try-on · results may vary</span>
                  <button
                    type="button"
                    onClick={() =>
                      onSave({
                        productId: product.id,
                        brand: product.brand,
                        name: product.name,
                        color: product.color,
                        productImage: images[0] ?? "",
                        tryOnImage: tryOnResult,
                        savedAt: Date.now(),
                      })
                    }
                    className="shrink-0 rounded-full bg-white px-4 py-2 text-[11px] font-medium text-black active:opacity-70 sm:hover:opacity-70"
                  >
                    {checkSaved(tryOnResult) ? "Saved ✓" : "Save"}
                  </button>
                </div>
              </>
            ) : lightbox >= 0 ? (
              /* Regular image */
              <>
                <div className="relative w-full" style={{ aspectRatio: "4/5", maxHeight: "90vh" }}>
                  <Image
                    loader={images[lightbox].startsWith("https://") ? shopifyLoader : undefined}
                    src={images[lightbox]}
                    alt={`${label} — image ${lightbox + 1} of ${count}`}
                    fill
                    sizes="90vw"
                    className="object-contain"
                    priority
                  />
                </div>
                {/* Prev */}
                {lightbox > 0 && (
                  <button
                    type="button"
                    onClick={lbPrev}
                    aria-label="Previous"
                    className="absolute left-4 top-1/2 -translate-y-1/2 flex h-9 w-9 items-center justify-center rounded-full bg-white/10 text-white hover:bg-white/20 transition-colors"
                  >
                    ←
                  </button>
                )}
                {/* Next */}
                {lightbox < count - 1 && (
                  <button
                    type="button"
                    onClick={lbNext}
                    aria-label="Next"
                    className="absolute right-4 top-1/2 -translate-y-1/2 flex h-9 w-9 items-center justify-center rounded-full bg-white/10 text-white hover:bg-white/20 transition-colors"
                  >
                    →
                  </button>
                )}
                {count > 1 && (
                  <span className="absolute bottom-6 left-1/2 -translate-x-1/2 text-white/60 text-xs">
                    {lightbox + 1} / {count}
                  </span>
                )}
              </>
            ) : null}

            {/* Close */}
            <button
              type="button"
              onClick={lbClose}
              aria-label="Close"
              className="absolute right-4 top-4 flex h-8 w-8 items-center justify-center rounded-full bg-white/10 text-white hover:bg-white/20 transition-colors"
            >
              ✕
            </button>
          </div>
        </div>
      )}

      {/* Try-on upload modal */}
      {tryOnModal && (
        <div
          role="dialog"
          aria-modal
          aria-label="Upload photo for try-on"
          onClick={() => { stopWebcam(); setTryOnModal(false) }}
          className="fixed inset-0 z-50 flex items-end justify-center bg-black/70 sm:items-center"
          style={{ fontFamily: "Helvetica, Arial, sans-serif" }}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-xs bg-white sm:rounded-none"
          >
            {webcamActive ? (
              /* Webcam view */
              <div className="relative">
                {/* eslint-disable-next-line jsx-a11y/media-has-caption */}
                <video ref={videoRef} autoPlay playsInline className="w-full" style={{ transform: "scaleX(-1)" }} />
                <canvas ref={canvasRef} className="hidden" />
                <div className="flex border-t border-black/10">
                  <button
                    type="button"
                    onClick={stopWebcam}
                    className="flex-1 py-4 text-[11px] opacity-40 hover:opacity-70 transition-opacity"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    onClick={captureWebcam}
                    className="flex-1 border-l border-black/10 py-4 text-[11px] hover:opacity-50 transition-opacity"
                  >
                    Capture
                  </button>
                </div>
              </div>
            ) : (
              /* Upload options */
              <>
                <div className="flex items-center justify-between border-b border-black/10 px-5 py-4">
                  <span className="text-[11px] tracking-widest uppercase">Try on</span>
                  <button
                    type="button"
                    onClick={() => setTryOnModal(false)}
                    className="text-[11px] opacity-30 hover:opacity-60 transition-opacity"
                  >
                    ✕
                  </button>
                </div>

                {/* Upload zone */}
                <div
                  onDragOver={(e) => { e.preventDefault(); setDragging(true) }}
                  onDragLeave={() => setDragging(false)}
                  onDrop={onDrop}
                  onClick={() => fileInputRef.current?.click()}
                  className={`mx-5 my-5 flex cursor-pointer flex-col items-center justify-center gap-3 border py-10 transition-colors ${
                    dragging ? "border-black bg-black/5" : "border-black/20 hover:border-black/60"
                  }`}
                >
                  <svg width="20" height="20" viewBox="0 0 20 20" fill="none" className="opacity-30">
                    <path d="M10 2v12M4 8l6-6 6 6" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round" strokeLinejoin="round"/>
                    <path d="M2 16h16" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round"/>
                  </svg>
                  <span className="text-[11px] opacity-40">Upload photo</span>
                </div>

                {/* Camera */}
                <button
                  type="button"
                  onClick={startWebcam}
                  className="flex w-full items-center justify-center gap-2 border-t border-black/10 py-4 text-[11px] opacity-50 hover:opacity-100 transition-opacity"
                >
                  Use camera
                </button>

                <p className="pb-5 pt-2 text-center text-[10px] opacity-20">
                  Full-body or upper-body photos work best
                </p>
              </>
            )}
          </div>
        </div>
      )}
    </>
  )
}
