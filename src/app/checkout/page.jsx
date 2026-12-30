"use client"

import { useState, useEffect, useRef, useContext } from "react"
import Image from "next/image"
import Container from "@/components/shared/Container"
import { ChevronDown, Loader2, Minus, Plus } from "lucide-react"
import Link from "next/link"
import toast from "react-hot-toast"
import axiosInstance from "@/utils/axiosInstance"
import { CartContext } from "@/context/CartContext"
import { addonsTotal, getImageUrl, hasPreOrder, transformCartItem, variantKey } from "@/utils/helpers"
import { UserContext } from "@/context/UserContext"
import { useRouter } from "next/navigation"
import { findByName, findDistrictName, findThanaNames } from "@/utils/findDistrictName"
import CustomSelectPlaceholder from "@/components/shared/CustomSelectPlaceholder"
import CustomSelectInputWithSearchOption from "@/components/shared/CustomSelectInputWithSearchOption"
import payIcon from "@/assets/payment/all_pay_icon.png"
import deliveryExpress from "@/assets/payment/delivery_express.png"
import { pushToDataLayer, getItemVariant } from "@/utils/gtm"


export default function CartCheckoutPage() {
    const router = useRouter()
    const { state, dispatch } = useContext(CartContext);
    const { state: userState, dispatch: dispatchUserContext } = useContext(UserContext);
    const user = userState?.user
    const contextCartItems = state?.items;
    const [cartItems, setCartItems] = useState([]);
    const [accepted, setAccepted] = useState(false);

    // Shipping Information State
    const [cuponCode, setCuponCode] = useState(null)
    const [fullName, setFullName] = useState("")
    const [thana, setThana] = useState("")
    const [distList, setDistList] = useState([])
    const [thanaList, setThanaList] = useState([])
    const [distID, setDistID] = useState()
    const [note, setNote] = useState("")
    const [phoneNumber, setPhoneNumber] = useState("")
    const [address, setAddress] = useState("")
    const [selectedDistrict, setSelectedDistrict] = useState("")
    const [shippingCharge, setShippingCharge] = useState(0)
    const [expressDeliveryCharge, setExpressDeliveryCharge] = useState(3000)
    const [discountAmount, setDiscountAmount] = useState(0)
    const [isPreOrderItemInCart, setIsPreOrderItemInCart] = useState(0)
    const [loading, setLoading] = useState(false)
    const [applyCuponLoading, setApplyCuponLoading] = useState(false)

    // State to manage which dropdown is open,
    const [openDropdown, setOpenDropdown] = useState(null)
    const [isExpressDelivery, setIsExpressDelivery] = useState(false)
    // Payment Method State
    const [selectedPaymentMethod, setSelectedPaymentMethod] = useState("sslcommerz")

    const isCodAllowed = cartItems.length > 0 && cartItems.every(item => item.payment_type == 0 || item.payment_type == undefined);
    //    const isPartialPayment = cartItems.some(item => item.payment_type == 1);
    const isFullPayment = cartItems.some(item => item.payment_type == 2);
    const isPartialPayment = !isFullPayment && cartItems.some(item => item.payment_type == 1);

    const [partialInputAmount, setPartialInputAmount] = useState(0)




    useEffect(() => {
        if (!isCodAllowed && !selectedPaymentMethod === "cod" || isFullPayment) {
            setSelectedPaymentMethod("sslcommerz")
        }
    }, [isCodAllowed, isFullPayment])





    // change structure cart context data and save to cartItems state
    useEffect(() => {
        if (contextCartItems && contextCartItems.length > 0) {
            const transformed = contextCartItems.map(transformCartItem);
            setCartItems(transformed);
            const result = hasPreOrder(transformed);
            if (result) {
                setIsPreOrderItemInCart(1)
            }
        }
    }, [contextCartItems]);


    // fetch districts datas
    useEffect(() => {
        const fetchDistricts = async () => {
            const { data } = await axiosInstance.get(`/countries/18/districts`);
            setDistList(data)
        };
        fetchDistricts();
    }, []);

    useEffect(() => {
        const fetchThana = async () => {
            const { data } = await axiosInstance.get(`/police_stations/${distID}`);
            setThanaList(data)
        };
        fetchThana();
    }, [selectedDistrict]);

    // fire begin_checkout once when cart items load
    const beginCheckoutFired = useRef(false);
    useEffect(() => {
        if (cartItems?.length > 0 && !beginCheckoutFired.current) {
            beginCheckoutFired.current = true;
            pushToDataLayer({
                event: "begin_checkout",
                ecommerce: {
                    value: cartItems.reduce((sum, item) => sum + item.price * item.quantity, 0),
                    currency: "BDT",
                    items: cartItems.map((item) => ({
                        item_id: item?.item_id,
                        item_name: item?.name || "Unnamed Product",
                        price: item?.price,
                        quantity: item?.quantity,
                        item_color: item?.SelectedColor || "",
                        item_size: item?.SelectedSize || "",
                        item_variant: getItemVariant(item?.SelectedColor, item?.SelectedSize)
                    }))
                }
            });
        }
    }, [cartItems]);


    useEffect(() => {
        if (user?.name) {
            setFullName(user?.name)
        }
        if (user?.phone) {
            setPhoneNumber(user?.phone)
        }
    }, [userState]);

    // ref  outside any dropdown
    const documentRef = useRef(typeof document !== "undefined" ? document : null)

    // Handle quantity change for cart items
    const handleQuantityChange = (id, delta) => {
        setCartItems((prevItems) =>
            prevItems.map((item) => (item.id === id ? { ...item, quantity: Math.max(1, item.quantity + delta) } : item)),
        )
    }

    // Handle color change for cart items
    const handleColorChange = (itemId, newColor, item) => {
        const new_Slug = variantKey(item?.item_id, newColor, item?.SelectedSize)
        const preOrder = isPreOrderRequired(item, new_Slug)

        if (preOrder) {
            setIsPreOrderItemInCart(1)
        } else {
            setIsPreOrderItemInCart(0)
        }

        setCartItems((prevItems) =>
            prevItems.map((item) => (item.id === itemId ? { ...item, SelectedColor: newColor, preOrder: preOrder } : item)),
        )

        setOpenDropdown(null) // Close dropdown after selection
    }


    // Handle size change for cart items
    const handleSizeChange = (itemId, newSize, item) => {
        const new_Slug = variantKey(item?.item_id, item?.SelectedColor, newSize)
        const preOrder = isPreOrderRequired(item, new_Slug)
        // console.log("preOrder type",{preOrder,new_Slug})

        if (preOrder) {
            setIsPreOrderItemInCart(1)
        } else {
            setIsPreOrderItemInCart(0)
        }

        setCartItems((prevItems) =>
            prevItems.map((item) => (item.id === itemId ? { ...item, SelectedSize: newSize, preOrder: preOrder } : item)),
        )

        setOpenDropdown(null) // Close dropdown after selection
    }



    const isPreOrderRequired = (item, new_Slug) => {
        // console.log("selected item, slug",item)
        const selectedtem = item?.additionals.find((additional) => additional?.additional_key == new_Slug) || {}

        if (item?.is_pre_order == 1 && selectedtem?.stocks_sum_stock == 0) {
            // console.log("stock",selectedtem?.stocks_sum_stock)
            return true;
        }
        return false;
    }

    // Toggle dropdown visibility
    const toggleDropdown = (itemId, type) => {
        if (openDropdown && openDropdown.itemId === itemId && openDropdown.type === type) {
            setOpenDropdown(null) // Close if already open
        } else {
            setOpenDropdown({ itemId, type }) // Open specific dropdown
        }
    }
    // Close dropdown when clicking outside
    useEffect(() => {
        function handleClickOutside(event) {
            // Check if the click target is a dropdown button or inside a dropdown list
            const isClickOnDropdownButton = event.target.closest(".custom-dropdown-button")
            const isClickInsideDropdownList = event.target.closest(".custom-dropdown-list")

            // If a dropdown is open and the click is not on a button or inside a list, close it.
            if (openDropdown && !isClickOnDropdownButton && !isClickInsideDropdownList) {
                setOpenDropdown(null)
            }
        }

        if (documentRef.current) {
            documentRef.current.addEventListener("mousedown", handleClickOutside)
        }

        return () => {
            if (documentRef.current) {
                documentRef.current.removeEventListener("mousedown", handleClickOutside)
            }
        }
    }, [openDropdown]) // Re-run effect if openDropdown state changes


    const handleDistrict = (value) => {
        const selectedDist = findByName(distList, value)
        setShippingCharge(selectedDist?.courier_charge)
        setDistID(selectedDist?.id)
        setSelectedDistrict(value)
        setThana("")

    }
    const handleThana = (value) => {
        setThana(value)
    }


    // Calculate Subtotal of Cart Items
    const cartSubtotal = cartItems.reduce((sum, item) => sum + item.price * item.quantity, 0)
    // Add-ons (socks, cleaner) are priced by the server too; shown here so the total matches.
    const cartAddonsTotal = cartItems.reduce((sum, item) => sum + addonsTotal(item), 0)

    const hasExpressSupport = cartItems.some(item => item.delivery_express_support == 1);
    const expressDeliveryChargeValue = cartItems.reduce((max, item) => Math.max(max, item.delivery_express || 0), 0);
    const partialPaymentAmount = cartItems.reduce((max, item) => Math.max(max, item?.partial_amount || 0), 0);

    useEffect(() => {
        if (partialPaymentAmount > 0) {
            setPartialInputAmount(partialPaymentAmount);
        }
    }, [partialPaymentAmount]);


    // const partialPaymentAmount = cartItems.reduce((sum, item) => sum + (Number(item.partial_amount) || 0) * item.quantity, 0);

    // const maxItem = cartItems.reduce((max, item) => {
    //   return (Number(item.partial_amount) || 0) >
    //     (Number(max.partial_amount) || 0)
    //     ? item
    //     : max;
    // }, { partial_amount: 0, quantity: 0 });

    // const partialPaymentAmount =
    //   (Number(maxItem.partial_amount) || 0) * maxItem.quantity;

    // console.log(partialPaymentAmount);


    const currentShippingCharge = isExpressDelivery ? expressDeliveryChargeValue : shippingCharge;

    // Calculate Grand Total
    let grandTotal = cartSubtotal + cartAddonsTotal + currentShippingCharge - discountAmount

    // if(isPreOrderItemInCart==1){
    // grandTotal = grandTotal + expressDeliveryCharge
    // }




    const validateCheckoutForm = () => {
        if (!fullName.trim()) {
            return "Full name is required";
        }

        if (isPartialPayment) {
            if (!partialInputAmount || isNaN(partialInputAmount) || Number(partialInputAmount) < partialPaymentAmount) {
                return `Partial payment amount cannot be less than the minimum required ${partialPaymentAmount}৳`;
            }
            if (Number(partialInputAmount) > grandTotal) {
                return `Partial payment amount cannot exceed the grand total of ${grandTotal}৳`;
            }
        }

        if (!phoneNumber.trim()) {
            return "Phone number is required";
        }

        // phone must be numeric
        if (!/^\d+$/.test(phoneNumber)) {
            return "Phone number must contain only numbers";
        }

        // optional: length check (Bangladesh-friendly)
        if (phoneNumber.length < 10 || phoneNumber.length > 15) {
            return "Please enter a valid phone number";
        }

        if (!address.trim()) {
            return "Address is required";
        }

        if (!selectedDistrict) {
            return "Please select a district";
        }
        if (!thana) {
            return "Please select a thana";
        }

        if (!selectedPaymentMethod) {
            return "Please select a payment method";
        }

        return null; //  all good
    };



    const applyPromoCode = async () => {
        if (!cuponCode?.trim()) {
            toast.error("Please enter a coupon code")
            return
        }

        setApplyCuponLoading(true)
        try {
            const { data } = await axiosInstance.post("/get-discount", {
                promo_code: cuponCode,
                phone: phoneNumber || null
            });

            // Same rule as the server: max_discount 0 means no cap, and the
            // discount never goes above the subtotal.
            const maxDiscount = Number(data?.max_discount) || 0
            let discount = data?.discount_type == 1
                ? Number(data?.discount)
                : (cartSubtotal * Number(data?.discount)) / 100

            if (maxDiscount > 0) {
                discount = Math.min(discount, maxDiscount)
            }
            discount = Math.min(discount, cartSubtotal)

            setDiscountAmount(Math.round(discount * 100) / 100)
            toast.success("Coupon applied")
        } catch (error) {
            setDiscountAmount(0)
            toast.error(error?.response?.data?.message || "Could not apply the coupon")
        }
        finally {
            setApplyCuponLoading(false)
        }
    }

    const handlePlaceOrder = async () => {
        const errorMessage = validateCheckoutForm();
        setLoading(true)

        if (!errorMessage) {
            const orderData = {
                shipping_cost: currentShippingCharge,
                // Only a code that was applied and shown as a discount is sent.
                promo_code: discountAmount > 0 ? cuponCode : null,
                description: "",
                payment_method: selectedPaymentMethod,
                payment_type: isPartialPayment ? "partial" : "others",
                partial_input_amount: isPartialPayment ? partialInputAmount : null,
                // promoDiscount:discountAmount,
                // order_type:isPreOrderItemInCart,
                items: cartItems.map((item) => ({
                    brand_id: item?.brand_id,
                    // preOrder:item?.preOrder,
                    item_id: item?.item_id,
                    item_name: item?.name,
                    icon: item?.image,
                    slug: item?.slug,
                    color: item?.SelectedColor,
                    size: item?.SelectedSize,
                    regular_price: item?.regular_price,
                    current_price: item?.current_price,
                    discount_amount: item?.discount,
                    quantity: item?.quantity,
                    partial: item?.partial_amount || 0,
                    // one of each add-on for every product bought; the server takes price and stock from its own data
                    addons: (item?.addons || []).map((addon) => ({ id: addon.id, quantity: item?.quantity })),
                })),

                shipping: {
                    district_id: distID,
                    thana: thana,
                    full_name: fullName,
                    phone: phoneNumber,
                    address: address,
                    note: note,
                },

            };


            try {

                // console.log("Placing order...", orderData);

                // condition on placing order if user logged in or not
                let response;
                if (user?.name) {
                    response = await axiosInstance.post("/auth/orders/place", orderData);
                } else {
                    response = await axiosInstance.post("/orders/place", orderData);
                }


                // console.log("order rsponse", response)

                // user not login then login with shipping info after place order
                if (!user?.name) {
                    if (response?.data?.token) {
                        const user = {
                            name: response?.data?.user?.name,
                            email: response?.data?.user?.email || "No Email Added",
                            phone: response?.data?.user?.mobile,
                        };
                        const token = response?.data?.token;

                        dispatchUserContext({ type: "LOGIN", payload: { user, token: token } });
                        localStorage.setItem("token", token);
                        localStorage.setItem("user", JSON.stringify(user));
                    }
                }


                // redirect after login
                if (response?.data?.order_no) {

                    sessionStorage.setItem("lukaz_order_purchase", JSON.stringify({
                        order_id: response?.data?.order_no,
                        total: grandTotal,
                        currency: "BDT",
                        user: {
                            name: user?.name || fullName || "",
                            email: user?.email || "",
                            phone: user?.phone || phoneNumber || ""
                        },
                        items: cartItems.map((item) => ({
                            item_id: item?.item_id,
                            item_name: item?.name || "Unnamed Product",
                            price: item?.price,
                            quantity: item?.quantity,
                            item_color: item?.SelectedColor || "",
                            item_size: item?.SelectedSize || "",
                            item_variant: getItemVariant(item?.SelectedColor, item?.SelectedSize)
                        }))
                    }));

                    toast.success(`Your order has been placed successfully!`);
                    dispatch({ type: "CLEAR_CART" });
                    router.push(`/order-success?order_id=${response?.data?.order_no}`)

                } else if (response?.data?.payment_url) {


                    // console.log("from checkout", response)

                    sessionStorage.setItem("lukaz_order_purchase", JSON.stringify({
                        total: grandTotal,
                        currency: "BDT",
                        user: {
                            name: user?.name || fullName || "",
                            email: user?.email || "",
                            phone: user?.phone || phoneNumber || ""
                        },
                        items: cartItems.map((item) => ({
                            item_id: item?.item_id,
                            item_name: item?.name || "Unnamed Product",
                            price: item?.price,
                            quantity: item?.quantity,
                            item_color: item?.SelectedColor || "",
                            item_size: item?.SelectedSize || "",
                            item_variant: getItemVariant(item?.SelectedColor, item?.SelectedSize)
                        }))
                    }));

                    dispatch({ type: "CLEAR_CART" });
                    window.location.href = response?.data?.payment_url;
                } else {
                    console.error("Order failed:", JSON.stringify(response?.data));
                    toast.error(response?.data?.message || "Could not place the order. Please try again.");
                }


            } catch (error) {
                console.error("Error placing order:", error);
                toast.error(error?.response?.data?.message || "Something went wrong while placing the order.");
            } finally {
                setLoading(false)
            }
        } else {
            setLoading(false)
            alert(errorMessage)
        }
    };


    return (
        <div className="min-h-screen bg-[#ECF5F1]">
            <Container className=" py-8">
                <div className="flex flex-col md:flex-row gap-4 md:gap-2 lg:gap-4">
                    {/* Left Column: Shipping Details */}
                    <div className="md:w-[40%] lg:w-[50%]  sm:bg-white   sm:p-8 sm:rounded-lg sm:shadow-sm">
                        <h2 className="text-xl font-semibold mb-2 text-gray-700">Shipping Information</h2>
                        <div className="space-y-3">
                            <div>
                                <label htmlFor="fullName" className="block text-sm font-medium text-gray-700 mb-1">
                                    Full Name <span className="text-red-500">*</span>
                                </label>
                                <input
                                    type="text"
                                    id="fullName"
                                    className="mt-1 block w-full bg-white px-3 py-1.5 sm:py-2 border
                   border-gray-300 rounded-sm shadow-sm placeholder-gray-400
                    focus:outline-none
                   focus:ring-1 focus:ring-[#3A9E75] focus:border-[#3A9E75]
                    sm:text-sm"
                                    value={fullName}
                                    onChange={(e) => setFullName(e.target.value)}
                                    required
                                />
                            </div>
                            <div>
                                <label htmlFor="phoneNumber" className="block text-sm font-medium
                 text-gray-700 mb-1">
                                    Phone Number <span className="text-red-500">*</span>
                                </label>
                                <input
                                    type="text"
                                    id="phoneNumber"
                                    className="mt-1 bg-white block w-full px-3 py-1.5 sm:py-2 border
                   border-gray-300 rounded-sm shadow-sm placeholder-gray-400 
                   focus:outline-none focus:ring-1
                   focus:ring-[#3A9E75] focus:border-[#3A9E75] sm:text-sm"
                                    value={phoneNumber}
                                    onChange={(e) => setPhoneNumber(e.target.value)}
                                    required
                                />
                            </div>

                            <CustomSelectInputWithSearchOption label="District" options={findDistrictName(distList)} selectedItem={selectedDistrict}
                                handleFunction={handleDistrict} />
                            {
                                thanaList?.length > 0 ?
                                    <CustomSelectInputWithSearchOption label="Thana" options={findThanaNames(thanaList)} selectedItem={thana}
                                        handleFunction={handleThana} />
                                    :
                                    <CustomSelectPlaceholder
                                        label="Thana"
                                        message="At first select district"
                                    />
                            }



                            <div>
                                <label htmlFor="address" className="block text-sm font-medium
                 text-gray-700 mb-1">
                                    Address <span className="text-red-500">*</span>
                                </label>
                                <textarea
                                    id="address"
                                    rows="2"
                                    className="bg-white mt-1 block w-full px-3 py-1.5 sm:py-2 border
                   border-gray-300 rounded-sm placeholder-gray-400 
                   focus:outline-none focus:ring-1 focus:ring-[#3A9E75]
                    focus:border-[#3A9E75] sm:text-sm"
                                    value={address}
                                    onChange={(e) => setAddress(e.target.value)}
                                    required
                                ></textarea>
                            </div>

                            <div>
                                <label htmlFor="thana" className="block text-sm font-medium text-gray-700 mb-1">
                                    Note
                                </label>
                                <input
                                    type="text"
                                    id="note"
                                    className="bg-white mt-1 block w-full px-3 py-1.5 sm:py-2 border
                   border-gray-300 rounded-sm
                   shadow-sm placeholder-gray-400 focus:outline-none focus:ring-1
                   focus:ring-[#3A9E75] focus:border-[#3A9E75] sm:text-sm"
                                    value={note}
                                    onChange={(e) => setNote(e.target.value)}

                                />
                            </div>

                        </div>
                    </div>
                    {/* Right Column: Cart Summary */}
                    <div className="md:w-[60%] lg:w-[50%] sm:bg-white  sm:p-8 
          sm:rounded-lg sm:shadow-sm">
                        <h2 className="text-xl font-semibold mb-2 text-gray-700">Items</h2>

                        {/*  items */}
                        <div className="mb-2 ">
                            {cartItems?.map((item, i) => (
                                <div key={i}
                                    className=" mb-7 sm:mb-3   "
                                >

                                    <div className="flex items-center gap-2 sm:gap-3 ">
                                        {/* image section */}
                                        <div className="h-full shrink-0">
                                            <Image
                                                src={getImageUrl("products", item?.image)}
                                                alt={item.name}
                                                width={70}
                                                height={70}
                                                className="hidden sm:block rounded-sm h-full object-cover"
                                            />
                                            <Image
                                                src={getImageUrl("products", item?.image)}
                                                alt={item.name}
                                                width={95}
                                                height={50}
                                                className="sm:hidden rounded-sm h-full object-cover"
                                            />
                                        </div>
                                        {/* item content */}
                                        <div className="w-full flex flex-col justify-center ">
                                            <div className="flex   justify-between">

                                                <div className=" gap-1 flex flex-col   ">
                                                    <Link
                                                        href={`/product/${item?.item_id}_${item?.SelectedColor.toLowerCase()}`}
                                                        className="hidden sm:block text-[16px] font-semibold text-gray-800 
                           leading-5 mr-2">{item.name.slice(0, 54)}</Link>
                                                    <Link
                                                        href={`/product/${item?.slug}`}
                                                        className="sm:hidden text-[14px]  font-semibold
                            text-gray-800  leading-5 ">{item.name.slice(0, 25)}</Link>
                                                    {item?.addons?.length > 0 && (
                                                        <p className="text-[12px] text-[#3A9E75] leading-4">
                                                            {item.addons.map((addon) => `+ ${addon.name} x${item.quantity} (${(addon.price * item.quantity).toFixed(0)}৳)`).join("  ")}
                                                        </p>
                                                    )}

                                                    <div className="flex flex-col sm:flex-row md:flex-col lg:flex-row
                         justify-between gap-1.5 sm:gap-2 leading-5   ">
                                                        {/* Color Dropdown */}
                                                        <div className="relative ">
                                                            <button
                                                                onClick={() => toggleDropdown(item.id, "color")}
                                                                className="text-sm sm:text-[15px] leading-5 text-gray-600  hover:text-gray-800 
                              cursor-pointer
                               focus:outline-none custom-dropdown-button"
                                                            >
                                                                <span className="flex justify-center items-center text-[12px] sm:text-[13px]">
                                                                    Colour: <span className="h-6 sm:ml-1 flex justify-center
                             items-center bg-white sm:bg-[#ECF5F1] border text-[12px] sm:text-[13px] px-1 sm:px-2 
                              rounded-sm">{item?.SelectedColor} <ChevronDown size='18' /></span>
                                                                </span>
                                                            </button>
                                                            {openDropdown && openDropdown.itemId === item.id && openDropdown.type === "color" && (
                                                                <ul className="absolute left-13 z-10 bg-white border border-[#3A9E75] 
                              rounded-xs shadow-lg mt-1.5  w-32 custom-dropdown-list">
                                                                    {item.colors.map((color, i) => (
                                                                        <li
                                                                            key={color}
                                                                            onClick={() => handleColorChange(item.id, color, item)}
                                                                            className={`px-3 py-2 text-sm text-gray-700 
                                     hover:bg-[#ECF5F1] cursor-pointer ${i != 0 && "border-t border-t-[#3A9E75]"}`}
                                                                        >
                                                                            {color}
                                                                        </li>
                                                                    ))}
                                                                </ul>
                                                            )}
                                                        </div>

                                                        {/* Size Dropdown */}
                                                        <div className="relative">
                                                            <button
                                                                onClick={() => toggleDropdown(item.id, "size")}
                                                                className="text-sm sm:text-[15px] leading-5 text-gray-600  hover:text-gray-800
                               cursor-pointer focus:outline-none custom-dropdown-button"
                                                            >
                                                                <span className="flex justify-center items-center text-[12px] sm:text-[13px]">
                                                                    Size: <span className="h-6  flex justify-center items-center bg-white 
                                 sm:bg-[#ECF5F1] px-2  rounded-sm border ml-[21px] sm:ml-1 md:ml-[23px]
                                  lg:ml-1 text-[12px] sm:text-[13px] ">{item.SelectedSize}
                                                                        <ChevronDown size='18' /></span></span>

                                                            </button>
                                                            {openDropdown && openDropdown.itemId === item.id && openDropdown.type === "size" && (
                                                                <ul className="absolute z-10 bg-white border border-[#3A9E75]  
                              rounded-xs shadow-lg mt-1.5   w-32 custom-dropdown-list">
                                                                    {item.sizes.map((sizeOption, i) => (
                                                                        <li
                                                                            key={i}
                                                                            onClick={() => handleSizeChange(item?.id, sizeOption, item)}
                                                                            className={` px-3 py-2 text-sm text-gray-700 ${i != 0 && " border-t border-t-[#3A9E75] not-last:hover:bg-[#ECF5F1]  cursor-pointer"} 
                                   `}
                                                                        >
                                                                            {sizeOption}
                                                                        </li>
                                                                    ))}
                                                                </ul>
                                                            )}
                                                        </div>
                                                    </div>
                                                </div>


                                                <div className="flex flex-col gap-1 
                         items-center  ">
                                                    {/* quantity */}
                                                    <div className="cursor-pointer mt-1 flex ">
                                                        <button
                                                            onClick={() => handleQuantityChange(item.id, -1)}
                                                            className="text-md px-2  py-1.5  border border-gray-300 rounded-l-md
                               bg-white sm:bg-[#ECF5F1] hover:bg-gray-200 text-gray-700"
                                                        >
                                                            <Minus size="18" />
                                                        </button>
                                                        <div className="w-7 bg-white  sm:w-8 flex
                           justify-center items-center border-t border-b
                           border-gray-300 ">
                                                            <span className="text-md     text-gray-800">
                                                                {item.quantity}
                                                            </span>
                                                        </div>
                                                        <button
                                                            onClick={() => handleQuantityChange(item.id, 1)}
                                                            className="text-md px-2 py-1.5 border
                               border-gray-300 rounded-r-md bg-white sm:bg-[#ECF5F1] hover:bg-gray-200
                                text-gray-700"
                                                        >
                                                            <Plus size="18" />
                                                        </button>
                                                    </div>
                                                    {/* sub Total */}
                                                    <div className="">
                                                        <span className="text-sm font-semibold text-[#3A9E75]">
                                                            {(item.price * item.quantity).toFixed(2)}৳
                                                        </span>
                                                    </div>
                                                </div>
                                            </div>


                                        </div>
                                    </div>
                                </div>
                            ))}
                            {/* each item end */}
                        </div>

                        {/* Cart Summary Totals */}
                        <div className="border-t border-gray-200 pt-2 space-y-1">
                            <div className="flex text-sm justify-between text-gray-700">
                                <span>Subtotal:</span>
                                <span className="font-semibold">{cartSubtotal.toFixed(2)}৳</span>
                            </div>
                            {cartAddonsTotal > 0 && (
                                <div className="flex text-sm justify-between text-gray-700">
                                    <span>Add-ons:</span>
                                    <span className="font-semibold">{cartAddonsTotal.toFixed(2)}৳</span>
                                </div>
                            )}
                            <div className="flex text-sm  justify-between text-gray-700">
                                <span>Shipping Charge:</span>
                                <span className="font-semibold">{currentShippingCharge.toFixed(2)}৳</span>
                            </div>

                            {/* {isPreOrderItemInCart==1 && (
                <div className="flex text-sm  justify-between text-gray-700">
                  <span>Express Delivery Charge (Pre-Order):</span>
                  <span className="font-semibold">{expressDeliveryCharge.toFixed(2)}৳</span>
                </div>
              )} */}
                            <div className="flex text-sm  justify-between text-gray-700">
                                <span>Discount:</span>
                                <span className="font-semibold">{discountAmount}৳</span>
                            </div>
                            <div className="flex justify-between text-lg font-bold text-gray-800 border-t pt-1 mt-1.5">
                                <span>Total:</span>
                                {
                                    grandTotal > 0 ?
                                        <span>{grandTotal.toFixed(2)}৳</span>
                                        :
                                        <span>000 ৳</span>
                                }
                                {/* <span>{grandTotal.toFixed(2)}৳</span> */}
                            </div>
                        </div>
                        {/* Promo Code Section */}
                        <div className="mt-2 sm:mt-0 py-2 w-full">
                            {/* <h3 className="font-semibold text-lg mb-2 text-[#3A9E75]">Have A Coupon Code?</h3> */}
                            <div className="flex ">
                                <input
                                    type="text"
                                    placeholder="Coupon Code"
                                    className="border bg-white border-[#3A9E75] focus:outline-none 
                   focus:ring-[#3A9E75] focus:border-[#3A9E75]
                   px-3 min-w-0 flex-grow rounded-md rounded-l-md rounded-r-none text-sm "
                                    value={cuponCode ?? ""}
                                    onChange={(e) => {
                                        setCuponCode(e.target.value)
                                        setDiscountAmount(0)
                                    }}
                                />
                                <button
                                    className="bg-[#3A9E75] focus:border-[#3A9E75] cursor-pointer text-white px-4 py-1.5
                   rounded-md rounded-l-none 
                  rounded-r-md"
                                    onClick={applyPromoCode}
                                >
                                    {applyCuponLoading ? (
                                        <Loader2 className="animate-spin w-4 h-4" />
                                    ) : (
                                        "Apply"
                                    )}
                                </button>
                            </div>
                        </div>

                        {isPartialPayment && (
                            <div className="mt-3 p-3 bg-emerald-50/50 border border-dashed border-[#3A9E75] rounded-md">
                                <label htmlFor="partialInputAmount" className="block text-sm font-semibold text-gray-700 mb-1">
                                    Set Partial Payment Amount For order
                                </label>
                                <div className="flex gap-2 items-center">
                                    <div className="relative flex-grow rounded-md shadow-sm">
                                        <input
                                            type="number"
                                            name="partialInputAmount"
                                            id="partialInputAmount"
                                            className="focus:ring-[#3A9E75] focus:border-[#3A9E75] block w-full pl-3 pr-8 py-1.5 border border-gray-300 rounded-md bg-white text-sm"
                                            placeholder={`Min: ${partialPaymentAmount}৳`}
                                            value={partialInputAmount || ""}
                                            onChange={(e) => setPartialInputAmount(Number(e.target.value))}
                                        />
                                        <div className="absolute inset-y-0 right-0 pr-3 flex items-center pointer-events-none">
                                            <span className="text-gray-500 text-sm">৳</span>
                                        </div>
                                    </div>
                                </div>
                                <span className="text-[11px] text-gray-500 mt-1 block">
                                    Min: {partialPaymentAmount}৳ | Max: {grandTotal}৳
                                </span>
                            </div>
                        )}
                        {/* Payment Method Section */}
                        <div className="mt-1.5 ">
                            {hasExpressSupport && (
                                <div className="flex justify-between  border-b border-dashed border-gray-200 pb-2">
                                    <div className="items-center gap-2 py-3">
                                        <div className="flex gap-2">
                                            <input
                                                type="checkbox"
                                                id="expressDelivery"
                                                checked={isExpressDelivery}
                                                onChange={(e) => setIsExpressDelivery(e.target.checked)}
                                                className="h-4 w-4 cursor-pointer accent-[#3A9E75]"
                                            />
                                            <label htmlFor="expressDelivery" className="text-sm font-medium text-gray-700 cursor-pointer">
                                                Express Delivery  ( {expressDeliveryChargeValue}৳ )
                                            </label>
                                        </div>

                                    </div>
                                    <div className="items-center ">
                                        <img src={deliveryExpress.src} alt="Express Delivery" className="h-12" />
                                    </div>
                                </div>
                            )}

                            <div className="space-y-3">
                                <div className="flex justify-between">
                                    <div className="flex items-center">
                                        <input
                                            type="radio"
                                            id="sslcommerz "
                                            name="paymentMethod"
                                            value="sslcommerz"
                                            checked={selectedPaymentMethod === "sslcommerz"}
                                            onChange={(e) => setSelectedPaymentMethod(e.target.value)}
                                            className="h-4 w-4 text-indigo-600 border-gray-300 focus:ring-indigo-500"
                                        />
                                        <label htmlFor="cod" className="ml-3 block text-base font-medium text-gray-700">
                                            Online Pay
                                        </label>
                                    </div>

                                    <div className=" flex flex-wrap gap-3  justify-between items-center ">

                                        <img src={payIcon.src} alt="Payment Methods" className="h-12 w-auto max-w-full object-contain" />
                                    </div>
                                </div>

                                {(!isFullPayment && !isPartialPayment) && (
                                    <div className="flex items-center ">
                                        <input type="radio" id="cod" name="paymentMethod" value="cod" checked={selectedPaymentMethod === "cod"} onChange={(e) => setSelectedPaymentMethod(e.target.value)} className="h-4 w-4 text-indigo-600 border-gray-300 focus:ring-indigo-500" />
                                        <label htmlFor="cod" className="ml-3 block text-base font-medium text-gray-700">
                                            Cash on Delivery
                                        </label>
                                    </div>
                                )}
                            </div>
                        </div>



                        {/* Terms & Conditions */}
                        <div className="mt-3 flex items-start gap-2 text-sm text-gray-700">
                            <input
                                type="checkbox"
                                id="terms"
                                checked={accepted}
                                onChange={(e) => setAccepted(e.target.checked)}
                                className="mt-1 h-4 w-4 cursor-pointer accent-[#3A9E75]"
                            />

                            <label htmlFor="terms" className="cursor-pointer">
                                I agree to the

                                <Link
                                    href="/refund-returned"
                                    target="_blank"
                                    className="text-[#3A9E75] underline px-1"
                                >
                                    Return Policy
                                </Link>
                                and
                                <Link
                                    href="/terms"
                                    target="_blank"
                                    className="text-[#3A9E75] underline px-1"
                                >
                                    Terms & Conditions
                                </Link>{" "}

                            </label>
                        </div>




                        {/* Place Order Button */}
                        <div className="mt-4 text-center">
                            <button
                                onClick={handlePlaceOrder}
                                disabled={!accepted || loading}
                                className={`w-full px-5 py-2 text-md font-semibold rounded-md shadow-md 
      transition-colors duration-200 
      ${accepted
                                        ? "bg-[#3A9E75] text-white hover:bg-[#2f5143]"
                                        : "bg-gray-300 text-gray-500 cursor-not-allowed"
                                    }
      focus:outline-none focus:ring-2`}
                            >
                                {loading ? "Loading.." : (selectedPaymentMethod === 'cod' ? "Place Order" : ((isPartialPayment && !isFullPayment) ? `Pay Partial payment ( ${partialInputAmount} )` : "Pay Now"))}
                            </button>
                        </div>


                        {/* <div className="mt-2 text-center">
              <button
                onClick={handlePlaceOrder}

                className={`w-full px-5 py-2 text-md font-semibold rounded-md shadow-md 
                  transition-colors duration-200 bg-[#3A9E75] text-white
                   hover:bg-[#2f5143] focus:outline-none focus:ring-2 cursor-pointer `}
              >
                {loading ? "Loading.." : "Pay Now"}
              </button>

            </div> */}

                    </div>
                </div>
            </Container>
        </div>
    )
}
