import Link from "next/link";
import Reveal from "../../../components/Reveal";
import {
  RATE_TABLE,
  baseRate,
  priorityRate,
  money,
  DELIVERY,
  FREE_SHIPPING_THRESHOLD,
  LOCAL_DELIVERY,
} from "../../../lib/shipping";

export const metadata = {
  title: "Shipping & Returns | Jovie & Co",
  description:
    "Shipping timelines, delivery options, and our 30-day return policy at Jovie & Co.",
};

export default function ShippingReturnsPage() {
  return (
    <div className="container">
      <Reveal>
        <div className="info-page">
          <div className="eyebrow">Customer Care</div>
          <h1>Shipping &amp; Returns</h1>
          <p className="info-lead">
            Every order is packed with care and shipped like it's meant to be kept forever
            — because it is.
          </p>

          <h2>Shipping</h2>
          <h3>Processing</h3>
          <p>
            Orders are processed within 1–3 business days. You'll receive a confirmation
            email when your order is placed and a tracking number as soon as it ships.
          </p>

          <h3>Local Delivery</h3>
          <p>
            If you're in Kitsap County — Bremerton, Silverdale, Poulsbo, Port
            Orchard, Bainbridge Island, Kingston and nearby towns — we'll bring
            your piece to you ourselves for {money(LOCAL_DELIVERY.price)} — usually within{" "}
            {LOCAL_DELIVERY.min}–{LOCAL_DELIVERY.max} days. Enter your ZIP code in
            your bag and the option appears automatically. No postage, no waiting on
            the mail, and your piece is handed over rather than left on a porch.
          </p>

          <h3>Standard — {DELIVERY.standard.carrier}</h3>
          <p>
            {DELIVERY.standard.min}–{DELIVERY.standard.max} business days.{" "}
            <strong>Free on orders {money(FREE_SHIPPING_THRESHOLD)} and over</strong>,
            anywhere in the United States. Otherwise the cost depends on how far the
            parcel travels and how many pieces are in it:
          </p>
          <div className="info-table-wrap">
            <table className="info-table">
              <thead>
                <tr>
                  <th>Shipping to</th>
                  {RATE_TABLE.bands.map((b) => (
                    <th key={b.key}>{b.key}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {RATE_TABLE.zones.map((zone) => (
                  <tr key={zone.key}>
                    <td>
                      {zone.name}
                      <br />
                      <span style={{ fontSize: 12, color: "#8a8880" }}>{zone.detail}</span>
                    </td>
                    {RATE_TABLE.bands.map((b) => (
                      <td key={b.key}>{money(baseRate(zone.key, b.count))}</td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <h3>Priority — {DELIVERY.priority.carrier}</h3>
          <p>
            {DELIVERY.priority.min}–{DELIVERY.priority.max} business days, for{" "}
            {money(priorityRate("near", 1) - baseRate("near", 1))} more than the standard
            rate for your address. Priority is an upgrade, so it is charged on every
            order regardless of subtotal.
          </p>
          <p>
            You can see your exact cost before you check out — enter your ZIP code in
            your bag and we'll price it. Both windows above include our 1–3 day
            processing time, so they reflect when your piece should reach you, not just
            how long it spends in transit. Every order ships tracked, and you'll get the
            tracking number by email. During launches and holidays, processing may take
            a little longer — we'll always note it at checkout.
          </p>

          <div className="info-note">
            <strong>International shipping:</strong> we're a young house and currently ship
            within the United States only. International shipping is on our roadmap — join
            the list at the bottom of the page and we'll let you know the moment it opens.
          </div>

          <h2>Returns &amp; Exchanges</h2>
          <p>
            We want you to love your piece. If it isn't right, you may return it within{" "}
            <strong>30 days of delivery</strong> for a full refund or exchange, provided it is:
          </p>
          <ul>
            <li>Unworn and in its original condition</li>
            <li>In its original packaging</li>
            <li>Accompanied by your order number</li>
          </ul>
          <p>
            To start a return, reach out through our <Link href="/pages/contact">contact
            page</Link> with your order number and we'll send you instructions. Once we
            receive and inspect the return, refunds are issued to the original payment
            method within 5–10 business days.
          </p>

          <h3>Damaged or Incorrect Orders</h3>
          <p>
            If your piece arrives damaged, or you received the wrong item, contact us within
            7 days of delivery with a photo and your order number. We'll make it right —
            replacement or refund, your choice, at no cost to you.
          </p>

          <h3>Final Sale</h3>
          <p>
            Earrings are final sale for hygiene reasons unless they arrive damaged or
            defective. Items marked final sale at checkout cannot be returned.
          </p>
        </div>
      </Reveal>
    </div>
  );
}
