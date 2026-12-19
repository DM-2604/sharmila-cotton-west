// Generates sample bill PDFs so the layout can be checked against design/bill-template.html.
//
//   flutter test test/bill_pdf_test.dart
//   pdftoppm -png -r 80 build/test_output/app-bill-gst.pdf build/test_output/app-bill-gst
//
// Output in build/test_output/: app-bill-gst.pdf (IGST), app-bill-nogst.pdf (no tax),
// app-bill-gujarati.pdf (bilingual, bill_language=both), app-bill-gu-only.pdf and
// app-bill-manual-tax.pdf (CGST/SGST typed by hand, tax_manual = 1).
//
// When poppler's `pdftotext` is installed the text of the PDFs is checked too (no Bags column,
// manual HSN summary ties to the stored totals).
import 'dart:io';

import 'package:flutter/services.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:scw_app/models/models.dart';
import 'package:scw_app/services/pdf_service.dart';

BillPdfFonts loadFonts() {
  final bytes = <String, ByteData>{};
  BillPdfFonts.files.forEach((k, file) {
    bytes[k] = ByteData.sublistView(File('assets/fonts/$file').readAsBytesSync());
  });
  return BillPdfFonts.fromBytes(bytes, logo: File(BillPdfFonts.logoAsset).readAsBytesSync());
}

const settings = {
  'company_name': 'SHARMILA COTTON WEST',
  'tagline': 'Pure Cotton. Honest Trade.',
  'address': 'GIDC, Motipura, Himatnagar, Gujarat 383001',
  'city': 'Himatnagar',
  'state': 'Gujarat',
  'state_code': '24',
  'pincode': '383001',
  'gstin': '[GSTIN – to be added]',
  'phone': '9726466743',
  'email': '',
  'bank_name': '[Bank – to be added]',
  'terms': '[Terms & conditions – to be confirmed by Sharmila Cotton West]',
};

Map<String, dynamic> billJson({required bool gst}) => {
      'id': 1,
      'bill_no': 'SCW/2026-27/0001',
      'bill_date': '2026-11-30',
      'party_name': 'Demo Spinners Pvt. Ltd.',
      'party_gstin': '27AAACD1234E1Z2',
      'party_address': 'Plot 1, Textile Park, Bhiwandi',
      'party_city': '',
      'party_state': 'Maharashtra',
      'party_state_code': '27',
      'party_pincode': '421302',
      'party_phone': '98XXXXXX10',
      'ship_to': 'Godown 4, Kalher, Bhiwandi',
      'ship_pincode': '421302',
      'ship_state_code': '27',
      'vehicle_no': 'GJ09AB1234',
      'transporter_name': 'Sample Roadlines',
      'transport_mode': '1',
      'distance_km': 560,
      'lr_no': 'LR-5521',
      'is_igst': 1,
      'subtotal': 147647.5,
      'discount': 0,
      'freight': 500,
      'taxable_value': 148147.5,
      'cgst': 0,
      'sgst': 0,
      'igst': gst ? 7407.38 : 0,
      'round_off': gst ? 0.12 : 0.5,
      'total': gst ? 155555 : 148148,
      'status': 'final',
      'payment_status': 'unpaid',
      'eway_bill_no': '123456789012',
      'eway_status': 'generated',
      'items': [
        {'description': 'Cotton Comber Noil', 'hsn': '5202', 'bags': 20, 'qty': 1000.5, 'unit': 'KGS', 'rate': 95, 'amount': 95047.5, 'gst_rate': gst ? 5 : 0},
        {'description': 'Cotton Flat Strips', 'hsn': '5202', 'bags': 12, 'qty': 600, 'unit': 'KGS', 'rate': 62, 'amount': 37200, 'gst_rate': gst ? 5 : 0},
        {'description': 'Cotton Yarn Waste', 'hsn': '5202', 'bags': 8, 'qty': 400, 'unit': 'KGS', 'rate': 38.5, 'amount': 15400, 'gst_rate': gst ? 5 : 0},
      ],
    };

/// Registers the bundled fonts with the Flutter engine so Gujarati is shaped with real glyphs
/// (flutter_test otherwise uses the Ahem test font).
Future<void> loadEngineFonts() async {
  Future<ByteData> f(String n) async => ByteData.sublistView(File('assets/fonts/$n').readAsBytesSync());
  await (FontLoader('NotoSansGujarati')
        ..addFont(f('NotoSansGujarati-Regular.ttf'))
        ..addFont(f('NotoSansGujarati-SemiBold.ttf'))
        ..addFont(f('NotoSansGujarati-Bold.ttf')))
      .load();
  await (FontLoader('PlusJakartaSans')..addFont(f('PlusJakartaSans-Regular.ttf'))).load();
}

Map<String, dynamic> gujaratiBill() => {
      ...billJson(gst: false),
      'id': 4,
      'bill_no': 'SCW/2026-27/0004',
      'party_name': 'Rameshbhai Patel',
      'party_name_gu': 'રમેશભાઈ પટેલ',
      'party_gstin': '',
      'party_address': 'મુ. પો. પ્રાંતિજ, શ્રીનગર સોસાયટી',
      'party_state': 'Gujarat',
      'party_state_code': '24',
      'party_pincode': '383205',
      'ship_to': '',
      'ship_state_code': '',
      'ship_pincode': '',
      'transporter_name': 'શ્રી ક્ષેત્રપાલ ટ્રાન્સપોર્ટ',
      'eway_bill_no': '',
      'eway_status': 'none',
      'is_igst': 0,
      'subtotal': 147647.5,
      'items': [
        {'description': 'Cotton Comber Noil', 'description_gu': 'કપાસ કોમ્બર નોઈલ', 'bags': 20, 'qty': 1000.5, 'unit': 'KGS', 'rate': 95, 'amount': 95047.5, 'gst_rate': 0},
        {'description': 'Cotton Flat Strips', 'description_gu': 'કપાસ ફ્લેટ સ્ટ્રિપ્સ (પ્રીમિયમ)', 'bags': 12, 'qty': 600, 'unit': 'KGS', 'rate': 62, 'amount': 37200, 'gst_rate': 0},
        {'description': 'Cotton Yarn Waste', 'description_gu': 'સુતર વેસ્ટ – ક્ષતિ વગર', 'bags': 8, 'qty': 400, 'unit': 'KGS', 'rate': 38.5, 'amount': 15400, 'gst_rate': 0},
      ],
    };

/// Intra-state bill with CGST 300 + SGST 300 typed by hand on a taxable value of 10,000
/// (automatic would be 250 + 250 at 5 %).
Map<String, dynamic> manualTaxBill() => {
      ...billJson(gst: true),
      'id': 5,
      'bill_no': 'SCW/2026-27/0005',
      'party_name': 'Shree Krishna Gadla Bhandar',
      'party_gstin': '24ABCDE1234F1Z5',
      'party_address': 'Station Road, Idar',
      'party_state': 'Gujarat',
      'party_state_code': '24',
      'party_pincode': '383430',
      'ship_to': '',
      'ship_state_code': '',
      'ship_pincode': '',
      'distance_km': 32,
      'eway_bill_no': '',
      'eway_status': 'none',
      'is_igst': 0,
      'tax_manual': 1,
      'subtotal': 10000,
      'discount': 0,
      'freight': 0,
      'taxable_value': 10000,
      'cgst': 300,
      'sgst': 300,
      'igst': 0,
      'round_off': 0,
      'total': 10600,
      'items': [
        {'description': 'Cotton Mattress (Gadla) 4x6', 'hsn': '9404', 'bags': 0, 'qty': 20, 'unit': 'NOS', 'rate': 350, 'amount': 7000, 'gst_rate': 5},
        {'description': 'Cotton Cushion 16x16', 'hsn': '9404', 'qty': 30, 'unit': 'NOS', 'rate': 100, 'amount': 3000, 'gst_rate': 5},
      ],
    };

/// Text of a PDF via poppler's pdftotext, or null when the tool is not installed.
String? pdfText(String path) {
  try {
    final r = Process.runSync('pdftotext', ['-layout', path, '-']);
    return r.exitCode == 0 ? r.stdout as String : null;
  } on ProcessException {
    return null;
  }
}

void main() {
  TestWidgetsFlutterBinding.ensureInitialized();
  final fonts = loadFonts();
  setUpAll(loadEngineFonts);
  final out = Directory('build/test_output')..createSync(recursive: true);

  for (final gst in [true, false]) {
    test('generates bill PDF (${gst ? 'with IGST' : 'no GST'})', () async {
      final bytes = await buildBillPdf(Bill.fromJson(billJson(gst: gst)), settings, fonts);
      final file = File('${out.path}/app-bill-${gst ? 'gst' : 'nogst'}.pdf')..writeAsBytesSync(bytes);
      expect(bytes.length, greaterThan(10000));
      expect(String.fromCharCodes(bytes.sublist(0, 5)), '%PDF-');
      expect(file.existsSync(), isTrue);
    });
  }

  for (final lang in ['both', 'gu']) {
    test('generates bilingual bill PDF (bill_language=$lang)', () async {
      final bytes = await buildBillPdf(
        Bill.fromJson(gujaratiBill()),
        {...settings, 'company_name_gu': 'શર્મિલા કોટન વેસ્ટ', 'bill_language': lang},
        fonts,
      );
      File('${out.path}/${lang == 'both' ? 'app-bill-gujarati' : 'app-bill-gu-only'}.pdf').writeAsBytesSync(bytes);
      expect(bytes.length, greaterThan(10000));
    });
  }

  test('manual-tax bill: stored amounts, HSN summary ties, no Bags column', () async {
    final bytes = await buildBillPdf(Bill.fromJson(manualTaxBill()), settings, fonts);
    File('${out.path}/app-bill-manual-tax.pdf').writeAsBytesSync(bytes);
    expect(bytes.length, greaterThan(10000));
    final text = pdfText('${out.path}/app-bill-manual-tax.pdf');
    if (text == null) return markTestSkipped('pdftotext not installed');
    expect(text, contains('TAX INVOICE'));
    expect(text, contains('GST amounts entered manually'));
    expect(text, contains('TOTAL CGST'));
    expect(text, contains('3.00')); // CGST % = 300 / 10,000
    expect(text, contains('300.00'));
    expect(text, contains('600.00')); // HSN total tax = stored CGST + SGST
    expect(text, contains('10,600.00'));
    expect(text.toUpperCase(), isNot(contains('BAGS')));
  });

  test('no Bags column in any generated bill', () {
    for (final name in ['app-bill-gst', 'app-bill-nogst', 'app-bill-gujarati']) {
      final text = pdfText('${out.path}/$name.pdf');
      if (text == null) return markTestSkipped('pdftotext not installed');
      expect(text, contains('DESCRIPTION'), reason: name);
      expect(text, contains('HSN'), reason: name);
      expect(text.toUpperCase(), isNot(contains('BAGS')), reason: name);
    }
  });

  test('classic layout: copies, seller from settings, amounts in words', () async {
    final bytes = await buildBillPdf(Bill.fromJson(billJson(gst: true)),
        {...settings, 'bill_copies': '3', 'pan': 'ABCDE1234F', 'terms': '1. Subject to Himatnagar jurisdiction.\n2. Interest 24% p.a. after due date.'}, fonts);
    File('${out.path}/app-bill-classic.pdf').writeAsBytesSync(bytes);
    final text = pdfText('${out.path}/app-bill-classic.pdf');
    if (text == null) return markTestSkipped('pdftotext not installed');
    for (final label in copyLabels) {
      expect(text, contains(label));
    }
    expect(text, contains('SHARMILA COTTON WEST'));
    expect(text, contains('PAN NO : ABCDE1234F'));
    expect(text, contains('DETAIL OF RECEIVER'));
    expect(text, contains('Bill Amount In Words'));
    expect(text, contains('1. Subject to Himatnagar jurisdiction.'));
    expect('\f'.allMatches(text).length, greaterThanOrEqualTo(2)); // three pages
  });

  test('bill-book details: 3 phones, blessing line, PROPRIETOR, 6 conditions, bank', () async {
    final real = {...settings,
      'gstin': '24AAACT1234Q1Z9', 'pan': 'AAACT1234Q',
      'address': 'Plot 1, Test Estate,\nHimatnagar, Dist. Sabarkantha, Gujarat', 'pincode': '383001',
      'bill_phones': '9800000001, 9800000002, 9800000003, 9800000004', 'bill_header': '|| Jay Meldi Krupa ||', 'signatory': 'PROPRIETOR',
      'bank_name': 'TEST BANK', 'bank_account': '00001234567890', 'bank_ifsc': 'TEST0001234', 'bank_branch': 'Test Branch',
      'terms': 'We are not responsible for any Breakage / Damage / Shortage / Leakage in transit.\nOur responsibility ceases when the goods are delivered to the carrier.\nGoods once sold will not be accepted back.\nInterest @ 12% p.a. will be charged if invoice is not paid on or before due date.\nPayment should be made by A/c. RTGS/NEFT only.\nSubject to Himatnagar Jurisdiction.'};
    for (final n in [3, 40]) {
      final j = billJson(gst: true);
      j['items'] = [for (var i = 0; i < n; i++) {...(j['items'] as List).first as Map<String, dynamic>, 'description': 'Row ${i + 1}'}];
      final bytes = await buildBillPdf(Bill.fromJson(j), real, fonts);
      File('${out.path}/app-bill-book-$n.pdf').writeAsBytesSync(bytes);
      final text = pdfText('${out.path}/app-bill-book-$n.pdf');
      if (text == null) return markTestSkipped('pdftotext not installed');
      for (final want in ['Jay Meldi Krupa', 'Mo. 98000 00001', '98000 00003', 'GSTIN : 24AAACT1234Q1Z9', 'PAN NO : AAACT1234Q', 'PROPRIETOR', 'TEST0001234',
          '00001234567890', 'Subject to Himatnagar Jurisdiction', 'Row $n']) {
        expect(text, contains(want), reason: '$n rows: $want');
      }
    }
  });

  test('one copy by default (bill_copies not set)', () async {
    expect(billCopies(const {}), 1);
    expect(billCopies(const {'bill_copies': '2'}), 2);
    final bytes = await buildBillPdf(Bill.fromJson(billJson(gst: false)), settings, fonts);
    File('${out.path}/app-bill-one-copy.pdf').writeAsBytesSync(bytes);
    final text = pdfText('${out.path}/app-bill-one-copy.pdf');
    if (text == null) return markTestSkipped('pdftotext not installed');
    expect(text, isNot(contains('ORIGINAL FOR RECIPIENT'))); // no caption on a single copy
    expect(text, isNot(contains('DUPLICATE FOR TRANSPORTER')));
    expect(text, contains('BILL DATE'));
    expect(text, isNot(contains('CHALLAN NO')));
  });

  test('long bill flows onto continuation pages with every row printed', () async {
    final j = billJson(gst: true);
    final base = (j['items'] as List).first as Map<String, dynamic>;
    j['items'] = [for (var i = 0; i < 45; i++) {...base, 'description': 'Line item ${i + 1}'}];
    final bytes = await buildBillPdf(Bill.fromJson(j), {...settings, 'bill_copies': '1'}, fonts);
    File('${out.path}/app-bill-long.pdf').writeAsBytesSync(bytes);
    final text = pdfText('${out.path}/app-bill-long.pdf');
    if (text == null) return markTestSkipped('pdftotext not installed');
    expect(text, contains('Continued on next page'));
    expect(text, contains('Line item 1 '));
    expect(text, contains('Line item 45'));
    expect(text, contains('Bill Amount In Words'));
  });

  test('every row is printed for any bill length (pagination edge cases)', () async {
    final j = billJson(gst: true);
    final base = (j['items'] as List).first as Map<String, dynamic>;
    for (var n = 10; n <= 75; n++) {
      j['items'] = [for (var i = 0; i < n; i++) {...base, 'description': 'Row ${i + 1} end'}];
      final bytes = await buildBillPdf(Bill.fromJson(j), {...settings, 'bill_copies': '1'}, fonts);
      final f = File('${out.path}/app-bill-rows.pdf')..writeAsBytesSync(bytes);
      final text = pdfText(f.path);
      if (text == null) return markTestSkipped('pdftotext not installed');
      for (var i = 1; i <= n; i++) {
        expect(text, contains('Row $i end'), reason: '$n rows: row $i missing');
      }
      expect(text, contains('Bill Amount In Words'), reason: '$n rows: totals missing');
    }
  });

  test('panFromGstin / termLines', () {
    expect(panFromGstin('24ABRFM8194M1ZB'), 'ABRFM8194M');
    expect(panFromGstin('bad'), '');
    expect(termLines('1. A\n\n2) B\nC'), ['A', 'B', 'C']);
  });

  test('formatPhone', () {
    expect(formatPhone('9726466743'), '+91 97264 66743');
    expect(formatPhone('+91 97264-66743'), '+91 97264 66743');
    expect(formatPhone(''), '');
  });
}
