import 'dart:convert';

import 'package:flutter/foundation.dart';
import 'package:shared_preferences/shared_preferences.dart';

import '../core/api_client.dart';
import '../models/models.dart';

/// Holds the login session. The token is stored in shared_preferences
/// (see README for the flutter_secure_storage upgrade).
class AuthService extends ChangeNotifier {
  static const _kToken = 'auth_token';
  static const _kUser = 'auth_user';

  final ApiClient api;
  final SharedPreferences prefs;
  User? _user;
  bool _ready = false;

  AuthService(this.api, this.prefs) {
    api.onUnauthorised = () => logout();
  }

  bool get ready => _ready;
  bool get isLoggedIn => api.token != null && _user != null;
  User? get user => _user;
  bool get isAdmin => _user?.isAdmin ?? false;

  /// Restores a saved session and refreshes the user in the background.
  Future<void> init() async {
    final token = prefs.getString(_kToken);
    final userJson = prefs.getString(_kUser);
    if (token != null && userJson != null) {
      api.token = token;
      try {
        _user = User.fromJson(Map<String, dynamic>.from(jsonDecode(userJson) as Map));
      } catch (_) {
        api.token = null;
      }
    }
    _ready = true;
    notifyListeners();
    if (isLoggedIn) refreshMe();
  }

  Future<void> refreshMe() async {
    try {
      final me = await api.get('/api/auth/me');
      _user = User.fromJson(Map<String, dynamic>.from(me as Map));
      await prefs.setString(_kUser, jsonEncode(_user!.toJson()));
      notifyListeners();
    } on ApiException {
      // Offline is fine; a 401 triggers logout through onUnauthorised.
    }
  }

  Future<void> login(String username, String password) async {
    final res = await api.post('/api/auth/login', {'username': username.trim(), 'password': password});
    final map = Map<String, dynamic>.from(res as Map);
    api.token = map['token'] as String;
    _user = User.fromJson(Map<String, dynamic>.from(map['user'] as Map));
    await prefs.setString(_kToken, api.token!);
    await prefs.setString(_kUser, jsonEncode(_user!.toJson()));
    notifyListeners();
  }

  /// Change own login ID and/or password (blank new password = keep it). Any non-empty password is accepted.
  Future<void> changeLogin({required String oldPassword, String? newUsername, String newPassword = ''}) async {
    final res = await api.post('/api/auth/change-password',
        {'old_password': oldPassword, 'new_username': ?newUsername, 'new_password': newPassword});
    final u = res is Map ? res['user'] : null;
    if (u is Map) {
      _user = User.fromJson(Map<String, dynamic>.from(u));
      await prefs.setString(_kUser, jsonEncode(_user!.toJson()));
      notifyListeners();
    }
  }

  Future<void> logout() async {
    if (api.token == null && _user == null) return;
    api.token = null;
    _user = null;
    await prefs.remove(_kToken);
    await prefs.remove(_kUser);
    notifyListeners();
  }
}
