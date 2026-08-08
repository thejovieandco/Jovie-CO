import { getRelatedProducts } from "../lib/products";
import ProductCard from "./ProductCard";
import Reveal from "./Reveal";
import { moneyShort, FREE_SHIPPING_THRESHOLD } from "../lib/shipping";

// Several pieces are designed as matching sets, so those come first and get
// a heading that says so. Otherwise this falls back to the same category.
export default function RelatedProducts({ handle }) {
  const { items, isSet } = getRelatedProducts(handle, 4);
  if (items.length === 0) return null;

  return (
    <section className="section related-section">
      <div className="container">
        <Reveal>
          <div className="section-head">
            <div className="eyebrow">{isSet ? "Wears Together" : "Also in the Collection"}</div>
            <h2>{isSet ? "Complete the Set" : "You May Also Like"}</h2>
            {/* Deliberately not "two pieces" — at $24 a ring that is no
                longer true, and a false promise costs more than a vague one */}
            <p>Orders over {moneyShort(FREE_SHIPPING_THRESHOLD)} ship free.</p>
          </div>
        </Reveal>
        <div className="grid-4">
          {items.map((p, i) => (
            <Reveal key={p.handle} delay={(i % 4) * 80}>
              <ProductCard product={p} />
            </Reveal>
          ))}
        </div>
      </div>
    </section>
  );
}
