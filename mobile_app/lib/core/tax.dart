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
  });

  double get tax => r2(cgst + sgst + igst);
}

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
}) {
  final lines = items.where((l) => l.description.trim().isNotEmpty && l.qty > 0).toList();
  final subtotal = r2(lines.fold<double>(0, (s, l) => s + l.amount));
  final disc = r2(discount);
  final frt = r2(freight);
  String? error;
  if (disc > subtotal) error = 'Discount cannot exceed subtotal';
  final taxable = r2(subtotal - disc + frt);

  final pos = placeOfSupply(shipStateCode: shipStateCode, partyStateCode: partyStateCode, companyStateCode: companyStateCode);
  final isIgst = pos.isNotEmpty && companyStateCode.isNotEmpty && pos != companyStateCode;

  double tax = 0;
  for (final l in lines) {
    final share = subtotal != 0 ? l.amount / subtotal : 0;
    final lineTaxable = l.amount - disc * share + frt * share;
    tax += lineTaxable * l.gstRate / 100;
  }
  tax = r2(tax);
  final cgst = isIgst ? 0.0 : r2(tax / 2);
  final sgst = isIgst ? 0.0 : r2(tax - cgst);
  final igst = isIgst ? tax : 0.0;
  final gross = r2(taxable + cgst + sgst + igst);
  final total = jsRound(gross);
  return BillTotals(
    lines: lines,
    subtotal: subtotal,
    discount: disc,
    freight: frt,
    taxableValue: taxable,
    isIgst: isIgst,
    cgst: cgst,
    sgst: sgst,
    igst: igst,
    roundOff: r2(total - gross),
    total: total,
    error: error,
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
