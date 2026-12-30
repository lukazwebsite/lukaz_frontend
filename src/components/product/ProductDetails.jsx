"use client"

import { useContext, useEffect, useState } from "react"
import { AddReviewModal } from "@/components/shared/AddReviewModal"
import Container from "@/components/shared/Container"
import { Heart, Minus, Plus, RefreshCw, Ruler, ShieldCheck, Truck } from "lucide-react"
import SizeGuide from "@/components/product/SizeGuide"
import SizeChartModal from "@/components/product/SizeChartModal"
import ProductAddons from "@/components/product/ProductAddons"
import ProductGallery, { VIDEO_KEY } from "@/components/product/ProductGallery"
import { CartContext } from "@/context/CartContext"
import toast from "react-hot-toast"
import Reviews from "@/components/product/Reviews"
import { useParams } from "next/navigation"
import axiosInstance from "@/utils/axiosInstance"
import { getImageUrl, variantKey } from "@/utils/helpers"
import { addToWishList } from "@/utils/addToWishList"
import { WishListContext } from "@/context/WishListContext"
import Link from "next/link"
import RelatedProducts from "@/components/product/RelatedProducts"
import ProductDetailsSkeleton from "@/components/Skeletons/ProductDetailsSkeleton"
import Image from "next/image"
import ShipingTimeLine from "./ShipingTimeLine"
import payIcon from "@/assets/payment/all_pay_icon.png"
import { pushToDataLayer, getProductPrice, getItemVariant } from "@/utils/gtm"
import { hasDiscount } from "@/utils/hasDiscount";





// Does the saved description hold anything to show? (An empty editor leaves "<p></p>", old data holds the text "null".)
const hasContent = (html) => {
    if (!html) return false
    if (/<(img|iframe|video)\b/i.test(html)) return true
    const text = String(html).replace(/<[^>]*>/g, " ").replace(/&nbsp;/g, " ").trim().toLowerCase()
    return text !== "" && text !== "null" && text !== "undefined"
}

export default function ProductDetails({ product }) {
    //   const { slug } = useParams();
    const { dispatch } = useContext(CartContext);
    const { state: wishListState, dispatch: wishListDispatch } = useContext(WishListContext);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState("");
    const [selectedSize, setSelectedSize] = useState(null);
    const [selectedColor, setSelectedColor] = useState(null)
    const [quantity, setQuantity] = useState(1)
    const [isSizeModalOpen, setIsSizeModalOpen] = useState(false)
    const [selectedColourSlug, setSelectedColourSlug] = useState(null)
    const [selectedItemImage, setSelectedItemImage] = useState(null)
    const [mainImage, setMainImage] = useState("")
    const [customSlug, setCustomSlug] = useState("")
    const [selectedItemFromAdditional, setSelectItemFromAdditional] = useState({})
    const [selectedColourGalleries, setSelectedColourGalleries] = useState([])
    const [totalStock, setTotalStock] = useState("")
    const [currentImageIndex, setCurrentImageIndex] = useState(0)
    // Add-on products ticked on this page: { product_id: variantKey }
    const [addonPicks, setAddonPicks] = useState({})
    const [isChartOpen, setIsChartOpen] = useState(false)

    // Uploaded product video (Media page in the admin), shown after the gallery pictures.
    const videoName = product?.product?.video || null
    const withVideo = (pictures) => (videoName ? [...pictures, VIDEO_KEY] : pictures)




    useEffect(() => {
        const img = product?.color_thumbnails
        setMainImage(img)
        setSelectedColor(product?.color)
        setSelectedColourSlug(product?.slug)
        setSelectedItemImage(product?.color_icon_small)

        let galleriesArray = [];
        if (product?.color_galleries) {
            galleriesArray = JSON?.parse(product?.color_galleries)
        }
        setSelectedColourGalleries(withVideo([product?.color_thumbnails, ...galleriesArray]))
        setCurrentImageIndex(0)
        setAddonPicks({})
        // const calculate_total_stock = product?.additionals.reduce((total, item) => total + (item.stocks_sum_stock), 0)
        const calculate_total_stock = product?.additionals?.reduce(
            (total, item) => total + Math.max(0, item.stocks_sum_stock ?? 0),
            0
        )

        // console.log("additionals---", product?.additionals)
        // console.log("calculate_total_stock---", calculate_total_stock)

        setTotalStock(calculate_total_stock)

    }, [product]);

    useEffect(() => {
        if (!product) return;

        pushToDataLayer({
            event: "view_item",
            ecommerce: {
                value: getProductPrice(product),
                currency: "BDT",
                items: [
                    {
                        item_id: product?.product_id,
                        item_name: product?.product?.name || "Unnamed Product",
                        price: getProductPrice(product)
                    }
                ]
            }
        });
    }, [product]);

    useEffect(() => {
        const selectedItem =
            product?.additionals?.find(
                (item) => item?.additional_key === customSlug
            ) || {};
        setSelectItemFromAdditional(selectedItem);

    }, [customSlug]);



    const handleColorSelect = (item) => {
        const galleriesArray = item?.color_galleries ? JSON.parse(item.color_galleries) : []
        // setSelectedColourGalleries(galleriesArray)
        setSelectedColourGalleries(withVideo([item?.color_thumbnails, ...galleriesArray]))
        setSelectedColor(item?.color)
        setSelectedColourSlug(item?.slug)
        setMainImage(item?.color_thumbnails)
        setSelectedItemImage(item?.color_icon_small)
        setCurrentImageIndex(0)
        setCustomSlug(variantKey(product?.product_id, item?.color, selectedSize))
    }


    const handleSizeSelect = (item) => {
        setSelectedSize(item);

        setCustomSlug(variantKey(product?.product_id, selectedColor, item))
    }

    const isPreOrderRequired = () => {
        // console.log("selectedItemFromAdditional", selectedItemFromAdditional)
        if (product?.product?.is_pre_order == 1 && selectedItemFromAdditional?.stocks_sum_stock < 1) {
            return true;
        }
        return false;
    }

    const isStockAvailable = () => {
        return selectedItemFromAdditional?.stocks_sum_stock > 0
    }


    const isButtonDisable = () => {
        if (product?.product?.is_pre_order == 0 && selectedItemFromAdditional?.stocks_sum_stock < 1) {
            return true;
        }
        return false;
    }

    const pickAddon = (productId, variantKey) => {
        setAddonPicks((prev) => {
            const next = { ...prev }
            if (variantKey) next[productId] = variantKey
            else delete next[productId]
            return next
        })
    }

    // Ticked add-on products as normal cart lines (their own price and stock), same quantity as the main product.
    const addonCartItems = () =>
        (product?.addon_products || [])
            .map((a) => {
                const variant = a.variants.find((v) => v.key === addonPicks[a.product_id])
                if (!variant || variant.stock < quantity) return null

                const colour = a.colours.find((c) => c.color === variant.color) || a.colours[0]
                if (!colour) return null

                return {
                    id: crypto.randomUUID(),
                    productData: { ...colour, product: a.product, additionals: a.additionals },
                    quantity,
                    selectedSize: variant.size,
                    selectedColor: variant.color || colour.color,
                    selectedColourSlug: colour.slug,
                    selectedItemImage: colour.color_icon_small,
                    partial: a.product?.partial_amount ?? 0,
                    preOrder: false,
                }
            })
            .filter(Boolean)

    const addAddonsToCart = () => {
        const extra = addonCartItems()
        extra.forEach((payload) => dispatch({ type: "ADD_ITEM", payload }))
        setAddonPicks({})
        return extra.length
    }

    const handleAddToCart = () => {

        const payload = {
            productData: product,
            quantity,
            selectedSize,
            selectedColor,
            selectedColourSlug,
            selectedItemImage,
            partial: product?.product?.partial_amount ?? 0,
            id: crypto.randomUUID(),
            preOrder: isPreOrderRequired()
        }
        // console.log("cart payload",payload)
        dispatch({ type: "ADD_ITEM", payload });
        const addonCount = addAddonsToCart()
        toast.success(addonCount ? ` Added to cart with ${addonCount} add-on${addonCount > 1 ? "s" : ""}` : ` Added to cart`);

        pushToDataLayer({
            event: "add_to_cart",
            ecommerce: {
                value: getProductPrice(product) * quantity,
                currency: "BDT",
                items: [
                    {
                        item_id: product?.product_id,
                        item_name: product?.product?.name || "Unnamed Product",
                        price: getProductPrice(product),
                        quantity: quantity,
                        item_color: selectedColor || product?.color || "",
                        item_size: selectedSize || "",
                        item_variant: getItemVariant(selectedColor || product?.color, selectedSize)
                    }
                ]
            }
        });
    }

    // for buy now button
    const handleBuyNow = () => {
        const payload = {
            productData: product,
            quantity,
            selectedSize,
            selectedColor,
            selectedColourSlug,
            selectedItemImage,
            partial: product?.product?.partial_amount ?? 0,
            id: crypto.randomUUID(),
            preOrder: isPreOrderRequired()
        }
        // console.log("cart payload",payload)
        dispatch({ type: "ADD_ITEM", payload });
        addAddonsToCart()

        pushToDataLayer({
            event: "add_to_cart_buy",
            ecommerce: {
                value: getProductPrice(product) * quantity,
                currency: "BDT",
                items: [
                    {
                        item_id: product?.product_id,
                        item_name: product?.product?.name || "Unnamed Product",
                        price: getProductPrice(product),
                        quantity: quantity,
                        item_color: selectedColor || product?.color || "",
                        item_size: selectedSize || "",
                        item_variant: getItemVariant(selectedColor || product?.color, selectedSize)
                    }
                ]
            }
        });

    }

    const isInWishlist = (slug) => {
        const exists = wishListState.items.find(
            (item) => item?.productData?.slug === slug
        );
        return exists;

    }

    const handlewishList = () => {
        const payload = {
            productData: product,
            id: crypto.randomUUID(),
            product_name: product?.product?.name,
            current_price: product?.product?.current_price,
            slug: product?.slug,
            selectedSize,
            selectedColor,
            selectedColourSlug,
            selectedItemImage: mainImage === VIDEO_KEY ? product?.color_thumbnails : mainImage,
        }


        if (isInWishlist(selectedColourSlug)) {
            wishListDispatch({ type: "REMOVE_ITEM", payload: product?.slug });
            toast.success(`Remove from wishlist!`);
        } else {
            wishListDispatch({ type: "ADD_ITEM", payload });
            toast.success(`Added to wishlist!`);
        }

    }


    // Show picture number i of the chosen colour (the video is the last one).
    const selectImage = (i) => {
        setCurrentImageIndex(i)
        setMainImage(selectedColourGalleries[i])
    }

    // Units of one size in the chosen colour, so the size buttons can show what is sold out.
    const stockOfSize = (size) => {
        const row = product?.additionals?.find((x) => x?.additional_key === variantKey(product?.product_id, selectedColor, size))
        return row ? Math.max(0, row.stocks_sum_stock ?? 0) : null
    }

    const reviewCount = product?.review_count ?? product?.review?.length ?? 0
    const rating = Math.round(Number(product?.review_avg_rating) || 0)
    const priceNow = Number(product?.product?.current_price)
    const priceWas = Number(product?.product?.regular_price)
    const saveAmount = hasDiscount(product?.product) ? priceWas - priceNow : 0
    const savePercent = hasDiscount(product?.product) ? Math.round((saveAmount / priceWas) * 100) : 0
    const variantStock = selectedItemFromAdditional?.stocks_sum_stock

    // console.log("product details selectedItemFromAdditional ", selectedItemFromAdditional)
    // console.log("product details customSlug ", customSlug)
    if (loading) {
        return (
            <>
                <ProductDetailsSkeleton />
            </>
        );
    }

    if (error || !product) {
        return <p className="text-center text-red-500">{error || "Product not found"}</p>;
    }


    const needsChoice = selectedSize == null || selectedColor == null
    const wished = Boolean(isInWishlist(selectedColourSlug))

    return (
        <Container className="pt-4 pb-10 md:py-8">
            {/* Breadcrumb */}
            <nav className="text-xs sm:text-sm flex flex-wrap items-center gap-x-2 gap-y-1 text-gray-500 mb-4 md:mb-6" aria-label="Breadcrumb">
                <Link href="/" className="hover:text-gray-800">Home</Link>
                <span>/</span>
                <Link href="/shop" className="hover:text-gray-800">Shop</Link>
                <span>/</span>
                <span className="text-gray-900">{product?.product?.name}</span>
            </nav>

            {/* Gallery + buying panel */}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-[minmax(0,1.08fr)_minmax(0,1fr)] gap-6 md:gap-8 lg:gap-12 mb-14">

                {/* Pictures: stays in view while the long info column scrolls (desktop) */}
                <div className="md:sticky md:top-24 self-start min-w-0">
                    <ProductGallery
                        images={selectedColourGalleries}
                        index={currentImageIndex}
                        onSelect={selectImage}
                        videoName={videoName}
                        name={product?.product?.name || ""}
                    />
                </div>

                {/* Product info */}
                <div className="min-w-0">
                    {/* Title, rating, price */}
                    <div className="pb-5 border-b border-gray-200">
                        {product?.product?.brand?.name && (
                            <p className="text-xs font-semibold tracking-[0.14em] uppercase text-[#3A9E75] mb-1.5">{product?.product?.brand?.name}</p>
                        )}
                        <h1 className="text-2xl md:text-3xl font-bold text-gray-900 leading-tight">{product?.product?.name}</h1>

                        <a href="#reviews" className="mt-2 inline-flex items-center gap-2 text-sm text-gray-600 hover:text-gray-900">
                            <span className="flex gap-0.5">
                                {[...Array(5)].map((_, i) => (
                                    <StarIcon key={i} filled={i < rating} />
                                ))}
                            </span>
                            <span>{reviewCount > 0 ? `${reviewCount} review${reviewCount > 1 ? "s" : ""}` : "No reviews yet"}</span>
                        </a>

                        <div className="mt-4 flex flex-wrap items-baseline gap-x-3 gap-y-1">
                            <span className="text-3xl md:text-4xl font-bold text-gray-900">Tk {product?.product?.current_price}</span>
                            {hasDiscount(product?.product) && (
                                <>
                                    <span className="text-lg text-gray-400 line-through">Tk {product?.product?.regular_price}</span>
                                    <span className="bg-[#3A9E75] text-white text-xs font-semibold px-2 py-1 rounded-full">SAVE {savePercent}%</span>
                                </>
                            )}
                        </div>
                        {saveAmount > 0 && <p className="mt-1 text-sm text-[#2f7f5e]">You save Tk {saveAmount}</p>}

                        <p className={`mt-3 inline-flex items-center gap-2 text-sm font-medium rounded-full px-3 py-1 ${totalStock > 0 ? "bg-green-50 text-green-700" : "bg-red-50 text-red-600"}`}>
                            <span className={`w-2 h-2 rounded-full ${totalStock > 0 ? "bg-green-500" : "bg-red-500"}`} />
                            {totalStock > 0 ? `Total Available Stock: ${totalStock}` : "Out of Stock"}
                        </p>
                    </div>

                    <div className="space-y-6 pt-6">
                        {/* Colour */}
                        {product?.gallaries?.length > 0 && (
                            <div>
                                <p className="text-sm text-gray-600 mb-2.5">
                                    <span className="font-semibold text-gray-900 uppercase tracking-wide">Colour</span>
                                    {selectedColor && <span className="ml-2 capitalize">{selectedColor}</span>}
                                </p>
                                <div className="flex gap-2.5 flex-wrap">
                                    {product?.gallaries?.map((item) => (
                                        <button
                                            key={item?.id}
                                            type="button"
                                            onClick={() => handleColorSelect(item)}
                                            title={item?.color}
                                            aria-label={`Colour ${item?.color}`}
                                            aria-pressed={selectedColor === item?.color}
                                            className={`w-14 aspect-[3/4] rounded-lg overflow-hidden border-2 transition cursor-pointer ${selectedColor === item?.color ? "border-[#3A9E75] ring-2 ring-[#3A9E75]/30" : "border-gray-200 hover:border-gray-400"}`}
                                        >
                                            {/* eslint-disable-next-line @next/next/no-img-element */}
                                            <img src={getImageUrl("products", item?.color_icon)} alt={item?.color} className="w-full h-full object-cover" />
                                        </button>
                                    ))}
                                </div>
                            </div>
                        )}

                        {/* Size */}
                        <div>
                            <div className="flex items-center justify-between mb-2.5">
                                <p className="text-sm text-gray-600">
                                    <span className="font-semibold text-gray-900 uppercase tracking-wide">Select size</span>
                                    {selectedSize && <span className="ml-2">{selectedSize}</span>}
                                </p>
                                {product?.size_chart ? (
                                    <button
                                        type="button"
                                        onClick={() => setIsChartOpen(true)}
                                        className="inline-flex items-center gap-1.5 text-sm font-medium text-gray-900 underline underline-offset-4 hover:text-[#3A9E75] cursor-pointer"
                                    >
                                        <Ruler size={16} /> Size Chart
                                    </button>
                                ) : null}
                            </div>

                            <div className="flex gap-2 flex-wrap">
                                {product?.product?.size?.map((item) => {
                                    const units = stockOfSize(item)
                                    const soldOut = units !== null && units < 1
                                    return (
                                        <button
                                            key={item}
                                            type="button"
                                            onClick={() => handleSizeSelect(item)}
                                            aria-pressed={selectedSize === item}
                                            title={soldOut ? "Sold out in this colour" : undefined}
                                            className={`relative min-w-12 h-11 px-3 border-2 rounded-lg flex items-center justify-center text-sm font-semibold transition cursor-pointer ${selectedSize === item
                                                ? "border-[#3A9E75] bg-[#3A9E75] text-white shadow-sm"
                                                : soldOut
                                                    ? "border-gray-200 text-gray-400 bg-gray-50 hover:border-gray-300 overflow-hidden"
                                                    : "border-gray-300 text-gray-900 hover:border-[#3A9E75]"
                                                }`}
                                        >
                                            {item}
                                            {soldOut && selectedSize !== item && <span className="absolute inset-x-0 top-1/2 h-px bg-gray-300 -rotate-[24deg] scale-125" aria-hidden="true" />}
                                        </button>
                                    )
                                })}
                            </div>
                            <p className="text-xs text-gray-500 mt-2.5">Other sizes? Pre-order via WhatsApp or Messenger!</p>
                        </div>

                        {/* Quantity */}
                        <div>
                            <p className="font-semibold text-gray-900 uppercase tracking-wide text-sm mb-2.5">Quantity</p>
                            <div className="flex flex-wrap items-center gap-4">
                                <div className="inline-flex items-center border border-gray-300 rounded-lg overflow-hidden">
                                    <button type="button" onClick={() => setQuantity(Math.max(1, quantity - 1))} className="w-11 h-11 flex items-center justify-center bg-[#ECF5F1] hover:bg-[#dcefe7] cursor-pointer" aria-label="Decrease quantity">
                                        <Minus size={16} />
                                    </button>
                                    <span className="w-12 text-center font-semibold" data-qty>{quantity}</span>
                                    <button type="button" onClick={() => setQuantity(quantity + 1)} className="w-11 h-11 flex items-center justify-center bg-[#ECF5F1] hover:bg-[#dcefe7] cursor-pointer" aria-label="Increase quantity">
                                        <Plus size={16} />
                                    </button>
                                </div>
                                {selectedSize && (
                                    <span className={`inline-flex items-center gap-2 text-sm font-semibold ${variantStock > 0 ? "text-green-700" : "text-red-600"}`}>
                                        <span className={`w-2 h-2 rounded-full ${variantStock > 0 ? "bg-green-500" : "bg-red-500"}`} />
                                        {variantStock > 0 ? (variantStock <= 5 ? `Only ${variantStock} left` : `In Stock (${variantStock})`) : "Out of Stock"}
                                    </span>
                                )}
                            </div>
                        </div>

                        {/* Add-on products (socks for sneakers...) for the categories the admin chose */}
                        <ProductAddons
                            items={product?.addon_products}
                            picked={addonPicks}
                            onChange={pickAddon}
                            quantity={quantity}
                        />

                        {/* Buy buttons */}
                        <div>
                            {needsChoice ? (
                                <div className="w-full text-center rounded-lg border border-dashed border-gray-300 bg-gray-50 text-gray-700 py-3.5 px-4 font-semibold text-sm sm:text-base">
                                    Select Size and colour to place order
                                </div>
                            ) : (
                                <div className="flex flex-col sm:flex-row lg:flex-col xl:flex-row gap-2.5">
                                    <Link
                                        href={isButtonDisable() ? "#" : "/checkout"}
                                        onClick={(e) => {
                                            if (isButtonDisable()) {
                                                e.preventDefault();
                                                return;
                                            }
                                            handleBuyNow();
                                        }}
                                        className={`flex-1 py-3.5 px-6 text-center rounded-lg font-semibold shadow-sm transition ${isButtonDisable()
                                            ? "pointer-events-none opacity-50 cursor-not-allowed bg-gray-300 text-gray-600"
                                            : "bg-[#3A9E75] text-white hover:bg-[#2f8a64]"
                                            }`}
                                    >
                                        {isPreOrderRequired() ? "Pre-Order" : "Buy Now"}
                                    </Link>

                                    {isPreOrderRequired() ? null : (
                                        <button
                                            type="button"
                                            onClick={handleAddToCart}
                                            disabled={isButtonDisable()}
                                            className="flex-1 cursor-pointer py-3.5 px-6 rounded-lg font-semibold border-2 border-[#3A9E75] text-[#2f7f5e] bg-white hover:bg-[#ECF5F1] disabled:cursor-not-allowed disabled:border-gray-300 disabled:text-gray-400 disabled:bg-gray-100 transition"
                                        >
                                            Add to Cart
                                        </button>
                                    )}

                                    <button
                                        type="button"
                                        onClick={handlewishList}
                                        aria-label={wished ? "Remove from wishlist" : "Add to wishlist"}
                                        title={wished ? "Remove from wishlist" : "Add to wishlist"}
                                        className="sm:w-14 py-3.5 px-6 sm:px-0 cursor-pointer border border-gray-300 rounded-lg flex items-center justify-center gap-2 hover:border-gray-500 hover:bg-gray-50 transition"
                                    >
                                        <Heart size={20} className={wished ? "fill-red-500 text-red-500" : "text-gray-700"} />
                                        <span className="sm:hidden font-semibold text-gray-800">{wished ? "In Wishlist" : "Add to Wishlist"}</span>
                                    </button>
                                </div>
                            )}
                        </div>

                        {/* Delivery promises */}
                        <ul className="grid grid-cols-3 gap-2 text-center text-xs text-gray-600">
                            <li className="rounded-lg bg-[#F4F9F6] py-3 px-1.5 flex flex-col items-center gap-1.5">
                                <Truck size={20} className="text-[#3A9E75]" /> Cash on delivery all over Bangladesh
                            </li>
                            <li className="rounded-lg bg-[#F4F9F6] py-3 px-1.5 flex flex-col items-center gap-1.5">
                                <RefreshCw size={20} className="text-[#3A9E75]" /> Exchange within 7 days
                            </li>
                            <li className="rounded-lg bg-[#F4F9F6] py-3 px-1.5 flex flex-col items-center gap-1.5">
                                <ShieldCheck size={20} className="text-[#3A9E75]" /> Secure checkout
                            </li>
                        </ul>

                        <div className="flex justify-start items-center">
                            {/* eslint-disable-next-line @next/next/no-img-element */}
                            <img src={payIcon.src} alt="Payment Methods" className="h-10 sm:h-12 w-auto max-w-full object-contain" />
                        </div>
                    </div>
                </div>
            </div>

            {/* Product Description (hidden when there is nothing to show) */}
            {hasContent(product?.product?.description) && (
                <section className="mb-14 overflow-hidden">
                    <h2 className="text-xl md:text-2xl font-bold text-gray-900 mb-5 pl-3 border-l-4 border-[#3A9E75]">Product Description</h2>
                    <div
                        className="prose max-w-none text-gray-700 leading-relaxed tiptap-content"
                        dangerouslySetInnerHTML={{ __html: product?.product?.description }}
                    />
                </section>
            )}

            <ShipingTimeLine />

            {/* Reviews Section */}
            <div id="reviews" className="mb-16 scroll-mt-24">
                <Reviews reviews={product?.review} productId={product?.product_id} />
            </div>

            <RelatedProducts product={product} />

            <SizeChartModal
                isOpen={isChartOpen}
                onClose={() => setIsChartOpen(false)}
                chart={product?.size_chart}
            />
            <SizeGuide
                isOpen={isSizeModalOpen}
                onClose={() => setIsSizeModalOpen(false)}
            />

            <style jsx global>{`
        .line-clamp-2 {
          display: -webkit-box;
          -webkit-line-clamp: 2;
          -webkit-box-orient: vertical;
          overflow: hidden;
        }
      `}</style>
        </Container>
    )
}

const StarIcon = ({ filled = true, className = "w-4 h-4" }) => (
    <svg
        className={`${className} ${filled ? "text-yellow-400" : "text-gray-300"}`}
        fill="currentColor"
        viewBox="0 0 20 20"
    >
        <path d="M9.049 2.927c.3-.921 1.603-.921 1.902 0l1.07 3.292a1 1 0 00.95.69h3.462c.969 0 1.371 1.24.588 1.81l-2.8 2.034a1 1 0 00-.364 1.118l1.07 3.292c.3.921-.755 1.688-1.54 1.118l-2.8-2.034a1 1 0 00-1.175 0l-2.8 2.034c-.784.57-1.838-.197-1.539-1.118l1.07-3.292a1 1 0 00-.364-1.118L2.98 8.72c-.783-.57-.38-1.81.588-1.81h3.461a1 1 0 00.951-.69l1.07-3.292z" />
    </svg>
)






const ProductCard = ({ product }) => {

    return (
        <div className="bg-white rounded-lg border border-gray-200 overflow-hidden hover:shadow-lg transition-shadow">

            <div className="aspect-square overflow-hidden">
                <img
                    src={getImageUrl("products", product?.color_icon)}
                    alt={product?.name}
                    className="w-full h-full object-cover hover:scale-105 transition-transform duration-300"
                />
            </div>


            <div className="p-4">
                <h3 className="font-semibold text-gray-900 mb-2 line-clamp-2">
                    {product?.name}
                </h3>
                <div className="flex items-center gap-1 mb-2">
                    <div className="flex gap-1">
                        {/* {[...Array(5)].map((_, i) => (
              <Star
                key={i}
                className={`w-3 h-3 ${
                  i < Math.floor(product.rating)
                    ? "fill-yellow-400 text-yellow-400"
                    : "text-gray-300"
                }`}
              />
            ))} */}
                    </div>
                    {/* <span className="text-xs text-gray-500">
            ({product.reviewCount})
          </span> */}
                </div>

                <div className="flex items-center gap-2">
                    <span className="font-bold text-gray-900">
                        ${product?.current_price}
                    </span>
                    {hasDiscount(product) && (
                        <span className="text-sm text-gray-500 line-through">
                            ${product?.regular_price}
                        </span>
                    )}
                </div>
            </div>

        </div>
    );
};







