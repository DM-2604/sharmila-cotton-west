import 'dart:convert';
import 'dart:typed_data';

import 'package:printing/printing.dart';
import 'package:share_plus/share_plus.dart';

import '../models/models.dart';
import 'pdf_service.dart';
import 'share_saver_web.dart' if (dart.library.io) 'share_saver_io.dart';

/// Saving files and handing them to the platform share sheet / print service.
class ShareService {
  ShareService._();

  static String safeName(String s) => s.replaceAll(RegExp(r'[^A-Za-z0-9._-]+'), '-');

  /// Writes bytes to the app's documents folder on mobile (or in-memory XFile on web).
  static Future<XFile> saveFile(String filename, List<int> bytes, {String? mime}) =>
      saveExportFile(safeName(filename), bytes, mime: mime);

  static Future<void> shareFile(XFile file, {required String mime, String? text, String? subject}) async {
    await SharePlus.instance.share(ShareParams(
      files: [file],
      text: text,
      subject: subject,
    ));
  }

  static Future<XFile> saveAndShare(String filename, List<int> bytes, {required String mime, String? text}) async {
    final f = await saveFile(filename, bytes, mime: mime);
    await shareFile(f, mime: mime, text: text, subject: filename);
    return f;
  }

  static Future<XFile> saveJson(String filename, Map<String, dynamic> json) =>
      saveFile(filename, utf8.encode(const JsonEncoder.withIndent('  ').convert(json)), mime: 'application/json');

  static Future<Uint8List> billPdf(Bill bill, Map<String, String> settings) async =>
      buildBillPdf(bill, settings, await BillPdfFonts.fromAssets());

  static String billFileName(Bill bill) => 'Bill-${safeName(bill.billNo.replaceAll('/', '-'))}.pdf';

  static Future<void> printBill(Bill bill, Map<String, String> settings) async {
    final bytes = await billPdf(bill, settings);
    await Printing.layoutPdf(name: billFileName(bill), onLayout: (_) async => bytes);
  }

  static Future<void> shareBill(Bill bill, Map<String, String> settings) async {
    final bytes = await billPdf(bill, settings);
    await saveAndShare(billFileName(bill), bytes,
        mime: 'application/pdf',
        text: 'Bill ${bill.billNo} — ${settings['company_name'] ?? 'Sharmila Cotton West'}');
  }
}
