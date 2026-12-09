import 'package:image_picker/image_picker.dart';

import '../core/api_client.dart';
import '../models/models.dart';

class ProductsService {
  final ApiClient api;
  ProductsService(this.api);

  Future<List<Product>> list({String q = ''}) async {
    final res = await api.get('/api/products', {'q': q});
    return (res as List).map((e) => Product.fromJson(Map<String, dynamic>.from(e as Map))).toList();
  }

  Future<Product> save(Product p) async {
    final res = p.id == null ? await api.post('/api/products', p.toJson()) : await api.put('/api/products/${p.id}', p.toJson());
    return Product.fromJson(Map<String, dynamic>.from(res as Map));
  }

  Future<Product> setVisible(Product p, bool visible) async {
    final res = await api.put('/api/products/${p.id}', {'show_on_website': visible ? 1 : 0});
    return Product.fromJson(Map<String, dynamic>.from(res as Map));
  }

  Future<void> delete(int id) => api.delete('/api/products/$id');
}

/// Image upload to R2. Throws ApiException(501) when R2 is not configured,
/// in which case the UI offers to paste an image URL instead.
class UploadService {
  final ApiClient api;
  UploadService(this.api);

  Future<String> uploadImage(XFile file, {required String folder}) async {
    final bytes = await file.readAsBytes();
    final res = await api.upload('/api/uploads', bytes, file.name, fields: {'folder': folder});
    return asStr((res as Map)['url']);
  }
}
