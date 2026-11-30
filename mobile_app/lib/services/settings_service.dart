import 'package:flutter/foundation.dart';

import '../core/api_client.dart';
import '../models/models.dart';

/// Company profile / bank / terms from `/api/settings`, cached for the session.
class SettingsService extends ChangeNotifier {
  final ApiClient api;
  SettingsService(this.api);

  Map<String, String> _values = {};
  Future<Map<String, String>>? _loading;

  Map<String, String> get values => _values;
  String get companyStateCode => (_values['state_code'] ?? '').trim().isEmpty ? '24' : _values['state_code']!.trim();

  Future<Map<String, String>> load({bool force = false}) {
    if (!force && _values.isNotEmpty) return Future.value(_values);
    return _loading ??= _fetch().whenComplete(() => _loading = null);
  }

  Future<Map<String, String>> _fetch() async {
    final res = await api.get('/api/settings');
    _values = Map<String, dynamic>.from(res as Map).map((k, v) => MapEntry(k, asStr(v)));
    notifyListeners();
    return _values;
  }

  Future<void> save(Map<String, String> changes) async {
    final res = await api.put('/api/settings', changes);
    _values = Map<String, dynamic>.from(res as Map).map((k, v) => MapEntry(k, asStr(v)));
    notifyListeners();
  }

  void clear() => _values = {};
}
