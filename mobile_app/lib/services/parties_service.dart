import '../core/api_client.dart';
import '../models/models.dart';

class PartiesService {
  final ApiClient api;
  PartiesService(this.api);

  Future<List<Party>> list({String q = ''}) async {
    final res = await api.get('/api/parties', {'q': q});
    return (res as List).map((e) => Party.fromJson(Map<String, dynamic>.from(e as Map))).toList();
  }

  Future<Party> save(Party p) async {
    final res = p.id == null ? await api.post('/api/parties', p.toJson()) : await api.put('/api/parties/${p.id}', p.toJson());
    return Party.fromJson(Map<String, dynamic>.from(res as Map));
  }

  Future<void> delete(int id) => api.delete('/api/parties/$id');
}
