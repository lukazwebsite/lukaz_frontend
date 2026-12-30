"use client"

import { useEffect } from "react"

// Size chart typed by the admin (Product Options -> Size Charts).
// chart = { title, columns: [..], rows: [[..]], note }
export default function SizeChartModal({ isOpen, onClose, chart }) {
  useEffect(() => {
    if (!isOpen) return
    const onKey = (e) => e.key === "Escape" && onClose()
    document.addEventListener("keydown", onKey)
    return () => document.removeEventListener("keydown", onKey)
  }, [isOpen, onClose])

  if (!isOpen || !chart) return null

  return (
    <div
      className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4"
      onMouseDown={(e) => e.target === e.currentTarget && onClose()}
      role="dialog"
      aria-modal="true"
      aria-label={chart.title}
    >
      <div className="bg-white rounded-md max-w-2xl w-full max-h-[85vh] overflow-y-auto shadow-xl">
        <div className="p-5 sm:p-6">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-lg font-semibold text-gray-900">{chart.title}</h3>
            <button onClick={onClose} className="text-gray-400 hover:text-gray-600" aria-label="Close">
              <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
              </svg>
            </button>
          </div>

          <div className="overflow-x-auto rounded-md border border-gray-200">
            <table className="min-w-full text-center text-sm text-gray-800">
              <thead>
                <tr className="bg-[#ECF5F1]">
                  {chart.columns?.map((heading, i) => (
                    <th key={i} className="px-4 py-3 font-semibold border-r border-white last:border-r-0">
                      {heading}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {chart.rows?.map((row, ri) => (
                  <tr key={ri} className={ri % 2 === 0 ? "bg-white" : "bg-gray-50"}>
                    {chart.columns?.map((_, ci) => (
                      <td key={ci} className="px-4 py-2.5 border-t border-gray-100">
                        {row?.[ci]}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {chart.note ? <p className="text-sm text-gray-600 mt-4">{chart.note}</p> : null}
        </div>
      </div>
    </div>
  )
}
