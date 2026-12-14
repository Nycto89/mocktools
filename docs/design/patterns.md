# Applying the SOCTools design standards

[Design standards](../../DESIGN.md) · [Visual examples](index.html) · [CSS reference](tokens.css) · [Web behavior](../handoff/web-redesign.md) · [Holocron](../handoff/holocron.md)

**Atlas reference · 8d92a60.** The examples use synthetic records. “Atlas” describes the Web reference. “Proposed” describes a practice to verify in the target product. Implementation, policy approval and adoption are separate decisions. Use the [engineering handoff](../handoff/engineering.md) to plan the Web port.

## Decide what should travel

Start with the task. A person who moves from Web to Desktop should recognize a selection, understand a warning and know how to undo or finish an action. The host still owns its window behavior, menus, keyboard conventions and accessible controls.

| Product or surface | Proposed common behavior | Local design choice |
| --- | --- | --- |
| Atlas · Web | Search, keyboard order, action hierarchy, readable evidence and preserved scope | Login globe, workspace ocean, separate team window and five tool dialog widths |
| Waypoint · Desktop | Same words for shared objects, semantic colors and recognizable icon shapes | Native window and menu behavior, shortcuts, zoom and platform dialogs |
| Holocron · Documentation | Type hierarchy, working anchors, clear status and attention labels | Longer reading measure, document navigation, printable tables and natural page scrolling |
| Oryn · Assistant | Identify the action, target, scope and outcome. Make review and cancellation explicit. | Conversation layout, review surfaces and any approved execution boundary |
| Conduit, Wellspring and Aegis | If a person reviews a request, dataset or control, use the same distinctions between status, evidence and missing data. | Service contracts, machine output and enforcement remain with their owners. A service needs no UI merely to adopt this language. |

### Example of one decision on three surfaces

**Case Queue is no longer assigned.** In Atlas, remove the card and favorite, then explain any attempt to open the stale bookmark. On Desktop, invalidate the launcher entry and explain the same condition if a pinned shortcut remains. In the guide, explain how team assignments work and where a user can review access. Do not expose another person's assignments. Keep the enforcement decision with the applicable service.

## Choose the right container

| If the user needs to… | Start with | Test the choice |
| --- | --- | --- |
| Find and launch a familiar item | Searchable catalog with shortcuts | The same query finds a favorite and an ordinary item, and clearing it restores layout. |
| Complete a bounded operation | Named dialog with one primary action | Can the person finish, inspect output and close it without losing inputs or place? |
| Navigate between connected tasks or revisit a record | In-site page with a link | Back, refresh and an intentionally opened new tab return predictable results. |
| Compare many records | Slim table, persistent filters and an accessible row action | A person can identify a row, drill into details, return to the same filters and compare the next row. |
| Understand a trend | Labelled metric, chart, text summary and detail link | The period, units, comparison and exact values survive the transition to records. |
| Understand a policy or complete a longer procedure | Markdown help in a reading surface | Existing links, tables, formatting, reader permissions and focus survive a content update. |

## State and recovery contract

These are proposed acceptance examples. Adapt wording to the actual operation. Distinguish an empty set, a failed request and access loss before selecting a message.

| Situation | Example language | Required response |
| --- | --- | --- |
| No assignments | “No tools assigned yet.” | Explain onboarding and retain the personal profile and applicable team navigation. |
| No search matches | “No matching tools.” | Preserve the query. Offer **Clear search** for text or **Clear filters** for multiple criteria. Restore favorites and the grid, then focus search. |
| Loading | “Loading team activity…” | Keep scope and headings visible. Prevent an earlier response from overwriting a later selection. |
| Valid zero | “No runs in these seven days.” | Keep the selected period visible and offer a different period. A verified zero is meaningful. |
| Unavailable | “Activity could not be loaded.” | Keep existing filters and offer **Retry**. Never replace an unavailable reading with zero. |
| Partial or stale | “Last updated 14:20 UTC. Some events are delayed.” | State the affected time or scope. Do not present a partial result as a complete export. |
| Validation failed | “Choose at least one member.” | Identify the field, retain choices and place the message beside the problem. |
| Access changed | “This item is no longer available to your account.” | Stop the action, remove stale protected content and offer a safe destination. |
| Concurrent edit | “This team changed while you were editing.” | Offer **Review changes**. Reconcile the latest state before submitting again. |
| Save failed | “Favorites could not be saved.” | Restore the last confirmed state or clearly mark the change as unsaved. Offer a safe retry. |
| Completed | “Case Queue added to Favorites.” | Update the visible result and announce the change. Avoid repeated notices for a single action. |

### Interaction details

- **Keyboard.** Use a visible skip link, logical headings and native controls. On Tools, Ctrl or Command + K focuses search. Enter chooses the first matching item in the current preview. Suspend dashboard shortcuts while a dialog is open. After starring an item, focus its new star or fall back to search.
- **Dialog lifecycle.** Name the dialog, place initial focus deliberately, keep the tab sequence inside it, allow Escape where safe and return focus to the trigger or its logical successor. Separate the close control from submit. A response arriving after dismissal must not reopen the dialog.
- **Tables.** Use meaningful column headings, accessible sort state, readable timestamps and stable row identifiers. Keep selection separate from a privilege toggle or removal control. Label icon-only actions with a verb and the affected item. Surface selection counts before bulk changes.
- **Review actions.** Show who or what will change, affected grants, preserved history and any blocked condition. Use a specific action such as **Remove member**. Preserve an existing immediate action unless a change in behavior is explicitly agreed. A bulk edit and an individual toggle may need different confirmation steps.
- **User scope.** A membership, team role and site-wide privilege answer different questions. Name the scope on a profile or report. Show the actual reason an item is available. Sensitivity and classification are separate fields. Never infer permission from a badge.
- **Charts and exports.** Keep ranges, timezone, filter count and units together. Explain when team counts overlap. Use a solid current series and dashed comparison plus named labels. Carry filters into details and exports. Confirm all matching rows are covered and distinguish an unavailable export from an empty one.
- **Motion.** Preserve a fully understandable still state. A decorative animation cannot be the only sign of progress. Keep the entry point for pause and motion controls discoverable. Validate tab visibility, resize, theme switching, interrupted dialogs and reduced motion separately.

## Applying the CSS reference

The stylesheet is an optional example with no JavaScript or framework dependency. It defines custom properties on the element that carries `data-soctools`. Change the theme on that same element. Load approved fonts in the host. The file does not reset global styles, render a globe or enable motion.

```html
<link rel="stylesheet" href="tokens.css">
<section data-soctools data-theme="dark" class="example">
  <h2>Review access</h2>
  <p>Case Queue is available through Investigations.</p>
</section>
```

```css
.example {
  color: var(--st-ink);
  background: var(--st-canvas);
  font: var(--st-type-body);
  padding: var(--st-space-section);
}
.example h2 {
  font: var(--st-type-section);
  letter-spacing: var(--st-tracking-section);
}
.example p { color: var(--st-secondary); }
.example :focus-visible {
  outline: var(--st-ring);
  outline-offset: var(--st-ring-offset);
}
```

For a native client, map these roles to its equivalent theme resources. If a WebView is appropriate, test the host's font scaling, focus boundaries and shortcuts before adopting a component. Use the platform's reduced-motion and high-contrast settings where available. Avoid depending on translucency to communicate boundaries.

## Review a new screen

1. **Write the task.** Identify the person, intended result, available actions, exceptions and current workflow. Name the application owner. Mark what is observed, proposed or undecided.
2. **Choose a pattern.** Identify the closest existing screen. Reuse an existing semantic role before adding a new value. Document deviations in terms of a user need.
3. **Exercise real states.** Include the ordinary case, long text, empty and no-match cases, slow data, failed save, stale permissions and recovery. Check both themes and keyboard-only use. Confirm text and interactive boundaries stay distinguishable after blending.
4. **Check representative sizes.** In Atlas, compare 960 × 900, 960 × 980, 1440 × 900, 1920 × 1080 and 2560 × 1440. Check just before and after the 1260 and 1680 layout changes. Test magnification and scrolling separately. Use other products' supported window sizes for their own checks.
5. **Verify behavior and cost.** Compare first and repeat open, search recovery, dismissal and interaction while the surface is moving. Confirm permitted and denied outcomes and any downstream effects in the target. [The performance worksheet](../handoff/performance.md) separates local render timing from actual experience.
6. **Record the result.** Keep the reviewed revision, target environment, test evidence, exceptions, decision owner and rollback path with the approved work item. Publish only the reusable rationale and established behavior in the owning documentation.

### Suggested adoption record

| Field | What to capture |
| --- | --- |
| Surface and task | Product, affected reader and outcome |
| Shared choice | Design role, component or interaction and its source revision |
| Product exception | Specific variation, reason, alternatives and accessible fallback |
| Evidence | Themes, supported sizes, keyboard, motion, failure, recovery and timing checks |
| Decision | Proposed, trialled, adopted or superseded, plus owner, revision and review date |

## Maintaining the standard

Use [DESIGN.md](../../DESIGN.md) as the visual reference. Its frontmatter holds the Atlas primitives, and the CSS companion exposes them for experimentation. The existing app styles remain independent. Review changes together with the visual examples. Keep the [Web handoff](../handoff/web-redesign.md) in charge of behavior and the [Holocron record](../handoff/holocron.md) in charge of ecosystem decisions.

Keep a shared name stable when its meaning stays the same. For example, both themes use `--st-danger` for failure. If a new screen needs a distinct meaning, define the role and its accessible fallback in both themes. Check existing consumers before renaming or removing a role. When wording, interaction or appearance changes, record the affected products, the old and new behavior and the revision each product adopts. Keep a product-specific exception in that product’s own guide until a second use demonstrates a shared need.

**Proposed first adoption trial.** Reproduce the Case Queue access state in Waypoint with its own native navigation. Compare comprehension, keyboard behavior and both themes with Atlas. Record any exception. Promote the shared rule in Holocron after the owners review the evidence. Do not declare a migration complete because an illustration matches.

### Request for an implementation review

> Read the design standards, interaction guide and applicable product instructions. Identify the closest existing screen and the outcomes that must remain intact. List shared values, justified platform differences and the empty, denied and failed states. Verify the actual rendered result in both themes with a keyboard. Distinguish what you checked from what remains unproven. Keep Atlas-only motion and demo controls out of unrelated products.
