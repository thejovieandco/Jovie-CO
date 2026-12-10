// ============================================================
// SHIPPING — the only place rates are defined
//
// Every price, delivery window and free-shipping claim on the site
// reads from here: the bag page, the checkout API, the Shipping &
// Returns table, the FAQ, the announcement bar, and the AI concierge.
// Change a number here and the whole site agrees.
//
// Amounts are in CENTS, matching Stripe and lib/products.js.
// ============================================================

export const FREE_SHIPPING_THRESHOLD = 5000; // $50.00

// We ship from Kitsap County, Washington — every zone below is measured
// outward from here. Moving changes which customers are near and which
// are far, so the bands further down were re-derived for the Northwest.
export const ORIGIN = { region: "Kitsap County, Washington", state: "WA" };

// Zone base rates, then a step for larger orders. More pieces means a
// heavier parcel and a bigger mailer, so the cost rises with the count.
const ZONES = {
  near:   { base: 495, label: "the Pacific Northwest" },
  mid:    { base: 595, label: "the West" },
  far:    { base: 695, label: "your area" },
  remote: { base: 995, label: "Alaska, Hawaii & Puerto Rico" },
};

// itemCount -> extra cents on top of the zone base
const ITEM_STEPS = [
  { upTo: 3, extra: 0 },
  { upTo: 8, extra: 100 },
  { upTo: Infinity, extra: 200 },
];

const PRIORITY_UPCHARGE = 600;

// Pieces close enough for us to hand-deliver instead of posting.
//
// This is a list of ZIP codes we are willing to drive to — a service
// area, the same thing any local business publishes. It is NOT an
// address, and no address, street or coordinate is recorded anywhere in
// this codebase. Everything in this file is bundled into the browser, so
// nothing private may ever be added to it.
//
// Kitsap County, Washington. To narrow or widen it, edit this list and
// nothing else changes.
export const LOCAL_DELIVERY = {
  enabled: true,
  price: 425,
  name: "Local Delivery",
  note: "Hand delivered by us",
  min: 1,
  max: 2,
  zips: [
    "98110", // Bainbridge Island
    "98310", "98311", "98312", "98337", // Bremerton
    "98340", // Hansville
    "98342", // Indianola
    "98345", // Keyport
    "98346", // Kingston
    "98353", // Manchester
    "98364", // Port Gamble
    "98366", "98367", // Port Orchard
    "98370", // Poulsbo
    "98380", // Seabeck
    "98383", // Silverdale
    "98392", // Suquamish
    // Deliberately excluded: 98314 (Naval Base Kitsap Bremerton) and 98315
    // (Bangor) are restricted installations we cannot drive onto, and 98359
    // (Olalla) sits on the Pierce County line, well south of the rest.
  ],
};

// Both windows include the 1–3 business days we take to pack and post.
export const DELIVERY = {
  standard: { min: 3, max: 8, name: "Standard Shipping", carrier: "USPS Ground Advantage" },
  priority: { min: 2, max: 5, name: "Priority Shipping", carrier: "USPS Priority Mail" },
};

// Anything we cannot place falls here, which is today's flat $5.95 —
// so a customer who skips the estimator sees no change.
export const DEFAULT_ZONE = "mid";

export function normaliseZip(zip) {
  const digits = String(zip ?? "").replace(/\D/g, "").slice(0, 5);
  return digits.length === 5 ? digits : null;
}

// Off the contiguous mainland — checked before the first-digit rule,
// since 9 and 0 otherwise read as West Coast and New England.
function isRemote(zip) {
  const three = Number(zip.slice(0, 3));
  return (
    (three >= 995 && three <= 999) || // Alaska
    (three >= 967 && three <= 968) || // Hawaii
    (three >= 6 && three <= 9) //        Puerto Rico & the Virgin Islands
  );
}

// US ZIP prefixes run roughly east to west, so banding outward from the
// Northwest needs two digits in the 9xx range: 97–99 is Oregon and
// Washington on our doorstep, while 90–96 is California, a long way
// south. Everything from 0 to 7 is across the country.

export function isLocalZip(zip) {
  if (!LOCAL_DELIVERY.enabled) return false;
  const clean = normaliseZip(zip);
  return clean != null && LOCAL_DELIVERY.zips.includes(clean);
}

export function zoneForZip(zip) {
  const clean = normaliseZip(zip);
  if (!clean) return null;
  if (isRemote(clean)) return "remote"; // catches Alaska before 99x reads as near

  const two = Number(clean.slice(0, 2));
  if (two >= 97) return "near"; // OR, WA, northern Idaho
  if (two >= 90) return "mid"; //  California and Nevada
  if (clean[0] === "8") return "mid"; // the Mountain West
  return "far"; //                 the Midwest, South and East Coast
}

function stepFor(itemCount) {
  const count = Math.max(1, Number(itemCount) || 1);
  return ITEM_STEPS.find((s) => count <= s.upTo).extra;
}

// The rate for one zone and basket size, before any free-shipping rule.
export function baseRate(zone, itemCount) {
  const band = ZONES[zone] ?? ZONES[DEFAULT_ZONE];
  return band.base + stepFor(itemCount);
}

// What a customer pays. `zip` is optional — without it we quote the
// default zone, which is what the site charged before the estimator
// existed.
export function quote({ subtotal = 0, itemCount = 1, zip } = {}) {
  const resolved = zoneForZip(zip);
  const zone = resolved ?? DEFAULT_ZONE;
  const standardFull = baseRate(zone, itemCount);
  const freeEarned = subtotal >= FREE_SHIPPING_THRESHOLD;

  return {
    zone,
    zoneKnown: resolved != null,
    zoneLabel: ZONES[zone].label,
    freeEarned,
    standard: {
      amount: freeEarned ? 0 : standardFull,
      fullAmount: standardFull,
      ...DELIVERY.standard,
    },
    // Priority is an upgrade, so it is charged whatever the subtotal.
    priority: {
      amount: standardFull + PRIORITY_UPCHARGE,
      fullAmount: standardFull + PRIORITY_UPCHARGE,
      ...DELIVERY.priority,
    },
    // Null unless this ZIP is one we drive to. A flat fee either way —
    // there is no postage to scale, only the trip.
    local: isLocalZip(zip)
      ? {
          amount: LOCAL_DELIVERY.price,
          fullAmount: LOCAL_DELIVERY.price,
          name: LOCAL_DELIVERY.name,
          note: LOCAL_DELIVERY.note,
          min: LOCAL_DELIVERY.min,
          max: LOCAL_DELIVERY.max,
        }
      : null,
  };
}

// Rows for the Shipping & Returns table, so the published prices can
// never disagree with what checkout charges.
export const RATE_TABLE = {
  bands: [
    { key: "1–3 pieces", count: 1 },
    { key: "4–8 pieces", count: 4 },
    { key: "9 or more", count: 9 },
  ],
  zones: [
    { key: "near", name: "Pacific Northwest", detail: "WA, OR and northern Idaho" },
    { key: "mid", name: "California & the Mountain West", detail: "CA, NV, AZ, UT, CO, ID" },
    { key: "far", name: "Midwest, South & East Coast", detail: "Most of the country" },
    { key: "remote", name: "Alaska, Hawaii & Puerto Rico", detail: "Off the mainland" },
  ],
};

export function priorityRate(zone, itemCount) {
  return baseRate(zone, itemCount) + PRIORITY_UPCHARGE;
}

// "$5.95" from 595 — used in copy so prose and checkout stay in step.
export function money(cents) {
  return (cents / 100).toLocaleString("en-US", { style: "currency", currency: "USD" });
}

// Same, but drops a trailing ".00" — "$50" reads better than "$50.00" in
// a banner or a sentence.
export function moneyShort(cents) {
  return cents % 100 === 0 ? `$${cents / 100}` : money(cents);
}

// The cheapest and dearest standard rate anywhere, for summary copy.
export function standardRange() {
  const all = RATE_TABLE.zones.flatMap((z) =>
    RATE_TABLE.bands.map((b) => baseRate(z.key, b.count))
  );
  return { min: Math.min(...all), max: Math.max(...all) };
}
