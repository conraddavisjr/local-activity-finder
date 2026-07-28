import { describe, expect, it } from "vitest";
import { pickImageCandidates } from "@/lib/sources/pageImage";

const PAGE = "https://www.leandertx.gov/calendar.aspx?EID=3114";

/** Mirrors the real CivicPlus page: chrome first, event body later. */
const HTML = `
<html><head>
  <meta property="og:image" content="https://www.leandertx.gov/Images/SocialMedia/IconModuleCalendar.png" />
</head><body>
  <img alt="home" class="bannerObject" src="/ImageRepository/Document?documentID=71" />
  <div class="eventDetails selfClear">
    <div class="detailsBody">
      <img src="/ImageRepository/Document?documentID=5892" />
    </div>
    <img src="/Assets/Images/IconShareFacebook.png" />
  </div>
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
    expect(joined).not.toContain("bannerObject");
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
