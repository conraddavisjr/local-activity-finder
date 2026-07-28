/**
 * Best-effort "read the event's own page" enrichment for calendar feeds.
 *
 * iCal gives us a title, a time and a place — no image, and for CivicPlus sites
 * a DESCRIPTION field that holds nothing but a link back to the page. So we
 * fetch the page we're already linking to and lift the two things that make a
 * card worth looking at: the event's artwork and its write-up.
 *
 * Everything here is best-effort by design. A miss returns null and the card
 * falls back to a gradient with no blurb. A scraper is never allowed to fail an
 * ingest.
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

/** How much summary to keep. The card clamps to 3 lines; this bounds storage. */
const MAX_SUMMARY = 600;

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

const ENTITIES: Record<string, string> = {
  nbsp: " ",
  amp: "&",
  quot: '"',
  apos: "'",
  lsquo: "‘",
  rsquo: "’",
  ldquo: "“",
  rdquo: "”",
  ndash: "–",
  mdash: "—",
  hellip: "…",
  lt: "<",
  gt: ">",
};

/** Strip tags and decode the entities these CMS pages actually emit. */
function toText(html: string): string {
  return html
    .replace(/<(script|style)[^>]*>[\s\S]*?<\/\1>/gi, " ")
    .replace(/<\/(p|div|li|h[1-6]|br)>/gi, " ")
    .replace(/<br\s*\/?>/gi, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/&#(\d+);/g, (_, n) => String.fromCharCode(Number(n)))
    .replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCharCode(parseInt(n, 16)))
    .replace(/&([a-z]+);/gi, (m, name) => ENTITIES[name.toLowerCase()] ?? m)
    .replace(/\s+/g, " ")
    .trim();
}

/**
 * Pull the event's write-up out of the page.
 *
 * Two places hold it and they carry different halves: `.detailDateDesc` has the
 * lede (and an <h3> date we must drop), while `[itemprop="description"]` has the
 * body. Joining them — deduped — reproduces what a reader sees on the page.
 */
export function extractSummary(html: string): string | null {
  const parts: string[] = [];

  const lede = html.match(/class="detailDateDesc"[^>]*>([\s\S]*?)<\/div>/i)?.[1];
  if (lede) {
    // Drop the date heading; the card already shows the date itself.
    parts.push(toText(lede.replace(/<h3[^>]*>[\s\S]*?<\/h3>/i, " ")));
  }

  // Non-greedy to the first </div>: the description block wraps <p>s, not
  // nested divs, so this lands on its own closing tag.
  const body = html.match(
    /<div[^>]+itemprop="description"[^>]*>([\s\S]*?)<\/div>/i,
  )?.[1];
  if (body) parts.push(toText(body));

  let text = "";
  for (const part of parts) {
    if (!part) continue;
    // The lede is often repeated verbatim at the top of the body.
    if (text.includes(part) || part.includes(text.trim())) {
      text = part.length > text.length ? part : text;
    } else {
      text = text ? `${text} ${part}` : part;
    }
  }

  // CivicPlus repeats a "Calendar Date …" block after the description on some
  // all-day entries; it's duplicate metadata, not prose.
  text = text.split(/\bCalendar Date\b/i)[0].trim();
  text = text.replace(/\s+/g, " ").trim();

  if (text.length <= 1) return null;
  if (text.length > MAX_SUMMARY) {
    // Cut on a word boundary so the clamp never shows half a word.
    const cut = text.slice(0, MAX_SUMMARY);
    text = `${cut.slice(0, cut.lastIndexOf(" ")).trimEnd()}…`;
  }
  return text;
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

export interface EventPageDetails {
  imageUrl: string | null;
  summary: string | null;
}

const EMPTY: EventPageDetails = { imageUrl: null, summary: null };

/**
 * Read one event page. Verifies the chosen image is really an image and not a
 * tiny icon, so cards never point at a 1px tracking gif.
 */
export async function fetchEventDetails(pageUrl: string): Promise<EventPageDetails> {
  try {
    const res = await get(pageUrl, 12_000);
    if (!res.ok) return EMPTY;
    const html = await res.text();

    let imageUrl: string | null = null;
    for (const candidate of pickImageCandidates(html, pageUrl).slice(0, 4)) {
      try {
        const head = await get(candidate, 8_000, "HEAD");
        if (!head.ok) continue;
        if (!(head.headers.get("content-type") ?? "").startsWith("image/")) continue;
        // Skip favicon-sized assets that slipped past the chrome filter.
        const bytes = Number(head.headers.get("content-length") ?? 0);
        if (bytes > 0 && bytes < 4_000) continue;
        imageUrl = candidate;
        break;
      } catch {
        // Candidate unreachable — try the next one.
      }
    }

    return { imageUrl, summary: extractSummary(html) };
  } catch {
    // Page unreachable or timed out; the card keeps its gradient.
    return EMPTY;
  }
}

/**
 * Read many event pages with bounded concurrency, so a sync never opens 30
 * sockets against a small municipal web server.
 */
export async function fetchEventDetailsMany(
  urls: string[],
  concurrency = 5,
): Promise<Map<string, EventPageDetails>> {
  const out = new Map<string, EventPageDetails>();
  const queue = [...new Set(urls)];

  const workers = Array.from({ length: Math.min(concurrency, queue.length) }, async () => {
    for (let url = queue.shift(); url; url = queue.shift()) {
      out.set(url, await fetchEventDetails(url));
    }
  });

  await Promise.all(workers);
  return out;
}
