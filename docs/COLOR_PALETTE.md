# Sharmila Cotton West — Colour Palette & Type

Inspired by raw cotton (kapas), indigo-dyed fabric, sun-dried fields and the printed covers seen on the
company's bales. One palette is used across the website, the Android app and the bill PDF.

| Token            | Name           | Hex       | Use                                                     |
|------------------|----------------|-----------|---------------------------------------------------------|
| `--cotton`       | Cotton White   | `#FBF8F2` | Page background, cards on dark, bill paper              |
| `--linen`        | Linen          | `#F1EAD9` | Section bands, table header fill, input background      |
| `--indigo`       | Loom Indigo    | `#1F3A5F` | **Primary** — headers, buttons, bill title bar          |
| `--indigo-deep`  | Night Indigo   | `#13243D` | Footer, dark mode surface, hover on primary             |
| `--gold`         | Kapas Gold     | `#C8963E` | **Accent** — highlights, totals, active states, icons   |
| `--leaf`         | Boll Leaf      | `#4F7A4A` | Success, "E-way generated", "Paid" badges               |
| `--seed`         | Cotton Seed    | `#6B4E3D` | Secondary text accents, dividers on linen               |
| `--rose`         | Print Rose     | `#B5485F` | Errors, "Cancelled", "Unpaid" badges                    |
| `--ink`          | Ink            | `#1B1F27` | Body text                                               |
| `--muted`        | Muted          | `#6B7280` | Labels, captions                                        |
| `--line`         | Line           | `#E3DCCB` | Borders, table rules                                    |

Dark mode: background `#0F1A2B`, surface `#16243A`, text `#F3EFE6`, primary becomes `#7FA3D1`, gold stays `#D9A957`.

Contrast: Indigo on Cotton = 10.8:1, Ink on Cotton = 15.6:1, white on Indigo = 11.5:1 (all pass WCAG AA).
Use Gold for fills/large text only — gold text on cotton is decorative, not for body copy.

## Typography
- Headings: **Playfair Display** (600/700) — heritage, premium textile feel
- Body / UI / numbers: **Inter** (400/500/600, tabular numbers on bills)
- Gujarati (optional, later): **Noto Sans Gujarati**

## Flutter
```dart
static const cotton = Color(0xFFFBF8F2);
static const linen  = Color(0xFFF1EAD9);
static const indigo = Color(0xFF1F3A5F);
static const indigoDeep = Color(0xFF13243D);
static const gold   = Color(0xFFC8963E);
static const leaf   = Color(0xFF4F7A4A);
static const seed   = Color(0xFF6B4E3D);
static const rose   = Color(0xFFB5485F);
static const ink    = Color(0xFF1B1F27);
static const muted  = Color(0xFF6B7280);
static const line   = Color(0xFFE3DCCB);
```
