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

  BillPdfFonts({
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

  /// Builds the font set from raw bytes keyed like [files].
  factory BillPdfFonts.fromBytes(Map<String, ByteData> b) => BillPdfFonts(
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
    return _cache = BillPdfFonts.fromBytes(bytes);
  }
}

/// "Cloud & Sage" palette (docs/COLOR_PALETTE.md).
class _C {
  static const cloud = PdfColor.fromInt(0xFFF4F7F5);
  static const mist = PdfColor.fromInt(0xFFE6EEEA);
  static const sage = PdfColor.fromInt(0xFF3F7D6B);
  static const forest = PdfColor.fromInt(0xFF1E3D34);
  static const sand = PdfColor.fromInt(0xFFD9A85B);
  static const sandLight = PdfColor.fromInt(0xFFF6EBD6);
  static const leaf = PdfColor.fromInt(0xFF2F8F5B);
  static const rose = PdfColor.fromInt(0xFFC0504D);
  static const ink = PdfColor.fromInt(0xFF0F1B17);
  static const muted = PdfColor.fromInt(0xFF5E6F69);
  static const line = PdfColor.fromInt(0xFFDDE6E1);
  static const zebra = PdfColor.fromInt(0xFFF9FBFA);
  static const footText = PdfColor.fromInt(0xFFC9DAD3);
  static const white70 = PdfColor(1, 1, 1, 0.5);
}

const _logoSvg = '''
<svg width="64" height="64" viewBox="0 0 64 64" xmlns="http://www.w3.org/2000/svg">
  <path d="M32 40 L22 56 M32 40 L42 56 M32 40 V58" stroke="#3F7D6B" stroke-width="3" stroke-linecap="round" fill="none"/>
  <circle cx="22" cy="28" r="11" fill="#ffffff" stroke="#DDE6E1"/>
  <circle cx="42" cy="28" r="11" fill="#ffffff" stroke="#DDE6E1"/>
  <circle cx="32" cy="18" r="12" fill="#ffffff" stroke="#DDE6E1"/>
  <circle cx="32" cy="34" r="10" fill="#ffffff" stroke="#DDE6E1"/>
  <path d="M18 42 Q32 50 46 42" stroke="#D9A85B" stroke-width="3" fill="none" stroke-linecap="round"/>
</svg>''';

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

/// Builds the bill PDF following design/bill-template.html.
///
/// Rules from the client: the items table has no HSN/GST columns; the HSN tax summary and the
/// CGST/SGST/IGST rows appear only when the bill carries tax; the title is "TAX INVOICE" when
/// tax > 0, otherwise "INVOICE". Company details (incl. phone) come from `/api/settings`.
/// `bill_language` (both | gu | en) decides how customer names and item descriptions are shown.
///
/// Gujarati: every string containing Gujarati is shaped by Flutter's text engine and embedded as
/// an image (see text_raster.dart). The layout is built twice: pass 1 collects the Gujarati
/// strings the layout needs, they are rasterised, and pass 2 produces the final document.
Future<Uint8List> buildBillPdf(Bill bill, Map<String, String> settings, BillPdfFonts fonts,
    {String copyLabel = 'Original for Recipient'}) async {
  final raster = <String, RasterText>{};
  final pending = <String, RasterRequest>{};

  Future<Uint8List> pass() {
    final doc = pw.Document(
      title: bill.billNo,
      author: settings['company_name'] ?? 'SHARMILA COTTON WEST',
      creator: 'SCW Billing',
    );
    final theme = pw.ThemeData.withFont(base: fonts.regular, bold: fonts.bold, italic: fonts.italic)
        .copyWith(defaultTextStyle: pw.TextStyle(font: fonts.regular, fontSize: 9.5, color: _C.ink));
    final b = _BillPdf(bill, settings, fonts, copyLabel, raster, pending);
    doc.addPage(
      pw.MultiPage(
        pageTheme: pw.PageTheme(
          pageFormat: PdfPageFormat.a4,
          theme: theme,
          margin: const pw.EdgeInsets.fromLTRB(12 * PdfPageFormat.mm, 0, 12 * PdfPageFormat.mm, 0),
          buildBackground: b.background,
          buildForeground: bill.isCancelled ? b.cancelledStamp : null,
        ),
        header: b.header,
        footer: b.footer,
        build: (ctx) => b.body(),
      ),
    );
    return doc.save();
  }

  final first = await pass();
  if (pending.isEmpty) return first;
  for (final r in pending.values) {
    raster[r.key] = await rasterise(r);
  }
  pending.clear();
  return pass();
}

class _BillPdf {
  final Bill bill;
  final Map<String, String> s;
  final BillPdfFonts f;
  final String copyLabel;
  final Map<String, RasterText> raster;
  final Map<String, RasterRequest> pending;
  late final BillLanguage lang = billLanguageOf(s['bill_language']);
  _BillPdf(this.bill, this.s, this.f, this.copyLabel, this.raster, this.pending);

  /// Text that may contain Gujarati. Latin-only text stays real PDF text; anything with
  /// Gujarati is drawn from a pre-shaped image (pass 2) or a placeholder of similar size (pass 1).
  pw.Widget txt(String text, {double size = 9.5, int weight = 400, PdfColor color = _C.ink, double maxWidth = 200,
      bool right = false, pw.Font? font, double? lineSpacing, int? maxLines}) {
    if (!hasGujarati(text)) {
      return pw.Text(text,
          style: st(size: size, font: font ?? _fontFor(weight), color: color, height: lineSpacing),
          textAlign: right ? pw.TextAlign.right : pw.TextAlign.left,
          maxLines: maxLines);
    }
    final req = RasterRequest(text, size * 1.05, weight, color.toInt(), maxWidth, right);
    final img = raster[req.key];
    if (img == null) {
      pending[req.key] = req;
      return pw.SizedBox(height: size * 1.4, width: 10);
    }
    final image = pw.Image(pw.MemoryImage(img.png), width: img.width, height: img.height);
    return right ? pw.Align(alignment: pw.Alignment.centerRight, child: image) : image;
  }

  pw.Font _fontFor(int w) => w >= 700 ? f.bold : (w >= 600 ? f.semiBold : (w >= 500 ? f.medium : f.regular));

  static const _contentW = (210 - 24) * mm;

  static const mm = PdfPageFormat.mm;
  static const headerH = 40 * mm;
  static const ruleH = 2.2 * mm;

  String v(String k) => (s[k] ?? '').trim();
  String get company => v('company_name').isEmpty ? 'SHARMILA COTTON WEST' : v('company_name');

  pw.TextStyle st({double size = 9.5, pw.Font? font, PdfColor color = _C.ink, double spacing = 0, double? height}) =>
      pw.TextStyle(font: font ?? f.regular, fontSize: size, color: color, letterSpacing: spacing, lineSpacing: height);

  pw.TextStyle get lbl => st(size: 6.8, font: f.medium, color: _C.muted, spacing: 1);
  pw.TextStyle get num => st(size: 9.5);

  // ---------- page chrome ----------
  pw.Widget background(pw.Context ctx) {
    final pageW = PdfPageFormat.a4.width;
    final pageH = PdfPageFormat.a4.height;
    return pw.FullPage(
      ignoreMargins: true,
      child: pw.Stack(children: [
        if (ctx.pageNumber == 1) ...[
          pw.Positioned(left: 0, top: 0, child: pw.Container(width: pageW, height: headerH, color: _C.sage)),
          pw.Positioned(left: 0, top: headerH, child: pw.Container(width: pageW, height: ruleH, color: _C.sand)),
        ] else
          pw.Positioned(left: 0, top: 0, child: pw.Container(width: pageW, height: ruleH, color: _C.sand)),
        pw.Positioned(left: 0, top: pageH - 7 * mm, child: pw.Container(width: pageW, height: 7 * mm, color: _C.forest)),
      ]),
    );
  }

  pw.Widget cancelledStamp(pw.Context ctx) => pw.FullPage(
        ignoreMargins: true,
        child: pw.Center(
          child: pw.Transform.rotateBox(
            angle: 0.38,
            child: pw.Opacity(
              opacity: 0.16,
              child: pw.Text('CANCELLED', style: pw.TextStyle(font: f.heading, fontSize: 88, color: _C.rose)),
            ),
          ),
        ),
      );

  pw.Widget header(pw.Context ctx) {
    if (ctx.pageNumber > 1) {
      return pw.Padding(
        padding: const pw.EdgeInsets.only(top: 8 * mm, bottom: 4 * mm),
        child: pw.Row(mainAxisAlignment: pw.MainAxisAlignment.spaceBetween, children: [
          pw.Text(company, style: st(size: 11, font: f.heading, color: _C.sage)),
          pw.Text('${bill.billNo} · ${Fmt.date(bill.billDate)} (continued)', style: st(size: 8, color: _C.muted)),
        ]),
      );
    }

    final addrLines = <String>[];
    final addr = v('address');
    final pin = v('pincode');
    if (addr.isNotEmpty) {
      addrLines.add(pin.isNotEmpty && !addr.contains(pin) ? '$addr – $pin' : addr);
    } else {
      addrLines.add([v('city'), v('state'), pin].where((e) => e.isNotEmpty).join(', '));
    }
    final contact = <pw.InlineSpan>[];
    final phone = formatPhone(v('phone'));
    if (phone.isNotEmpty && !_isPlaceholder(phone)) {
      contact.add(const pw.TextSpan(text: 'Mobile: '));
      contact.add(pw.TextSpan(text: phone, style: pw.TextStyle(font: f.bold)));
    }
    final email = v('email');
    if (email.isNotEmpty && !_isPlaceholder(email)) {
      if (contact.isNotEmpty) contact.add(const pw.TextSpan(text: '  ·  '));
      contact.add(pw.TextSpan(text: 'Email: $email'));
    }

    final tagline = v('tagline').isEmpty ? 'Pure Cotton · Honest Trade' : v('tagline').replaceAll('. ', ' · ').replaceAll('.', '');
    final stateCode = v('state_code').isEmpty ? '24' : v('state_code');

    return pw.Container(
      height: headerH + ruleH + 6 * mm,
      padding: const pw.EdgeInsets.only(top: 6 * mm, bottom: ruleH + 6 * mm + 4 * mm),
      child: pw.Row(crossAxisAlignment: pw.CrossAxisAlignment.center, children: [
        pw.Container(
          width: 17 * mm,
          height: 17 * mm,
          decoration: pw.BoxDecoration(color: PdfColors.white, borderRadius: pw.BorderRadius.circular(5 * mm)),
          alignment: pw.Alignment.center,
          child: pw.SvgImage(svg: _logoSvg, width: 11 * mm, height: 11 * mm),
        ),
        pw.SizedBox(width: 5 * mm),
        pw.Expanded(
          child: pw.Column(crossAxisAlignment: pw.CrossAxisAlignment.start, mainAxisSize: pw.MainAxisSize.min, children: [
            pw.Text(company, style: st(size: 20, font: f.heading, color: PdfColors.white, spacing: -0.2)),
            if (lang != BillLanguage.en && v('company_name_gu').isNotEmpty) ...[
              pw.SizedBox(height: 0.6 * mm),
              txt(v('company_name_gu'), size: 11, weight: 600, color: PdfColors.white, maxWidth: 110 * mm),
            ],
            pw.SizedBox(height: 1.5 * mm),
            pw.Text(tagline.toUpperCase(), style: st(size: 8, font: f.semiBold, color: _C.sandLight, spacing: 2.2)),
            pw.SizedBox(height: 2 * mm),
            for (final l in addrLines) txt(l, size: 8.3, color: PdfColors.white, maxWidth: 110 * mm),
            if (contact.isNotEmpty)
              pw.RichText(text: pw.TextSpan(style: st(size: 8.3, color: PdfColors.white), children: contact)),
          ]),
        ),
        pw.SizedBox(width: 6 * mm),
        pw.Column(crossAxisAlignment: pw.CrossAxisAlignment.end, mainAxisSize: pw.MainAxisSize.min, children: [
          pw.Text(bill.hasTax ? 'TAX INVOICE' : 'INVOICE', style: st(size: 15, font: f.heading, color: PdfColors.white, spacing: 1)),
          pw.SizedBox(height: 2 * mm),
          pw.Container(
            padding: const pw.EdgeInsets.symmetric(horizontal: 3 * mm, vertical: 0.8 * mm),
            decoration: pw.BoxDecoration(
              border: pw.Border.all(color: _C.white70, width: 0.75),
              borderRadius: pw.BorderRadius.circular(2.4 * mm),
            ),
            child: pw.Text(copyLabel.toUpperCase(), style: st(size: 7, font: f.medium, color: PdfColors.white, spacing: 1)),
          ),
          pw.SizedBox(height: 3 * mm),
          pw.RichText(
            textAlign: pw.TextAlign.right,
            text: pw.TextSpan(style: st(size: 8.5, color: PdfColors.white), children: [
              const pw.TextSpan(text: 'GSTIN: '),
              pw.TextSpan(text: v('gstin').isEmpty ? '—' : v('gstin'), style: pw.TextStyle(font: f.bold)),
            ]),
          ),
          pw.SizedBox(height: 1 * mm),
          pw.Text('State: ${stateLabel(stateCode, v('state'))}', style: st(size: 8.5, color: PdfColors.white)),
        ]),
      ]),
    );
  }

  pw.Widget footer(pw.Context ctx) => pw.Container(
        height: 7 * mm,
        margin: const pw.EdgeInsets.only(top: 6 * mm),
        child: pw.Row(mainAxisAlignment: pw.MainAxisAlignment.spaceBetween, children: [
          pw.Text('This is a computer-generated invoice.', style: st(size: 7.3, color: _C.footText)),
          pw.Text('Page ${ctx.pageNumber} of ${ctx.pagesCount}', style: st(size: 7.3, color: _C.footText)),
        ]),
      );

  // ---------- body ----------
  List<pw.Widget> body() => [
        meta(),
        pw.SizedBox(height: 5 * mm),
        parties(),
        pw.SizedBox(height: 5 * mm),
        items(),
        pw.SizedBox(height: 5 * mm),
        lower(),
        if (bill.notes.isNotEmpty) ...[
          pw.SizedBox(height: 4 * mm),
          txt('Notes: ${bill.notes}', size: 8.3, color: _C.muted, maxWidth: _contentW),
        ],
        pw.SizedBox(height: 6 * mm),
        foot(),
      ];

  pw.Widget metaCell(String label, String value, {bool right = true, bool bottom = false, PdfColor color = _C.ink}) =>
      pw.Expanded(
        child: pw.Container(
          padding: const pw.EdgeInsets.symmetric(horizontal: 3.5 * mm, vertical: 2.6 * mm),
          decoration: pw.BoxDecoration(
            border: pw.Border(
              right: right ? const pw.BorderSide(color: _C.line, width: 0.75) : pw.BorderSide.none,
              bottom: bottom ? const pw.BorderSide(color: _C.line, width: 0.75) : pw.BorderSide.none,
            ),
          ),
          child: pw.Column(crossAxisAlignment: pw.CrossAxisAlignment.start, children: [
            pw.Text(label.toUpperCase(), style: lbl),
            pw.SizedBox(height: 0.8 * mm),
            txt(value.isEmpty ? '—' : value, size: 9.5, weight: 600, color: color, maxWidth: 40 * mm, maxLines: 1),
          ]),
        ),
      );

  pw.Widget meta() {
    final pos = bill.posStateCode;
    final payment = switch (bill.paymentStatus) {
      'paid' => 'Paid',
      'partial' => 'Part paid',
      _ => 'Credit',
    };
    return pw.Container(
      decoration: pw.BoxDecoration(
        border: pw.Border.all(color: _C.line, width: 0.75),
        borderRadius: pw.BorderRadius.circular(3 * mm),
      ),
      child: pw.Column(children: [
        pw.Row(children: [
          metaCell('Invoice No.', bill.billNo, bottom: true),
          metaCell('Invoice Date', Fmt.date(bill.billDate), bottom: true),
          metaCell('Vehicle No.', bill.vehicleNo, bottom: true),
          metaCell('E-Way Bill No.', Fmt.ewb(bill.ewayBillNo), right: false, bottom: true, color: _C.leaf),
        ]),
        pw.Row(children: [
          metaCell('Transporter', bill.transporterName),
          metaCell('LR / Doc No.', [bill.lrNo, Fmt.date(bill.lrDate)].where((e) => e.isNotEmpty).join(' · ')),
          metaCell('Place of Supply', stateLabel(pos, pos == bill.partyStateCode ? bill.partyState : null)),
          metaCell('Payment', payment, right: false),
        ]),
      ]),
    );
  }

  static const _partyTextW = (_contentW - 5 * mm) / 2 - 8 * mm;

  pw.Widget partyBox(String title, ({String primary, String? secondary}) name, List<String> lines, List<pw.InlineSpan> extra) => pw.Expanded(
        child: pw.Container(
          padding: const pw.EdgeInsets.symmetric(horizontal: 4 * mm, vertical: 3.5 * mm),
          decoration: pw.BoxDecoration(
            color: _C.cloud,
            border: pw.Border.all(color: _C.line, width: 0.75),
            borderRadius: pw.BorderRadius.circular(3 * mm),
          ),
          child: pw.Column(crossAxisAlignment: pw.CrossAxisAlignment.start, children: [
            pw.Text(title.toUpperCase(), style: st(size: 7, font: f.bold, color: _C.sage, spacing: 1.5)),
            pw.SizedBox(height: 1.5 * mm),
            txt(name.primary, size: 11, weight: 700, color: _C.forest, maxWidth: _partyTextW),
            if (name.secondary != null) txt(name.secondary!, size: 8.5, color: _C.muted, maxWidth: _partyTextW),
            pw.SizedBox(height: 1 * mm),
            for (final l in lines.where((e) => e.trim().isNotEmpty)) txt(l, maxWidth: _partyTextW, lineSpacing: 2),
            if (extra.isNotEmpty) ...[
              pw.SizedBox(height: 1 * mm),
              pw.RichText(text: pw.TextSpan(style: st(), children: extra)),
            ],
          ]),
        ),
      );

  pw.Widget parties() {
    final partyName = billText(lang, bill.partyNameGu, bill.partyName);
    final partyState = bill.partyState.isNotEmpty ? bill.partyState : stateName(bill.partyStateCode);
    final cityLine = [bill.partyCity, [partyState, bill.partyPincode].where((e) => e.isNotEmpty).join(' – ')]
        .where((e) => e.isNotEmpty)
        .join(', ');
    final billExtra = <pw.InlineSpan>[];
    if (bill.partyGstin.isNotEmpty) {
      billExtra.add(const pw.TextSpan(text: 'GSTIN: '));
      billExtra.add(pw.TextSpan(text: bill.partyGstin, style: pw.TextStyle(font: f.bold)));
    }
    if (bill.partyPhone.isNotEmpty) {
      if (billExtra.isNotEmpty) billExtra.add(const pw.TextSpan(text: '  ·  '));
      billExtra.add(pw.TextSpan(text: 'Ph: ${bill.partyPhone}'));
    }

    // Ship To: separate address when given, otherwise the billing address.
    final shipState = bill.shipStateCode.isNotEmpty ? stateName(bill.shipStateCode) : partyState;
    final shipPin = bill.shipPincode.isNotEmpty ? bill.shipPincode : bill.partyPincode;
    final shipLines = bill.shipTo.isNotEmpty
        ? [...bill.shipTo.split('\n'), [shipState, shipPin].where((e) => e.isNotEmpty).join(' – ')]
        : [bill.partyAddress, cityLine];
    final shipExtra = <String>[
      if (bill.distanceKm > 0) 'Distance: ${bill.distanceKm} km',
      'Mode: ${transportModes[bill.transportMode] ?? 'Road'}',
    ].join('  ·  ');

    return pw.Row(crossAxisAlignment: pw.CrossAxisAlignment.start, children: [
      partyBox('Bill To', partyName, [bill.partyAddress, cityLine], billExtra),
      pw.SizedBox(width: 5 * mm),
      partyBox('Ship To', partyName, shipLines, [pw.TextSpan(text: shipExtra)]),
    ]);
  }

  pw.Widget items() {
    final head = st(size: 7.5, font: f.semiBold, color: PdfColors.white, spacing: 0.6);
    pw.Widget th(String t, {bool right = false}) => pw.Padding(
          padding: const pw.EdgeInsets.symmetric(horizontal: 2.5 * mm, vertical: 2.6 * mm),
          child: pw.Text(t.toUpperCase(), style: head, textAlign: right ? pw.TextAlign.right : pw.TextAlign.left),
        );
    pw.Widget td(String t, {bool right = false, pw.TextStyle? style}) => pw.Padding(
          padding: const pw.EdgeInsets.symmetric(horizontal: 2.5 * mm, vertical: 2.8 * mm),
          child: pw.Text(t, style: style ?? st(), textAlign: right ? pw.TextAlign.right : pw.TextAlign.left),
        );

    pw.Widget descCell(BillItem it) {
      final t = billText(lang, it.descriptionGu, it.description);
      const w = _contentW - (9 + 30 + 22 + 32) * mm - 5 * mm;
      return pw.Padding(
        padding: const pw.EdgeInsets.symmetric(horizontal: 2.5 * mm, vertical: 2.8 * mm),
        child: pw.Column(crossAxisAlignment: pw.CrossAxisAlignment.start, children: [
          txt(t.primary, maxWidth: w),
          if (t.secondary != null) ...[
            pw.SizedBox(height: 0.5 * mm),
            txt(t.secondary!, size: 7.8, color: _C.muted, maxWidth: w),
          ],
        ]),
      );
    }

    final units = bill.items.map((e) => e.unit).toSet();
    final sameUnit = units.length == 1 ? units.first : null;
    final totalQty = bill.items.fold<double>(0, (a, e) => a + e.qty);
    final totalAmt = bill.items.fold<double>(0, (a, e) => a + (e.amount != 0 ? e.amount : r2(e.qty * e.rate)));
    final bold = st(font: f.bold);

    const rowLine = pw.BoxDecoration(border: pw.Border(bottom: pw.BorderSide(color: _C.line, width: 0.75)));
    const zebraRow = pw.BoxDecoration(
        color: _C.zebra, border: pw.Border(bottom: pw.BorderSide(color: _C.line, width: 0.75)));

    return pw.Table(
      columnWidths: const {
        0: pw.FixedColumnWidth(9 * mm),
        1: pw.FlexColumnWidth(),
        2: pw.FixedColumnWidth(30 * mm),
        3: pw.FixedColumnWidth(22 * mm),
        4: pw.FixedColumnWidth(32 * mm),
      },
      children: [
        pw.TableRow(
          repeat: true,
          decoration: const pw.BoxDecoration(
            color: _C.sage,
            borderRadius: pw.BorderRadius.only(topLeft: pw.Radius.circular(2 * mm), topRight: pw.Radius.circular(2 * mm)),
          ),
          children: [
            th('#'),
            th('Description of Goods'),
            th('Qty', right: true),
            th('Rate (₹)', right: true),
            th('Amount (₹)', right: true),
          ],
        ),
        for (var i = 0; i < bill.items.length; i++)
          pw.TableRow(
            decoration: i.isOdd ? zebraRow : rowLine,
            children: [
              td('${i + 1}'),
              descCell(bill.items[i]),
              td('${Fmt.qty2(bill.items[i].qty)} ${bill.items[i].unit}', right: true),
              td(Fmt.amount(bill.items[i].rate), right: true),
              td(Fmt.amount(bill.items[i].amount != 0 ? bill.items[i].amount : r2(bill.items[i].qty * bill.items[i].rate)),
                  right: true),
            ],
          ),
        pw.TableRow(
          decoration: const pw.BoxDecoration(border: pw.Border(top: pw.BorderSide(color: _C.sage, width: 1.5))),
          children: [
            td(''),
            td('Total', style: bold),
            td(sameUnit == null ? Fmt.qty2(totalQty) : '${Fmt.qty2(totalQty)} $sameUnit', right: true, style: bold),
            td(''),
            td(Fmt.amount(totalAmt), right: true, style: bold),
          ],
        ),
      ],
    );
  }

  pw.Widget lower() {
    return pw.Row(crossAxisAlignment: pw.CrossAxisAlignment.start, children: [
      pw.Expanded(
        child: pw.Column(crossAxisAlignment: pw.CrossAxisAlignment.start, children: [
          pw.Container(
            width: double.infinity,
            padding: const pw.EdgeInsets.symmetric(horizontal: 4 * mm, vertical: 3.5 * mm),
            decoration: pw.BoxDecoration(color: _C.mist, borderRadius: pw.BorderRadius.circular(3 * mm)),
            child: pw.Column(crossAxisAlignment: pw.CrossAxisAlignment.start, children: [
              pw.Text('AMOUNT IN WORDS', style: lbl),
              pw.SizedBox(height: 0.8 * mm),
              pw.Text(amountInWords(bill.total), style: st(size: 9.5, font: f.semiBold, color: _C.forest)),
            ]),
          ),
          if (bill.hasTax) ...[pw.SizedBox(height: 4 * mm), hsnTable()],
        ]),
      ),
      pw.SizedBox(width: 6 * mm),
      pw.SizedBox(width: 72 * mm, child: totals()),
    ]);
  }

  /// HSN-wise tax summary. For manual-tax bills the stored CGST/SGST/IGST are spread over the HSN
  /// groups (see [hsnTaxRows]), so the columns and the total row tie to the stored bill totals.
  pw.Widget hsnTable() {
    final rows = hsnTaxRows(
      bill.items.map((e) => TaxLine(description: e.description, hsn: e.hsn, qty: e.qty, rate: e.rate, gstRate: e.gstRate)).toList(),
      discount: bill.discount,
      freight: bill.freight,
      isIgst: bill.isIgst,
      taxManual: bill.taxManual,
      cgst: bill.cgst,
      sgst: bill.sgst,
      igst: bill.igst,
    );
    final h = st(size: 6.8, font: f.semiBold, color: _C.muted, spacing: 0.6);
    final c = st(size: 8);
    final cb = st(size: 8, font: f.bold);
    pw.Widget cell(String t, pw.TextStyle style, {bool right = true}) => pw.Padding(
          padding: const pw.EdgeInsets.symmetric(horizontal: 2 * mm, vertical: 1.6 * mm),
          child: pw.Text(t, style: style, textAlign: right ? pw.TextAlign.right : pw.TextAlign.left),
        );
    const border = pw.BoxDecoration(border: pw.Border(bottom: pw.BorderSide(color: _C.line, width: 0.75)));
    const head = pw.BoxDecoration(
        color: _C.mist, borderRadius: pw.BorderRadius.all(pw.Radius.circular(1.5 * mm)));

    if (bill.taxManual) {
      // Typed amounts: no per-rate columns (they would not match), one column per tax head used.
      final heads = [
        if (bill.cgst > 0) ('CGST Amt', (HsnTaxRow r) => r.cgst, bill.cgst),
        if (bill.sgst > 0) ('SGST Amt', (HsnTaxRow r) => r.sgst, bill.sgst),
        if (bill.igst > 0) ('IGST Amt', (HsnTaxRow r) => r.igst, bill.igst),
      ];
      final taxable = rows.fold<double>(0, (a, r) => a + r.taxable);
      return pw.Column(crossAxisAlignment: pw.CrossAxisAlignment.start, children: [
        pw.Table(children: [
          pw.TableRow(decoration: head, children: [
            cell('HSN', h, right: false),
            cell('TAXABLE VALUE', h),
            for (final x in heads) cell(x.$1.toUpperCase(), h),
            cell('TOTAL TAX', h),
          ]),
          for (final r in rows)
            pw.TableRow(decoration: border, children: [
              cell(r.hsn.isEmpty ? '—' : r.hsn, c, right: false),
              cell(Fmt.amount(r.taxable), c),
              for (final x in heads) cell(Fmt.amount(x.$2(r)), c),
              cell(Fmt.amount(r.tax), c),
            ]),
          pw.TableRow(children: [
            cell('Total', cb, right: false),
            cell(Fmt.amount(r2(taxable)), cb),
            for (final x in heads) cell(Fmt.amount(x.$3), cb),
            cell(Fmt.amount(bill.tax), cb),
          ]),
        ]),
        pw.SizedBox(height: 1 * mm),
        pw.Text('GST amounts entered manually (${Fmt.rate(effectiveGstRate(bill.tax, bill.taxableValue))}% of taxable value).',
            style: st(size: 7, color: _C.muted)),
      ]);
    }

    final igst = bill.isIgst;
    final headers = igst
        ? ['HSN', 'Taxable Value', 'IGST Rate', 'IGST Amount', 'Total Tax']
        : ['HSN', 'Taxable Value', 'CGST', 'CGST Amt', 'SGST', 'SGST Amt', 'Total Tax'];
    return pw.Table(children: [
      pw.TableRow(
        decoration: head,
        children: [for (var i = 0; i < headers.length; i++) cell(headers[i].toUpperCase(), h, right: i > 0)],
      ),
      for (final r in rows)
        pw.TableRow(
          decoration: border,
          children: igst
              ? [
                  cell(r.hsn.isEmpty ? '—' : r.hsn, c, right: false),
                  cell(Fmt.amount(r.taxable), c),
                  cell('${Fmt.rate(r.gstRate)}%', c),
                  cell(Fmt.amount(r.igst), c),
                  cell(Fmt.amount(r.tax), c),
                ]
              : [
                  cell(r.hsn.isEmpty ? '—' : r.hsn, c, right: false),
                  cell(Fmt.amount(r.taxable), c),
                  cell('${Fmt.rate(r.gstRate / 2)}%', c),
                  cell(Fmt.amount(r.cgst), c),
                  cell('${Fmt.rate(r.gstRate / 2)}%', c),
                  cell(Fmt.amount(r.sgst), c),
                  cell(Fmt.amount(r.tax), c),
                ],
        ),
    ]);
  }

  pw.Widget totals() {
    final rates = bill.items.where((e) => e.gstRate > 0).map((e) => e.gstRate).toSet();
    final single = rates.length == 1 ? rates.first : null;
    String withRate(String name, double? r) => r == null ? name : '$name @ ${Fmt.rate(r)}%';
    // Manual tax: label each head with its effective rate on the taxable value.
    String headLabel(String name, double amount, double? autoRate) =>
        bill.taxManual ? withRate(name, effectiveGstRate(amount, bill.taxableValue)) : withRate(name, autoRate);

    pw.Widget row(String l, String r, {bool sep = false}) => pw.Container(
          padding: pw.EdgeInsets.only(top: sep ? 2.4 * mm : 1.7 * mm, bottom: 1.7 * mm),
          decoration: sep
              ? const pw.BoxDecoration(border: pw.Border(top: pw.BorderSide(color: _C.line, width: 0.75)))
              : null,
          child: pw.Row(mainAxisAlignment: pw.MainAxisAlignment.spaceBetween, children: [
            pw.Text(l, style: sep ? st(font: f.semiBold) : st(color: _C.muted)),
            pw.Text(r, style: sep ? st(font: f.semiBold) : st()),
          ]),
        );

    return pw.Column(crossAxisAlignment: pw.CrossAxisAlignment.stretch, children: [
      row('Sub Total', Fmt.amount(bill.subtotal)),
      row('Discount', Fmt.amount(bill.discount)),
      row('Freight', Fmt.amount(bill.freight)),
      row(bill.hasTax ? 'Taxable Value' : 'Net Value', Fmt.amount(bill.taxableValue), sep: true),
      if (bill.cgst > 0) row(headLabel('CGST', bill.cgst, single == null ? null : single / 2), Fmt.amount(bill.cgst)),
      if (bill.sgst > 0) row(headLabel('SGST', bill.sgst, single == null ? null : single / 2), Fmt.amount(bill.sgst)),
      if (bill.igst > 0) row(headLabel('IGST', bill.igst, single), Fmt.amount(bill.igst)),
      row('Round Off', Fmt.signed(bill.roundOff)),
      pw.SizedBox(height: 2.5 * mm),
      // Sage box sitting on a sand rule (the title bar motif).
      pw.Container(
        padding: const pw.EdgeInsets.only(bottom: 1.4 * mm),
        decoration: pw.BoxDecoration(color: _C.sand, borderRadius: pw.BorderRadius.circular(3 * mm)),
        child: pw.Container(
          padding: const pw.EdgeInsets.symmetric(horizontal: 4 * mm, vertical: 3.5 * mm),
          decoration: pw.BoxDecoration(color: _C.sage, borderRadius: pw.BorderRadius.circular(3 * mm)),
          child: pw.Row(mainAxisAlignment: pw.MainAxisAlignment.spaceBetween, children: [
            pw.Text('GRAND TOTAL', style: st(size: 7.5, font: f.semiBold, color: PdfColors.white, spacing: 1.5)),
            pw.Text('₹ ${Fmt.amount(bill.total)}', style: st(size: 15, font: f.bold, color: PdfColors.white)),
          ]),
        ),
      ),
    ]);
  }

  pw.Widget foot() {
    pw.Widget h4(String t) => pw.Padding(
          padding: const pw.EdgeInsets.only(bottom: 1.5 * mm),
          child: pw.Text(t.toUpperCase(), style: st(size: 7, font: f.bold, color: _C.sage, spacing: 1.5)),
        );
    pw.TextStyle p(String value) =>
        _isPlaceholder(value) ? st(size: 8.3, font: f.italic, color: _C.muted, height: 2.2) : st(size: 8.3, height: 2.2);
    String or(String k, String ph) => v(k).isEmpty ? ph : v(k);

    final bankName = or('bank_name', '[Bank name]');
    final acc = or('bank_account', '[Account no.]');
    final ifsc = or('bank_ifsc', '[IFSC]');
    final branch = or('bank_branch', '[Branch]');
    final terms = or('terms', '[Terms & conditions – to be confirmed by Sharmila Cotton West]');

    return pw.Container(
      padding: const pw.EdgeInsets.only(top: 4 * mm),
      decoration: const pw.BoxDecoration(
        border: pw.Border(top: pw.BorderSide(color: _C.line, width: 0.75, style: pw.BorderStyle.dashed)),
      ),
      child: pw.Row(crossAxisAlignment: pw.CrossAxisAlignment.start, children: [
        pw.Expanded(
          child: pw.Column(crossAxisAlignment: pw.CrossAxisAlignment.start, children: [
            h4('Bank Details'),
            hasGujarati(bankName) ? txt(bankName, size: 8.3, maxWidth: 55 * mm) : pw.Text(bankName, style: p(bankName)),
            pw.RichText(text: pw.TextSpan(style: st(size: 8.3), children: [
              const pw.TextSpan(text: 'A/c: '),
              pw.TextSpan(text: acc, style: p(acc)),
            ])),
            pw.RichText(text: pw.TextSpan(style: st(size: 8.3), children: [
              const pw.TextSpan(text: 'IFSC: '),
              pw.TextSpan(text: ifsc, style: p(ifsc)),
              const pw.TextSpan(text: ' · '),
              pw.TextSpan(text: branch, style: p(branch)),
            ])),
          ]),
        ),
        pw.SizedBox(width: 6 * mm),
        pw.Expanded(
          child: pw.Column(crossAxisAlignment: pw.CrossAxisAlignment.start, children: [
            h4('Terms & Conditions'),
            hasGujarati(terms) ? txt(terms, size: 8.3, maxWidth: 55 * mm) : pw.Text(terms, style: p(terms)),
          ]),
        ),
        pw.SizedBox(width: 6 * mm),
        pw.SizedBox(
          width: 62 * mm,
          height: 26 * mm,
          child: pw.Column(
            crossAxisAlignment: pw.CrossAxisAlignment.end,
            mainAxisAlignment: pw.MainAxisAlignment.spaceBetween,
            children: [
              pw.Text('For $company', style: st(size: 9.5, font: f.bold, color: _C.forest), textAlign: pw.TextAlign.right),
              pw.Container(
                width: 62 * mm,
                padding: const pw.EdgeInsets.only(top: 1.2 * mm),
                decoration: const pw.BoxDecoration(border: pw.Border(top: pw.BorderSide(color: _C.ink, width: 0.75))),
                child: pw.Text('Authorised Signatory', style: st(size: 8, color: _C.muted), textAlign: pw.TextAlign.right),
              ),
            ],
          ),
        ),
      ]),
    );
  }
}
