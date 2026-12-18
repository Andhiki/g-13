# Design system

The web app's visual language. Read this before changing UI in `apps/web`.

## Where it lives

- **Tokens:** `apps/web/src/design-tokens.css` defines every colour, radius, shadow and type
  size as a Tailwind theme value. Use the token classes (`bg-bg-weak-50`, `text-text-sub-600`,
  `ring-stroke-soft-200`); never a raw hex or a palette colour such as `bg-blue-500`.
- **Components:** `apps/web/src/ui/` holds the shared controls (`Button`, `Badge`, `Select`,
  `Typography`, `Modal`, form inputs, toasts), built on ui-sdk primitives. Dashboard building
  blocks (inspector, table rows, filter bar, form modal, relation fields) are in
  `apps/web/src/routes/dashboard/_authenticated/-components/`.
- **Rules:** `oxlint.config.ts` with `apps/web/scripts/design-system-lint.mjs` enforces them. A
  component owns its spacing, colour and type: pass a variant, not a class that restyles it. Use
  the shared controls instead of raw `<button>`, `<label>` or `<input>`.
- **Behavior comes from ui-sdk.** When a ui-sdk primitive covers a behavior (opening and closing,
  enter and exit animation, keyboard, focus, ARIA state), build on it and style its documented
  hooks, such as `data-starting-style`, `data-ending-style` and `--accordion-panel-height`.
  Hand-rolled CSS transitions or state on top of a primitive drift out of sync with it.

## Loading states

Never show "Loading…" text as the loading state. Pick one of the shared pieces in `apps/web/src/ui/`:

- **`Skeleton`** when the content's shape is known, such as a list, a card or a syllabus. Lay
  out bars the size of the real content so nothing jumps when it arrives.
- **`Loading`** (the animated mascot) for a whole page, drawer or dialog body whose shape is
  unknown.
- **`SmallLoading`** (a spinner) inline, such as in a popover or beside a control. A button that
  is working takes `isLoading` and keeps its label.

The words still belong to screen readers: put them in `role="status"` with an `aria-label`, a
`label` prop or an `sr-only` element. `design-system/no-loading-text` rejects visible loading copy.

## Enums get a badge

Admins scan for kinds of things. Every enum value shown in the UI, such as a placement's section,
a document category like "Wajib", a group kind or a prerequisite timing, renders as a badge with
its own colour, never as plain text. Statuses derived from data, such as "Text only" or
"Not linked", follow the same rule.

- Each enum has one appearance map, `Record<Value, { label, tone }>`, kept next to the
  feature that uses it (for curricula,
  `apps/web/src/curriculum/category-appearance.ts` and
  `routes/dashboard/_authenticated/curriculum/-client/curriculum-enums.ts`). Render a value
  with `EnumBadge`; do not restyle it per screen.
- A select over an enum shows the badge in its items and in its closed value (`Select.Value`
  with a render function), so the choice looks the same before and after picking.
- When every link in a relation field shares one enum value (the Prerequisites field holds only
  `before` edges), tint its chips with that value's colour (`RelationField`'s `chipStyle`).
- Keep labels as the source prints them (Indonesian document terms stay Indonesian); the colour
  carries the meaning without decorative icons.

### Tones

A tone means the same thing in every enum, so a colour learned in one place reads the same
everywhere. Tones are `Badge` variants.

| Tone                 | Meaning                    | Examples                                        |
| -------------------- | -------------------------- | ----------------------------------------------- |
| `information` (blue) | Required                   | Core section, Wajib, Wajib terjadwal            |
| `feature` (purple)   | Interest or specialization | Interest section, Wajib minat, interest group   |
| `stable` (teal)      | Open choice                | Elective section, Pilihan bebas, elective group |
| `away` (yellow)      | Activity outside courses   | Aktivitas di luar program studi, activity group |
| `verified` (sky)     | Taken before               | Prerequisite timing `before`                    |
| `highlighted` (pink) | Taken together             | Prerequisite timing `concurrent`                |
| `light` (gray)       | Placeholder or none        | Slot pilihan, group kind `none` or `other`      |
| `warning` (orange)   | Needs a moderator          | Text only, Not linked                           |
| `success` / `error`  | Outcome of an action       | Saved, a rejected save                          |

Add a new meaning to this table before giving it a colour.
