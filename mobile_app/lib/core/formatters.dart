import 'package:intl/intl.dart';

/// Money and date formatting. Money uses Indian digit grouping (1,55,555.00); dates are DD-MM-YYYY.
class Fmt {
  Fmt._();

  static final _money = NumberFormat.currency(locale: 'en_IN', symbol: '₹', decimalDigits: 2);
  static final _moneyShort = NumberFormat.currency(locale: 'en_IN', symbol: '₹', decimalDigits: 0);
  static final _plain = NumberFormat('#,##,##0.00', 'en_IN');
  static final _qty = NumberFormat('#,##,##0.###', 'en_IN');
  static final _ddmmyyyy = DateFormat('dd-MM-yyyy');
  static final _iso = DateFormat('yyyy-MM-dd');

  /// ₹1,55,555.00
  static String money(num? v) => _money.format(v ?? 0);

  /// ₹1,55,555 (no paise) — for dashboards.
  static String moneyShort(num? v) => _moneyShort.format(v ?? 0);

  /// 1,55,555.00 (no symbol) — for tables.
  static String amount(num? v) => _plain.format(v ?? 0);

  /// Signed amount, e.g. +0.12 / -0.40.
  static String signed(num? v) {
    final n = (v ?? 0).toDouble();
    return '${n >= 0 ? '+' : '-'}${_plain.format(n.abs())}';
  }

  /// Quantity with up to 3 decimals: 1,000.5
  static String qty(num? v) => _qty.format(v ?? 0);

  /// Fixed 2-decimal quantity: 1,000.50
  static String qty2(num? v) => _plain.format(v ?? 0);

  /// Compact Indian notation for chart axes: 1.2L, 3.4Cr, 45K.
  static String compact(num v) {
    final a = v.abs();
    if (a >= 1e7) return '${_trim(v / 1e7)}Cr';
    if (a >= 1e5) return '${_trim(v / 1e5)}L';
    if (a >= 1e3) return '${_trim(v / 1e3)}K';
    return v.toStringAsFixed(0);
  }

  static String _trim(num v) {
    final s = v.toStringAsFixed(1);
    return s.endsWith('.0') ? s.substring(0, s.length - 2) : s;
  }

  /// Rate without trailing zeros: 5 → "5", 2.5 → "2.5".
  static String rate(num? v) {
    final n = (v ?? 0).toDouble();
    if (n == n.roundToDouble()) return n.toStringAsFixed(0);
    return n.toString();
  }

  /// API date (YYYY-MM-DD or a datetime string) → DD-MM-YYYY.
  static String date(String? iso) {
    if (iso == null || iso.isEmpty) return '';
    final d = DateTime.tryParse(iso.length >= 10 ? iso.substring(0, 10) : iso);
    return d == null ? iso : _ddmmyyyy.format(d);
  }

  static String dateOf(DateTime d) => _ddmmyyyy.format(d);

  /// DateTime → YYYY-MM-DD for the API.
  static String isoDate(DateTime d) => _iso.format(d);

  static DateTime? parseIso(String? iso) =>
      (iso == null || iso.isEmpty) ? null : DateTime.tryParse(iso.length >= 10 ? iso.substring(0, 10) : iso);

  /// "2026-11" → "Nov 26"
  static String monthLabel(String ym) {
    final d = DateTime.tryParse('$ym-01');
    return d == null ? ym : DateFormat('MMM yy').format(d);
  }

  /// "123456789012" → "1234 5678 9012"
  static String ewb(String? no) {
    if (no == null || no.isEmpty) return '';
    final s = no.replaceAll(RegExp(r'\s'), '');
    if (s.length != 12) return no;
    return '${s.substring(0, 4)} ${s.substring(4, 8)} ${s.substring(8)}';
  }

  static String titleCase(String? s) {
    if (s == null || s.isEmpty) return '';
    return s[0].toUpperCase() + s.substring(1);
  }
}

/// Parses user input numbers leniently ("1,000.50" → 1000.5).
double parseNum(String? s) => double.tryParse((s ?? '').replaceAll(',', '').trim()) ?? 0;
