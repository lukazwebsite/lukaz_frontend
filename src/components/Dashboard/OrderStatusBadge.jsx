"use client"

// Colour for each order status name the admin uses (Pending, Confirmed, Shipped ...).
const COLORS = {
  pending: "bg-yellow-100 text-yellow-800",
  hold: "bg-amber-100 text-amber-800",
  confirmed: "bg-green-100 text-green-800",
  processing: "bg-blue-100 text-blue-800",
  packaging: "bg-indigo-100 text-indigo-800",
  shipped: "bg-sky-100 text-sky-800",
  delivered: "bg-emerald-100 text-emerald-800",
  paid: "bg-emerald-100 text-emerald-800",
  exchange: "bg-purple-100 text-purple-800",
  cancel: "bg-red-100 text-red-800",
  cancelled: "bg-red-100 text-red-800",
  rejected: "bg-red-100 text-red-800",
}

export const statusColor = (name) => COLORS[String(name || "").trim().toLowerCase()] || "bg-gray-100 text-gray-800"

export function OrderStatusBadge({ name }) {
  if (!name) return null
  return (
    <span className={`inline-block px-2.5 py-1 rounded-full text-xs font-semibold ${statusColor(name)}`}>
      {name}
    </span>
  )
}

// Steadfast parcel line: its status and a link to track it. Nothing before the parcel is booked.
export function CourierInfo({ courier, className = "" }) {
  if (!courier) return null

  return (
    <div className={`text-xs text-gray-700 ${className}`}>
      <span className="font-semibold">{courier.name}:</span> {courier.status_label}
      {courier.tracking_code ? (
        <>
          <span className="block sm:inline sm:ml-2">
            Tracking code: <span className="font-mono">{courier.tracking_code}</span>
          </span>
          {courier.tracking_url ? (
            <a
              href={courier.tracking_url}
              target="_blank"
              rel="noopener noreferrer"
              className="block sm:inline sm:ml-2 text-blue-600 hover:underline"
            >
              Track parcel
            </a>
          ) : null}
        </>
      ) : null}
    </div>
  )
}
