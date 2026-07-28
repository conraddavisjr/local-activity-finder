import { describe, expect, it } from "vitest";
import { extractSummary, pickImageCandidates } from "@/lib/sources/pageDetails";

const PAGE = "https://www.leandertx.gov/calendar.aspx?EID=3114";

/** Mirrors the real CivicPlus page: chrome first, event body later. */
const HTML = `
<html><head>
  <meta property="og:image" content="https://www.leandertx.gov/Images/SocialMedia/IconModuleCalendar.png" />
</head><body>
  <img alt="home" class="bannerObject" src="/ImageRepository/Document?documentID=71" />
  <div class="eventDetails selfClear">
    <div class="detailDateDesc">
      <h3 id="eventDate">Tuesday, August 4, 2026</h3>
      Join Mayor Thompson for a Let&rsquo;s Talk Town Hall.
    </div>
    <div class="detailsBody">
      <img src="/ImageRepository/Document?documentID=5892" />
    </div>
    <img src="/Assets/Images/IconShareFacebook.png" />
  </div>
  <div itemprop="description" class="fr-view"><p>During the Aug. 4 meeting, officials will present information about e-bikes.&nbsp;</p></div>
  <div id="footer"><img src="/ImageRepository/Document?documentID=999" /></div>
</body></html>`;

describe("pickImageCandidates", () => {
  it("finds the event's own image and resolves it absolutely", () => {
    expect(pickImageCandidates(HTML, PAGE)).toContain(
      "https://www.leandertx.gov/ImageRepository/Document?documentID=5892",
    );
  });

  it("rejects the generic CMS og:image", () => {
    // Every CivicPlus event shares this icon — using it would put the same
    // stock calendar graphic on every card.
    expect(pickImageCandidates(HTML, PAGE).join()).not.toContain("IconModuleCalendar");
  });

  it("ignores site chrome and share icons", () => {
    const joined = pickImageCandidates(HTML, PAGE).join();
    expect(joined).not.toContain("IconShareFacebook");
    expect(joined).not.toContain("documentID=71");
  });

  it("does not reach into the footer", () => {
    expect(pickImageCandidates(HTML, PAGE).join()).not.toContain("documentID=999");
  });

  it("keeps a real og:image when it is not a generic placeholder", () => {
    const html = `<meta property="og:image" content="https://cdn.example.org/flyer.jpg" />`;
    expect(pickImageCandidates(html, PAGE)[0]).toBe("https://cdn.example.org/flyer.jpg");
  });

  it("returns nothing when the page has no usable image", () => {
    expect(pickImageCandidates("<html><body><p>No pictures</p></body></html>", PAGE)).toEqual([]);
  });
});

describe("extractSummary", () => {
  it("joins the lede and the body, decoding entities", () => {
    expect(extractSummary(HTML)).toBe(
      "Join Mayor Thompson for a Let’s Talk Town Hall. " +
        "During the Aug. 4 meeting, officials will present information about e-bikes.",
    );
  });

  it("drops the date heading, which the card already shows", () => {
    expect(extractSummary(HTML)).not.toContain("August 4, 2026");
  });

  it("cuts the repeated Calendar Date metadata block", () => {
    const html = `<div class="detailDateDesc"><h3>Mon</h3>City offices are closed.</div>
      <div itemprop="description"><p>Operations resume Tuesday. Calendar Date Monday, Sept. 7 (all day)</p></div>`;
    const summary = extractSummary(html);
    expect(summary).toBe("City offices are closed. Operations resume Tuesday.");
    expect(summary).not.toContain("all day");
  });

  it("does not duplicate a lede that the body repeats", () => {
    const html = `<div class="detailDateDesc"><h3>Fri</h3>Celebrate summer reading.</div>
      <div itemprop="description"><p>Celebrate summer reading. Wands provided.</p></div>`;
    expect(extractSummary(html)).toBe("Celebrate summer reading. Wands provided.");
  });

  it("returns null when the page has no write-up", () => {
    expect(extractSummary("<html><body><div>nothing here</div></body></html>")).toBeNull();
  });

  it("truncates on a word boundary with an ellipsis", () => {
    const long = "word ".repeat(300);
    const out = extractSummary(`<div itemprop="description"><p>${long}</p></div>`)!;
    expect(out.length).toBeLessThanOrEqual(601);
    expect(out.endsWith("…")).toBe(true);
    expect(out).not.toMatch(/wo…$/); // never cut mid-word
  });
});
