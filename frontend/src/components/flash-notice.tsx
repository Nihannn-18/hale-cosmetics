"use client";

import { useEffect } from "react";

import { Notice } from "@/components/ui/notice";
import { useTransientNotice } from "@/lib/use-transient-notice";

// What was done on the page before this one ("Product saved", after the form sends the owner back to the list): the dashboard's notice for
// three seconds, shown once when the page opens. The words come from the server, which reads them from the address.
export function FlashNotice({ message }: { message: string }) {
  const notice = useTransientNotice();
  const { show } = notice;

  useEffect(() => {
    show(message);
    // Only once, when the page opens: `show` is a new function on every render and must not start the three seconds again.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [message]);

  return <Notice message={notice.message} visible={notice.visible} tone="app" placement="top-center" />;
}
