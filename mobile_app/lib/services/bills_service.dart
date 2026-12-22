import '../core/api_client.dart';
import '../models/models.dart';

/// Result of `POST /api/bills/:id/eway-bill`.
class EwayResult {
  final String mode; // api (live, saved) | sandbox (test, not saved) | json (upload on the portal)
  final String? ewayBillNo;
  final String? filename;
  final Map<String, dynamic>? json;
  final Bill? bill;
  final String? note;
  const EwayResult({required this.mode, this.ewayBillNo, this.filename, this.json, this.bill, this.note});
}

/// One finding of the e-way bill check. `fix`: settings | bill | customer | product | null.
class EwayIssue {
  final String section;
  final String message;
  final String? fix;
  const EwayIssue(this.section, this.message, this.fix);
  factory EwayIssue.fromJson(dynamic j) => j is Map
      ? EwayIssue(asStr(j['section']), asStr(j['message']), j['fix'] == null ? null : asStr(j['fix']))
      : EwayIssue('', j.toString(), null);
}

/// `GET /api/bills/:id/eway-check`: errors stop the e-way bill, warnings only need a look.
class EwayCheck {
  final bool eligible;
  final List<EwayIssue> errors;
  final List<EwayIssue> warnings;
  final String mode; // off | sandbox | production
  final bool belowThreshold; // bill amount under Settings → e-way bill amount (₹50,000)
  final num minAmount;
  final Map<String, dynamic>? preview; // details as they will be filed
  const EwayCheck(this.eligible, this.errors, this.warnings, this.mode,
      {this.belowThreshold = false, this.minAmount = 50000, this.preview});
  /// Only the amount rule fails: nothing to fix, an e-way bill is simply not needed.
  bool get notNeeded => !eligible && belowThreshold && errors.length == 1;
  factory EwayCheck.fromJson(Map<String, dynamic> j) => EwayCheck(
        j['eligible'] == true,
        [for (final e in (j['errors'] as List? ?? const [])) EwayIssue.fromJson(e)],
        [for (final e in (j['warnings'] as List? ?? const [])) EwayIssue.fromJson(e)],
        asStr(j['mode']).isEmpty ? 'off' : asStr(j['mode']),
        belowThreshold: j['below_threshold'] == true,
        minAmount: (j['min_amount'] as num?) ?? 50000,
        preview: j['preview'] is Map ? Map<String, dynamic>.from(j['preview'] as Map) : null,
      );
}

class EwayValidationException implements Exception {
  final List<EwayIssue> errors;
  final List<EwayIssue> warnings;
  EwayValidationException(this.errors, [this.warnings = const []]);
  @override
  String toString() => errors.map((e) => e.message).join('\n');
}

class BillsService {
  final ApiClient api;
  BillsService(this.api);

  Future<Dashboard> dashboard() async =>
      Dashboard.fromJson(Map<String, dynamic>.from(await api.get('/api/dashboard') as Map));

  Future<BillPage> list(BillFilter f, {int page = 1, int limit = 25}) async {
    final res = await api.get('/api/bills', {...f.toQuery(), 'page': page, 'limit': limit});
    return BillPage.fromJson(Map<String, dynamic>.from(res as Map));
  }

  Future<ApiFile> export(BillFilter f, {bool withItems = false}) =>
      api.download('/api/bills/export', {...f.toQuery(), if (withItems) 'items': 1});

  Future<Bill> get(int id) async => Bill.fromJson(Map<String, dynamic>.from(await api.get('/api/bills/$id') as Map));

  /// Creates a bill. Returns the bill and whether the server already had this client_ref.
  Future<({Bill bill, bool duplicate})> create(Map<String, dynamic> payload) async {
    final res = Map<String, dynamic>.from(await api.post('/api/bills', payload) as Map);
    return (bill: Bill.fromJson(res), duplicate: res['duplicate'] == true);
  }

  Future<Bill> update(int id, Map<String, dynamic> payload) async =>
      Bill.fromJson(Map<String, dynamic>.from(await api.put('/api/bills/$id', payload) as Map));

  Future<Bill> setPayment(int id, String status) async =>
      Bill.fromJson(Map<String, dynamic>.from(await api.patch('/api/bills/$id/payment', {'payment_status': status}) as Map));

  /// [ewbCancelled]: the user confirmed the e-way bill was (or will be) cancelled on the portal.
  Future<Bill> cancel(int id, {bool ewbCancelled = false}) async =>
      Bill.fromJson(Map<String, dynamic>.from(await api.post('/api/bills/$id/cancel', {'ewb_cancelled': ewbCancelled}) as Map));

  Future<void> delete(int id) => api.delete('/api/bills/$id');

  Future<EwayCheck> checkEway(int id) async =>
      EwayCheck.fromJson(Map<String, dynamic>.from(await api.get('/api/bills/$id/eway-check') as Map));

  Future<EwayResult> createEway(int id) async {
    try {
      final res = Map<String, dynamic>.from(await api.post('/api/bills/$id/eway-bill') as Map);
      if (res['mode'] == 'sandbox') {
        return EwayResult(mode: 'sandbox', ewayBillNo: asStr(res['eway_bill_no']), note: asStr(res['note']));
      }
      if (res['mode'] == 'api') {
        return EwayResult(
          mode: 'api',
          ewayBillNo: asStr(res['eway_bill_no']),
          bill: res['bill'] == null ? null : Bill.fromJson(Map<String, dynamic>.from(res['bill'] as Map)),
        );
      }
      return EwayResult(
        mode: 'json',
        filename: asStr(res['filename']),
        json: Map<String, dynamic>.from(res['json'] as Map),
      );
    } on ApiException catch (e) {
      if (e.status == 422 && e.body is Map && (e.body as Map)['errors'] is List) {
        final b = e.body as Map;
        throw EwayValidationException(
          [for (final x in (b['issues'] ?? b['errors']) as List) EwayIssue.fromJson(x)],
          [for (final x in (b['warnings'] as List? ?? const [])) EwayIssue.fromJson(x)],
        );
      }
      rethrow;
    }
  }

  Future<Map<String, dynamic>> ewayJson(int id) async =>
      Map<String, dynamic>.from(await api.get('/api/bills/$id/eway-json') as Map);

  Future<Bill> saveEwayNo(int id, String no, {String? date, String? validUpto}) async => Bill.fromJson(
        Map<String, dynamic>.from(await api.put('/api/bills/$id/eway-bill', {
          'eway_bill_no': no,
          if (date != null && date.isNotEmpty) 'eway_bill_date': date,
          if (validUpto != null && validUpto.isNotEmpty) 'eway_valid_upto': validUpto,
        }) as Map),
      );
}
