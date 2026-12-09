import 'package:flutter/material.dart';
import 'package:provider/provider.dart';

import '../../core/api_client.dart';
import '../../core/config.dart';
import '../../widgets/common.dart';

/// Edit the API base URL (stored in shared_preferences) with a connection test.
Future<void> showApiUrlDialog(BuildContext context) async {
  final config = context.read<AppConfig>();
  final api = context.read<ApiClient>();
  final ctrl = TextEditingController(text: config.apiUrl);
  String? status;
  bool testing = false;

  await showDialog<void>(
    context: context,
    builder: (c) => StatefulBuilder(
      builder: (c, setState) {
        Future<void> test() async {
          setState(() {
            testing = true;
            status = null;
          });
          final old = config.apiUrl;
          try {
            await config.setApiUrl(ctrl.text);
            final r = await api.get('/api/health');
            status = (r is Map && r['ok'] == true) ? '✓ Connected' : 'Unexpected response';
          } catch (e) {
            status = errorText(e);
          } finally {
            await config.setApiUrl(old);
            setState(() => testing = false);
          }
        }

        return AlertDialog(
          title: const Text('Server (API URL)'),
          content: Column(mainAxisSize: MainAxisSize.min, crossAxisAlignment: CrossAxisAlignment.start, children: [
            TextField(
              controller: ctrl,
              keyboardType: TextInputType.url,
              decoration: const InputDecoration(
                labelText: 'API URL',
                hintText: 'https://sharmila-cotton-west-backend-nine.vercel.app',
              ),
            ),
            const SizedBox(height: 8),
            const Text('Default: ${AppConfig.defaultApiUrl}', style: TextStyle(fontSize: 12)),
            if (status != null) ...[const SizedBox(height: 8), Text(status!)],
          ]),
          actions: [
            TextButton(onPressed: testing ? null : test, child: const Text('Test')),
            TextButton(
              onPressed: () {
                ctrl.text = AppConfig.defaultApiUrl;
              },
              child: const Text('Reset'),
            ),
            FilledButton(
              onPressed: () async {
                await config.setApiUrl(ctrl.text);
                if (c.mounted) Navigator.pop(c);
              },
              child: const Text('Save'),
            ),
          ],
        );
      },
    ),
  );
}
