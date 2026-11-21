// A whole number, then optionally one or two decimals. No sign, no thousands separator, no exponent.
const PRICE = /^(0|[1-9]\d*)(?:\.(\d{1,2}))?$/;

// Formats a price the API sent as a string ("2000.00") for display: "Rs. 2,000". Cents are shown
// only when they are not zero ("Rs. 1,750.50"). This works on the text and never turns the price into
// a number, so nothing can be rounded or added up here: totals are the server's job (rule R7).
export function formatPrice(price: string): string {
  const match = PRICE.exec(price);
  if (!match) {
    throw new RangeError(`Not a price: ${JSON.stringify(price)}`);
  }

  const whole = match[1].replace(/\B(?=(\d{3})+(?!\d))/g, ",");
  const cents = (match[2] ?? "").padEnd(2, "0");

  return cents === "00" ? `Rs. ${whole}` : `Rs. ${whole}.${cents}`;
}
