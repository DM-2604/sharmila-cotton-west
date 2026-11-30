// Generates sample bill PDFs so the layout can be checked against design/bill-template.html.
//
//   flutter test test/bill_pdf_test.dart
//   pdftoppm -png -r 80 build/test_output/app-bill-gst.pdf build/test_output/app-bill-gst
//
// Output in build/test_output/: app-bill-gst.pdf (IGST), app-bill-nogst.pdf (no tax),
// app-bill-gujarati.pdf (bilingual, bill_language=both) and app-bill-gu-only.pdf.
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
  return BillPdfFonts.fromBytes(bytes);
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
  await (FontLoader('Inter')..addFont(f('Inter-Regular.ttf'))).load();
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

  test('formatPhone', () {
    expect(formatPhone('9726466743'), '+91 97264 66743');
    expect(formatPhone('+91 97264-66743'), '+91 97264 66743');
    expect(formatPhone(''), '');
  });
}
