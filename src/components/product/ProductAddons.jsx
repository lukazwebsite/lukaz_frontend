"use client"

import { getImageUrl } from "@/utils/helpers"

// "Add with this product" boxes (socks, cleaner...). Nothing is ticked by default.
// addons: [{ id, name, price, stock, image, description }]
// selectedIds: ids the customer ticked; quantity: how many of the product they are buying
export default function ProductAddons({ addons, selectedIds, onToggle, quantity = 1 }) {
  if (!addons?.length) return null

  return (
    <div className="bg-gray-100 p-4 rounded-md">
      <h3 className="text-sm font-medium text-gray-900 mb-1">ADD WITH THIS PRODUCT</h3>
      <p className="text-xs text-gray-500 mb-3">Tick to buy together. One for each product you order.</p>

      <div className="space-y-2">
        {addons.map((addon) => {
          const checked = selectedIds.includes(addon.id)
          const notEnough = quantity > addon.stock

          return (
            <label
              key={addon.id}
              className={`flex items-center gap-3 bg-white border-2 rounded-md p-2 cursor-pointer transition-colors ${
                checked ? "border-[#3A9E75]" : "border-gray-200 hover:border-gray-300"
              } ${notEnough ? "opacity-60" : ""}`}
            >
              <input
                type="checkbox"
                className="w-4 h-4 accent-[#3A9E75]"
                checked={checked}
                disabled={notEnough}
                onChange={() => onToggle(addon.id)}
              />
              {addon.image ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={getImageUrl("uploads/addons", addon.image)}
                  alt={addon.name}
                  className="w-12 h-12 rounded object-cover shrink-0"
                />
              ) : null}
              <span className="flex-1 min-w-0">
                <span className="block text-sm font-medium text-gray-900">{addon.name}</span>
                {addon.description ? <span className="block text-xs text-gray-500">{addon.description}</span> : null}
                {notEnough ? <span className="block text-xs text-red-600">Only {addon.stock} left</span> : null}
              </span>
              <span className="text-sm font-semibold text-[#3A9E75] whitespace-nowrap">+ Tk {addon.price}</span>
            </label>
          )
        })}
      </div>
    </div>
  )
}
