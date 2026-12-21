// True only when the product really sells below its regular price.
// With no discount the regular price equals the current price (or the
// discount is 0), and the pages then show just one price: no struck-through
// old price and no "SAVE 0%" badge.
export function hasDiscount(product) {
  if (product?.regular_price == null || product?.current_price == null || product?.current_price === "") {
    return false;
  }

  const regular = Number(product.regular_price);
  const current = Number(product.current_price);

  return regular > 0 && current >= 0 && regular > current;
}
