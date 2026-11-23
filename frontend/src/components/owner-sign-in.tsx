import Image from "next/image";

import { LoginForm } from "@/components/auth-forms";
import { Photo } from "@/components/ui/photo";

// The owner's sign in (Admin-v2-SignIn): a card of dark glass, centred over a photograph of ferns in low light. The card is the only thing on
// the page, so the page's one h1 is its title. Below 560 px of the page the card is the whole width with square corners, and the photograph
// shows only above and below it. Customers do not sign in here, and the card says so. The words under the heading and at the foot are the
// board's.
export function OwnerSignIn({ next }: { next: string }) {
  return (
    <main className="@container/page min-h-dvh bg-paper font-ui text-paper">
      <div className="relative flex min-h-dvh items-center justify-center overflow-hidden bg-slot-dark px-6 py-14 @max-[560px]/page:min-h-0 @max-[560px]/page:px-0 @max-[560px]/page:py-6">
        <Photo slot="ctaFerns" decorative preload />
        <div aria-hidden="true" className="absolute inset-0 bg-(--scrim)" />

        <section className="glass-photo relative w-full max-w-[424px] rounded-glass px-10 py-11 @max-[560px]/page:max-w-none @max-[560px]/page:rounded-none @max-[560px]/page:px-6 @max-[560px]/page:py-9">
          <Image src="/logo-white.png" alt="Hale Cosmetics" width={368} height={138} priority className="h-[26px] w-auto" />
          <h1 className="mt-[34px] text-[34px] font-medium leading-[42px] tracking-[-0.015em]">Owner sign in</h1>
          <p className="mt-2.5 text-[15px] leading-6 text-paper/76">This area is for the owner and staff.</p>
          <div className="mt-[30px]">
            <LoginForm variant="owner" next={next} />
          </div>
          <p className="mt-[26px] text-[14px] leading-[22px] text-paper/74">
            Customers do not sign in here. The shop and the booking pages have their own log in.
          </p>
        </section>
      </div>
    </main>
  );
}
