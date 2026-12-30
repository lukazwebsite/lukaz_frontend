"use client"

import { useContext, useEffect, useState } from "react"
import { Swiper, SwiperSlide } from "swiper/react"
import { Navigation, Pagination, Thumbs } from "swiper/modules"
import "swiper/css"
import "swiper/css/navigation"
import "swiper/css/pagination"
import "swiper/css/thumbs"
import { AddReviewModal } from "@/components/shared/AddReviewModal"
import Container from "@/components/shared/Container"
import { Loader2, Minus, Plus, Slice } from "lucide-react"
import SizeGuide from "@/components/product/SizeGuide"
import SizeChartModal from "@/components/product/SizeChartModal"
import ProductAddons from "@/components/product/ProductAddons"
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





// Stands for the product video inside the list of gallery pictures.
const VIDEO_KEY = "__video__"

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
    const [thumbsSwiper, setThumbsSwiper] = useState(null)
    const [mainImage, setMainImage] = useState("")
    const [customSlug, setCustomSlug] = useState("")
    const [selectedItemFromAdditional, setSelectItemFromAdditional] = useState({})
    const [selectedColourGalleries, setSelectedColourGalleries] = useState([])
    const [totalStock, setTotalStock] = useState("")
    const [zoomStyle, setZoomStyle] = useState({ transform: "scale(1)", transformOrigin: "center center" })
    const [isZooming, setIsZooming] = useState(false)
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


    const handleImageMouseMove = (e) => {
        const rect = e.currentTarget.getBoundingClientRect()
        const x = ((e.clientX - rect.left) / rect.width) * 100
        const y = ((e.clientY - rect.top) / rect.height) * 100
        setZoomStyle({
            transform: "scale(2.2)",
            transformOrigin: `${x}% ${y}%`,
        })
        setIsZooming(true)
    }

    const handleImageMouseLeave = () => {
        setZoomStyle({ transform: "scale(1)", transformOrigin: "center center" })
        setIsZooming(false)
    }

    const handlePrevImage = () => {
        const newIndex = (currentImageIndex - 1 + selectedColourGalleries.length) % selectedColourGalleries.length
        setCurrentImageIndex(newIndex)
        setMainImage(selectedColourGalleries[newIndex])
    }

    const handleNextImage = () => {
        const newIndex = (currentImageIndex + 1) % selectedColourGalleries.length
        setCurrentImageIndex(newIndex)
        setMainImage(selectedColourGalleries[newIndex])
    }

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


    return (
        <Container className="pt-4 pb-10 md:py-10">
            {/* Breadcrumb */}
            <div className=" text-xs sm:text-sm flex flex-wrap items-center gap-x-2 gap-y-1 text-gray-500 mb-4 md:mb-8">
                <Link href="/" className="hover:text-gray-700">
                    Home
                </Link>

                <span>/</span>
                <Link href="/shop" className="hover:text-gray-700">
                    Shop
                </Link>
                <span>/</span>
                <span className="text-gray-900">{product?.product?.name}</span>
            </div>
            {/* Product Section */}

            {/* for small screen */}
            <div className="block md:hidden">
                <p className="text-sm text-gray-500 mb-0.5">{product?.product.brand?.name}</p>
                <h1 className="text-2xl font-bold text-gray-600 mb-2">{product?.product?.name}</h1>
                <div className="flex items-center gap-4 mb-4">
                    <div className="flex items-center gap-1">
                        <div className="flex gap-1">
                            {[...Array(5)].map((_, i) => (
                                <StarIcon key={i} filled={i < Math.floor(product?.review_avg_rating)} />
                            ))}
                        </div>
                        <span className="text-sm text-gray-600">({product?.review?.length} reviews)</span>
                    </div>
                </div>
                <div className="flex items-center gap-3 mb-6">
                    {hasDiscount(product?.product) && (
                        <>
                            <span className="text-xl md:text-2xl  lg:text-3xl font-semibold text-gray-500 line-through">Tk {product?.product?.regular_price}</span>

                        </>
                    )}
                    <span className="text-xl md:text-2xl  lg:text-3xl font-bold text-gray-900">Tk {product?.product?.current_price}</span>
                    {hasDiscount(product?.product) && (
                        <>
                            {/* <span className="text-xl text-gray-500 line-through">৳ {product?.product?.regular_price}</span> */}
                            <span className="bg-[#3A9E75] text-white text-sm font-medium px-2 py-1 rounded">
                                SAVE {Math.floor(100 / product?.product?.regular_price * product?.product?.discount)}%
                            </span>
                        </>
                    )}
                </div>
            </div>

            {/* for Big screen */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 lg:gap-12 mb-16">

                {/* Image Gallery */}
                <div className="space-y-2">
                    <div
                        className="aspect-square rounded-lg overflow-hidden relative group"
                        style={{ cursor: mainImage === VIDEO_KEY ? "default" : isZooming ? "crosshair" : "zoom-in" }}
                        onMouseMove={mainImage === VIDEO_KEY ? undefined : handleImageMouseMove}
                        onMouseLeave={mainImage === VIDEO_KEY ? undefined : handleImageMouseLeave}
                    >
                        {mainImage === VIDEO_KEY ? (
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
                            <img
                                src={getImageUrl("products", mainImage)}
                                alt={`${product?.product?.name} `}
                                className="w-full h-full object-cover transition-transform duration-100 ease-out will-change-transform"
                                style={zoomStyle}
                            />
                        )}

                        {/* Prev Button */}
                        {selectedColourGalleries?.length > 1 && (
                            <>
                                <button
                                    onClick={(e) => { e.stopPropagation(); handlePrevImage(); }}
                                    className="absolute left-2 top-1/2 -translate-y-1/2 z-10 bg-white/80 hover:bg-white text-gray-700 rounded-full w-9 h-9 flex items-center justify-center shadow-md opacity-0 group-hover:opacity-100 [@media(hover:none)]:opacity-100 transition-opacity duration-200"
                                    aria-label="Previous image"
                                >
                                    <svg xmlns="http://www.w3.org/2000/svg" className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
                                        <path strokeLinecap="round" strokeLinejoin="round" d="M15 19l-7-7 7-7" />
                                    </svg>
                                </button>

                                {/* Next Button */}
                                <button
                                    onClick={(e) => { e.stopPropagation(); handleNextImage(); }}
                                    className="absolute right-2 top-1/2 -translate-y-1/2 z-10 bg-white/80 hover:bg-white text-gray-700 rounded-full w-9 h-9 flex items-center justify-center shadow-md opacity-0 group-hover:opacity-100 [@media(hover:none)]:opacity-100 transition-opacity duration-200"
                                    aria-label="Next image"
                                >
                                    <svg xmlns="http://www.w3.org/2000/svg" className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
                                        <path strokeLinecap="round" strokeLinejoin="round" d="M9 5l7 7-7 7" />
                                    </svg>
                                </button>

                                {/* Dot indicators */}
                                <div className="absolute bottom-2 left-1/2 -translate-x-1/2 z-10 flex gap-1.5 opacity-0 group-hover:opacity-100 [@media(hover:none)]:opacity-100 transition-opacity duration-200">
                                    {selectedColourGalleries.map((_, i) => (
                                        <span
                                            key={i}
                                            className={`block rounded-full transition-all duration-200 ${i === currentImageIndex ? "w-4 h-1.5 bg-[#3A9E75]" : "w-1.5 h-1.5 bg-white/70"}`}
                                        />
                                    ))}
                                </div>
                            </>
                        )}
                    </div>

                    {/* Thumbnail Navigation */}
                    <div className=" ">
                        <Swiper
                            onSwiper={setThumbsSwiper}
                            watchSlidesProgress
                            className=""
                            breakpoints={{
                                320: { slidesPerView: 4, spaceBetween: 2 },
                                640: { slidesPerView: 5, spaceBetween: 2 },
                                1024: { slidesPerView: 6, spaceBetween: 2 },
                            }}
                        >
                            {selectedColourGalleries?.map((item, index) => (
                                <SwiperSlide key={index} className="cursor-pointer ">
                                    <div
                                        onClick={() => { setMainImage(item); setCurrentImageIndex(index); }}
                                        // onClick={() => handleColorSelect(item)}
                                        className={`aspect-square rounded-lg overflow-hidden w-18 h-18 sm:w-24 sm:h-24  hover:border-[#3A9E75]  ${mainImage === item
                                            ? "border-2 border-[#3A9E75] "
                                            : "  "

                                            }`}>
                                        {item === VIDEO_KEY ? (
                                            <div className="relative w-full h-full bg-black border-2 border-[#3A9E75] rounded-lg overflow-hidden">
                                                <video
                                                    src={`${getImageUrl("product-videos", videoName)}#t=0.5`}
                                                    className="w-full h-full object-cover opacity-80"
                                                    muted
                                                    playsInline
                                                    preload="metadata"
                                                />
                                                <span className="absolute inset-0 flex items-center justify-center">
                                                    <span className="w-8 h-8 rounded-full bg-white/90 flex items-center justify-center">
                                                        <svg className="w-4 h-4 text-[#3A9E75] ml-0.5" viewBox="0 0 24 24" fill="currentColor"><path d="M8 5v14l11-7z" /></svg>
                                                    </span>
                                                </span>
                                            </div>
                                        ) : (
                                            <img
                                                src={getImageUrl("products", item)}

                                                alt={`Thumbnail ${index + 1}`}
                                                className="w-full h-full object-cover border-2 border-[#3A9E75] rounded-lg"
                                            />
                                        )}
                                    </div>
                                </SwiperSlide>
                            ))}
                        </Swiper>
                    </div>
                </div>

                {/* Product Info */}
                <div className="space-y-6 relative">
                    <div>
                        <div className="hidden md:block">
                            <p className="text-sm text-gray-500 mb-0.5">{product?.product?.brand?.name}</p>
                            <h1 className="text-3xl font-bold text-gray-800 mb-1">{product?.product?.name}</h1>
                            <div className="flex items-center gap-4 mb-4">
                                <div className="flex items-center gap-1">
                                    <div className="flex gap-1">
                                        {[...Array(5)].map((_, i) => (


                                            <StarIcon key={i} filled={i < Math.floor(product?.review_avg_rating)} />

                                        ))}
                                    </div>
                                    <span className="text-sm text-gray-600">({product?.review?.length} reviews)</span>
                                </div>
                            </div>
                        </div>
                        <div className="hidden md:flex items-center gap-3 mb-4">
                            {hasDiscount(product?.product) && (
                                <>
                                    <span className="text-xl md:text-2xl  lg:text-3xl font-semibold text-gray-500 line-through">Tk {product?.product?.regular_price}</span>

                                </>
                            )}
                            <span className="text-xl md:text-2xl  lg:text-3xl font-bold text-gray-900">Tk {product?.product?.current_price}</span>
                            {hasDiscount(product?.product) && (
                                <>

                                    <span className="bg-[#3A9E75] text-white text-sm font-medium px-2 py-1 rounded">
                                        SAVE {Math.floor(100 / product?.product?.regular_price * product?.product?.discount)}%
                                    </span>
                                </>
                            )}
                        </div>
                    </div>
                    {/*Total Stock Status */}

                    <div className="flex items-center gap-2 font-semibold">
                        <div className={`w-2 h-2 rounded-full
               ${totalStock > 0 ? "bg-green-500" : "bg-red-500"}`} />
                        <span className="text-sm md:text-lg text-gray-800">

                            {totalStock > 0 ? `Total Available Stock: ${totalStock}` : "Out of Stock"}
                        </span>

                    </div>




                    {/* Color Selection */}
                    <div className="bg-gray-100 p-4 rounded-md">
                        {selectedColor && (
                            <p className="text-sm text-gray-600 mb-1 ">
                                Selected: {selectedColor}
                            </p>
                        )}
                        <div className="flex items-center justify-between mb-2">
                            <h3 className="text-sm font-medium text-gray-900">COLOR</h3>
                        </div>

                        <div className="flex gap-2 flex-wrap">
                            {product?.gallaries?.map((item) => (
                                <button
                                    key={item?.id}
                                    onClick={() => handleColorSelect(item)}
                                    className={`relative w-13 h-13 border-2 rounded-md overflow-hidden
                     transition-all  ${selectedColor === item?.color
                                            ? "border-[#3A9E75]"
                                            : "border-[#3A9E75] hover:border-gray-400"

                                        }`}
                                    title={item?.color}
                                >
                                    <img
                                        src={getImageUrl("products", item?.color_icon)}
                                        alt={item.color}
                                        className="w-full h-full object-cover"
                                    />
                                </button>
                            ))}
                        </div>
                    </div>

                    {/* Size Selection */}
                    <div className="bg-gray-100 p-4 rounded-md">
                        {/* Selected Size */}
                        {selectedSize && (
                            <p className="text-sm text-gray-600 mb-2">
                                Selected: Size {selectedSize}

                            </p>
                        )}

                        <div className="flex items-center justify-between mb-2">
                            <h3 className="text-sm font-medium text-gray-900">SELECT SIZE</h3>
                            {product?.size_chart ? (
                                <button
                                    type="button"
                                    onClick={() => setIsChartOpen(true)}
                                    className="text-sm text-gray-900 underline hover:text-gray-700 cursor-pointer"
                                >
                                    Size Chart
                                </button>
                            ) : null}
                        </div>

                        {/* Size Options */}
                        <div className="flex gap-1.5 md:gap-2 flex-wrap">
                            {product?.product?.size?.map((item) => (
                                <button
                                    key={item}
                                    onClick={() => handleSizeSelect(item)}
                                    className={`w-10 h-10 border-2 rounded-md flex items-center justify-center text-sm font-medium transition-all ${selectedSize === item
                                        ? "border-[#3A9E75] bg-[#3A9E75] text-white"
                                        : item?.stock < 0
                                            ? "border-[#3A9E75] hover:border-[#3A9E75] text-gray-900"
                                            : "border-[#3A9E75] text-gray-400 "
                                        }`}
                                >
                                    {item}

                                </button>
                            ))}
                        </div>

                        {/* Pre-order hint */}
                        <p className="text-xs text-gray-500 mt-2 italic">
                            Other sizes? Pre-order via WhatsApp or Messenger!
                        </p>
                    </div>

                    {/* Quantity  and Stock Status*/}
                    <div>
                        <h3 className="text-sm font-medium text-gray-900 mb-3">Quantity</h3>

                        <div className="flex flex-wrap gap-4 md:gap-8">

                            <div className="flex items-center border border-gray-300 rounded-md w-32">
                                <button onClick={() => setQuantity(Math.max(1, quantity - 1))}
                                    className="p-3 bg-[#ECF5F1] hover:bg-gray-100 rounded-l-md ">
                                    <Minus size="18" />
                                </button>
                                <span className="flex-1 text-center">{quantity}</span>
                                <button onClick={() => setQuantity(quantity + 1)}
                                    className="p-3 bg-[#ECF5F1] hover:bg-gray-100 rounded-r-md ">
                                    <Plus size="18" />
                                </button>
                            </div>
                            {/* Stock Status */}
                            {selectedSize &&
                                <div className="flex items-center gap-2 font-semibold">
                                    <div className={`w-2 h-2 rounded-full
               ${selectedItemFromAdditional?.stocks_sum_stock > 0 ? "bg-green-500" : "bg-red-500"}`} />
                                    <span className="text-sm md:text-base text-gray-900">
                                        {selectedItemFromAdditional.stocks_sum_stock > 0 ? `In Stock (${selectedItemFromAdditional?.stocks_sum_stock})` : "Out of Stock"}
                                    </span>

                                </div>}
                        </div>

                    </div>


                    {/* Add-on products (socks for sneakers...) for the categories the admin chose */}
                    <ProductAddons
                        items={product?.addon_products}
                        picked={addonPicks}
                        onChange={pickAddon}
                        quantity={quantity}
                    />

                    {/*order place ad ad to cart*/}
                    <div className=" ">
                        {selectedSize == null || selectedColor == null ?
                            <span className="text-[13px] sm:text-base cursor-pointer w-full border border-gray-300 text-gray-800 py-3 px-3 sm:px-6 rounded-md font-semibold hover:border-gray-500 hover:bg-gray-100 shadow-sm transition-all duration-300">
                                Select Size and colour to place order
                            </span>
                            :
                            <div className="flex flex-col sm:flex-row lg:flex-col xl:flex-row gap-2">
                                <Link
                                    href={isButtonDisable() ? "#" : "/checkout"}
                                    onClick={(e) => {
                                        if (isButtonDisable()) {
                                            e.preventDefault();
                                            return;
                                        }
                                        handleBuyNow();
                                    }}
                                    className={`w-full py-3 px-6 text-center rounded-md font-semibold shadow-md transition-all duration-300
                  ${isButtonDisable()
                                            ? "pointer-events-none opacity-50 cursor-not-allowed bg-gray-300 text-gray-600"
                                            : isPreOrderRequired()
                                                ? "bg-linear-to-r from-[#3A9E75] to-green-500 text-white hover:from-green-700 hover:to-green-600"
                                                : "bg-[#3A9E75] text-white"
                                        }
  `}
                                >
                                    {isPreOrderRequired() ? "Pre-Order" : "Buy Now"}
                                </Link>


                                {isPreOrderRequired() ? <></> : <button
                                    onClick={handleAddToCart}
                                    disabled={isButtonDisable()}
                                    className={`w-full cursor-pointer py-3 px-6 rounded-md font-semibold shadow-md hover:shadow-lg disabled:cursor-not-allowed transition-all duration-300 ${isPreOrderRequired()
                                        ? "bg-linear-to-r from-green-600 to-green-500 text-white hover:from-green-700 hover:to-green-600 disabled:from-gray-300 disabled:to-gray-300 disabled:text-gray-600"
                                        : isButtonDisable()
                                            ? "bg-linear-to-r from-green-600 to-green-500 text-white hover:from-green-700 hover:to-green-600 disabled:from-gray-300 disabled:to-gray-300 disabled:text-gray-600"
                                            : "bg-linear-to-r from-green-600 to-[#3A9E75] text-white hover:from-green-800 hover:to-[#3A9E75] disabled:from-gray-300 disabled:to-gray-300 disabled:text-gray-600"
                                        }`}
                                >
                                    {isPreOrderRequired() ? "Pre-Order" : "Add to Cart"}
                                </button>}

                                <button
                                    onClick={handlewishList}
                                    className=" cursor-pointer w-full border border-gray-300 text-gray-800 py-3 px-6 rounded-md font-semibold hover:border-gray-500 hover:bg-gray-100 shadow-sm transition-all duration-300">
                                    Add to Wishlist
                                </button>
                            </div>
                        }


                    </div>
                    <div className=" flex flex-wrap gap-3  justify-start items-center ">

                        <img src={payIcon.src} alt="Payment Methods" className="h-12 sm:h-16 w-auto max-w-full object-contain" />
                    </div>
                </div>
            </div>

            {/* Product Description */}
            {product?.product?.description ? <div className="mb-16 overflow-hidden">
                <h2 className="text-2xl md:text-3xl font-bold text-[#3A9E75] mb-6">Product Description</h2>
                <div
                    className="prose max-w-none text-gray-700 leading-relaxed tiptap-content"
                    dangerouslySetInnerHTML={{ __html: product?.product?.description || "No Product Description" }}
                />

            </div>
                :
                <p className="text-center text-gray-700 text-lg bg-[#ECF5F1] p-3 mb-6">No Product Description</p>
            }


            <ShipingTimeLine />

            {/* Reviews Section */}
            <div className="mb-16">
                <Reviews reviews={product?.review} productId={product?.product_id} />
            </div>


            <RelatedProducts product={product} />


            {/* Size Selection Modal */}
            <SizeChartModal
                isOpen={isChartOpen}
                onClose={() => setIsChartOpen(false)}
                chart={product?.size_chart}
            />
            <SizeGuide
                isOpen={isSizeModalOpen}
                onClose={() => setIsSizeModalOpen(false)}

            />



            {/* Custom Styles */}
            <style jsx global>{`
        .thumbs-swiper .swiper-slide-thumb-active div {
          border-color: #374151 !important;
        }
                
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







