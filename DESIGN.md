---
version: 1
name: Lifafa
description: A light, editorial landing page for Lifafa, digital wedding invitations with RSVP and a live headcount. Washi ivory paper, a deep emerald for the voice of the brand, gold only as a hairline, and one sindoor accent at most per section. Fraunces for headings, Manrope for everything else, Noto Sans Devanagari behind both so Hindi and the rupee sign always render.
scope: Every host page (landing, create and editor, dashboard, sign in, check-in, policy pages, 404 and error). The guest's invitation (/i), the samples (/demo), the cards themselves and /admin keep their own designs.

colors:
  washi: "#F6EFE0"        # page background
  paper: "#FAF6EE"        # cards, table, accordion
  emerald: "#0E3B2B"      # primary buttons, the closing band, the highlighted column
  emerald-press: "#0A2C20"
  gold: "#B8893B"         # hairlines, ornaments, side patterns. Never text.
  gold-ink: "#7A5A1E"     # gold-toned text (eyebrows, small labels) on light grounds
  gold-soft: "#E7D3A6"    # gold-toned text on emerald
  sindoor: "#C8372D"      # one accent per section, at most
  ink: "#1E1B18"          # headings and body text
  ink-muted: "#5C534A"    # secondary text
  blush: "#E8C9C0"        # soft fills: icon wells, the Lifafa column tint
  on-emerald: "#F6EFE0"   # text on emerald

typography:
  display:
    fontFamily: "Fraunces, Georgia, 'Noto Sans Devanagari', serif"
    weights: [600, 700]
  body:
    fontFamily: "Manrope, system-ui, 'Noto Sans Devanagari', sans-serif"
    weights: [400, 500, 600, 700]
  h1:  { size: "clamp(2.375rem, 9vw, 4.25rem)", weight: 600, lineHeight: 1.06, tracking: "-0.025em" }
  h2:  { size: "clamp(1.875rem, 6.5vw, 3rem)",  weight: 600, lineHeight: 1.12, tracking: "-0.02em" }
  h3:  { size: "1.25rem to 1.5rem",            weight: 600, lineHeight: 1.25 }
  lead: { size: "1.0625rem to 1.25rem", weight: 400, lineHeight: 1.6 }
  body: { size: "1rem (16px) minimum", weight: 400, lineHeight: 1.6 }
  eyebrow: { size: "0.75rem", weight: 700, tracking: "0.22em", case: uppercase, color: gold-ink }
  small: { size: "0.875rem", weight: 500, lineHeight: 1.5 }

spacing:
  gutter-mobile: 20px
  gutter-tablet: 32px
  section-mobile: 72px
  section-desktop: 112px
  content-max: 1120px
  prose-max: 40rem

rounded:
  pill: 9999px
  card: 24px
  phone: 40px
  small: 12px
---

# Lifafa design system

## 1. Visual theme

Lifafa sells a celebration, so the page should feel like good stationery: a warm ivory sheet, generous margins, a serif that has some ink in it, and gold used the way a printer uses foil, as a thin line and never as a fill. Emerald is the voice of the brand. It colours the one button that matters, the closing band and the column of the comparison table that is Lifafa. Sindoor red is the bindi on the page: one small mark per section, never more.

The page is quiet and editorial rather than busy and promotional. There are no gradients behind text, no glows, no badges, no made-up testimonials and no stock photography. The Reviews section shows only real reviews, each with its own stars: written on /reviews, or received on WhatsApp, in person or on a call and added by the owner in /admin/reviews, which carry a small tag ("Shared on WhatsApp", "Shared in person", "Shared on a call") unless the owner turns it off. The product itself, the invitation on a phone, is the picture.

The page is cream paper with a fine grain, and a faint embossed flower vine runs down its left and right edges, tone on tone, lit from the upper left on both sides. It frames the page like the deckle of handmade paper and is never strong enough to read as decoration in its own right.

**Key characteristics**
- Washi ivory paper canvas (`washi`, with a grain tile over it) with paper cards (`paper`) one step lighter and flat.
- Emerald pill for the primary action, outline pill for the secondary. Nothing else is a button.
- Gold hairlines between sections and around cards. Gold is never used for text on ivory: it is 2.75:1 there. Use `gold-ink` for gold-toned text.
- Fraunces 600 to 700 for headings, Manrope 400 to 700 for body and UI.
- The invitation in a phone frame is the hero image of the page.

## 2. Colour palette and roles

| Token | Hex | Role | Contrast |
|---|---|---|---|
| `washi` | #F6EFE0 | Page background (the paper tile's average colour, and its fallback) | |
| `paper` | #FAF6EE | Cards, table, accordion rows | |
| `emerald` | #0E3B2B | Primary button fill, closing band, Lifafa column header | 10.9:1 with ivory |
| `gold` | #B8893B | Hairlines, ornaments, focus ring on emerald | 2.75:1 on washi: decoration only |
| `gold-ink` | #7A5A1E | Eyebrows, small gold-toned labels on light grounds | 5.5:1 on washi |
| `gold-soft` | #E7D3A6 | Gold-toned text on emerald | 8.5:1 on emerald |
| `sindoor` | #C8372D | A single accent per section: a step number, a check, a short rule | 4.5:1 on washi, 4.8:1 on paper |
| `ink` | #1E1B18 | Headings and body | 15:1 on washi |
| `ink-muted` | #5C534A | Secondary text, captions, table cells | 6.6:1 on washi |
| `blush` | #E8C9C0 | Soft fills: icon wells, the tint behind the Lifafa column | Ink on blush is 11:1 |

Rules
- Body text is `ink` or `ink-muted`, never lighter. Every text pairing meets WCAG AA (4.5:1) and most exceed AAA.
- Sindoor appears at most once in any section. If a second element wants it, it does not get it.
- Emerald fills are reserved for the primary button, the closing call to action band and the Lifafa column. A section is never painted emerald just for variety.
- Tokens live as CSS custom properties on `.lifafa-paper` in `app/globals.css` (`--paper-washi`, `--paper-emerald`, and so on). Components read them through Tailwind arbitrary values. Never inline a hex in a component.
- Host pages wear the theme through `components/theme/PaperTheme.tsx` (in the create, dashboard, login and check-in layouts, LegalPage, the 404 and the error screen). Inside it the product's `--lifafa-*` tokens are remapped to these colours, so older components turn light without palettes of their own. A card drawn inside a host page sits in `.lifafa-card-scope`, which restores the dark values so it looks as a guest sees it; the check-in camera box uses `.lifafa-camera-scope` for the same reason.
- Text-safe light values: errors use the darker sindoor #A8312A (5.1:1 even on its own tint), RSVP states come from `lib/rsvpColors.ts`, and form fields get a 3.1:1 edge (#9A8466). Never set muted text at reduced opacity on ivory.

## 3. Typography

- **Fraunces** (variable, self-hosted from app/fonts/ as `--font-display`) for h1, h2, h3, template names and prices. Weight 600 by default, 700 for the hero heading if it needs more presence. Slight negative tracking at display sizes.
- **Manrope** (self-hosted from app/fonts/ as `--font-paper-sans`, light pages only) for body, buttons, table and FAQ. 400 for running text, 600 for buttons and labels, 700 for eyebrows.
- **Noto Sans Devanagari** (`--font-devanagari`) is the last family in both stacks. It carries Hindi and the rupee sign, so `₹699` renders in every browser even where the Latin face has no glyph for it.
- Body text is at least 16px on mobile with a line height of 1.6. Nothing a visitor needs to read is smaller than 14px.
- Headings use `text-wrap: balance`. Paragraphs are capped at about 60 characters.
- Prices are always read from `lib/pricing.ts` and written with `formatPrice` (`₹699`). Never type a price into copy.

## 4. Components

**Logo** (`components/Logo.tsx`, artwork in `public/brand/`, never edited): the one component every host page draws the logo with. An inline SVG in `currentColor`, so it is near black on the paper pages and white where the caller sets `text-white` (the emerald band). `variant` is `full` (the envelope and the word "Lifafa" in Poppins Bold) or `icon` (the envelope alone, in a square). About 32px tall on a phone and 40px from 1024px, or `size` pixels, labelled "Lifafa". In a header it is the link home. `compact` shows the icon alone below 640px, for headers that share one line with a progress bar or other links (the editor and an invitation's dashboard). Never inside an invitation: not on /i, /demo, previews or print. The favicon and home screen icons are `app/favicon.ico`, `app/icon.png`, `app/apple-icon.png` and the files `public/site.webmanifest` names; the link preview is `public/og-image.png`.

**Primary button** (`PAPER_PRIMARY`): emerald pill, ivory text, Manrope 600 16px, min height 48px, padding 0 28px. Hover lifts 2px with a transform. Pressed darkens to `emerald-press`. Focus ring 2px `emerald` offset 3px (on emerald grounds, the ring is `gold`).

**Secondary button** (`PAPER_SECONDARY`): transparent pill, 1.5px `emerald` border, emerald text, same size. Hover fills with emerald at 6 percent.

**On-emerald button**: the closing band inverts the primary button, ivory fill with emerald text, so it still reads as the one action.

**Eyebrow**: Manrope 700, 12px, 0.22em tracking, uppercase, `gold-ink`.

**Gold hairline divider** (`SectionRule`): a 1px `gold` line at 45 percent opacity, the width of the content column, with a small gold lozenge at its centre. Sits between sections.

**Card**: `paper` fill, 1px `gold` border at 35 percent, radius 24px, padding 24px to 32px, no shadow at rest. The how it works cards cast a soft warm shadow on hover only (`.lifafa-hover-shadow`: the shadow is a layer that fades in, so box-shadow never animates).

**Step illustration**: a painted still life (`public/landing/steps/`, 300px WebP) at 128px, 140px from 1024px, at the top of each step card with no tile behind it. Its file is fetched only when the section is half a screen away (`img[data-defer]`, loaded by BrushReveal, with a noscript copy): as a plain lazy image it was fetched at once on a phone and slowed the hero. The step label above the heading is an eyebrow: small `gold-ink` caps.

**Phone frame**: radius 40px, 8px border in `ink`, a soft warm shadow in three layers (`.lifafa-phone-shadow`, brown from `--paper-shadow-warm`, never grey), a small speaker slot drawn in CSS. Holds a template's poster or video at 9:19.5.

**Template carousel**: one row of phone frames with CSS scroll snap, previous and next buttons and a dot per slide. Auto-advances every 5 seconds; see section 7. The slides follow the Premium order the owner sets in /admin/cards; the carousel carries no tags.

**Gallery tags** (/create, `components/wizard/TemplateGalleryView.tsx`): at most two small ivory pills with marigold words in the top right corner of a design's panel, one under the other, each on one line. Bestseller first, then Our pick, then the rest (New, Royal, Minimal, Floral). The owner chooses those in /admin/cards; Bestseller and each tradition's ("Hindu bestseller", "Nikah bestseller", "Classic bestseller" and so on, short enough for one line on a 360px phone) are counted from real paid orders of the last 90 days and never set by hand. "Selected" sits at the panel's bottom left. English, no emoji, nothing made up: a design with no tag shows none.

**Background music** (step 3, `components/wizard/MusicPicker.tsx`; tracks in `lib/bgm.ts`): "Background music" with three choices in the step's own option style: Design's music (where a new card starts), From the library, and Off. The design's track and each library track show their name and mood and a "Play" pill that plays ten seconds and turns into "Stop". Under the choices, a secondary button the width of the step, outlined, WhatsApp's mark in its green: "Want your own song? Chat with us on WhatsApp", opening a chat with Lifafa's number with "Hi Lifafa, I would like personalised music for my wedding card." already typed (support then adds the song from /admin). Shown only when the build has a track file, or the card has its own song. On the card it plays softly after the cover's tap, under the music button, and never before. Off is silent; under reduced motion nothing starts on its own and the music button still plays it. English, no emoji.

**Video guide** (`components/landing/VideoGuide.tsx`, with its browser parts in `VideoGuideCarousel.tsx`): under the template carousel, after a gold rule. Two paper cards, English first and Hindi second (the order of the `videos` array in the JSON below), built the same way as the template carousel (scroll snap, previous and next, a dot per card, a pause button): one card wide on phones with the next peeking in, both side by side from 1024px. Every word, link and chapter time comes from `components/landing/guide-videos.json`, never from the component. Each card opens with its 16:9 thumbnail (`public/guide/`) flush with the card's top edge and an outline "Watch on YouTube" pill under it, one plain link to the video in a new tab: no iframe and no YouTube script on the page. Then the language badge on blush, the length, the title, the summary, what the video covers (gold lozenges, the section rule's own) and the chapters, each a row that opens the video at that second; phones show the first five with "Show all". The Hindi card carries `lang="hi"`, which takes the tracking off its labels and sets its text at the Devanagari leading. The thumbnails are asked for only once the page has loaded and the cards are a screen away. A tap on a thumbnail sends the Meta Pixel custom event `GuideVideoOpen` with its `language`.

**Comparison table**: a real `<table>` on `paper`, three option columns after a row label column. The Lifafa column has a blush tint, an emerald header with ivory text and 600 weight cells. Below 768px the table is replaced by one small card per row, with Lifafa's answer first on a blush band and the other two under it, so the page never scrolls sideways and Lifafa is never out of view.

**Feature tile**: a line icon drawn in code (`components/landing/FeatureIcons.tsx`: 24px grid, 1.5px emerald stroke with round ends, one small gold detail, no fills) at 28px in a 56px `paper` circle with a 1px gold hairline, then an h3 and one line of body copy. On hover the rim turns full gold and the icon lifts 2px.

**Pricing card**: `paper` card with collection name, the price in Fraunces 700, a short list and one button. The Premium card gets a 1.5px emerald border. No "most popular" badges. Three of them, AI, Traditions and Premium, side by side from 1024px.

**Gallery on /create** (`components/wizard/TemplateGalleryView.tsx`): Premium, Traditions, then the AI Collection, whose cards carry their price on a chip (marigold outline, pill). While the AI Collection has a design on offer, a row of collection chips (All, Premium, Traditions, AI Collection) heads the gallery. `/create?collection=ai` (or `premium`, `traditions`) opens it with that chip pressed, for an ad's link.

**FAQ**: native `<details>` and `<summary>` rows on paper, separated by gold hairlines, with a plus that turns into a cross.

**Follow on Instagram**: a short section after the FAQ and before the closing band: eyebrow, heading, one line, the outline button with the Instagram line icon, and the handle under it. Outline, so the closing band stays the page's one main action. Opens in a new tab.

**Footer contact**: every host page's footer starts with the Instagram icon link (emerald line icon, gold on hover, with the handle) and "Need help? Write to us at" the help address (`components/legal/FooterContact.tsx`). The handle, the URL and the address live in `lib/site.ts` and are never typed into a component.

**Open in Chrome popup** (`components/browser/OpenInChromePrompt.tsx`): only inside Instagram's in-app browser (user agent contains "Instagram"; `lib/inAppBrowser.ts`), where Google sign-in does not work. A `paper` card with a gold hairline and 24px radius, sitting at the bottom of the screen on a phone and centred from 640px. On the landing page and the wizard it shows on the first visit, and on /login it shows again. On Android the one emerald button is an intent link that opens the same address, query and fbclid included, in Chrome. On iPhone it says "your browser" instead of Chrome and shows written steps, a small sketch of Instagram's menu and a "Copy link" button. At sign in, either button first saves the unsaved card on the server (`lib/handoff/actions.ts`, a private Storage bucket, one use, one day) and puts its id on the link. The id rides on every URL of the trip (/login, the sign-in return path, /create), and after sign in /create saves the card from the server straight into the account, in whatever browser or tab the sign in comes back to. /login itself only says "Your card is saved. Sign in to finish it." "Stay here" is a small text link and hides it for the session. Either button sends the Meta Pixel custom event `OpenInBrowserClick`.

**Invite links panel** (an invitation's dashboard, `components/dashboard/InviteLinksPanel.tsx`): only on an invitation an admin turned invite links on for in /admin/events; every other dashboard is drawn without it. Under the share bar, on the same raised panel. The main link first ("Every function"), then up to three extra links, each with the host's name for it, the functions it shows, its address, Copy link and Share on WhatsApp (the message built from that link's functions only), how many guests replied through it, and Edit and Delete as text buttons. Add a link and Edit open one form in place: a name (40 characters, "Only you see this name") and a checkbox per function, at least one. Delete asks once more in place. With extra links, the headcount and the guest list get a row of pills above them, "Replies from": All links, Main link, each link, and Deleted links when a deleted link has replies (`GuestsByLink.tsx`). A guest on an extra link sees only its functions; the card itself is unchanged (`lib/inviteLinks.ts`).

**Closing band**: full-width emerald, the white logo between two gold hairlines, ivory heading, `gold-soft` small line, the inverted button.

## 5. Layout

- Content column max 1120px, centred, with 20px gutters on phones and 32px from 640px.
- Sections are separated by 72px on phones and 112px on desktop, with a gold hairline between most of them.
- Hero: centred copy at every width, the carousel directly under it, full width.
- Grids collapse by dropping columns, never by shrinking cards: features go 1, 2 then 3 across, how it works 1 then 3, reviews a sideways row on a phone then 2 and 3 across, pricing 1 then 2.
- The paper scrolls with the page (never `background-attachment: fixed`). The vine strips are absolutely positioned inside the page wrapper, one pair for the whole page, so they scroll with it. They are never fixed or sticky.

## 6. Depth

The page is almost flat. Depth comes from paper on paper (`paper` cards on `washi`), gold hairlines and very light brush shading, not shadows. Where there is a shadow it is warm brown, never grey.

- Level 0: `washi` canvas.
- Level 1: `paper` card with a gold hairline border. No shadow.
- Level 2: the phone frame, the only element with a shadow at rest, because it is the only object on the page. Step cards get a soft warm shadow on hover only.
- Focus: a 2px outline, never a glow.

**Brush shading.** Watercolour washes and one gold underline from the Lifafa motion kit (p5.brush, `public/landing/brush/`), as soft shading only (`components/landing/Brush.tsx`):

- Hero: a blush wash behind the headline (upper left, 28 percent), a small gold wash low on the right (30 percent), and a gold brush underline under "who is coming", wiped on left to right in about 500ms once it loads.
- Premium carousel: an emerald wash pooling under the phones (16 percent).
- How it works: a blush wash in the top right corner (15 percent). Features: a gold wash in the bottom left corner (15 percent).
- Comparison table: a blush wash under the Lifafa column (45 percent, from 768px). Closing band: a gold wash for texture (14 percent).
- Each wash is its token colour seen through the brush's alpha (a CSS mask), so it is never an image the page waits on and never its largest paint. No brush file is fetched until the page has loaded and the hero heading has painted in Fraunces; after that a wash's file loads when it is a screen away. Fetching them earlier cost about 300ms of mobile LCP.
- Never more than two washes on one screen at 360, 390 or 1440 wide. Every wash is `aria-hidden`, takes no taps, sits absolute inside its section behind the content, and is never fixed. Text over a wash still meets AA at the wash's strongest point.

## 7. Motion

Motion follows the lifafa-motion rules: low-end Android first.

- Animate transform and opacity only (and mask-position for the hero underline's wipe). Nothing animates layout, box-shadow, filter or clip-path.
- Brush washes fade and settle in once as they come into view (IntersectionObserver, `components/landing/BrushReveal.tsx`). With reduced motion they are simply there, in their final state.
- The carousel auto-advances every 5 seconds. It pauses on touch, hover, focus or drag and resumes after 8 seconds without interaction. It also pauses while it is off screen (IntersectionObserver) or the tab is hidden. With `prefers-reduced-motion: reduce` it never auto-advances and no video autoplays.
- The video guide auto-advances every 6 seconds below 1024px, with the same pauses and the same 8 second resume. From 1024px both cards are in view and it never moves.
- Only the centred slide plays its preview video (muted, inline, looped). Others show the poster. A video that fails falls back to the poster.
- Hover lifts are 2px transforms over 200ms, removed under reduced motion.

## 8. Do and Don't

**Do**
- Keep the page on `washi`, with `paper` for anything that holds content.
- Use one emerald pill per screen for the main action and an outline pill for the second.
- Read every price from `lib/pricing.ts`.
- Write plain, short English: "Create yours", "Share one link".
- Keep gold to hairlines, ornaments and patterns.
- Keep side patterns at 10 to 15 percent opacity, `aria-hidden` and `pointer-events: none`.
- Show the product: an invitation on a phone.

**Don't**
- Don't set text in `gold` on a light ground. Use `gold-ink`.
- Don't use more than one sindoor accent in a section.
- Don't add made-up testimonials, an average rating, a review count, fake counters, a Bestseller tag nobody earned or a registered trademark symbol. Reviews come only from /reviews or from reviews the owner received on WhatsApp, in person or on a call and adds in /admin/reviews (tagged "Shared on WhatsApp", "Shared in person" or "Shared on a call" unless "Show source on website" is off, dated by the day received, editable only to fix a typing slip; the admin's "Added by admin" label never shows on the website), each card with its own stars, and carry no Review or AggregateRating structured data. The two pages the ads land on show only reviews the owner pinned in /admin/reviews and has not hidden, never others: a slim ticker under /create's progress bar (stars, the words cut to about 70 characters, the name; moving at 40px a second, still under reduced motion, a tap opens /reviews) and one line in a live demo's bar (cut to about 60, the next fading in every 5 seconds). With none pinned there is no ticker and no line, and no gap where they would be.
- Don't use emojis or em dashes in copy.
- Don't add a third button style, gradients behind text or decorative glows.
- Don't fix or stick the vine strips or the paper to the viewport, and don't mirror the right strip: the light comes from the upper left on both sides.
- Don't promise anything the product does not do. Check the policy pages and the code first.

## 9. Responsive rules

| Width | Changes |
|---|---|
| < 640px | One column. Vine strips 40px, pushed 8px off screen and fainter. Hero centred. Carousel shows one phone with the next peeking; the video guide one card with the next peeking. Comparison shown as stacked cards. |
| 640 to 1023px | Vine strips 88px wide. Features 2 across. Pricing 2 across. Comparison is a table from 768px. |
| >= 1024px | Vine strips 120px wide. How it works 3 across, features 3 across. With three phones or fewer the carousel shows them all and moves a spotlight across them instead of scrolling; the lit one plays. The video guide's two cards sit side by side with every chapter shown. |
| >= 1440px | Same as desktop, more side margin. Content never wider than 1120px. |

- Touch targets are at least 44 by 44px, buttons 48px tall.
- No horizontal page scroll at 360px. Anything wider scrolls inside its own box.
- Images are WebP, sized for where they are shown. Video is fetched only for the slide near view.

## 10. Agent guide

When changing the landing page:

1. Read this file and the lifafa-motion skill first. A new host page goes inside PaperTheme; never wrap /i, /demo or /admin in it.
2. Use the tokens on `.lifafa-paper` and the shared class strings in `components/landing/styles.ts`. Never inline a hex.
3. Prices come from `lib/pricing.ts` through `formatPrice`. Templates come from `listedPremium()` in `templates/premium.ts`, which leaves out anything not yet listed.
4. Keep sections as server components. Only the carousel and anything that truly needs state is a client component.
5. The Meta Pixel runs on `/` and must never run on `/i`, `/demo`, `/checkin` or `/admin`. Do not embed those routes in the landing page; use recorded previews instead. Run `npm run check:pixel` after any change.
6. Before claiming a feature in copy, confirm it in the code or on the policy pages (`app/terms`, `app/refunds`).
7. Preview videos are recorded with `npm run previews:record` (see `scripts/record-previews.mjs`). Re-record when a premium template's opening changes.
8. Check 360, 390 and 1440 widths, reduced motion, and keyboard focus through the carousel before committing.
