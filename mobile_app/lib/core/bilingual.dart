/// Gujarati + English helpers: whitespace normalisation, one-line bilingual labels and
/// script-agnostic search.
library;

final _ws = RegExp(r'\s+');
final _gujarati = RegExp(r'[઀-૿]');

/// Trims and collapses runs of whitespace to a single space.
String clean(String? s) => (s ?? '').replaceAll(_ws, ' ').trim();

/// Like [clean] but keeps line breaks (for addresses); collapses spaces within each line.
String cleanMultiline(String? s) => (s ?? '')
    .split('\n')
    .map(clean)
    .where((l) => l.isNotEmpty)
    .join('\n');

bool hasGujarati(String? s) => _gujarati.hasMatch(s ?? '');

/// One-line label, Gujarati first: "રમેશભાઈ પટેલ · Rameshbhai Patel".
/// Falls back to whichever name exists; avoids repeating identical names.
String bilingualLabel(String? gu, String? en, {String separator = ' · '}) {
  final g = clean(gu);
  final e = clean(en);
  if (g.isEmpty) return e;
  if (e.isEmpty || g.toLowerCase() == e.toLowerCase()) return g;
  return '$g$separator$e';
}

/// Lower-case, whitespace-normalised form used for matching.
String normaliseForSearch(String? s) => clean(s).toLowerCase();

/// True when every word of [query] appears in at least one of [fields] (either script).
bool matchesQuery(String query, Iterable<String?> fields) {
  final q = normaliseForSearch(query);
  if (q.isEmpty) return true;
  final hay = fields.map(normaliseForSearch).where((f) => f.isNotEmpty).join(' | ');
  return q.split(' ').every(hay.contains);
}

/// Bill language from settings: both | gu | en (default both).
enum BillLanguage { both, gu, en }

BillLanguage billLanguageOf(String? v) => switch ((v ?? '').trim()) {
      'gu' => BillLanguage.gu,
      'en' => BillLanguage.en,
      _ => BillLanguage.both,
    };

/// Primary + secondary text for a bill field according to [lang]. Secondary is null when it
/// should not be shown (single language, or identical/missing).
({String primary, String? secondary}) billText(BillLanguage lang, String? gu, String? en) {
  final g = clean(gu);
  final e = clean(en);
  switch (lang) {
    case BillLanguage.en:
      return (primary: e.isNotEmpty ? e : g, secondary: null);
    case BillLanguage.gu:
      return (primary: g.isNotEmpty ? g : e, secondary: null);
    case BillLanguage.both:
      if (g.isEmpty) return (primary: e, secondary: null);
      if (e.isEmpty || e.toLowerCase() == g.toLowerCase()) return (primary: g, secondary: null);
      return (primary: g, secondary: e);
  }
}
