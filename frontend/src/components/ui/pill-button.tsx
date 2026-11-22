import Link from "next/link";
import type { ComponentProps, ReactNode } from "react";

// The v2 primary button (DS-v2-Components.dc.html, "Buttons and links"): a fully round pill that ends in a circular arrow badge. 56 px
// high on a desktop and 48 px on a phone, both above the 44 px touch floor; the badge sits 4 px inside the pill. On hover the badge turns
// 45 degrees while one arrow slides out at the top right and a second slides in from the bottom left (400 ms). With reduced motion the
// badge stays still and the arrows only cross-fade. The same pill is a link when it has an address.
//
//   onLight  ink pill, white badge: on a light ground ("Request a consultation")
//   onDark   white pill, ink badge: on a dark ground ("Shop skincare")
//   glass    dark glass pill with no badge, for a photograph ("View treatments")
//   outline  white pill with a hairline and no badge, a second action beside the primary one ("Track an order")
//   inkOutline  the same, with an ink line ("Continue shopping")
type Shared = {
  tone?: "onLight" | "onDark" | "glass" | "outline" | "inkOutline";
  // Fills the width of its row and keeps the badge at the far end (the cart drawer's Checkout).
  fullWidth?: boolean;
  // 52 px high with a 44 px badge and 15 px words, for a button inside a tile (the treatments' dark tile).
  compact?: boolean;
  // The button holds while it works: a spinner in the badge, aria-busy, and it cannot be pressed twice.
  loading?: boolean;
  // A cross in the badge instead of the arrow, for a button that says why it cannot be pressed ("Out of stock").
  crossed?: boolean;
  children: ReactNode;
};

type AsButton = Shared & Omit<ComponentProps<"button">, "children"> & { href?: undefined };
type AsLink = Shared & Omit<ComponentProps<typeof Link>, "children"> & { href: string };

const HEIGHT = "h-12 min-[900px]:h-primary";
const COMPACT = "h-[52px] text-[15px]";
const ARROW = "absolute inset-0 transition-[transform,opacity] duration-400 ease-hale motion-reduce:transition-opacity motion-reduce:duration-200 motion-reduce:ease-linear";

function Arrow({ className }: { className: string }) {
  return (
    <svg
      className={`${ARROW} ${className}`}
      width="22"
      height="22"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M8 16 16 8" />
      <path d="M9.5 8H16v6.5" />
    </svg>
  );
}

function Badge({ look, loading, compact, crossed }: { look: string; loading: boolean; compact: boolean; crossed: boolean }) {
  return (
    <span
      data-badge=""
      aria-hidden="true"
      className={`inline-flex ${compact ? "size-11" : "size-10 min-[900px]:size-12"} shrink-0 items-center justify-center rounded-pill transition-transform duration-400 ease-hale group-hover/pill:rotate-45 motion-reduce:group-hover/pill:rotate-0 ${look}`}
    >
      {loading ? (
        <svg
          className="motion-safe:animate-spin"
          width="22"
          height="22"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.5"
          strokeLinecap="round"
        >
          <path d="M12 4a8 8 0 0 1 8 8" />
        </svg>
      ) : crossed ? (
        <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round">
          <path d="M6 6 18 18" />
          <path d="M18 6 6 18" />
        </svg>
      ) : (
        <span className="relative block size-[22px] overflow-hidden">
          <Arrow className="group-hover/pill:-translate-y-[120%] group-hover/pill:translate-x-[120%] group-hover/pill:opacity-0 motion-reduce:group-hover/pill:translate-x-0 motion-reduce:group-hover/pill:translate-y-0" />
          <Arrow className="-translate-x-[120%] translate-y-[120%] opacity-0 group-hover/pill:translate-x-0 group-hover/pill:translate-y-0 group-hover/pill:opacity-100" />
        </span>
      )}
    </span>
  );
}

export function PillButton(props: AsButton | AsLink) {
  const { tone = "onLight", loading = false, fullWidth = false, compact = false, crossed = false, children, ...rest } = props;
  const plain = tone === "glass" || tone === "outline" || tone === "inkOutline";
  const disabled = !plain && "disabled" in rest && Boolean(rest.disabled);

  let body: string;
  let badge: string;
  if (tone === "glass") {
    body = "glass-photo px-7 hover:border-paper/30";
    badge = "";
  } else if (tone === "outline") {
    body = "border border-line-1 bg-paper px-6 text-ink hover:border-ink";
    badge = "";
  } else if (tone === "inkOutline") {
    body = "border border-ink bg-paper px-6 text-ink hover:bg-paper-glint";
    badge = "";
  } else if (disabled) {
    body = "bg-line-1 text-ink-disabled cursor-not-allowed pl-7 pr-1";
    badge = "bg-line-2 text-ink-disabled";
  } else if (tone === "onDark") {
    body = `bg-paper text-ink ${compact ? "pl-4" : "pl-7"} pr-1 ${loading ? "cursor-progress" : ""}`;
    badge = "bg-ink text-paper";
  } else {
    body = `bg-ink text-paper hover:bg-graphite ${compact ? "pl-4" : "pl-7"} pr-1 ${loading ? "cursor-progress" : ""}`;
    badge = "bg-paper text-ink";
  }

  const className = `group/pill press inline-flex ${compact ? COMPACT : HEIGHT} items-center gap-[18px] whitespace-nowrap rounded-pill t-button focus-visible:focus-ring ${
    fullWidth ? "w-full justify-between" : ""
  } ${body}`;
  const content = (
    <>
      {children}
      {plain ? null : <Badge look={badge} loading={loading} compact={compact} crossed={crossed} />}
    </>
  );

  if (typeof rest.href === "string") {
    const { href, ...link } = rest as Omit<AsLink, keyof Shared>;
    return (
      <Link href={href} className={className} {...link}>
        {content}
      </Link>
    );
  }

  const button = rest as Omit<AsButton, keyof Shared>;
  return (
    <button
      type="button"
      className={className}
      aria-busy={loading || undefined}
      {...button}
      disabled={Boolean(button.disabled) || loading}
    >
      {content}
    </button>
  );
}
