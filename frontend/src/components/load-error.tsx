import { RetryButton } from "@/components/retry-button";

// The designed error state: a clay-tinted box with a plain explanation and a "Try again" button.
// The shop uses it in place of the product grid, and the other pages use it in place of their content.
export function LoadError({ title, children }: { title: string; children: string }) {
  return (
    <div role="alert" className="mt-10 rounded-md border border-clay-500/40 bg-clay-500/5 p-7">
      <div className="font-display text-[24px] text-clay-700">{title}</div>
      <p className="mt-2 text-[14px] text-espresso-900/68">{children}</p>
      <div className="mt-[18px]">
        <RetryButton />
      </div>
    </div>
  );
}
