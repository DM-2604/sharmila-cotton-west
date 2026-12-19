import 'package:flutter/material.dart';
import 'package:image_picker/image_picker.dart';
import 'package:provider/provider.dart';

import '../core/api_client.dart';
import '../services/products_service.dart';
import 'common.dart';
import '../core/i18n.dart';
import 'brand.dart';

/// Lets the user take/choose a photo and uploads it (`POST /api/uploads`).
/// When image storage is not configured (501) — or on request — asks for an image URL instead.
/// Returns the image URL, or null if cancelled.
Future<String?> pickAndUploadImage(BuildContext context, {required String folder}) async {
  final source = await showModalBottomSheet<String>(
    context: context,
    builder: (c) => SafeArea(
      child: Column(mainAxisSize: MainAxisSize.min, children: [
        ListTile(leading: const Icon(Icons.photo_camera_outlined), title: Text('Take photo'.tr), onTap: () => Navigator.pop(c, 'camera')),
        ListTile(leading: const Icon(Icons.photo_library_outlined), title: Text('Choose from gallery'.tr), onTap: () => Navigator.pop(c, 'gallery')),
        ListTile(leading: const Icon(Icons.link), title: Text('Paste image URL'.tr), onTap: () => Navigator.pop(c, 'url')),
      ]),
    ),
  );
  if (source == null || !context.mounted) return null;
  if (source == 'url') return askImageUrl(context);

  final XFile? picked;
  try {
    picked = await ImagePicker().pickImage(
      source: source == 'camera' ? ImageSource.camera : ImageSource.gallery,
      maxWidth: 2000,
      maxHeight: 2000,
      imageQuality: 85,
    );
  } catch (e) {
    if (context.mounted) showSnack(context, (source == 'camera' ? 'Could not open the camera: {e}'.tr : 'Could not open the gallery: {e}'.tr).trf({'e': e}), error: true);
    return null;
  }
  if (picked == null || !context.mounted) return null;

  final uploader = context.read<UploadService>();
  try {
    showDialog<void>(context: context, barrierDismissible: false, builder: (_) => const Center(child: BrandLoader(size: 84)));
    final url = await uploader.uploadImage(picked, folder: folder);
    if (context.mounted) Navigator.of(context, rootNavigator: true).pop();
    return url;
  } on ApiException catch (e) {
    if (!context.mounted) return null;
    Navigator.of(context, rootNavigator: true).pop();
    if (e.status == 501) {
      showSnack(context, 'Photo upload is not set up on the server yet. Paste an image URL instead.'.tr);
      return askImageUrl(context);
    }
    showSnack(context, e.message, error: true);
    return null;
  }
}

Future<String?> askImageUrl(BuildContext context) async {
  final ctrl = TextEditingController();
  final r = await showDialog<String>(
    context: context,
    builder: (c) => AlertDialog(
      title: Text('Image URL'.tr),
      content: TextField(
        controller: ctrl,
        autofocus: true,
        keyboardType: TextInputType.url,
        decoration: const InputDecoration(hintText: 'https://…/photo.jpg'),
      ),
      actions: [
        TextButton(onPressed: () => Navigator.pop(c), child: Text('Cancel'.tr)),
        FilledButton(onPressed: () => Navigator.pop(c, ctrl.text.trim()), child: Text('Use URL'.tr)),
      ],
    ),
  );
  if (r == null || r.isEmpty) return null;
  if (!(r.startsWith('http://') || r.startsWith('https://') || r.startsWith('/'))) {
    if (context.mounted) showSnack(context, 'Enter a full URL starting with https://'.tr, error: true);
    return null;
  }
  return r;
}
