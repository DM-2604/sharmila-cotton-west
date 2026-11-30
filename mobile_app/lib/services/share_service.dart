import 'dart:convert';
import 'dart:io';
import 'dart:typed_data';

import 'package:path_provider/path_provider.dart';
import 'package:printing/printing.dart';
import 'package:share_plus/share_plus.dart';

import '../models/models.dart';
import 'pdf_service.dart';

/// Saving files and handing them to the Android share sheet / print service.
class ShareService {
  ShareService._();

  static String safeName(String s) => s.replaceAll(RegExp(r'[^A-Za-z0-9._-]+'), '-');

  /// Writes bytes to the app's documents folder (kept until the app is removed) and returns the file.
  static Future<File> saveFile(String filename, List<int> bytes) async {
    final dir = await getApplicationDocumentsDirectory();
    final folder = Directory('${dir.path}/exports');
    if (!folder.existsSync()) folder.createSync(recursive: true);
    final file = File('${folder.path}/${safeName(filename)}');
    await file.writeAsBytes(bytes, flush: true);
    return file;
  }

  static Future<void> shareFile(File file, {required String mime, String? text, String? subject}) async {
    await SharePlus.instance.share(ShareParams(
      files: [XFile(file.path, mimeType: mime)],
      text: text,
      subject: subject,
    ));
  }

  static Future<File> saveAndShare(String filename, List<int> bytes, {required String mime, String? text}) async {
    final f = await saveFile(filename, bytes);
    await shareFile(f, mime: mime, text: text, subject: filename);
    return f;
  }

  static Future<File> saveJson(String filename, Map<String, dynamic> json) =>
      saveFile(filename, utf8.encode(const JsonEncoder.withIndent('  ').convert(json)));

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
