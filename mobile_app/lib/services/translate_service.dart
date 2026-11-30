import '../core/api_client.dart';
import '../core/bilingual.dart';

/// `POST /api/translate` — dictionary + learned words + transliteration on the server.
class TranslateService {
  final ApiClient api;
  TranslateService(this.api);

  /// Returns the best suggestion in the other script, or null.
  Future<String?> suggest(String text, {String kind = 'name'}) async {
    final t = clean(text);
    if (t.isEmpty) return null;
    final res = await api.post('/api/translate', {'text': t, 'to': hasGujarati(t) ? 'en' : 'gu', 'kind': kind});
    final list = (res is Map ? res['suggestions'] : null) as List?;
    if (list == null || list.isEmpty) return null;
    final s = clean(list.first?.toString());
    return s.isEmpty ? null : s;
  }
}
