---
name: "SOCTools Web · Atlas"
description: "Visual standards for desktop security operations, with a reusable foundation for Project Ascendancy."
colors:
  canvas: "#060d1b"
  ink: "#f6f5fa"
  secondary: "#afafc0"
  line: "#d8e1ff20"
  panel: "#101c2ed4"
  accent: "#99caff"
  focus: "#b0dafa"
  point: "#ff5265"
  favorite: "#ffcb9e"
  mint: "#88e9d6"
  icon-blue: "#69b6ff"
  tool-dialog: "#171a26"
  data-canvas: "#060d1b"
  data-ink: "#f4f7ff"
  data-secondary: "#aebfd7"
  data-line: "#b7dcff25"
  data-panel: "#0e1c30e8"
  data-accent: "#8ac7ff"
  data-dialog: "#142741"
  success: "#77e2c3"
  warning: "#ffbe92"
  danger: "#ff8c9a"
  series: "#68b8ff"
  comparison: "#a9b7d2"
  light-canvas: "#e9edf3"
  light-ink: "#0c2343"
  light-secondary: "#435b76"
  light-line: "#163d7029"
  light-panel: "#f5f8fcde"
  light-accent: "#0059aa"
  light-focus: "#005eb8"
  light-point: "#d72246"
  light-favorite: "#99491d"
  light-mint: "#007663"
  light-icon-blue: "#005fc1"
  light-tool-dialog: "#f1f4f9"
  light-data-canvas: "#e7edf5"
  light-data-ink: "#0e2646"
  light-data-secondary: "#47607d"
  light-data-line: "#2d517c2f"
  light-data-panel: "#f7fafeed"
  light-data-accent: "#0659ac"
  light-data-dialog: "#f6f8fc"
  light-success: "#007660"
  light-warning: "#944004"
  light-danger: "#b32141"
  light-series: "#005fbe"
  light-comparison: "#687e9e"
  primary-start: "#0868c9"
  primary-end: "#134fb7"
  primary: "#1965cc"
  primary-hover: "#0856b7"
  on-primary: "#ffffff"
typography:
  display:
    fontFamily: "Public, 'Segoe UI', sans-serif"
    fontSize: "clamp(65px, min(7vw, 11vh), clamp(120px, 6.25vw, 156px))"
    fontWeight: 600
    lineHeight: 1.01
    letterSpacing: "-0.065em"
  headline:
    fontFamily: "Public, 'Segoe UI', sans-serif"
    fontSize: "clamp(45px, 3.9vw, 70px)"
    fontWeight: 600
    lineHeight: 1.07
    letterSpacing: "-0.065em"
  report-heading:
    fontFamily: "Public, 'Segoe UI', sans-serif"
    fontSize: "clamp(44px, 4.25vw, 78px)"
    fontWeight: 600
    lineHeight: 1.15
    letterSpacing: "-0.066em"
  section:
    fontFamily: "Public, 'Segoe UI', sans-serif"
    fontSize: "21px"
    fontWeight: 600
    lineHeight: 1.25
    letterSpacing: "-0.04em"
  title:
    fontFamily: "Public, 'Segoe UI', sans-serif"
    fontSize: "clamp(16px, 1.18vw, 24px)"
    fontWeight: 600
    lineHeight: 1.15
    letterSpacing: "-0.032em"
  body:
    fontFamily: "Public, 'Segoe UI', sans-serif"
    fontSize: "15px"
    fontWeight: 400
    lineHeight: 1.45
    letterSpacing: "-0.012em"
  description:
    fontFamily: "Public, 'Segoe UI', sans-serif"
    fontSize: "clamp(13px, 0.94vw, 16px)"
    fontWeight: 400
    lineHeight: 1.36
    letterSpacing: "0em"
  data:
    fontFamily: "Public, 'Segoe UI', sans-serif"
    fontSize: "clamp(14px, 1.04vw, 19px)"
    fontWeight: 400
    lineHeight: 1.4
    letterSpacing: "-0.012em"
  action:
    fontFamily: "Public, 'Segoe UI', sans-serif"
    fontSize: "14px"
    fontWeight: 600
    lineHeight: 1.45
    letterSpacing: "-0.02em"
  label:
    fontFamily: "Consolas, 'Courier New', monospace"
    fontSize: "clamp(11px, 0.72vw, 14px)"
    fontWeight: 400
    letterSpacing: "0.04em"
rounded:
  icon: "11px"
  field: "12px"
  favorite: "15px"
  card: "16px"
  dialog: "20px"
  search: "22px"
  selection: "24px"
  action: "30px"
spacing:
  narrow: "4px"
  related: "8px"
  control: "10px"
  group: "12px"
  card: "16px"
  section: "20px"
  dialog-y: "24px"
  dialog-x: "28px"
  panel: "32px"
components:
  button-primary:
    backgroundColor: "{colors.primary}"
    textColor: "{colors.on-primary}"
    rounded: "{rounded.icon}"
    padding: "0 1.08em"
  button-primary-hover:
    backgroundColor: "{colors.primary-hover}"
  button-action:
    textColor: "{colors.on-primary}"
    rounded: "{rounded.action}"
    padding: "0 21px"
    height: "44px"
    typography: "{typography.action}"
  button-secondary:
    textColor: "{colors.ink}"
    rounded: "{rounded.action}"
    padding: "0 21px"
    height: "44px"
    typography: "{typography.action}"
  input-search:
    textColor: "{colors.ink}"
    rounded: "{rounded.search}"
    height: "44px"
    padding: "0 17px"
  navigation-item:
    rounded: "{rounded.selection}"
    padding: "10px clamp(14px, 1.3vw, 23px)"
  card-tool:
    backgroundColor: "{colors.panel}"
    textColor: "{colors.ink}"
    rounded: "{rounded.card}"
    typography: "{typography.title}"
  card-favorite:
    backgroundColor: "{colors.panel}"
    textColor: "{colors.ink}"
    rounded: "{rounded.favorite}"
    padding: "0 40px 0 15px"
  dialog-tool:
    backgroundColor: "{colors.tool-dialog}"
    textColor: "{colors.ink}"
    rounded: "{rounded.dialog}"
    padding: "24px 28px"
  chip:
    textColor: "{colors.data-accent}"
    rounded: "{rounded.dialog}"
    padding: "0 0.8em"
---

# SOCTools Web design standards

## Overview

**Security operations at a glance.** An analyst should be able to identify the current workspace, see what they can use and make the next decision before the background catches their attention. Login is the most expressive screen. The dashboard gives search and launch priority. In a report, the most prominent information is the answer to the reader's question.

**Default for new screens.** Use softly layered panels for tools and quieter, compact controls for reports. On a mixed screen, give the tool its own work area and put filters next to the table they affect. Keep the same type hierarchy, focus treatment and meaning of color throughout.

[Visual reference](docs/design/index.html) · [Interaction and adoption guide](docs/design/patterns.md) · [Theme values](docs/design/tokens.css) · [Workflow requirements](docs/handoff/web-redesign.md) · [Screen guide](docs/handoff/SOCTools-Web-Design-Guide.pdf)

**Atlas reference · 8d92a60.** The six examples and measured styles use this preview revision. The [engineering handoff](docs/handoff/engineering.md) describes how to transfer the design and verify behavior in the target application. Each product owner reviews shared practices before adopting them elsewhere.

| Reuse across products | Adapt to the host | Keep specific to Atlas |
| --- | --- | --- |
| Color meaning, type hierarchy, action labels, keyboard feedback, empty states, chart conventions | Native controls, font availability, window chrome, navigation, spacing and scrolling | Login globe, digital ocean, optional tool lift, dashboard paging, team and role workflows |

Use this file to design a screen. Use [patterns](docs/design/patterns.md) to decide what happens before, during and after each action. To compare both themes on the same screen, open `docs/design/index.html` in a browser from the clone. GitHub displays the HTML source.

## Colors

Dark is the default. Light uses a pale blue-gray canvas. A screen can change its brightness without changing the meaning of an action, warning or selection. The values below refer to the named colors in the frontmatter. In [the CSS reference](docs/design/tokens.css), the same semantic name resolves to the selected theme.

| Role | Dark | Light | Use |
| --- | --- | --- | --- |
| Canvas | `#060d1b` | `#e9edf3` | Page backdrop beneath the ambient lighting |
| Panel | `#101c2ed4` | `#f5f8fcde` | Translucent work surface. The last two digits encode opacity. |
| Ink | `#f6f5fa` | `#0c2343` | Headings, names, entered text and values |
| Secondary | `#afafc0` | `#435b76` | Supporting text, hints and descriptions |
| Accent | `#99caff` | `#0059aa` | Links and interactive emphasis |
| Focus | `#b0dafa` | `#005eb8` | Keyboard focus in the main workspace |
| Point | `#ff5265` | `#d72246` | The terminal point on a page title |
| Favorite | `#ffcb9e` | `#99491d` | Filled star for a saved item |
| Success | `#77e2c3` | `#007660` | Completed, healthy or valid |
| Warning | `#ffbe92` | `#944004` | Attention or review needed |
| Danger | `#ff8c9a` | `#b32141` | Failure or destructive consequence |

### Action and status

Use the solid primary blue for a compact report action. The main workspace uses a 116-degree blue gradient from `primary-start` to `primary-end` with `on-primary` text. Do not use pale accent blue as a button fill behind white lettering. Keep title punctuation independent of error state. A color change should also have a label, shape or position cue.

### Working with data

Use the `data-*` family together for high-information views. It has its own ink, secondary text, divider, panel, dialog and accent values. Use a solid `series` stroke for the selected period and a dashed `comparison` stroke for the previous period. Label both. State the units. Provide the values in text. Positive growth in error counts still needs attention.

The shell and data views currently declare several different colors with the same short variable names. Prefer semantic roles such as `--st-accent` and `--st-data-accent` when porting. The sample stylesheet deliberately scopes those aliases to `[data-soctools]`. Check contrast against the final composited surface, including the lightest part of a wave or glow.

### Contrast checks

For new work, target at least 4.5 to 1 for ordinary text and 3 to 1 for large headings, essential outlines and focus indicators. Check both themes and the actual background behind each state. A faint divider can group rows. A control that depends on its boundary for recognition needs a stronger edge.

| Reference pair | Dark | Light |
| --- | ---: | ---: |
| Secondary text on a workspace panel | 8.12 to 1 | 6.50 to 1 |
| Secondary text on a report panel | 9.28 to 1 | 6.15 to 1 |
| Success text on a report panel | 11.11 to 1 | 5.29 to 1 |
| White text on a solid primary button | 5.56 to 1 | 5.56 to 1 |

These ratios use the reference colors with translucent panels blended over their matching solid canvas. They exclude glows, images, hover effects and overlays. Check rendered screens separately with motion paused at the brightest point.

## Typography

Use Public Sans Regular and Semibold from the [bundled fonts](static/soctools_login/fonts). Atlas registers them as `Public`. The portable CSS uses the family name `Public Sans`. If the host cannot load it, preserve hierarchy and line fit with its native UI typeface. Reserve Consolas or a monospace fallback for shortcuts, identifiers, category metadata and values that need alignment.

| Role | Observed at 1440 × 900 | Usage |
| --- | --- | --- |
| Display | 99 px, 600, 1.01 line height | Two-line login greeting. Keep it away from work surfaces. |
| Headline | 56.16 px, 600, 1.07 | Tools title. At large desktop sizes the upper limit increases to 88 px. |
| Report heading | 61.2 px, 600, 1.15 | Page subject next to time range, scope or actions |
| Section | 21 px, 600, 1.25 | Dialog and group titles. Report headings within a panel scale with the viewport. |
| Card title | About 17 px, 600, 1.15 | Recognizable item name before supporting details |
| Body | 15 px, 400, 1.45 | General reading and controls |
| Description | About 13.5 px, 400, 1.36 | Up to two lines in the current tool grid |
| Label | 11 px, 400, 0.04em tracking | Short metadata. Give consequential instructions full body size. |

Use one clear page heading. **Tools.** and **Analytics.** work because the noun identifies the destination. Keep **My teams** where ownership distinguishes membership from administration. Preserve **Effective access** and **API Usage Log** where dropping a word would change meaning. The red terminal point belongs to the visual heading. Omit it in navigation, button names, links and document titles.

## Layout

Start from the user's task. A catalog needs stable positions for finding and launching items. A report needs room to compare values. A guide needs a comfortable reading measure and working anchors. Avoid imposing the dashboard's scrolling behavior on the rest of the product.

### Atlas desktop reference

| Viewport width | Tool columns | Favorite slots per page | What to check |
| --- | ---: | ---: | --- |
| 960–1260 px | 3 | 4 | Search and category remain usable without a second row of global actions. |
| 1261–1679 px | 4 | 5 | Long names, two-line descriptions and keyboard focus fit the card. |
| 1680–2560 px | 5 | 6 | The grid grows in width while keeping the ocean visible. |

At typical widths the centered workspace uses 88.5% of the viewport and grows to a maximum of 2120 px. Narrow desktop views use wider proportions. The shell and report header can differ slightly at 960 px. The dashboard grid gap uses `clamp(12px, 1.1vw, 22px)`. Related controls use 8–12 px gaps. Use 16–20 px to separate groups, then 24–32 px inside dialogs.

Fit rows to available height after header, search, favorites and pagination. [The layout logic](static/preview/tools.js) reserves the larger of 85 px or 12% of viewport height below the grid and limits rows to one through five. The visible count also depends on permissions and filtering. Keep one spacious setting and independent favorite and tool paging. Never turn a no-match result into a persistent single-column grid.

### Reading and reporting

Keep section navigation below the global header. Place the date range beside the heading and keep it visible while comparing a metric with its history. Align numbers by unit. Give long tables and help content their own natural scrolling path. When text is enlarged, preserve access to every action even if that requires extra space or scrolling.

## Elevation & Depth

The canvas is the lowest layer. On Login, the light and stars extend behind the globe across the page. On the workspace, the ocean stays near the bottom and accepts no input. A translucent panel gently separates work from this background. Menus and dialogs use opaque surfaces so reading does not depend on the imagery beneath.

| Layer | Treatment | Avoid |
| --- | --- | --- |
| Workspace | Themed canvas with broad, subdued light | Visible rectangular edges around the globe |
| Card | Fine outline, subtle wash and low shadow. Hover moves a card up 2 px in Atlas. | Stacking panels to separate every label or value |
| Report | Slightly denser panel with a fine divider and quiet row hover | Casting a shadow on every table row |
| Dialog | Opaque surface, dim backdrop and clear keyboard focus | A second full-strength animation or unrelated popup |

Retain outlines and legibility when blur is unavailable. If motion is disabled, use stable changes in border, fill, icon or text to communicate the same state.

## Shapes

Use rounded corners to distinguish an object from the control operating on it. The Atlas family uses 11 px for tool icon wells and compact actions, 12 px for fields, 15 px for favorite tiles, 16 px for tool cards and 20 px for standard dialogs. A search field uses a 22 px radius. Keep capsules for short actions, selection groups and navigation.

Preserve the [product artwork](static/ascendancy) and its proportions. Use the [existing symbol shapes](templates/_symbols.html) for actions. Typical line icons are 18 px with rounded caps and a 1.7 unit stroke. Keep common tool symbols inside a 34 px tinted well at normal desktop size. Favorites use a smaller 32 px well. Theme the icon through its semantic color. A filled star means saved. A logo stays independent of user status.

## Components

### Buttons, fields and navigation

- Use a single prominent action for the immediate task. A shell action is at least 44 px tall with 21 px horizontal padding. Login has a larger 55 px minimum. A compact report action uses the solid blue and a shorter radius. Keep its footprint stable while busy.
- Use a quiet secondary action for cancellation. Name the effect of a destructive action, identify the target and describe what will change. Reversible, immediate actions still need visible feedback.
- Keep labels available as users type. Preserve entered text when validation fails. The workspace search field is at least 44 px high. Border emphasis follows focus within it. Other focused controls use a 2 px outline with a 4 px offset in the shell or 3 px in reports. Give tight control groups room for the ring.
- Use the top switcher for destinations. Use an underline for a section of administration and a filled segment for a selected period. Retain the current page and pressed states in accessible markup. A preview role switch is never a production navigation pattern.

### Cards, favorites and dialogs

Use the same catalog card for a tool and an app. The launch control is a button for a tool and a link for an app. The favorite button is a separate focus target. A favorite displays the name and icon. It leaves the regular grid, remains searchable and returns to that grid when unstarred.

| Tool size | Width cap | Example selection criterion |
| --- | --- | --- |
| S | `min(430px, 85vw)` | One value or compact conversion |
| M | `min(610px, 86vw)` | A short form with a small result |
| L | `min(830px, 88vw)` | Structured input and readable output |
| XL | `min(1120px, 91vw)` | Parallel panes or a broad result table |
| XXL | `min(1500px, 95vw)` | Largest single bounded workspace |

Retain the registered size. The examples guide new work. An app has a navigable page when its task, state or permissions need more than a single dialog. Keep the ordinary link behavior within the site. Give a tool dialog a visible title, labelled close action, reachable result and predictable focus return.

### Tables, charts and feedback

Show the current scope near the result, including period and timezone. Preserve filters when opening an event. Show sensitivity and classification together with distinct labels. Keep an unknown value visible. Do not imply a successful or empty report when the data could not be loaded. [Interaction patterns](docs/design/patterns.md) define the states, recovery and verification examples.

### Motion

Target 30 FPS for decorative motion. Keep typing, focus, menu and dialog responses independent of that budget. Use the [shared frame clock](static/dashboard/motion.js) for Canvas artwork. The worker, WebGL2 and larger Binary characters are [comparison options](docs/handoff/performance.md#compare-renderers) in the local profiler only.

Use 160 ms for color changes and 200 ms for small position changes. The ordinary Atlas entry animation lasts 270 ms. The optional 560 ms ocean lift is exclusive to tool dialogs when the ocean is animated and the user has enabled it. Its starting point can vary. Its final location and focus behavior must be predictable.

The Login globe starts moving on load and refresh. Pause, reset, wireframe and rotation belong to Login. Workspace motion is separate. Binary is the default pattern. Matrix, Travelers, Sci-Fi and Particles are alternatives. Still keeps the selected pattern visible. Hide ocean removes it. Turning the lift off leaves the wave setting intact. If the browser cannot provide a lift origin, show the normal dialog. The workspace follows reduced motion in its automatic state. The globe's restart behavior is a specific Atlas decision for separate accessibility review.

## Do's and Don'ts

- **Do** reuse the established product mark, short headings, visible scope, labelled actions and legible values.
- **Do** compare the same state in dark and light, using a keyboard and a long realistic example.
- **Do** document why a native control, report or reading surface needs a different layout.
- **Don't** add dashboard motion behind dense text when it competes with the work.
- **Don't** rely on color, hover, animation or the visibility of a control to communicate a consequential decision.
- **Don't** copy the sample role switch, example data or framework assumptions into another product.
