import 'dart:typed_data';

import 'package:share_plus/share_plus.dart';

Future<XFile> saveExportFile(String safeFilename, List<int> bytes, {String? mime}) async =>
    XFile.fromData(Uint8List.fromList(bytes), name: safeFilename, mimeType: mime);
