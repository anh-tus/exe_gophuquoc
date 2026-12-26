# GOPU - Design direction

Applies to the public website. The operations portal uses the same colours through its Ant Design theme (`frontend/operations-portal/src/main.tsx`).

## Idea

The island is the interface. A map of Phu Quoc shows how many services each area has, and choosing an area filters the services. It appears on the home page and in the catalog. Everything around it stays quiet: white pages, ruled lists, few boxes.

## Colour

Taken from the logo. Defined once in `app/globals.css`.

| Token | Value | Use |
| --- | --- | --- |
| `ink` | `#0A2A43` | Text, strong rules, selected choices |
| `deep` | `#0B5CB8` | Primary action and links |
| `sea` | `#A9DDE4` | Home hero and map water |
| `lagoon` | `#D8F2F1` | Quiet panels, photo placeholders |
| `sun` | `#FFB21A` | Selected place on the map, ticket stub, step numbers |
| `sand` | `#FFF1CF` | Notices, including the sample data label |
| `leaf` | `#24683A` | Completed progress |
| `alert` | `#B3261E` | Errors and cancelling |

One light theme only: the supplied logo has a white background. Keep `public/brand/gopu-logo.png` unchanged; the header shows a cropped view of it and `app/icon.png` is a resized crop.

## Type

- **Phudu** (`heading`): page and section headings only. It draws on Vietnamese hand-painted signs, and its lowercase looks like capitals, so never use it for running text.
- **Be Vietnam Pro**: everything else.
- Both are self-hosted by `next/font` with Vietnamese glyphs.

## Layout and interaction

- Phones use a fixed bottom bar with the four main places; larger screens use the header.
- Services are ruled lists with a photo, name, area and price. Avoid grids of identical cards.
- Dialogs are bottom sheets on phones and centred panels on larger screens. The total and the main action stay visible.
- Dates and times are tappable choices, not dropdowns.
- Touch targets are at least 44px (map labels 40px), focus is visible, and reduced motion is respected.
- Motion only answers an action.

## Content

- Never present unverified data as real: no invented ratings, partner counts, availability claims or contact details. Label sample data.
- Show the source and time of forecasts. Give numbers, never a judgement such as "safe to swim".
- When a service has only the generic beach picture, show its category icon instead (`components/ui/Thumb.tsx`).
- The map outline is hand-simplified and must stay labelled as illustrative.
- All interface strings live in `lib/i18n.ts`, in Vietnamese and English.
