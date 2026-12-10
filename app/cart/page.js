"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useCart } from "../../components/CartProvider";
import { getProductByHandle, formatPrice, PREORDER, PREORDER_SHIP_DATE } from "../../lib/products";
import { quote, normaliseZip, FREE_SHIPPING_THRESHOLD } from "../../lib/shipping";

const ZIP_KEY = "jovie-ship-zip";

export default function CartPage() {
  const { items, updateQuantity, removeItem } = useCart();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [zip, setZip] = useState("");

  // Remember where they're shipping so the estimate survives a refresh
  useEffect(() => {
    try {
      const saved = window.localStorage.getItem(ZIP_KEY);
      if (saved) setZip(saved);
    } catch {}
  }, []);

  function onZipChange(value) {
    const digits = value.replace(/\D/g, "").slice(0, 5);
    setZip(digits);
    try {
      if (digits.length === 5) window.localStorage.setItem(ZIP_KEY, digits);
      else window.localStorage.removeItem(ZIP_KEY);
    } catch {}
  }

  const lineItems = items
    .map((item) => ({ ...item, product: getProductByHandle(item.handle) }))
    .filter((item) => item.product);

  const subtotal = lineItems.reduce(
    (sum, item) => sum + item.product.price * item.quantity,
    0
  );
  const itemCount = lineItems.reduce((sum, item) => sum + item.quantity, 0);

  const validZip = normaliseZip(zip);
  const shipping = quote({ subtotal, itemCount, zip: validZip });
  // Only speak to a rate once we actually know where it's going
  const estimated = validZip != null && shipping.zoneKnown;
  // Headline the cheapest option, never just the nearest one — once free
  // shipping is earned, posting it beats paying for hand delivery, and the
  // total must not quote more than the customer would actually pay.
  const chosen =
    shipping.local && shipping.local.amount < shipping.standard.amount
      ? shipping.local
      : shipping.standard;
  const localIsExtra = shipping.local && chosen !== shipping.local;

  async function handleCheckout() {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          items: lineItems.map((i) => ({ handle: i.handle, quantity: i.quantity })),
          // Only the ZIP travels — the server prices it itself
          zip: validZip,
        }),
      });
      const data = await res.json();
      if (data.url) {
        window.location.href = data.url;
      } else {
        setError(data.error || "Something went wrong. Please try again.");
        setLoading(false);
      }
    } catch (e) {
      setError("Couldn't reach checkout. Please try again.");
      setLoading(false);
    }
  }

  if (lineItems.length === 0) {
    return (
      <div className="container">
        <div className="cart-empty">
          <h2 style={{ marginBottom: 16 }}>Your bag is empty</h2>
          <Link href="/" className="btn">Continue Shopping</Link>
        </div>
      </div>
    );
  }

  return (
    <div className="container" style={{ padding: "60px 48px 100px" }}>
      <h1 style={{ marginBottom: 40 }}>Your Bag</h1>

      {lineItems.map((item) => (
        <div className="cart-row" key={item.handle}>
          <div className="cart-row-photo">
            {item.product.image && (
              <img
                src={item.product.image}
                alt={item.product.name}
                style={{ width: "100%", height: "100%", objectFit: "cover" }}
              />
            )}
          </div>
          <div>
            <Link href={`/products/${item.handle}`} style={{ fontFamily: "Cormorant Garamond", fontSize: 19 }}>
              {item.product.name}
            </Link>
            <div style={{ fontSize: 13, color: "#6b6b66", marginTop: 4 }}>
              {formatPrice(item.product.price)}
            </div>
          </div>
          <div>
            <div className="cart-qty">
              <button onClick={() => updateQuantity(item.handle, item.quantity - 1)}>−</button>
              <span>{item.quantity}</span>
              <button
                onClick={() => updateQuantity(item.handle, item.quantity + 1)}
                disabled={item.product.stock != null && item.quantity >= item.product.stock}
                style={item.product.stock != null && item.quantity >= item.product.stock ? { opacity: 0.35, cursor: "default" } : undefined}
              >+</button>
            </div>
            {item.product.stock != null && item.quantity >= item.product.stock && (
              <div style={{ fontSize: 11, color: "#A8823E", marginTop: 6, letterSpacing: "0.04em" }}>
                Only {item.product.stock} available
              </div>
            )}
          </div>
          <div style={{ display: "flex", flexDirection: "column", alignItems: "flex-end", gap: 8 }}>
            <span>{formatPrice(item.product.price * item.quantity)}</span>
            <button
              onClick={() => removeItem(item.handle)}
              style={{ background: "none", border: "none", fontSize: 12, color: "#6f6d66", cursor: "pointer" }}
            >
              Remove
            </button>
          </div>
        </div>
      ))}

      <div className="cart-summary">
        {(() => {
          const away = FREE_SHIPPING_THRESHOLD - subtotal;
          const pct = Math.min(100, Math.round((subtotal / FREE_SHIPPING_THRESHOLD) * 100));
          return (
            <div className="ship-progress">
              <p className={away > 0 ? "" : "is-earned"}>
                {away > 0
                  ? `Add ${formatPrice(away)} for free US shipping`
                  : "Your order ships free"}
              </p>
              <div className="ship-bar" role="presentation">
                <span style={{ width: `${pct}%` }} />
              </div>
            </div>
          );
        })()}

        <div className="ship-estimate">
          <label htmlFor="ship-zip">Estimate shipping</label>
          <input
            id="ship-zip"
            type="text"
            inputMode="numeric"
            autoComplete="postal-code"
            placeholder="ZIP code"
            value={zip}
            onChange={(e) => onZipChange(e.target.value)}
          />
          {zip.length > 0 && !estimated && (
            <p className="ship-estimate-note">Enter a 5-digit US ZIP code.</p>
          )}
          {estimated && (
            <p className="ship-estimate-note is-found">
              {/* The ZIP itself, not the zone name — "your area" says nothing */}
              {shipping.local
                ? "You're close enough for us to bring it to you"
                : `Shipping to ${validZip} · ${shipping.standard.min}–${shipping.standard.max} business days`}
            </p>
          )}
        </div>

        <div className="cart-summary-row">
          <span>Subtotal</span>
          <span>{formatPrice(subtotal)}</span>
        </div>
        <div className="cart-summary-row" style={{ color: "#6f6d66" }}>
          <span>
            {estimated && chosen === shipping.local
              ? `${chosen.name} · ${chosen.min}–${chosen.max} days`
              : "Shipping"}
          </span>
          <span>
            {!estimated
              ? "Calculated at checkout"
              : chosen.amount === 0
              ? "Free"
              : formatPrice(chosen.amount)}
          </span>
        </div>
        {estimated && (
          <>
            {shipping.local && chosen === shipping.local && (
              <div className="cart-summary-row" style={{ color: "#6f6d66", fontSize: 13 }}>
                <span>
                  Or post it · {shipping.standard.min}–{shipping.standard.max} days
                </span>
                <span>
                  {shipping.standard.amount === 0
                    ? "Free"
                    : formatPrice(shipping.standard.amount)}
                </span>
              </div>
            )}
            {localIsExtra && (
              <div className="cart-summary-row" style={{ color: "#6f6d66", fontSize: 13 }}>
                <span>
                  Or {shipping.local.name.toLowerCase()} · {shipping.local.min}–
                  {shipping.local.max} days
                </span>
                <span>{formatPrice(shipping.local.amount)}</span>
              </div>
            )}
            <div className="cart-summary-row" style={{ color: "#6f6d66", fontSize: 13 }}>
              <span>
                Or {shipping.priority.name.toLowerCase()} · {shipping.priority.min}–
                {shipping.priority.max} days
              </span>
              <span>{formatPrice(shipping.priority.amount)}</span>
            </div>
            <div className="cart-summary-row cart-total-row">
              <span>Total</span>
              <span>{formatPrice(subtotal + chosen.amount)}</span>
            </div>
            <p className="ship-estimate-fine">
              Choose your speed at checkout. Final address confirmed there.
            </p>
          </>
        )}
        {PREORDER && (
          <p style={{ fontSize: 12, color: "#A8823E", letterSpacing: "0.05em", textTransform: "uppercase", margin: "4px 0 12px" }}>
            Preorder — ships {PREORDER_SHIP_DATE}
          </p>
        )}
        {error && <p style={{ color: "#b23b3b", fontSize: 13, marginBottom: 12 }}>{error}</p>}
        <button className="btn" style={{ width: "100%" }} onClick={handleCheckout} disabled={loading}>
          {loading ? "Redirecting…" : "Checkout"}
        </button>
      </div>
    </div>
  );
}
