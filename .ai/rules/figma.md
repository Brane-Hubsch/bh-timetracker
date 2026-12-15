---
paths:
  - 'resources/js/**'
  - 'resources/css/**'
---

# Figma

The [TimeReport Figma file](https://www.figma.com/design/KpKv5XyY4IdFjW63GlbyRi/TimeReport) mirrors the
live app. Follow these rules whenever you add or change anything in it. The first page in the file
("Läs mig") repeats them in Swedish; keep both in sync when a rule changes.

## Pages
Keep this order: Läs mig, Cover, `---`, Komponenter, Inloggning, Kalender, Rapportera tid, Rapporter,
Projekt, Kunder, Team, Taggar, Inställningar, Organisation, Kortkommandon, Mejl, `---`, Archive.
There is one page per feature area of the app. A new area gets its own page in this list and a line
in the Läs mig index. Pages use the background `#262624` and sections the fill `#30302E`. Never leave
temporary pages behind.

## Sections on a feature page
Stack the sections top to bottom with 240 px between them:

1. `Desktop · Mörkt`: every live view at 1440 × 900.
2. `Mobil · Mörkt`: every live view at 390 × 844.
3. `Ljust`: one desktop and one mobile view per page, to check the light theme.
4. `Komponenter` (optional): larger components that are only used on this page.
5. `Förslag`: ideas and designs that are not built yet.

Frames sit 120 px from the section edge, 160 px below the section title and 120 px apart.

## Screens
- Name frames `<Area> · <View>[ · <State>] — <Desktop|Mobil> · <Mörkt|Ljust>`, e.g.
  `Rapporter · Detaljerad — Mobil · Mörkt`.
- Build every screen from component instances: HeroUI library components plus our own components
  from the Komponenter page (e.g. `TimeReport / Kalender / Tidspost`, `TimeReport / Navigation /
  Sidomeny`, `TimeReport / Mobil / Tabbar`). Never paste screenshots or flattened captures of the
  app; use the running app only as a reference. Use demo data (Demo Studio, Alex Lind), not real
  customer data.
- Screens show what is live. When the implementation changes, update the screen in the same pull
  request.
- Keep the number of screens low: one per view, plus a state only when it explains behaviour that
  the default view cannot (an open dialog or menu, an empty state).
- Bind colours to the `02_Theme (HeroUI)` variables from the "TimeReport · HeroUI v3" library and
  switch themes by setting the frame's variable mode (Dark/Light). Do not recolour layers by hand.
- Text is Inter 400/500/600. Use realistic content, never placeholder text.
- Form fields use the local `TimeReport · App` variables `field/background` and `field/border`
  (the overrides in `resources/css/app.css`), not the library's field colours. Set that collection's
  mode on the frame too. The same collection has `segment/selected` for the selected segment of the
  mobile segmented control (a track with a raised pill, not the accent style used on desktop).
- Match the live page spacing: content on `max-w-7xl` pages starts 32 px from the top (the title
  is top-aligned with the header button), the calendar and list at 24 px and reports at 36 px. Table
  headers are 48 px high.
- Mobile screens use the mobile sizes, not the desktop ones. HeroUI is larger below 768 px (buttons
  sm/md/lg 36/40/44, text inputs 42 px with 16 px text), and the app has its own sizes on top
  (mobile header buttons 38, row actions 34, the add button 48, report form fields 48). Measure the
  live app at 390 px when in doubt. When a component needs different sizes on desktop and mobile,
  give it a `Layout=Desktop|Mobil` variant instead of overriding nested layers.

## Components
- The Komponenter page holds small, custom components that the HeroUI library does not provide,
  grouped in sections by area (Ikoner, Kalender och navigation, Mobil, Rapporter, ...). Name them
  `TimeReport / <Area> / <Name>`.
- Larger components that belong to a single feature live in that page's `Komponenter` section.
- Use HeroUI building blocks from the library instead of redrawing them.

## Documentation
- Document behaviour with native Figma annotations on the screen frame or the layer it concerns:
  a short title, a blank line, then the description. Use the Interaction, Development, Accessibility
  and Content categories.
- Put rules that apply to the whole page on the first desktop screen. Do not add loose text notes on
  the canvas.

## Changing a design
1. Draw the change in the page's `Förslag` section and get it approved.
2. Build it. Then move the finished screen into the Desktop/Mobil/Ljust sections, replacing the old
   one, and annotate it.
3. Move replaced or abandoned designs to Archive, in a section named after what they were (e.g.
   `Timer (skisser, timern är byggd)`). Do not link to archived frames from live pages.
4. Zoom out and check that sections and frames have clear spacing and nothing overlaps.
