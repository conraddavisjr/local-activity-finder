/**
 * Best-effort "find the event's own image" scraper for calendar feeds.
 *
 * iCal feeds carry no images at all, so without this every city event falls
 * back to the gradient placeholder. The event's own page usually does have a
 * flyer — roughly a third of Cedar Park / Leander listings do — so we fetch the
 * page we're already linking to and pull the artwork out of it.
 *
 * Everything here is best-effort by design: a miss returns null and the card
 * keeps its gradient. A scraper is never allowed to fail an ingest.
 */

/** Site furniture that appears on every page and is never the event's image. */
const CHROME = new RegExp(
  [
    "IconShare",
    "/Assets/Images/",
    "/Images/SocialMedia/",
    "IconModule",
    "bannerObject",
    "logo",
    "spacer",
    "/Portals/",
    "facebook|twitter|instagram|youtube",
  ].join("|"),
  "i",
);

/** Generic CMS placeholders that are technically og:image but say nothing. */
const GENERIC_OG = /IconModule|SocialMedia|default|placeholder/i;

/**
 * CivicPlus renders the event body inside `.eventDetails`. Restricting the
 * search to that block is what keeps us from grabbing the site header banner.
 */
function extractDetailRegion(html: string): string {
  const start = html.search(/class="[^"]*eventDetails[^"]*"/i);
  if (start === -1) return html;
  const rest = html.slice(start);
  // Stop at the page footer so nav/footer imagery stays out of scope.
  const end = rest.search(/<footer|id="footer|class="[^"]*footer/i);
  return end === -1 ? rest : rest.slice(0, end);
}

/** Pull candidate image URLs out of a chunk of HTML, best first. */
export function pickImageCandidates(html: string, pageUrl: string): string[] {
  const found: string[] = [];

  const og = html.match(
    /<meta[^>]+(?:property|name)="(?:og:image|twitter:image)"[^>]+content="([^"]+)"/i,
  )?.[1];
  if (og && !GENERIC_OG.test(og)) found.push(og);

  const region = extractDetailRegion(html);
  for (const m of region.matchAll(/<img[^>]+src="([^"]+)"/gi)) {
    found.push(m[1]);
  }

  const seen = new Set<string>();
  const out: string[] = [];
  for (const raw of found) {
    if (CHROME.test(raw)) continue;
    let abs: string;
    try {
      abs = new URL(raw, pageUrl).toString();
    } catch {
      continue;
    }
    if (!seen.has(abs)) {
      seen.add(abs);
      out.push(abs);
    }
  }
  return out;
}

/** Fetch with a hard timeout so a hanging city server can't stall a sync. */
async function get(url: string, ms: number, method: "GET" | "HEAD" = "GET") {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), ms);
  try {
    return await fetch(url, {
      method,
      signal: controller.signal,
      headers: { "User-Agent": "activity-discovery/1.0 (local events app)" },
    });
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Find the best image on `pageUrl`, or null. Verifies the winner is actually an
 * image and not a tiny icon, so cards never point at a 1px tracking gif.
 */
export async function findEventImage(pageUrl: string): Promise<string | null> {
  try {
    const res = await get(pageUrl, 12_000);
    if (!res.ok) return null;
    const html = await res.text();

    for (const candidate of pickImageCandidates(html, pageUrl).slice(0, 4)) {
      try {
        const head = await get(candidate, 8_000, "HEAD");
        if (!head.ok) continue;
        const type = head.headers.get("content-type") ?? "";
        if (!type.startsWith("image/")) continue;
        // Skip favicon-sized assets that slipped past the chrome filter.
        const bytes = Number(head.headers.get("content-length") ?? 0);
        if (bytes > 0 && bytes < 4_000) continue;
        return candidate;
      } catch {
        // Candidate unreachable — try the next one.
      }
    }
  } catch {
    // Page unreachable or timed out; the card keeps its gradient.
  }
  return null;
}

/**
 * Resolve images for many events at once with bounded concurrency, so a sync
 * never opens 30 sockets against a small municipal web server.
 */
export async function findEventImages(
  urls: string[],
  concurrency = 5,
): Promise<Map<string, string>> {
  const found = new Map<string, string>();
  const queue = [...new Set(urls)];

  const workers = Array.from({ length: Math.min(concurrency, queue.length) }, async () => {
    for (let url = queue.shift(); url; url = queue.shift()) {
      const image = await findEventImage(url);
      if (image) found.set(url, image);
    }
  });

  await Promise.all(workers);
  return found;
}
