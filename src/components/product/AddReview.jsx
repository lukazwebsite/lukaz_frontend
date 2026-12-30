"use client"

import React, { useContext, useState } from 'react'
import Link from 'next/link'
import toast from 'react-hot-toast'
import { AddReviewModal } from '../shared/AddReviewModal'
import { UserContext } from '@/context/UserContext'

export default function AddReview({ productId }) {
  const [isReviewModalOpen, setIsReviewModalOpen] = useState(false)
  const { state } = useContext(UserContext)

  // The same test the rest of the site uses: a logged-in customer has a name (and a token).
  const loggedIn = Boolean(state?.user?.name)

  const handleReviewSubmit = () => {
    setIsReviewModalOpen(false)
  }

  const handleClick = () => {
    if (!loggedIn) {
      toast("Please log in first to write a review.")
      return
    }
    setIsReviewModalOpen(true)
  }

  return (
    <div className="flex items-center gap-3">
      {!loggedIn && (
        <Link href="/login" className="text-sm text-gray-600 underline hover:text-gray-900">
          Log in
        </Link>
      )}
      <button
        onClick={handleClick}
        className="text-[#3A9E75] hover:text-[#56a584] cursor-pointer font-medium"
      >
        Write a Review
      </button>
      <AddReviewModal
        isOpen={isReviewModalOpen}
        onClose={() => setIsReviewModalOpen(false)}
        onSubmit={handleReviewSubmit}
        productId={productId}
      />
    </div>
  )
}
