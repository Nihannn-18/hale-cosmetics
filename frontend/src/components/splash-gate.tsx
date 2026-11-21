import { cookies } from "next/headers";

import { SplashOverlay } from "@/components/splash";
import { SPLASH_COOKIE } from "@/lib/splash";

// Run as the page is read, right after the cover: someone who has asked for reduced motion never sees the splash, so the cover is
// hidden before anything is painted. (The cover also checks for itself once the page is running; this only keeps the page from
// flashing a sand screen first.) `hidden` is an attribute, so the page's own code can still take the cover away afterwards.
const HIDE_FOR_REDUCED_MOTION =
  '(function(){try{if(matchMedia("(prefers-reduced-motion: reduce)").matches){var c=document.getElementById("hale-splash");if(c)c.hidden=true}}catch(e){}})()';

const HIDE_WITHOUT_SCRIPT = "#hale-splash{display:none}";

// The landing page's splash, decided on the server: a visitor who has seen it this session (the cookie says so) gets nothing, and
// anyone else gets the cover in the very first page, so it is on screen from the first paint and the page never shows for a moment
// before it. The cookie is set by the cover itself when it starts.
export async function Splash() {
  const seen = (await cookies()).has(SPLASH_COOKIE);
  if (seen) return null;

  return (
    <>
      <SplashOverlay />
      <script dangerouslySetInnerHTML={{ __html: HIDE_FOR_REDUCED_MOTION }} />
      {/* A browser without JavaScript can neither run the cover's timeline nor take it away, so for it the cover is simply not drawn. */}
      <noscript>
        <style>{HIDE_WITHOUT_SCRIPT}</style>
      </noscript>
    </>
  );
}
