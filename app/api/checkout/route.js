import Stripe from "stripe";
import { NextResponse } from "next/server";
import { getProductByHandle, PREORDER, PREORDER_SHIP_DATE } from "../../../lib/products";
import { getRemainingStock, encodeItemsMetadata } from "../../../lib/stock";
import { quote } from "../../../lib/shipping";

const stripe = new Stripe(process.env.STRIPE_SECRET_KEY || "", {
  apiVersion: "2024-06-20",
});

export async function POST(request) {
  try {
    const { items, zip } = await request.json();

    if (!process.env.STRIPE_SECRET_KEY) {
      return NextResponse.json(
        { error: "Stripe isn't configured yet. Add STRIPE_SECRET_KEY to your environment variables." },
        { status: 500 }
      );
    }

    if (!Array.isArray(items) || items.length === 0) {
      return NextResponse.json({ error: "Your bag is empty." }, { status: 400 });
    }

    // Check live availability (starting stock minus everything already
    // sold through Stripe) so a piece can never be sold twice.
    const remaining = await getRemainingStock({ fresh: true });
    const unavailable = [];
    for (const { handle, quantity } of items) {
      const product = getProductByHandle(handle);
      // Not in hand yet — the storefront hides these, but nothing stops a
      // request being sent directly, and it must not sell what cannot ship.
      if (product?.comingSoon) {
        unavailable.push(`${product.name} hasn't arrived yet`);
        continue;
      }
      if (!product || product.stock == null) continue;
      const left = remaining[handle] ?? product.stock;
      if (left <= 0) unavailable.push(`${product.name} is sold out`);
      else if (quantity > left) unavailable.push(`Only ${left} left of ${product.name}`);
    }
    if (unavailable.length > 0) {
      return NextResponse.json(
        { error: `${unavailable.join(". ")}. Please update your bag.` },
        { status: 409 }
      );
    }

    const line_items = items.map(({ handle, quantity }) => {
      const product = getProductByHandle(handle);
      if (!product) throw new Error(`Unknown product: ${handle}`);
      const left = remaining[handle];
      const capped = left != null ? Math.min(quantity, left) : quantity;
      return {
        quantity: capped,
        price_data: {
          currency: "usd",
          unit_amount: product.price,
          product_data: {
            name: product.name,
            ...(PREORDER && { description: `Preorder — ships ${PREORDER_SHIP_DATE}` }),
          },
        },
      };
    });

    const origin = request.headers.get("origin") || "http://localhost:3000";

    // Shipping is quoted here, from the same module the bag page used —
    // the browser only sends a ZIP, never an amount, so a tampered
    // request cannot buy itself cheaper postage.
    const subtotal = line_items.reduce(
      (sum, li) => sum + li.price_data.unit_amount * li.quantity,
      0
    );
    const itemCount = line_items.reduce((sum, li) => sum + li.quantity, 0);
    const shipping = quote({ subtotal, itemCount, zip });

    const session = await stripe.checkout.sessions.create({
      mode: "payment",
      line_items,
      // Record exactly which pieces were bought so inventory can be counted
      // without depending on matching product names later.
      metadata: { items: encodeItemsMetadata(items) },
      // US only — international rates are several times these, so shipping
      // abroad at a domestic rate would lose money on every order.
      shipping_address_collection: { allowed_countries: ["US"] },
      // Local delivery leads when it applies, so Stripe pre-selects the
      // cheapest and fastest choice for anyone close enough to drive to.
      shipping_options: [shipping.local, shipping.standard, shipping.priority]
        .filter(Boolean)
        .map((option) => ({
          shipping_rate_data: {
            type: "fixed_amount",
            fixed_amount: { amount: option.amount, currency: "usd" },
            display_name: option.amount === 0 ? `${option.name} — Free` : option.name,
            // Windows already include the 1–3 days we take to pack and post
            delivery_estimate: {
              minimum: { unit: "business_day", value: option.min },
              maximum: { unit: "business_day", value: option.max },
            },
          },
        })),
      // Jewelry is often bought as a gift — collect the message at checkout
      // so it can be hand-written on a card before the piece ships.
      custom_fields: [
        {
          key: "gift_note",
          label: { type: "custom", custom: "Gift note (optional)" },
          type: "text",
          optional: true,
          text: { maximum_length: 200 },
        },
      ],
      success_url: `${origin}/checkout/success?session_id={CHECKOUT_SESSION_ID}`,
      cancel_url: `${origin}/checkout/cancel`,
    });

    return NextResponse.json({ url: session.url });
  } catch (err) {
    console.error(err);
    return NextResponse.json({ error: "Checkout failed. Please try again." }, { status: 500 });
  }
}
