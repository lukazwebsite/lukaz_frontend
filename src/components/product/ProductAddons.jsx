"use client"

import { useEffect, useState } from "react"
import { getImageUrl } from "@/utils/helpers"
import { hasDiscount } from "@/utils/hasDiscount"

// "Add with this product": the products the admin chose for this category (socks for
// sneakers...), as small cards that scroll left to right. Nothing is ticked by default.
//
// items:    product.addon_products from the API
// picked:   { [product_id]: variantKey } for the ticked cards
// onChange: (product_id, variantKey | null) => void
// quantity: how many of the main product are being bought; each add-on is bought the same number of times
export default function ProductAddons({ items, picked, onChange, quantity = 1 }) {
  if (!items?.length) return null

  return (
    <div className="bg-gray-100 p-3 rounded-md">
      <h3 className="text-sm font-medium text-gray-900">ADD WITH THIS PRODUCT</h3>
      <p className="text-xs text-gray-500 mb-2">Tick to buy together. Added to the cart with the same quantity.</p>

      <div className="flex gap-2 overflow-x-auto snap-x pb-2 -mx-1 px-1">
        {items.map((item) => (
          <AddonCard
            key={item.product_id}
            item={item}
            pickedKey={picked?.[item.product_id] || null}
            quantity={quantity}
            onChange={onChange}
          />
        ))}
      </div>
    </div>
  )
}

const variantLabel = (v) => [v.color, v.size].filter(Boolean).join(" / ") || "Standard"

function AddonCard({ item, pickedKey, quantity, onChange }) {
  const usable = item.variants.filter((v) => v.stock >= quantity)
  const [variantKey, setVariantKey] = useState(item.variants[0]?.key)

  // Keep the shown choice on a variant that has enough stock for the quantity bought.
  const current = item.variants.find((v) => v.key === variantKey)
  const currentOk = current && current.stock >= quantity
  const effective = currentOk ? current : usable[0] || current
  const available = usable.length > 0
  const checked = Boolean(pickedKey)

  useEffect(() => {
    // Quantity went up past the stock of the ticked choice: untick it rather than fail at checkout.
    if (checked) {
      const ticked = item.variants.find((v) => v.key === pickedKey)
      if (!ticked || ticked.stock < quantity) onChange(item.product_id, null)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [quantity])

  const colour = item.colours.find((c) => c.color === effective?.color) || item.colours[0]
  const maxStock = Math.max(0, ...item.variants.map((v) => v.stock))

  const toggle = () => {
    if (!available) return
    onChange(item.product_id, checked ? null : effective.key)
  }

  const chooseVariant = (key) => {
    setVariantKey(key)
    if (checked) onChange(item.product_id, key)
  }

  return (
    <div
      className={`snap-start shrink-0 w-[7.25rem] sm:w-32 bg-white border-2 rounded-lg p-1.5 flex flex-col gap-1 transition-colors ${
        checked ? "border-[#3A9E75]" : "border-gray-200"
      } ${available ? "" : "opacity-60"}`}
    >
      <button type="button" onClick={toggle} disabled={!available} className="block text-left cursor-pointer disabled:cursor-not-allowed">
        {/* The full-size picture (not the small thumbnail) so the 3:4 card stays sharp. */}
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={getImageUrl("products", colour?.color_thumbnails || colour?.color_thumbnails_small)}
          alt={item.name}
          className="w-full aspect-[3/4] rounded-md object-cover bg-gray-100"
          loading="lazy"
        />
        <span className="block text-xs font-medium text-gray-900 mt-1.5 line-clamp-2 leading-4 h-8">{item.name}</span>
      </button>

      <div className="text-xs">
        <span className="font-semibold text-[#3A9E75]">Tk {item.current_price}</span>
        {hasDiscount(item) && <span className="ml-1 text-gray-400 line-through">{item.regular_price}</span>}
      </div>

      {item.variants.length > 1 ? (
        <select
          value={effective?.key}
          onChange={(e) => chooseVariant(e.target.value)}
          className="w-full text-xs border border-gray-300 rounded px-1 py-1 bg-white"
          aria-label={`${item.name} option`}
        >
          {item.variants.map((v) => (
            <option key={v.key} value={v.key} disabled={v.stock < quantity}>
              {variantLabel(v)}
              {v.stock < quantity ? " (low stock)" : ""}
            </option>
          ))}
        </select>
      ) : (
        <span className="text-xs text-gray-500">{variantLabel(item.variants[0])}</span>
      )}

      <button
        type="button"
        onClick={toggle}
        disabled={!available}
        className={`mt-auto text-xs font-semibold rounded py-1 cursor-pointer disabled:cursor-not-allowed ${
          checked ? "bg-[#3A9E75] text-white" : "bg-[#ECF5F1] text-[#2f7f5e] hover:bg-[#dcefe7]"
        }`}
      >
        {!available ? `Only ${maxStock} left` : checked ? "✓ Added" : "+ Add"}
      </button>
    </div>
  )
}
