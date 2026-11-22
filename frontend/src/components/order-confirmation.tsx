import { PillButton } from "@/components/ui/pill-button";
import { StatusChip } from "@/components/ui/status-chip";
import { Tick } from "@/components/ui/states";
import { formatPrice } from "@/lib/money";
import type { OrderResponse } from "@/lib/orders";

const ROW = "py-[6px]";
const LABEL = `${ROW} w-2/5 text-left font-normal text-ink-3`;
const VALUE = `${ROW} font-ref text-[14px]`;

// What the owner has set up for a bank transfer, as a small table with the order number to quote. A transfer whose details are not set up
// yet says we will give them when we call.
function BankBox({ order }: { order: OrderResponse }) {
  const bank = order.bankTransferDetails;

  return (
    <div className="mt-6 rounded-card border border-line-1 bg-paper-3 p-7">
      {bank ? (
        <>
          <h2 className="text-[17px] font-semibold leading-[25px]">Bank transfer details</h2>
          <table className="mt-4 w-full text-[15px] leading-6">
            <tbody>
              <tr>
                <th scope="row" className={LABEL}>
                  Account name
                </th>
                <td className={VALUE}>{bank.accountName}</td>
              </tr>
              <tr>
                <th scope="row" className={LABEL}>
                  Account number
                </th>
                <td className={VALUE}>{bank.accountNumber}</td>
              </tr>
              <tr>
                <th scope="row" className={LABEL}>
                  Bank and branch
                </th>
                <td className={VALUE}>{bank.bank}</td>
              </tr>
              <tr>
                <th scope="row" className={LABEL}>
                  Reference to use
                </th>
                <td className={VALUE}>{order.orderNo}</td>
              </tr>
            </tbody>
          </table>
          {bank.note ? <p className="mt-4 t-small text-ink-3">{bank.note}</p> : null}
        </>
      ) : (
        <>
          <h2 className="text-[17px] font-semibold leading-[25px]">Paying by bank transfer</h2>
          <p className="mt-2.5 t-body text-ink-2">We will call you with the bank details.</p>
        </>
      )}
    </div>
  );
}

// The page after an order is placed (Public-v2-Shopping, "Order confirmed"). Everything on it is what the API answered when the order was
// placed, including the bank details (which only come once the owner has set them up) and every price.
export function OrderConfirmation({ order }: { order: OrderResponse }) {
  return (
    <div className="mx-auto max-w-[760px] font-ui">
      <div className="text-center">
        <Tick large />
        <h1 className="t-h2 mt-6">Order placed</h1>
        <div className="mt-3.5 font-ref text-[18px] font-medium tracking-[0.02em]">{order.orderNo}</div>
        <div className="mt-3.5">
          <StatusChip kind="order" status={order.status} />
        </div>
        <p className="mx-auto mt-[18px] max-w-[480px] text-[17px] font-light leading-[27px] text-ink-2">
          We will call you to confirm it. Keep the reference above — it is how you check where the order is.
        </p>
      </div>

      <div className="mt-10 rounded-card border border-line-1 p-7">
        <h2 className="text-[17px] font-semibold leading-[25px]">What you ordered</h2>
        <ul className="mt-4">
          {order.items.map((item) => (
            <li key={item.productName} className="flex justify-between gap-4 border-b border-line-1 py-2.5 text-[15px] leading-[23px]">
              <span className="text-ink-2">
                {item.quantity} × {item.productName}
              </span>
              <span className="font-medium whitespace-nowrap">{formatPrice(item.lineTotal)}</span>
            </li>
          ))}
        </ul>
        <div className="mt-3.5 flex justify-between text-[15px]">
          <span className="text-ink-3">Delivery</span>
          <span>{order.deliveryFee === "0.00" ? "No delivery fee" : formatPrice(order.deliveryFee)}</span>
        </div>
        <div className="mt-3 flex justify-between border-t border-line-1 pt-3 text-[20px] font-semibold">
          <span>Total</span>
          <span>{formatPrice(order.total)}</span>
        </div>
      </div>

      {order.paymentPreference === "BANK_TRANSFER" ? <BankBox order={order} /> : null}

      {/* Only the reference goes in the address, never the phone: the person types that on the track page. */}
      <div className="mt-8 flex flex-wrap justify-center gap-3">
        <PillButton href={`/track?ref=${encodeURIComponent(order.orderNo)}`}>Track this order</PillButton>
        <PillButton href="/shop" tone="inkOutline">
          Continue shopping
        </PillButton>
      </div>
    </div>
  );
}
