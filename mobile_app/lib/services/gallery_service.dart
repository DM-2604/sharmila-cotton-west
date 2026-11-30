import '../core/api_client.dart';
import '../models/models.dart';

class GalleryService {
  final ApiClient api;
  GalleryService(this.api);

  Future<List<GalleryItem>> list(String type) async {
    final res = await api.get('/api/gallery', {'type': type});
    return (res as List).map((e) => GalleryItem.fromJson(Map<String, dynamic>.from(e as Map))).toList();
  }

  Future<GalleryItem> save(GalleryItem g) async {
    final res = g.id == null ? await api.post('/api/gallery', g.toJson()) : await api.put('/api/gallery/${g.id}', g.toJson());
    return GalleryItem.fromJson(Map<String, dynamic>.from(res as Map));
  }

  Future<void> delete(int id) => api.delete('/api/gallery/$id');
}
