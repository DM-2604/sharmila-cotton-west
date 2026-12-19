import 'dart:async';
import 'dart:convert';

import 'package:http/http.dart' as http;
import 'package:http_parser/http_parser.dart';

import 'config.dart';
import 'net_error_web.dart' if (dart.library.io) 'net_error_io.dart';
import 'i18n.dart';

class ApiException implements Exception {
  final int status;
  final String message;
  final dynamic body;
  ApiException(this.status, this.message, [this.body]);

  bool get isNetwork => status == 0;
  bool get isUnauthorised => status == 401;

  @override
  String toString() => message;
}

/// Raw response for file downloads (CSV export).
class ApiFile {
  final List<int> bytes;
  final String? filename;
  final String? contentType;
  ApiFile(this.bytes, this.filename, this.contentType);
}

/// Thin JSON client for the SCW Worker API. Every error becomes an [ApiException]
/// with the server's `{error}` message (or a friendly network message).
class ApiClient {
  final AppConfig config;
  final http.Client _http;
  String? token;

  /// Called when the server answers 401 on an authenticated request (expired token).
  void Function()? onUnauthorised;

  static const timeout = Duration(seconds: 30);

  ApiClient(this.config, {http.Client? client}) : _http = client ?? http.Client();

  Uri uri(String path, [Map<String, dynamic>? query]) {
    final q = <String, String>{};
    query?.forEach((k, v) {
      if (v == null) return;
      final s = v.toString();
      if (s.isNotEmpty) q[k] = s;
    });
    final base = Uri.parse('${config.apiUrl}$path');
    return q.isEmpty ? base : base.replace(queryParameters: q);
  }

  Map<String, String> _headers({bool json = true}) => {
        if (json) 'Content-Type': 'application/json',
        'Accept': 'application/json',
        if (token != null) 'Authorization': 'Bearer $token',
      };

  Future<dynamic> get(String path, [Map<String, dynamic>? query]) =>
      _send(() => _http.get(uri(path, query), headers: _headers()));

  Future<dynamic> post(String path, [Object? body]) =>
      _send(() => _http.post(uri(path), headers: _headers(), body: jsonEncode(body ?? {})));

  Future<dynamic> put(String path, [Object? body]) =>
      _send(() => _http.put(uri(path), headers: _headers(), body: jsonEncode(body ?? {})));

  Future<dynamic> patch(String path, [Object? body]) =>
      _send(() => _http.patch(uri(path), headers: _headers(), body: jsonEncode(body ?? {})));

  Future<dynamic> delete(String path) => _send(() => _http.delete(uri(path), headers: _headers()));

  Future<ApiFile> download(String path, [Map<String, dynamic>? query]) async {
    final res = await _raw(() => _http.get(uri(path, query), headers: _headers(json: false)));
    if (res.statusCode >= 400) throw _error(res);
    String? filename;
    final cd = res.headers['content-disposition'];
    if (cd != null) {
      final m = RegExp(r'filename="?([^";]+)"?').firstMatch(cd);
      filename = m?.group(1);
    }
    return ApiFile(res.bodyBytes, filename, res.headers['content-type']);
  }

  Future<dynamic> upload(String path, List<int> bytes, String filename, {Map<String, String> fields = const {}}) async {
    final req = http.MultipartRequest('POST', uri(path))
      ..headers.addAll(_headers(json: false))
      ..fields.addAll(fields);
    final name = filename.isEmpty ? 'upload.jpg' : filename.split(RegExp(r'[/\\]')).last;
    req.files.add(http.MultipartFile.fromBytes('file', bytes,
        filename: name, contentType: _imageType(name)));
    return _send(() async => http.Response.fromStream(await _http.send(req)));
  }

  static MediaType _imageType(String name) {
    final ext = name.split('.').last.toLowerCase();
    const map = {'jpg': 'jpeg', 'jpeg': 'jpeg', 'png': 'png', 'webp': 'webp', 'gif': 'gif', 'avif': 'avif'};
    final sub = map[ext] ?? 'jpeg';
    return MediaType('image', sub);
  }

  Future<http.Response> _raw(Future<http.Response> Function() call) async {
    try {
      return await call().timeout(timeout);
    } on TimeoutException {
      throw ApiException(0, 'The server took too long to respond. Check your connection and try again.'.tr);
    } on http.ClientException catch (e) {
      throw ApiException(0, 'Network error: {e}'.trf({'e': e.message}));
    } catch (e) {
      final msg = platformNetworkError(e, config.apiUrl);
      if (msg != null) throw ApiException(0, msg);
      rethrow;
    }
  }

  Future<dynamic> _send(Future<http.Response> Function() call) async {
    final res = await _raw(call);
    if (res.statusCode >= 400) throw _error(res);
    if (res.body.isEmpty) return null;
    try {
      return jsonDecode(utf8.decode(res.bodyBytes));
    } catch (_) {
      throw ApiException(res.statusCode, 'Unexpected response from server'.tr);
    }
  }

  ApiException _error(http.Response res) {
    dynamic body;
    String message = 'Request failed ({code})'.trf({'code': res.statusCode});
    try {
      body = jsonDecode(utf8.decode(res.bodyBytes));
      if (body is Map && body['error'] != null) message = body['error'].toString();
    } catch (_) {}
    if (res.statusCode == 401 && token != null) onUnauthorised?.call();
    return ApiException(res.statusCode, message, body);
  }
}
