import 'package:flutter/foundation.dart';
import 'package:shared_preferences/shared_preferences.dart';

/// App configuration persisted in shared_preferences.
///
/// The default API URL comes from `--dart-define=API_URL=https://...` at build time and
/// falls back to the live backend URL.
class AppConfig extends ChangeNotifier {
  static const defaultApiUrl = String.fromEnvironment(
    'API_URL',
    defaultValue: 'https://sharmila-cotton-west-backend-nine.vercel.app',
  );
  static const _kApiUrl = 'api_url';

  final SharedPreferences prefs;
  AppConfig(this.prefs) {
    // The server can no longer be changed from the app: drop any address saved by older versions.
    prefs.remove(_kApiUrl);
  }

  String get apiUrl => normalise(prefs.getString(_kApiUrl) ?? defaultApiUrl);

  Future<void> setApiUrl(String url) async {
    final v = normalise(url);
    if (v.isEmpty || v == normalise(defaultApiUrl)) {
      await prefs.remove(_kApiUrl);
    } else {
      await prefs.setString(_kApiUrl, v);
    }
    notifyListeners();
  }

  static String normalise(String url) {
    var v = url.trim();
    while (v.endsWith('/')) {
      v = v.substring(0, v.length - 1);
    }
    return v;
  }

  /// Turns a relative `/api/files/...` path into an absolute URL on the current API.
  String resolveUrl(String? url) {
    if (url == null || url.isEmpty) return '';
    if (url.startsWith('http://') || url.startsWith('https://')) return url;
    return '$apiUrl${url.startsWith('/') ? '' : '/'}$url';
  }
}
