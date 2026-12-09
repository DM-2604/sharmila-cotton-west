import 'dart:io';

import 'package:path_provider/path_provider.dart';
import 'package:share_plus/share_plus.dart';

Future<XFile> saveExportFile(String safeFilename, List<int> bytes, {String? mime}) async {
  final dir = await getApplicationDocumentsDirectory();
  final folder = Directory('${dir.path}/exports');
  if (!folder.existsSync()) folder.createSync(recursive: true);
  final file = File('${folder.path}/$safeFilename');
  await file.writeAsBytes(bytes, flush: true);
  return XFile(file.path, mimeType: mime);
}
