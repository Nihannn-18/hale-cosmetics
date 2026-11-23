import { Skeleton } from "@/components/ui/states";

// The calendar while it is being read (Admin-v2-Calendar, "Loading"): a card with a bar for the heads and eight for the rows, shimmering.
// The toolbar and the key stay where they are above it.
export function CalendarSkeleton() {
  return (
    <div role="status" aria-label="Loading the calendar" className="mt-4 rounded-card border border-line-1 bg-paper p-[18px]">
      <Skeleton className="h-[30px]" />
      {Array.from({ length: 8 }, (_, index) => (
        <Skeleton key={index} className="mt-2.5 h-11" />
      ))}
    </div>
  );
}
