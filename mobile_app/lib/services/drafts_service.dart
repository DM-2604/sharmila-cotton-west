import 'dart:convert';

import 'package:flutter/foundation.dart';
import 'package:shared_preferences/shared_preferences.dart';
import 'package:uuid/uuid.dart';

import '../models/models.dart';
import 'bills_service.dart';

/// Offline bill drafts kept on the phone (shared_preferences JSON).
///
/// Every draft gets a `client_ref` UUID once, when it is first created. "Send to Website"
/// posts it with that `client_ref`, so a retry after a timeout never creates a duplicate:
/// the server answers with the existing bill and `duplicate: true`.
class DraftsService extends ChangeNotifier {
  static const _kDrafts = 'local_bill_drafts_v1';
  final SharedPreferences prefs;
  DraftsService(this.prefs);

  static String newClientRef() => const Uuid().v4();

  List<LocalDraft> get drafts {
    final raw = prefs.getString(_kDrafts);
    if (raw == null) return [];
    try {
      final list = (jsonDecode(raw) as List)
          .map((e) => LocalDraft.fromJson(Map<String, dynamic>.from(e as Map)))
          .toList();
      list.sort((a, b) => b.updatedAt.compareTo(a.updatedAt));
      return list;
    } catch (_) {
      return [];
    }
  }

  LocalDraft? find(String clientRef) {
    for (final d in drafts) {
      if (d.clientRef == clientRef) return d;
    }
    return null;
  }

  Future<void> save(String clientRef, Map<String, dynamic> payload) async {
    final list = drafts.where((d) => d.clientRef != clientRef).toList()
      ..add(LocalDraft(clientRef: clientRef, updatedAt: DateTime.now(), payload: {...payload, 'client_ref': clientRef}));
    await _write(list);
  }

  Future<void> remove(String clientRef) async {
    await _write(drafts.where((d) => d.clientRef != clientRef).toList());
  }

  Future<void> _write(List<LocalDraft> list) async {
    await prefs.setString(_kDrafts, jsonEncode(list.map((d) => d.toJson()).toList()));
    notifyListeners();
  }

  /// Sends a draft to the website. On success the local copy is removed.
  Future<({Bill bill, bool duplicate})> send(BillsService bills, LocalDraft d) async {
    final res = await bills.create({...d.payload, 'source': 'app', 'client_ref': d.clientRef});
    await remove(d.clientRef);
    return res;
  }
}
