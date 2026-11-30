/// Client-side mirror of `calculate()` in backend/src/bills.js, used for the live total
/// preview, the HSN summary on the PDF and unit tests. The server remains the source of
/// truth: every saved bill carries the server-computed amounts.
library;

/// JavaScript `Math.round` (rounds .5 towards +infinity).
double jsRound(double x) => (x + 0.5).floorToDouble();

/// Mirrors `r2` in backend/src/util.js: Math.round((n + EPSILON) * 100) / 100.
double r2(num n) => jsRound((n.toDouble() + 2.220446049250313e-16) * 100) / 100;

class TaxLine {
  final String description;
  final String hsn;
  final double qty;
  final double rate;
  final double gstRate;
  const TaxLine({required this.description, this.hsn = '', required this.qty, required this.rate, this.gstRate = 0});

  double get amount => r2(qty * rate);
}

class HsnRow {
  final String hsn;
  final double gstRate;
  double taxable = 0;
  double tax = 0;
  HsnRow(this.hsn, this.gstRate);

  double get halfTax => r2(tax / 2);
  double get otherHalfTax => r2(tax - halfTax);
}

class BillTotals {
  final List<TaxLine> lines;
  final double subtotal;
  final double discount;
  final double freight;
  final double taxableValue;
  final bool isIgst;
  final double cgst;
  final double sgst;
  final double igst;
  final double roundOff;
  final double total;
  final String? error;

  /// True when [cgst]/[sgst]/[igst] are typed amounts rather than the calculated ones.
  final bool taxManual;

  /// The calculated (automatic) amounts — the suggestion shown in the form and used by "Auto".
  final double autoCgst;
  final double autoSgst;
  final double autoIgst;

  const BillTotals({
    required this.lines,
    required this.subtotal,
    required this.discount,
    required this.freight,
    required this.taxableValue,
    required this.isIgst,
    required this.cgst,
    required this.sgst,
    required this.igst,
    required this.roundOff,
    required this.total,
    this.error,
    this.taxManual = false,
    this.autoCgst = 0,
    this.autoSgst = 0,
    this.autoIgst = 0,
  });

  double get tax => r2(cgst + sgst + igst);

  /// Effective GST rate in percent of the taxable value (0 when there is nothing taxable).
  double get effectiveRate => effectiveGstRate(tax, taxableValue);
}

/// Tax as a percentage of the taxable value, rounded to 2 decimals.
double effectiveGstRate(double tax, double taxable) => taxable > 0 ? r2(tax / taxable * 100) : 0;

/// Place-of-supply state code: ship-to state, else party state, else company state.
String placeOfSupply({String? shipStateCode, String? partyStateCode, String? companyStateCode}) {
  for (final c in [shipStateCode, partyStateCode, companyStateCode]) {
    final v = (c ?? '').trim();
    if (v.isNotEmpty) return v;
  }
  return '';
}

BillTotals calculateBill({
  required List<TaxLine> items,
  double discount = 0,
  double freight = 0,
  String? shipStateCode,
  String? partyStateCode,
  String companyStateCode = '24',
  bool taxManual = false,
  double cgst = 0,
  double sgst = 0,
  double igst = 0,
}) {
  final lines = items.where((l) => l.description.trim().isNotEmpty && l.qty > 0).toList();
  final subtotal = r2(lines.fold<double>(0, (s, l) => s + l.amount));
  final disc = r2(discount);
  final frt = r2(freight);
  String? error;
  if (disc > subtotal) error = 'Discount cannot exceed subtotal';
  final taxable = r2(subtotal - disc + frt);

  final pos = placeOfSupply(shipStateCode: shipStateCode, partyStateCode: partyStateCode, companyStateCode: companyStateCode);
  final autoIgstState = pos.isNotEmpty && companyStateCode.isNotEmpty && pos != companyStateCode;

  double tax = 0;
  for (final l in lines) {
    final share = subtotal != 0 ? l.amount / subtotal : 0;
    final lineTaxable = l.amount - disc * share + frt * share;
    tax += lineTaxable * l.gstRate / 100;
  }
  tax = r2(tax);
  final autoCgst = autoIgstState ? 0.0 : r2(tax / 2);
  final autoSgst = autoIgstState ? 0.0 : r2(tax - autoCgst);
  final autoIgst = autoIgstState ? tax : 0.0;

  // Manual override (server: `tax_manual`): the typed amounts replace the calculated ones and the
  // total and round-off are recomputed from them.
  var c = autoCgst, s = autoSgst, i = autoIgst;
  var isIgst = autoIgstState;
  if (taxManual) {
    if (cgst < 0 || sgst < 0 || igst < 0) error ??= 'Tax amounts cannot be negative';
    c = r2(cgst.clamp(0, double.infinity));
    s = r2(sgst.clamp(0, double.infinity));
    i = r2(igst.clamp(0, double.infinity));
    if (i > 0 && c == 0 && s == 0) isIgst = true;
  }
  final gross = r2(taxable + c + s + i);
  final total = jsRound(gross);
  return BillTotals(
    lines: lines,
    subtotal: subtotal,
    discount: disc,
    freight: frt,
    taxableValue: taxable,
    isIgst: isIgst,
    cgst: c,
    sgst: s,
    igst: i,
    roundOff: r2(total - gross),
    total: total,
    error: error,
    taxManual: taxManual,
    autoCgst: autoCgst,
    autoSgst: autoSgst,
    autoIgst: autoIgst,
  );
}

/// HSN-wise summary grouped by HSN + GST rate. Discount and freight are spread across lines in
/// proportion to line value, exactly like the server's tax calculation.
List<HsnRow> hsnSummary(List<TaxLine> items, {double discount = 0, double freight = 0}) {
  final lines = items.where((l) => l.qty > 0).toList();
  final subtotal = r2(lines.fold<double>(0, (s, l) => s + l.amount));
  final groups = <String, HsnRow>{};
  for (final l in lines) {
    final key = '${l.hsn}|${l.gstRate}';
    final row = groups.putIfAbsent(key, () => HsnRow(l.hsn, l.gstRate));
    final share = subtotal != 0 ? l.amount / subtotal : 0;
    final lineTaxable = l.amount - discount * share + freight * share;
    row.taxable += lineTaxable;
    row.tax += lineTaxable * l.gstRate / 100;
  }
  for (final r in groups.values) {
    r.taxable = r2(r.taxable);
    r.tax = r2(r.tax);
  }
  return groups.values.toList();
}

/// One row of the HSN tax summary on the bill, with the amounts per tax head.
class HsnTaxRow {
  final String hsn;
  final double gstRate;
  final double taxable;
  final double cgst;
  final double sgst;
  final double igst;
  const HsnTaxRow({required this.hsn, required this.gstRate, required this.taxable, this.cgst = 0, this.sgst = 0, this.igst = 0});

  double get tax => r2(cgst + sgst + igst);
}

/// Splits [total] over [weights] in proportion, rounded to paise. The rounding difference goes to
/// the largest share, so the shares always add up to [total] exactly and zero weights get exactly 0.
List<double> allocate(double total, List<double> weights) {
  if (weights.isEmpty) return const [];
  final sum = weights.fold<double>(0, (a, b) => a + b);
  var big = 0;
  for (var k = 1; k < weights.length; k++) {
    if (weights[k] > weights[big]) big = k;
  }
  final out = [for (final w in weights) sum > 0 ? r2(total * w / sum) : 0.0];
  final used = out.fold<double>(0, (a, b) => a + b);
  out[big] = r2(out[big] + total - used);
  return out;
}

/// HSN rows for the printed bill.
///
/// Automatic tax: per-HSN amounts from [hsnSummary] (rates > 0 only), CGST/SGST as halves or IGST.
/// Manual tax: the stored CGST/SGST/IGST totals are spread over the HSN groups in proportion to
/// their calculated tax (or, when nothing would be taxed, their taxable value), so every column
/// ties exactly to the stored bill totals.
List<HsnTaxRow> hsnTaxRows(
  List<TaxLine> items, {
  double discount = 0,
  double freight = 0,
  required bool isIgst,
  bool taxManual = false,
  double cgst = 0,
  double sgst = 0,
  double igst = 0,
}) {
  final groups = hsnSummary(items, discount: discount, freight: freight);
  if (!taxManual) {
    return [
      for (final g in groups.where((g) => g.gstRate > 0))
        HsnTaxRow(
          hsn: g.hsn,
          gstRate: g.gstRate,
          taxable: g.taxable,
          cgst: isIgst ? 0 : g.halfTax,
          sgst: isIgst ? 0 : g.otherHalfTax,
          igst: isIgst ? g.tax : 0,
        ),
    ];
  }
  if (groups.isEmpty) return const [];
  final byTax = groups.fold<double>(0, (a, g) => a + g.tax) > 0;
  final weights = [for (final g in groups) byTax ? g.tax : g.taxable];
  final c = allocate(cgst, weights), s = allocate(sgst, weights), i = allocate(igst, weights);
  return [
    for (var k = 0; k < groups.length; k++)
      if (weights[k] > 0 || c[k] != 0 || s[k] != 0 || i[k] != 0)
        HsnTaxRow(hsn: groups[k].hsn, gstRate: groups[k].gstRate, taxable: groups[k].taxable, cgst: c[k], sgst: s[k], igst: i[k]),
  ];
}
