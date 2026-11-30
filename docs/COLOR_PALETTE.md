# Sharmila Cotton West — Theme "Cloud & Sage"

Chosen by the client on 30-11-2026 (preview: design/themes/theme-sage.png). Used on the website, staff panel,
Android app and bill PDF. Products: cotton mattresses (gadla), cushions, foam mattresses, cotton.

| Token | Name | Hex | Use |
|---|---|---|---|
| `--cloud` (`--cotton`, `--bg`) | Cloud | `#F4F7F5` | Page background |
| `--surface` | White | `#FFFFFF` | Cards, panels, bill paper |
| `--sage-100` (`--linen`) | Mist | `#E6EEEA` | Section bands, table headers, soft fills, active nav background |
| `--sage` (`--primary`, `--indigo`) | Sage | `#3F7D6B` | **Primary**: buttons, links, highlights, bill title bar |
| `--sage-600` | Sage dark | `#356B5C` | Hover/pressed primary |
| `--forest` (`--indigo-deep`) | Forest | `#1E3D34` | Footer, sidebar text on light, dark sections, headings accent |
| `--sand` (`--gold`) | Sand | `#D9A85B` | **Accent**: gradients with sage, totals highlight, badges |
| `--sand-100` | Sand light | `#F6EBD6` | Accent pill backgrounds |
| `--leaf` | Leaf | `#2F8F5B` | Success, "Paid", "E-way generated" |
| `--rose` | Rose | `#C0504D` | Errors, "Cancelled", "Unpaid" |
| `--ink` | Ink | `#0F1B17` | Body text |
| `--muted` | Muted | `#5E6F69` | Labels, captions |
| `--line` | Line | `#DDE6E1` | Borders, table rules |

Signature gradient: `linear-gradient(135deg, #3F7D6B, #D9A85B)` (highlight cards, logo tile, chart's current bar).
Contrast: white on Sage 4.8:1 (passes AA), Ink on Cloud 16.4:1. Sand is decorative only (not for text on white).

## Typography
- **Plus Jakarta Sans** (400–800) for headings and body; tight letter-spacing (-0.02em) on large headings.
- Gujarati: **Noto Sans Gujarati**; never add letter-spacing to Gujarati text.

## Flutter
```dart
static const cloud = Color(0xFFF4F7F5);
static const surface = Color(0xFFFFFFFF);
static const mist = Color(0xFFE6EEEA);
static const sage = Color(0xFF3F7D6B);
static const sageDark = Color(0xFF356B5C);
static const forest = Color(0xFF1E3D34);
static const sand = Color(0xFFD9A85B);
static const sandLight = Color(0xFFF6EBD6);
static const leaf = Color(0xFF2F8F5B);
static const rose = Color(0xFFC0504D);
static const ink = Color(0xFF0F1B17);
static const muted = Color(0xFF5E6F69);
static const line = Color(0xFFDDE6E1);
```
