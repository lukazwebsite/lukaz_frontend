"use client"

import { useRef, useState } from "react"
import { getImageUrl } from "@/utils/helpers"

// Stands for the product video inside the list of pictures.
export const VIDEO_KEY = "__video__"

const ChevronLeft = () => (
  <svg xmlns="http://www.w3.org/2000/svg" className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
    <path strokeLinecap="round" strokeLinejoin="round" d="M15 19l-7-7 7-7" />
  </svg>
)
const ChevronRight = () => (
  <svg xmlns="http://www.w3.org/2000/svg" className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
    <path strokeLinecap="round" strokeLinejoin="round" d="M9 5l7 7-7 7" />
  </svg>
)

// Product gallery in the 3:4 portrait shape.
//   images:    list of picture file names (the video, when there is one, is VIDEO_KEY at the end)
//   index:     the picture shown now
//   onSelect:  (index) => void
// Desktop: a column of thumbnails on the left that is exactly as tall as the big picture and scrolls
// when there are many. Phone: swipe the big picture left/right, thumbnails in a row below.
export default function ProductGallery({ images = [], index = 0, onSelect, videoName, name = "" }) {
  const [zoom, setZoom] = useState(null)
  const touch = useRef(null)

  const count = images.length
  const current = images[index]
  const isVideo = current === VIDEO_KEY

  const go = (i) => onSelect((i + count) % count)

  const onMove = (e) => {
    const rect = e.currentTarget.getBoundingClientRect()
    setZoom({ x: ((e.clientX - rect.left) / rect.width) * 100, y: ((e.clientY - rect.top) / rect.height) * 100 })
  }

  const onTouchStart = (e) => {
    touch.current = { x: e.touches[0].clientX, y: e.touches[0].clientY }
  }
  const onTouchEnd = (e) => {
    if (!touch.current || count < 2) return
    const dx = e.changedTouches[0].clientX - touch.current.x
    const dy = e.changedTouches[0].clientY - touch.current.y
    touch.current = null
    // A clear sideways swipe changes the picture; up/down is just page scrolling.
    if (Math.abs(dx) > 45 && Math.abs(dx) > Math.abs(dy) * 1.5) go(dx < 0 ? index + 1 : index - 1)
  }

  const thumb = (item, i, className) => (
    <button
      key={`${item}-${i}`}
      type="button"
      onClick={() => onSelect(i)}
      aria-label={item === VIDEO_KEY ? "Play product video" : `Show picture ${i + 1}`}
      aria-current={i === index}
      data-thumb
      className={`relative shrink-0 overflow-hidden rounded-md bg-gray-100 aspect-[3/4] cursor-pointer transition ${className} ${
        i === index ? "ring-2 ring-[#3A9E75] ring-offset-1" : "opacity-70 hover:opacity-100"
      }`}
    >
      {item === VIDEO_KEY ? (
        <>
          <video src={`${getImageUrl("product-videos", videoName)}#t=0.5`} className="w-full h-full object-cover" muted playsInline preload="metadata" />
          <span className="absolute inset-0 flex items-center justify-center bg-black/25">
            <span className="w-7 h-7 rounded-full bg-white/95 flex items-center justify-center">
              <svg className="w-3.5 h-3.5 text-[#3A9E75] ml-0.5" viewBox="0 0 24 24" fill="currentColor"><path d="M8 5v14l11-7z" /></svg>
            </span>
          </span>
        </>
      ) : (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={getImageUrl("products", item)} alt={`${name} ${i + 1}`} loading="lazy" className="w-full h-full object-cover" />
      )}
    </button>
  )

  return (
    <div className="grid lg:grid-cols-[84px_minmax(0,1fr)] gap-3 items-start lg:mx-auto lg:w-[max(26rem,min(100%,calc((100vh-8rem)*0.75+96px)))]">
      {/* Desktop: thumbnail column, as tall as the big picture */}
      {count > 1 && (
        <div className="hidden lg:block relative self-stretch order-first" aria-label="Product pictures">
          <div className="absolute inset-0 overflow-y-auto flex flex-col gap-2 pr-1 [scrollbar-width:thin]">
            {images.map((item, i) => thumb(item, i, "w-full"))}
          </div>
        </div>
      )}

      {/* Big picture, 3:4 */}
      <div
        data-main
        className="group relative aspect-[3/4] w-full rounded-xl overflow-hidden bg-gray-100 select-none"
        style={{ cursor: isVideo ? "default" : "zoom-in", touchAction: "pan-y" }}
        onMouseMove={isVideo ? undefined : onMove}
        onMouseLeave={() => setZoom(null)}
        onTouchStart={onTouchStart}
        onTouchEnd={onTouchEnd}
      >
        {isVideo ? (
          <video
            key={videoName}
            src={getImageUrl("product-videos", videoName)}
            className="w-full h-full object-contain bg-black"
            controls
            autoPlay
            muted
            loop
            playsInline
            preload="metadata"
          />
        ) : (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={getImageUrl("products", current)}
            alt={name}
            draggable={false}
            className="w-full h-full object-cover transition-transform duration-150 ease-out will-change-transform"
            style={zoom ? { transform: "scale(2.2)", transformOrigin: `${zoom.x}% ${zoom.y}%` } : undefined}
          />
        )}

        {count > 1 && (
          <>
            <span className="absolute top-3 right-3 z-10 rounded-full bg-black/55 text-white text-xs font-medium px-2.5 py-1 pointer-events-none" data-counter>
              {index + 1} / {count}
            </span>

            <button
              type="button"
              onClick={(e) => { e.stopPropagation(); go(index - 1) }}
              className="absolute left-3 top-1/2 -translate-y-1/2 z-10 bg-white/90 hover:bg-white text-gray-800 rounded-full w-10 h-10 flex items-center justify-center shadow-md opacity-0 group-hover:opacity-100 [@media(hover:none)]:opacity-100 transition-opacity"
              aria-label="Previous image"
            >
              <ChevronLeft />
            </button>
            <button
              type="button"
              onClick={(e) => { e.stopPropagation(); go(index + 1) }}
              className="absolute right-3 top-1/2 -translate-y-1/2 z-10 bg-white/90 hover:bg-white text-gray-800 rounded-full w-10 h-10 flex items-center justify-center shadow-md opacity-0 group-hover:opacity-100 [@media(hover:none)]:opacity-100 transition-opacity"
              aria-label="Next image"
            >
              <ChevronRight />
            </button>

            {/* Dots (phone) */}
            <div className="lg:hidden absolute bottom-3 left-1/2 -translate-x-1/2 z-10 flex gap-1.5 pointer-events-none">
              {images.map((_, i) => (
                <span key={i} className={`block rounded-full transition-all ${i === index ? "w-5 h-1.5 bg-[#3A9E75]" : "w-1.5 h-1.5 bg-white/80"}`} />
              ))}
            </div>
          </>
        )}
      </div>

      {/* Phone: thumbnails in a row below */}
      {count > 1 && (
        <div className="lg:hidden flex gap-2 overflow-x-auto pb-1 -mx-1 px-1 snap-x">
          {images.map((item, i) => thumb(item, i, "w-16 snap-start"))}
        </div>
      )}
    </div>
  )
}
