import 'dart:typed_data';

import 'package:flutter/services.dart' show rootBundle;
import 'package:pdf/pdf.dart';
import 'package:pdf/widgets.dart' as pw;

import '../core/bilingual.dart';
import '../core/formatters.dart';
import '../core/gst_states.dart';
import '../core/number_to_words.dart';
import '../core/tax.dart';
import '../models/models.dart';
import 'text_raster.dart';

/// Fonts embedded in the bill PDF. Bundled TTFs (assets/fonts) so the PDF works offline
/// and renders the ₹ sign.
class BillPdfFonts {
  final pw.Font regular;
  final pw.Font medium;
  final pw.Font semiBold;
  final pw.Font bold;
  final pw.Font italic;
  final pw.Font heading;

  /// Meldi Maa logo printed above the company name (null = no logo).
  final pw.ImageProvider? logo;

  BillPdfFonts({
    this.logo,
    required this.regular,
    required this.medium,
    required this.semiBold,
    required this.bold,
    required this.italic,
    required this.heading,
  });

  static const files = {
    'regular': 'PlusJakartaSans-Regular.ttf',
    'medium': 'PlusJakartaSans-Medium.ttf',
    'semiBold': 'PlusJakartaSans-SemiBold.ttf',
    'bold': 'PlusJakartaSans-Bold.ttf',
    'italic': 'PlusJakartaSans-Italic.ttf',
    'heading': 'PlusJakartaSans-ExtraBold.ttf',
  };

  static const logoAsset = 'assets/branding/meldi_ma_logo_pdf.png';

  /// Builds the font set from raw bytes keyed like [files], plus the optional logo PNG.
  factory BillPdfFonts.fromBytes(Map<String, ByteData> b, {Uint8List? logo}) => BillPdfFonts(
        logo: logo == null ? null : pw.MemoryImage(logo),
        regular: pw.Font.ttf(b['regular']!),
        medium: pw.Font.ttf(b['medium']!),
        semiBold: pw.Font.ttf(b['semiBold']!),
        bold: pw.Font.ttf(b['bold']!),
        italic: pw.Font.ttf(b['italic']!),
        heading: pw.Font.ttf(b['heading']!),
      );

  static BillPdfFonts? _cache;

  static Future<BillPdfFonts> fromAssets() async {
    if (_cache != null) return _cache!;
    final bytes = <String, ByteData>{};
    for (final e in files.entries) {
      bytes[e.key] = await rootBundle.load('assets/fonts/${e.value}');
    }
    final logo = await rootBundle.load(logoAsset);
    return _cache = BillPdfFonts.fromBytes(bytes, logo: logo.buffer.asUint8List(logo.offsetInBytes, logo.lengthInBytes));
  }
}


/// "9726466743" → "+91 97264 66743"; anything else is returned unchanged.
String formatPhone(String? phone) {
  final raw = (phone ?? '').trim();
  final digits = raw.replaceAll(RegExp(r'\D'), '');
  final ten = digits.length == 12 && digits.startsWith('91')
      ? digits.substring(2)
      : (digits.length == 11 && digits.startsWith('0') ? digits.substring(1) : digits);
  if (ten.length == 10) return '+91 ${ten.substring(0, 5)} ${ten.substring(5)}';
  return raw;
}

bool _isPlaceholder(String s) => s.trim().startsWith('[');

/// Classic black-and-white tax-invoice palette.
class _C {
  static const ink = PdfColor.fromInt(0xFF111111);
  static const line = PdfColor.fromInt(0xFF1A1A1A);
  static const muted = PdfColor.fromInt(0xFF555555);
  static const rose = PdfColor.fromInt(0xFFC81E1E);
}

/// Copy captions, in print order. Settings → `bill_copies` (1–3, default 1 = Original only) decides how many are printed.
const copyLabels = ['ORIGINAL FOR RECIPIENT', 'DUPLICATE FOR TRANSPORTER', 'TRIPLICATE FOR SUPPLIER'];

int billCopies(Map<String, String> s) {
  final n = int.tryParse((s['bill_copies'] ?? '').trim());
  return n != null && n >= 1 && n <= 3 ? n : 1;
}

/// PAN is characters 3–12 of a valid GSTIN.
String panFromGstin(String gstin) {
  final g = gstin.trim().toUpperCase();
  return RegExp(r'^\d{2}[A-Z]{5}\d{4}[A-Z][1-9A-Z]Z[0-9A-Z]$').hasMatch(g) ? g.substring(2, 12) : '';
}

bool _isMobile(String p) => RegExp(r'^(\+?91|0)?[6-9]\d{9}$').hasMatch(p.replaceAll(RegExp(r'[\s-]'), ''));

/// Terms from Settings, one per line; numbering typed by the user is replaced by ours.
List<String> termLines(String t) => t
    .split('\n')
    .map((l) => l.replaceFirst(RegExp(r'^\s*\d+[.)]\s*'), '').trim())
    .where((l) => l.isNotEmpty)
    .toList();

/// Builds the bill PDF in the classic GST tax-invoice layout (same as the website, design/bill-template.html).
///
/// Every seller detail (name, address, phone, state, email, GSTIN, PAN, bank, terms) comes from
/// `/api/settings`; nothing about the company is hard-coded. One page per copy (Original / Duplicate /
/// Triplicate, Settings → `bill_copies`); long bills continue on extra pages per copy.
/// `bill_language` (both | gu | en) decides how customer names and item descriptions are shown.
///
/// Gujarati: every string containing Gujarati is shaped by Flutter's text engine and embedded as
/// an image (see text_raster.dart). The layout is built twice: pass 1 collects the Gujarati
/// strings the layout needs, they are rasterised, and pass 2 produces the final document.
final _rasterCache = <String, RasterText>{};

Future<Uint8List> buildBillPdf(Bill bill, Map<String, String> settings, BillPdfFonts fonts, {int? copies}) async {
  // Gujarati images already drawn for earlier bills (company name, terms, customers…) are reused.
  final raster = _rasterCache;
  if (raster.length > 800) raster.clear(); // keep memory bounded
  final pending = <String, RasterRequest>{};

  Future<Uint8List> pass() {
    final doc = pw.Document(
      title: bill.billNo,
      author: settings['company_name'] ?? 'SHARMILA COTTON WEST',
      creator: 'Sharmila Cotton West',
    );
    final theme = pw.ThemeData.withFont(base: fonts.regular, bold: fonts.bold, italic: fonts.italic)
        .copyWith(defaultTextStyle: pw.TextStyle(font: fonts.regular, fontSize: 7.6, color: _C.ink));
    final b = _BillPdf(bill, settings, fonts, raster, pending);
    final chunks = b.itemChunks();
    final n = copies ?? billCopies(settings);
    for (var c = 0; c < n; c++) {
      for (var p = 0; p < chunks.length; p++) {
        doc.addPage(pw.Page(
          pageTheme: pw.PageTheme(
            pageFormat: PdfPageFormat.a4,
            theme: theme,
            margin: const pw.EdgeInsets.fromLTRB(8 * PdfPageFormat.mm, 7 * PdfPageFormat.mm, 8 * PdfPageFormat.mm, 8 * PdfPageFormat.mm),
            buildForeground: b.stamp,
          ),
          // With a single copy there is nothing to tell apart, so no copy caption is printed.
          build: (ctx) => b.page(n == 1 ? '' : copyLabels[c], chunks[p], p, chunks.length),
        ));
      }
    }
    return doc.save();
  }

  final first = await pass();
  if (pending.isEmpty) return first;
  final drawn = await Future.wait(pending.values.map(rasterise));
  var k = 0;
  for (final r in pending.values) {
    raster[r.key] = drawn[k++];
  }
  pending.clear();
  return pass();
}

/// A slice of the bill's items printed on one page; [start] is the index of its first item.
class _Chunk {
  final int start;
  final List<BillItem> items;
  const _Chunk(this.start, this.items);
}

class _BillPdf {
  final Bill bill;
  final Map<String, String> s;
  final BillPdfFonts f;
  final Map<String, RasterText> raster;
  final Map<String, RasterRequest> pending;
  late final BillLanguage lang = billLanguageOf(s['bill_language']);
  _BillPdf(this.bill, this.s, this.f, this.raster, this.pending);

  static const mm = PdfPageFormat.mm;
  static const _logoH = 15 * mm; // Meldi Maa logo above the company name
  static const _hair = pw.BorderSide(color: _C.line, width: 0.75);

  // Item column widths (mm); the description takes the rest.
  static const _wSr = 8.0, _wHsn = 19.0, _wQty = 19.0, _wUom = 13.0, _wRate = 18.0, _wDisc = 13.0, _wGst = 13.0, _wAmt = 24.0;
  static const _descW = (194 - _wSr - _wHsn - _wQty - _wUom - _wRate - _wDisc - _wGst - _wAmt - 4) * mm;

  String v(String k) => (s[k] ?? '').trim();
  bool real(String x) => x.isNotEmpty && !_isPlaceholder(x);
  String get company => real(v('company_name')) ? v('company_name') : 'SHARMILA COTTON WEST';

  /// Numbers printed on bills: Settings → "Phone numbers on bills" (comma separated), else the main phone.
  List<String> get _phones {
    final list = (real(v('bill_phones')) ? v('bill_phones') : v('phone')).split(RegExp(r'[,/;\n]'));
    return list.map((e) => e.trim()).where((e) => e.isNotEmpty && real(e)).map(formatPhone).toList();
  }

  pw.TextStyle st({double size = 7.6, pw.Font? font, PdfColor color = _C.ink, double? height}) =>
      pw.TextStyle(font: font ?? f.regular, fontSize: size, color: color, lineSpacing: height);
  pw.TextStyle get b7 => st(size: 7.2, font: f.bold);

  pw.Font _fontFor(int w) => w >= 700 ? f.bold : (w >= 600 ? f.semiBold : (w >= 500 ? f.medium : f.regular));

  /// Text that may contain Gujarati. Latin-only text stays real PDF text; anything with
  /// Gujarati is drawn from a pre-shaped image (pass 2) or a placeholder of similar size (pass 1).
  pw.Widget txt(String text, {double size = 7.6, int weight = 400, PdfColor color = _C.ink, double maxWidth = 200,
      bool right = false, bool center = false, int? maxLines}) {
    if (!hasGujarati(text)) {
      return pw.Text(text,
          style: st(size: size, font: _fontFor(weight), color: color),
          textAlign: center ? pw.TextAlign.center : (right ? pw.TextAlign.right : pw.TextAlign.left),
          maxLines: maxLines,
          overflow: maxLines == null ? null : pw.TextOverflow.clip);
    }
    final req = RasterRequest(text, size * 1.05, weight, color.toInt(), maxWidth, right);
    final img = raster[req.key];
    if (img == null) {
      pending[req.key] = req;
      return pw.SizedBox(height: size * 1.4, width: 10);
    }
    final image = pw.Image(pw.MemoryImage(img.png), width: img.width, height: img.height);
    if (center) return pw.Center(child: image);
    return right ? pw.Align(alignment: pw.Alignment.centerRight, child: image) : image;
  }

  /// Placeholder values like "[GSTIN – to be added]" print in muted italics.
  pw.Widget val(String x, {bool bold = false, double size = 7.6}) => _isPlaceholder(x)
      ? pw.Text(x, style: st(size: size, font: f.italic, color: _C.muted))
      : hasGujarati(x)
          ? txt(x, size: size, weight: bold ? 700 : 400, maxWidth: 70 * mm)
          : pw.Text(x, style: st(size: size, font: bold ? f.bold : f.regular));

  pw.Widget stamp(pw.Context ctx) {
    final word = bill.isCancelled ? 'CANCELLED' : (bill.status == 'draft' ? 'DRAFT' : '');
    if (word.isEmpty) return pw.SizedBox();
    return pw.FullPage(
      ignoreMargins: true,
      child: pw.Center(
        child: pw.Transform.rotateBox(
          angle: 0.42,
          child: pw.Opacity(
            opacity: bill.isCancelled ? 0.16 : 0.07,
            child: pw.Text(word, style: pw.TextStyle(font: f.heading, fontSize: 80, color: bill.isCancelled ? _C.rose : _C.ink)),
          ),
        ),
      ),
    );
  }

  // ---------- pagination ----------
  double rowH(BillItem it) => billText(lang, it.descriptionGu, it.description).secondary != null ? 8.5 * mm : 5.2 * mm;

  /// Items per page: everything fits on one page when the rows need ≤ 100 mm; otherwise pages of
  /// ~150 mm of rows (no totals on them) and a last page with the totals.
  List<_Chunk> itemChunks() {
    final logoH = (f.logo == null ? 0.0 : _logoH + 1 * mm) + (real(v('bill_header')) ? 3.6 * mm : 0);
    final last = 100 * mm - logoH, other = 150 * mm - logoH;
    final items = bill.items;
    final total = items.fold<double>(0, (a, e) => a + rowH(e));
    if (total <= last) return [_Chunk(0, items)];
    final out = <_Chunk>[];
    var i = 0;
    while (i < items.length) {
      final rest = items.sublist(i).fold<double>(0, (a, e) => a + rowH(e));
      if (rest <= last) {
        out.add(_Chunk(i, items.sublist(i)));
        break;
      }
      var h = 0.0, j = i;
      // Stop one row short of the end: the last page (with the totals) must never be a full-height page.
      while (j < items.length - 1 && h + rowH(items[j]) <= other) {
        h += rowH(items[j]);
        j++;
      }
      if (j == i) j = i + 1;
      out.add(_Chunk(i, items.sublist(i, j)));
      i = j;
    }
    return out;
  }

  // ---------- page ----------
  pw.Widget page(String copy, _Chunk chunk, int index, int count) {
    final isLast = index == count - 1;
    return pw.Column(crossAxisAlignment: pw.CrossAxisAlignment.stretch, children: [
      pw.Padding(
        padding: const pw.EdgeInsets.only(left: 1 * mm, right: 1 * mm, bottom: 2 * mm),
        child: pw.Row(crossAxisAlignment: pw.CrossAxisAlignment.end, children: [
          pw.Expanded(child: count > 1 ? pw.Text('Page ${index + 1} of $count', style: st(size: 6.6, color: _C.muted)) : pw.SizedBox()),
          pw.Column(mainAxisSize: pw.MainAxisSize.min, children: [
            if (real(v('bill_header'))) txt(v('bill_header'), size: 7.4, weight: 700, maxWidth: 90 * mm, center: true),
            pw.Text(bill.hasTax ? 'TAX INVOICE' : 'INVOICE', style: st(size: 9.6, font: f.bold)),
          ]),
          pw.Expanded(child: pw.Text(copy, style: st(size: 6.6, font: f.bold), textAlign: pw.TextAlign.right)),
        ]),
      ),
      pw.Expanded(
        child: pw.Container(
          decoration: pw.BoxDecoration(border: pw.Border.all(color: _C.line, width: 1.1), borderRadius: pw.BorderRadius.circular(3.5 * mm)),
          child: pw.Column(crossAxisAlignment: pw.CrossAxisAlignment.stretch, children: [
            section(seller()),
            section(receiver()),
            pw.Expanded(child: items(chunk)),
            section(qtyRow(chunk, isLast)),
            if (isLast) ...[
              section(taxRow()),
              section(transport()),
              foot(),
            ] else
              pw.Container(
                height: 8 * mm,
                alignment: pw.Alignment.center,
                child: pw.Text('Continued on next page…', style: st(size: 7.2, font: f.italic, color: _C.muted)),
              ),
          ]),
        ),
      ),
    ]);
  }

  pw.Widget section(pw.Widget child) =>
      pw.Container(decoration: const pw.BoxDecoration(border: pw.Border(bottom: _hair)), child: child);

  // ---------- seller (from Settings) ----------
  pw.Widget seller() {
    final lines = v('address').split('\n').map((l) => l.trim().replaceAll(RegExp(r'[,\s]+$'), '')).where((l) => l.isNotEmpty).toList();
    final pin = v('pincode');
    if (pin.isNotEmpty && !lines.join(' ').contains(pin)) {
      if (lines.isEmpty) {
        lines.add(pin);
      } else {
        lines[lines.length - 1] = '${lines.last}-$pin';
      }
    }
    final coState = v('state').isNotEmpty ? v('state') : stateName(v('state_code'));
    final phones = _phones;
    final pan = real(v('pan')) ? v('pan') : panFromGstin(v('gstin'));
    final c = st(size: 7.6);
    final k = st(size: 7.6, font: f.bold);
    const sideW = 47 * mm;
    // Like the printed bill book: tax IDs on the left, mobile numbers on the right, name and address in the centre.
    final left = pw.SizedBox(
      width: sideW,
      child: pw.Column(crossAxisAlignment: pw.CrossAxisAlignment.start, children: [
        pw.Row(children: [pw.Text('GSTIN : ', style: k), val(v('gstin').isEmpty ? '[GSTIN]' : v('gstin'), bold: true, size: 7.6)]),
        if (pan.trim().isNotEmpty) pw.Text('PAN NO : $pan', style: k),
        pw.Text('STATE : $coState (${v('state_code')})', style: c),
        if (real(v('email'))) pw.Text(v('email'), style: c),
      ]),
    );
    final right = pw.SizedBox(
      width: sideW,
      child: pw.Column(crossAxisAlignment: pw.CrossAxisAlignment.end, children: [
        for (var i = 0; i < phones.length; i++)
          pw.Row(mainAxisSize: pw.MainAxisSize.min, children: [
            pw.Text(i == 0 ? 'Mo. ' : '', style: k),
            pw.Text(phones[i].replaceFirst('+91 ', ''), style: k),
          ]),
      ]),
    );
    return pw.Padding(
      padding: const pw.EdgeInsets.fromLTRB(4 * mm, 2.5 * mm, 4 * mm, 2.5 * mm),
      child: pw.Row(crossAxisAlignment: pw.CrossAxisAlignment.start, children: [
        left,
        pw.Expanded(
          child: pw.Column(children: [
            if (f.logo != null) ...[
              pw.Image(f.logo!, height: _logoH, fit: pw.BoxFit.contain),
              pw.SizedBox(height: 0.8 * mm),
            ],
            pw.Text(company.toUpperCase(), style: st(size: 15, font: f.heading), textAlign: pw.TextAlign.center),
            if (lang != BillLanguage.en && real(v('company_name_gu')))
              txt(v('company_name_gu'), size: 10, weight: 600, maxWidth: 95 * mm, center: true),
            pw.SizedBox(height: 0.6 * mm),
            for (var i = 0; i < lines.length; i++) txt(i < lines.length - 1 ? '${lines[i]},' : lines[i], size: 8, maxWidth: 98 * mm, center: true),
          ]),
        ),
        right,
      ]),
    );
  }

  // ---------- receiver | bill no + consignee ----------
  pw.Widget kv(String k, pw.Widget value, {double kw = 20, bool boldKey = true}) => pw.Row(
        crossAxisAlignment: pw.CrossAxisAlignment.start,
        children: [
          pw.SizedBox(width: kw * mm, child: pw.Text(k, style: boldKey ? b7 : st(size: 7.2))),
          pw.SizedBox(width: 3 * mm, child: pw.Text(':', style: b7)),
          pw.Expanded(child: value),
        ],
      );

  pw.Widget receiver() {
    final name = billText(lang, bill.partyNameGu, bill.partyName);
    final partyState = bill.partyState.isNotEmpty ? bill.partyState : stateName(bill.partyStateCode);
    final cityLine = [bill.partyCity, bill.partyPincode].where((e) => e.isNotEmpty).join(' - ');
    final lines = [...bill.partyAddress.split('\n'), cityLine].map((l) => l.trim()).where((l) => l.isNotEmpty);
    final phone = bill.partyPhone;
    const leftW = (194 - 94 - 4) * mm;

    final left = pw.Padding(
      padding: const pw.EdgeInsets.fromLTRB(2 * mm, 1.6 * mm, 2 * mm, 1.8 * mm),
      child: pw.Column(crossAxisAlignment: pw.CrossAxisAlignment.start, children: [
        pw.Text('DETAIL OF RECEIVER (BILL TO )', style: st(size: 6.2, font: f.bold)),
        pw.SizedBox(height: 1.2 * mm),
        pw.Padding(
          padding: const pw.EdgeInsets.only(left: 3 * mm),
          child: pw.Column(crossAxisAlignment: pw.CrossAxisAlignment.start, children: [
            txt(name.primary, size: 8.6, weight: 700, maxWidth: leftW),
            if (name.secondary != null) txt(name.secondary!, size: 7, color: _C.muted, maxWidth: leftW),
            for (final l in lines) txt(l, size: 8, maxWidth: leftW),
          ]),
        ),
        pw.SizedBox(height: 1.8 * mm),
        pw.RichText(text: pw.TextSpan(style: st(), children: [
          pw.TextSpan(text: 'PLACE OF SUPPLY : ', style: pw.TextStyle(font: f.bold)),
          pw.TextSpan(text: stateName(bill.posStateCode)),
        ])),
        pw.SizedBox(height: 0.6 * mm),
        kv('STATE', pw.RichText(text: pw.TextSpan(style: st(size: 7.2), children: [
          pw.TextSpan(text: '$partyState  '),
          pw.TextSpan(text: 'STATE CODE : ', style: pw.TextStyle(font: f.bold)),
          pw.TextSpan(text: bill.partyStateCode),
        ]))),
        kv('PHONE', pw.Text(phone.isNotEmpty && !_isMobile(phone) ? phone : '', style: st(size: 7.2))),
        kv('MOBILE', pw.Text(_isMobile(phone) ? formatPhone(phone) : '', style: st(size: 7.2))),
        kv('GST NO', pw.Text(bill.partyGstin, style: st(size: 7.2))),
        if (panFromGstin(bill.partyGstin).isNotEmpty) kv('PAN NO', pw.Text(panFromGstin(bill.partyGstin), style: st(size: 7.2))),
      ]),
    );

    pw.Widget noRow(String k, String value, {bool big = false, String? dtKey, String dt = ''}) => pw.Container(
          height: 5.6 * mm,
          child: pw.Row(crossAxisAlignment: pw.CrossAxisAlignment.center, children: [
            pw.SizedBox(width: 21 * mm, child: pw.Text(k, style: b7)),
            pw.SizedBox(width: 3 * mm, child: pw.Text(':', style: b7)),
            pw.Expanded(child: pw.Text(value, style: big ? st(size: 8.6, font: f.bold) : st(size: 7.2), maxLines: 1)),
            if (dtKey != null) ...[
              pw.SizedBox(width: 6 * mm, child: pw.Text(dtKey, style: b7)),
              pw.SizedBox(width: 3 * mm, child: pw.Text(':', style: b7)),
              pw.SizedBox(width: 18 * mm, child: pw.Text(dt, style: st(size: 7.2))),
            ],
          ]),
        );

    final shipParts = bill.shipTo.split('\n');
    final shipLines = [
      ...shipParts.skip(1),
      [bill.shipStateCode.isNotEmpty ? stateName(bill.shipStateCode) : '', bill.shipPincode].where((e) => e.isNotEmpty).join(' - '),
    ].map((l) => l.trim()).where((l) => l.isNotEmpty);
    const rightW = 86 * mm;

    final right = pw.Column(crossAxisAlignment: pw.CrossAxisAlignment.stretch, children: [
      pw.Container(
        padding: const pw.EdgeInsets.symmetric(horizontal: 2 * mm, vertical: 1.4 * mm),
        decoration: const pw.BoxDecoration(border: pw.Border(bottom: _hair)),
        child: pw.Column(children: [
          noRow('BILL NO', bill.billNo, big: true),
          noRow('BILL DATE', Fmt.date(bill.billDate)),
        ]),
      ),
      pw.Padding(
        padding: const pw.EdgeInsets.symmetric(horizontal: 2 * mm, vertical: 1.6 * mm),
        child: pw.Column(crossAxisAlignment: pw.CrossAxisAlignment.start, children: [
          pw.Text('DETAIL OF CONSIGNEE (SHIP TO)', style: st(size: 6.2, font: f.bold)),
          pw.SizedBox(height: 1.2 * mm),
          if (bill.shipTo.isNotEmpty) ...[
            pw.Padding(padding: const pw.EdgeInsets.only(left: 3 * mm), child: txt(shipParts.first, size: 8.6, weight: 700, maxWidth: rightW)),
            for (final l in shipLines) pw.Padding(padding: const pw.EdgeInsets.only(left: 3 * mm), child: txt(l, size: 8, maxWidth: rightW)),
          ] else
            pw.Padding(padding: const pw.EdgeInsets.only(left: 3 * mm), child: pw.Text('Same as receiver', style: st(size: 8, color: _C.muted))),
          pw.SizedBox(height: 2 * mm),
          pw.Text('GST NO :', style: st(size: 7.2)),
        ]),
      ),
    ]);

    return pw.Table(
      columnWidths: const {0: pw.FlexColumnWidth(), 1: pw.FixedColumnWidth(94 * mm)},
      border: const pw.TableBorder(verticalInside: _hair),
      children: [pw.TableRow(verticalAlignment: pw.TableCellVerticalAlignment.full, children: [left, right])],
    );
  }

  // ---------- items: one bordered column per field, rows of equal height ----------
  pw.Widget items(_Chunk chunk) {
    final rows = chunk.items;
    final heights = [for (final it in rows) rowH(it)];
    const headH = 9 * mm;

    pw.Widget column({double? width, required String head, required pw.Widget Function(int i, BillItem it) cell, bool last = false}) {
      final body = pw.Container(
        decoration: last ? null : const pw.BoxDecoration(border: pw.Border(right: _hair)),
        child: pw.Column(crossAxisAlignment: pw.CrossAxisAlignment.stretch, children: [
          pw.Container(
            height: headH,
            padding: const pw.EdgeInsets.symmetric(horizontal: 0.8 * mm, vertical: 1.3 * mm),
            decoration: const pw.BoxDecoration(border: pw.Border(bottom: _hair)),
            child: pw.Text(head, style: b7, textAlign: pw.TextAlign.center),
          ),
          for (var i = 0; i < rows.length; i++)
            pw.Container(
              height: heights[i],
              padding: pw.EdgeInsets.fromLTRB(1.4 * mm, i == 0 ? 1 * mm : 0.6 * mm, 1.4 * mm, 0),
              child: cell(chunk.start + i, rows[i]),
            ),
        ]),
      );
      return width == null ? pw.Expanded(child: body) : pw.SizedBox(width: width * mm, child: body);
    }

    pw.Widget t(String x, {bool right = false, bool center = false}) => pw.Text(x,
        style: st(), textAlign: center ? pw.TextAlign.center : (right ? pw.TextAlign.right : pw.TextAlign.left), maxLines: 1);

    return pw.Row(crossAxisAlignment: pw.CrossAxisAlignment.stretch, children: [
      column(width: _wSr, head: 'Sr.\nNo.', cell: (i, it) => t('${i + 1}', center: true)),
      column(width: _wHsn, head: 'HSN\nCODE', cell: (i, it) => t(it.hsn)),
      column(
        head: 'DESCRIPTION',
        cell: (i, it) {
          final d = billText(lang, it.descriptionGu, it.description);
          return pw.Column(crossAxisAlignment: pw.CrossAxisAlignment.start, children: [
            txt(d.primary.split('\n').first, maxWidth: _descW, maxLines: 1),
            if (d.secondary != null) txt(d.secondary!, size: 6.6, color: _C.muted, maxWidth: _descW, maxLines: 1),
          ]);
        },
      ),
      column(width: _wQty, head: 'QTY', cell: (i, it) => t(Fmt.qty2(it.qty), right: true)),
      column(width: _wUom, head: 'UOM', cell: (i, it) => t(it.unit, center: true)),
      column(width: _wRate, head: 'RATE', cell: (i, it) => t(Fmt.amount(it.rate), right: true)),
      column(width: _wDisc, head: 'DISC\n%', cell: (i, it) => t('0.00', right: true)),
      column(width: _wGst, head: 'GST\n%', cell: (i, it) => t(Fmt.amount(it.gstRate), right: true)),
      column(
        width: _wAmt,
        head: 'AMOUNT',
        last: true,
        cell: (i, it) => t(Fmt.amount(it.amount != 0 ? it.amount : r2(it.qty * it.rate)), right: true),
      ),
    ]);
  }

  pw.Widget qtyRow(_Chunk chunk, bool isLast) {
    final q = (isLast ? bill.items : chunk.items).fold<double>(0, (a, e) => a + e.qty);
    final label = isLast ? Fmt.qty2(q) : '${Fmt.qty2(q)} (this page)';
    return pw.Container(
      height: 6 * mm,
      decoration: const pw.BoxDecoration(border: pw.Border(top: _hair)),
      child: pw.Row(children: [
        pw.Expanded(child: pw.SizedBox()),
        pw.Container(
          width: (_wQty + 20) * mm,
          alignment: pw.Alignment.topRight,
          padding: const pw.EdgeInsets.only(right: 1.4 * mm, top: 1.4 * mm),
          child: pw.Text(label, style: st(), textAlign: pw.TextAlign.right),
        ),
        pw.SizedBox(width: (_wUom + _wRate + _wDisc + _wGst + _wAmt) * mm),
      ]),
    );
  }

  // ---------- HSN tax summary | totals ----------
  pw.Widget taxRow() => pw.Table(
        columnWidths: const {0: pw.FlexColumnWidth(), 1: pw.FixedColumnWidth(68 * mm)},
        border: const pw.TableBorder(verticalInside: _hair),
        children: [pw.TableRow(verticalAlignment: pw.TableCellVerticalAlignment.full, children: [hsnBox(), totals()])],
      );

  pw.Widget hsnBox() {
    final rows = bill.hasTax
        ? hsnTaxRows(
            bill.items.map((e) => TaxLine(description: e.description, hsn: e.hsn, qty: e.qty, rate: e.rate, gstRate: e.gstRate)).toList(),
            discount: bill.discount,
            freight: bill.freight,
            isIgst: bill.isIgst,
            taxManual: bill.taxManual,
            cgst: bill.cgst,
            sgst: bill.sgst,
            igst: bill.igst,
          )
        : const <HsnTaxRow>[];
    final showCS = bill.taxManual ? (bill.cgst > 0 || bill.sgst > 0) : !bill.isIgst;
    final showI = bill.taxManual ? bill.igst > 0 : bill.isIgst;
    final c = st(size: 6.8);
    pw.Widget cell(String x, {bool right = true}) => pw.Padding(
          padding: const pw.EdgeInsets.symmetric(horizontal: 1 * mm, vertical: 0.6 * mm),
          child: pw.Text(x, style: c, textAlign: right ? pw.TextAlign.right : pw.TextAlign.left),
        );
    double pctOf(double amt, double base) => base > 0 ? r2(amt / base * 100) : 0;
    const under = pw.BoxDecoration(border: pw.Border(bottom: _hair));

    final children = <pw.Widget>[];
    if (rows.isNotEmpty) {
      children.add(pw.Table(children: [
        pw.TableRow(decoration: under, children: [
          cell('HSN/SAC CODE', right: false),
          cell('TAX SCHEME', right: false),
          cell('AMOUNT'),
          if (showCS) ...[cell('SGST %'), cell('AMT'), cell('CGST %'), cell('AMT')],
          if (showI) ...[cell('IGST %'), cell('AMT')],
        ]),
        for (var k = 0; k < rows.length; k++)
          pw.TableRow(decoration: k == rows.length - 1 ? under : null, children: [
            cell(rows[k].hsn.isEmpty ? '—' : rows[k].hsn, right: false),
            cell('GST @ ${Fmt.amount(bill.taxManual ? pctOf(rows[k].tax, rows[k].taxable) : rows[k].gstRate)}%', right: false),
            cell(Fmt.amount(rows[k].taxable)),
            if (showCS) ...[
              cell(Fmt.amount(bill.taxManual ? pctOf(rows[k].sgst, rows[k].taxable) : rows[k].gstRate / 2)),
              cell(Fmt.amount(rows[k].sgst)),
              cell(Fmt.amount(bill.taxManual ? pctOf(rows[k].cgst, rows[k].taxable) : rows[k].gstRate / 2)),
              cell(Fmt.amount(rows[k].cgst)),
            ],
            if (showI) ...[
              cell(Fmt.amount(bill.taxManual ? pctOf(rows[k].igst, rows[k].taxable) : rows[k].gstRate)),
              cell(Fmt.amount(rows[k].igst)),
            ],
          ]),
        pw.TableRow(children: [
          cell(''),
          cell('TOTAL :', right: false),
          cell(''),
          if (showCS) ...[cell(''), cell(Fmt.amount(bill.sgst)), cell(''), cell(Fmt.amount(bill.cgst))],
          if (showI) ...[cell(''), cell(Fmt.amount(bill.igst))],
        ]),
      ]));
      if (bill.taxManual) {
        children.add(pw.Padding(
          padding: const pw.EdgeInsets.only(top: 1 * mm),
          child: pw.Text('GST amounts entered manually (${Fmt.rate(effectiveGstRate(bill.tax, bill.taxableValue))}% of taxable value).',
              style: st(size: 6.4, color: _C.muted)),
        ));
      }
    }
    if (bill.notes.isNotEmpty) {
      children.add(pw.Padding(
        padding: const pw.EdgeInsets.only(top: 2.5 * mm),
        child: txt('NOTE : ${bill.notes}', size: 7, maxWidth: 115 * mm),
      ));
    }
    return pw.Container(
      constraints: const pw.BoxConstraints(minHeight: 34 * mm),
      padding: const pw.EdgeInsets.fromLTRB(2.5 * mm, 3 * mm, 1.5 * mm, 2 * mm),
      child: pw.Column(crossAxisAlignment: pw.CrossAxisAlignment.stretch, children: children),
    );
  }

  pw.Widget totals() {
    // Fixed heights: a stretched Row inside a table cell would otherwise get an unbounded height.
    pw.Widget row(String l, String r, {bool bottom = false}) => pw.Container(
          height: 5 * mm,
          decoration: bottom ? const pw.BoxDecoration(border: pw.Border(bottom: _hair)) : null,
          child: pw.Row(crossAxisAlignment: pw.CrossAxisAlignment.stretch, children: [
            pw.Expanded(
              child: pw.Padding(
                padding: const pw.EdgeInsets.symmetric(horizontal: 2.5 * mm, vertical: 1.3 * mm),
                child: pw.Text(l, style: st(size: 7, font: f.bold), textAlign: pw.TextAlign.right),
              ),
            ),
            pw.Container(
              width: 27 * mm,
              padding: const pw.EdgeInsets.symmetric(horizontal: 2 * mm, vertical: 1.2 * mm),
              decoration: const pw.BoxDecoration(border: pw.Border(left: _hair)),
              child: pw.Text(r, style: st(size: 7.8), textAlign: pw.TextAlign.right),
            ),
          ]),
        );
    final showCS = bill.taxManual ? (bill.cgst > 0 || bill.sgst > 0) : !bill.isIgst;
    final showI = bill.taxManual ? bill.igst > 0 : bill.isIgst;
    final adjusted = bill.discount > 0 || bill.freight > 0;
    final top = <pw.Widget>[
      pw.SizedBox(height: 1.5 * mm),
      row('SUB TOTAL', Fmt.amount(bill.subtotal)),
      if (bill.discount > 0) row('LESS DISCOUNT', Fmt.amount(bill.discount)),
      if (bill.freight > 0) row('FREIGHT', Fmt.amount(bill.freight)),
      if (adjusted) row('TAXABLE VALUE', Fmt.amount(bill.taxableValue)),
      if (bill.hasTax && showCS) ...[row('TOTAL SGST', Fmt.amount(bill.sgst)), row('TOTAL CGST', Fmt.amount(bill.cgst))],
      if (bill.hasTax && showI) row('TOTAL IGST', Fmt.amount(bill.igst)),
    ];
    return pw.Column(crossAxisAlignment: pw.CrossAxisAlignment.stretch, children: [
      ...top,
      // keeps the value column's rule running down to ROUND OFF
      pw.Container(
        height: 6 * mm,
        alignment: pw.Alignment.centerRight,
        child: pw.Container(width: 27 * mm, decoration: const pw.BoxDecoration(border: pw.Border(left: _hair))),
      ),
      row('ROUND OFF', Fmt.amount(bill.roundOff), bottom: true),
      pw.SizedBox(height: 8 * mm, child: pw.Row(crossAxisAlignment: pw.CrossAxisAlignment.stretch, children: [
        pw.Expanded(
          child: pw.Padding(
            padding: const pw.EdgeInsets.symmetric(horizontal: 2.5 * mm, vertical: 2 * mm),
            child: pw.Text('BILL AMOUNT', style: st(size: 9, font: f.bold), textAlign: pw.TextAlign.right),
          ),
        ),
        pw.Container(
          width: 27 * mm,
          padding: const pw.EdgeInsets.symmetric(horizontal: 2 * mm, vertical: 2 * mm),
          decoration: const pw.BoxDecoration(border: pw.Border(left: _hair)),
          child: pw.Text(Fmt.amount(bill.total), style: st(size: 9.6, font: f.bold), textAlign: pw.TextAlign.right),
        ),
      ])),
    ]);
  }

  // ---------- transport | amounts in words ----------
  pw.Widget transport() {
    final mode = transportModes[bill.transportMode] ?? '';
    final left = pw.Padding(
      padding: const pw.EdgeInsets.symmetric(horizontal: 2.5 * mm, vertical: 1.4 * mm),
      child: pw.Column(children: [
        kv('MODE OF TRANSPORT', txt([mode, bill.transporterName].where((e) => e.isNotEmpty).join(' · '), size: 7, weight: 700, maxWidth: 62 * mm, maxLines: 1), kw: 34),
        kv('VEHICLE REG. NO.', pw.Text(bill.vehicleNo, style: b7), kw: 34),
        kv(
          'L.R. /A.W. Bill NO',
          pw.Row(children: [
            pw.Expanded(child: pw.Text(bill.lrNo, style: st(size: 7.2))),
            pw.SizedBox(width: 30 * mm, child: pw.Text('DT : ${Fmt.date(bill.lrDate)}', style: st(size: 7.2))),
          ]),
          kw: 34,
        ),
        kv('E-WAY BILL NO', pw.Text(Fmt.ewb(bill.ewayBillNo), style: b7), kw: 34),
      ]),
    );
    pw.Widget words(String label, num amount) => pw.RichText(
          text: pw.TextSpan(style: st(size: 7), children: [
            pw.TextSpan(text: '$label : ', style: pw.TextStyle(font: f.bold)),
            pw.TextSpan(text: amountInWordsPlain(amount)),
          ]),
        );
    final right = pw.Padding(
      padding: const pw.EdgeInsets.symmetric(horizontal: 2 * mm, vertical: 1.4 * mm),
      child: pw.Column(crossAxisAlignment: pw.CrossAxisAlignment.start, children: [
        if (bill.hasTax) ...[words('GST Amount In Words', bill.tax), pw.SizedBox(height: 2.2 * mm)],
        words('Bill Amount In Words', bill.total),
      ]),
    );
    return pw.Table(
      columnWidths: const {0: pw.FlexColumnWidth(), 1: pw.FixedColumnWidth(92 * mm)},
      border: const pw.TableBorder(verticalInside: _hair),
      children: [pw.TableRow(verticalAlignment: pw.TableCellVerticalAlignment.full, children: [left, right])],
    );
  }

  // ---------- terms | bank | signature ----------
  pw.Widget foot() {
    final terms = termLines(real(v('terms')) ? v('terms') : '');
    final small = st(size: 6.4);
    final termsCol = pw.Padding(
      padding: const pw.EdgeInsets.fromLTRB(2.5 * mm, 1.4 * mm, 2.5 * mm, 1.6 * mm),
      child: pw.Column(crossAxisAlignment: pw.CrossAxisAlignment.start, children: [
        pw.Text('Terms & Condition', style: st(size: 6.8, font: f.bold)),
        if (terms.isEmpty)
          pw.Text('[Add terms in Settings → Bills]', style: st(size: 6.4, font: f.italic, color: _C.muted))
        else
          for (var i = 0; i < terms.length; i++)
            pw.Padding(
              padding: const pw.EdgeInsets.only(left: 1.5 * mm, top: 0.5 * mm),
              child: hasGujarati(terms[i]) ? txt('${i + 1}. ${terms[i]}', size: 6.4, maxWidth: 80 * mm) : pw.Text('${i + 1}. ${terms[i]}', style: small),
            ),
        pw.Padding(
          padding: const pw.EdgeInsets.only(left: 4 * mm, top: 1.2 * mm),
          child: pw.Text('E. & O. E.', style: st(size: 7.4, font: f.bold)),
        ),
      ]),
    );
    String or(String k, String ph) => v(k).isEmpty ? ph : v(k);
    pw.Widget bankRow(String k, String value) => kv(k, val(value, bold: true, size: 6.8), kw: 13);
    final bankCol = pw.Padding(
      padding: const pw.EdgeInsets.symmetric(horizontal: 2 * mm, vertical: 1.4 * mm),
      child: pw.Column(children: [
        bankRow('BANK', or('bank_name', '[Bank name]')),
        bankRow('A/C NO', or('bank_account', '[Account no.]')),
        bankRow('BRANCH', or('bank_branch', '[Branch]')),
        bankRow('IFSC', or('bank_ifsc', '[IFSC]')),
      ]),
    );
    final signCol = pw.Container(
      height: 18 * mm,
      padding: const pw.EdgeInsets.symmetric(horizontal: 2.5 * mm, vertical: 1.8 * mm),
      child: pw.Column(
        crossAxisAlignment: pw.CrossAxisAlignment.end,
        mainAxisAlignment: pw.MainAxisAlignment.spaceBetween,
        children: [
          pw.Text('For, ${company.toUpperCase()}', style: st(size: 7, font: f.bold), textAlign: pw.TextAlign.right),
          pw.Text(real(v('signatory')) ? v('signatory').toUpperCase() : 'Authorized Signatory', style: st(size: 7, font: f.bold)),
        ],
      ),
    );
    return pw.Table(
      columnWidths: const {0: pw.FlexColumnWidth(), 1: pw.FixedColumnWidth(62 * mm), 2: pw.FixedColumnWidth(62 * mm)},
      border: const pw.TableBorder(verticalInside: _hair),
      children: [pw.TableRow(verticalAlignment: pw.TableCellVerticalAlignment.full, children: [termsCol, bankCol, signCol])],
    );
  }
}
