import Image from "next/image";

import { getApiHealth, type ApiHealth } from "@/lib/api-health";

const STATUS: Record<ApiHealth, { text: string; dot: string }> = {
  UP: { text: "running", dot: "bg-forest-500" },
  DOWN: { text: "reporting a problem", dot: "bg-clay-500" },
  UNREACHABLE: { text: "not reachable", dot: "bg-clay-500" },
};

export default async function Home() {
  const health = await getApiHealth();
  const status = STATUS[health];

  return (
    <main className="flex flex-1 flex-col items-center justify-center gap-8 px-6 py-24 text-center">
      <h1 className="sr-only">HALE Cosmetics &amp; Aesthetics</h1>
      <Image src="/logo.png" alt="HALE" width={366} height={135} priority className="h-auto w-44 md:w-56" />
      <p className="max-w-md font-display text-lead text-espresso-900">
        Elevating your natural beauty through advanced, personalized aesthetic treatments and expert skincare.
      </p>
      <p role="status" className="flex items-center gap-2 text-small text-espresso-600">
        <span aria-hidden="true" className={`size-2 rounded-full ${status.dot}`} />
        API status: {status.text}
      </p>
    </main>
  );
}
