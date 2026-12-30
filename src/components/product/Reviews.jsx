"use client"

import ReviewList from './ReviewList'
import AddReview from './AddReview'

export default function Reviews({ reviews = [], productId }) {
  const total = reviews?.length || 0
  const average = total ? reviews.reduce((sum, r) => sum + Number(r?.rating || 0), 0) / total : 0

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 mb-8">
        <div className="flex flex-wrap items-baseline gap-x-4 gap-y-1">
          <h2 className="text-xl sm:text-2xl md:text-3xl font-bold text-[#3A9E75]">Customer Reviews</h2>
          {total > 0 && (
            <span className="text-sm text-gray-600">
              {average.toFixed(1)} / 5 &middot; {total} review{total > 1 ? "s" : ""}
            </span>
          )}
        </div>
        <AddReview productId={productId} />
      </div>

      {total > 0 ? (
        <ReviewList reviews={reviews} />
      ) : (
        <p className="text-center text-gray-700 text-lg bg-[#ECF5F1] p-3">No Reviews Found</p>
      )}
    </div>
  )
}
