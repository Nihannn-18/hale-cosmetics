import Link from "next/link";

// A treatment that is not there, or has been switched off (Public-v2-Booking, "Treatment detail", withdrawn): the page's status is 404, and
// this says what happened without blaming the customer or their consultation.
export default function TreatmentNotFound() {
  return (
    <div className="mx-auto max-w-[560px] font-ui">
      <div className="overflow-hidden rounded-card border border-line-1">
        <div className="bg-paper-3 px-[26px] pb-6 pt-[26px]">
          <h1 className="text-[19px] font-semibold leading-[27px] text-ink-2">This treatment is not being offered</h1>
          <p className="mt-2 text-[15px] leading-6 text-ink-2">
            It has been taken off the list for the time being. This has nothing to do with you or your consultation.
          </p>
        </div>
        <div className="border-t border-line-1 bg-paper px-[26px] pb-[26px] pt-[22px]">
          <Link
            href="/treatments"
            className="press inline-flex h-12 w-full items-center justify-center rounded-pill border border-ink bg-paper px-5 text-[16px] font-medium text-ink focus-visible:focus-ring pointer-coarse:min-h-11"
          >
            See the other treatments
          </Link>
          <p className="mt-4 t-small text-ink-3">If it comes back, it appears on the treatments page again.</p>
        </div>
      </div>
    </div>
  );
}
