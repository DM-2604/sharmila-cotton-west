// Optional end-to-end check against a running SCW API (e.g. `wrangler dev` on :8787).
// Skipped unless SCW_API_URL, SCW_USER and SCW_PASS are set — credentials are never stored in code.
//
//   SCW_API_URL=http://localhost:8787 SCW_USER=admin SCW_PASS=... flutter test test/live_api_test.dart
//
// With SCW_LIVE_WRITE=1 it also creates a *draft* bill twice with the same client_ref
// (checks the duplicate:true idempotency), creates a draft with manual CGST/SGST (tax_manual),
// and deletes both again (admin only).
import 'dart:io';

import 'package:flutter/services.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:scw_app/core/api_client.dart';
import 'package:scw_app/core/bilingual.dart';
import 'package:scw_app/core/config.dart';
import 'package:scw_app/core/tax.dart';
import 'package:scw_app/models/models.dart';
import 'package:scw_app/services/auth_service.dart';
import 'package:scw_app/services/bills_service.dart';
import 'package:scw_app/services/drafts_service.dart';
import 'package:scw_app/services/parties_service.dart';
import 'package:scw_app/services/pdf_service.dart';
import 'package:scw_app/services/settings_service.dart';
import 'package:scw_app/services/translate_service.dart';
import 'package:shared_preferences/shared_preferences.dart';

void main() {
  final env = Platform.environment;
  final url = env['SCW_API_URL'];
  final user = env['SCW_USER'];
  final pass = env['SCW_PASS'];
  final skip = (url == null || user == null || pass == null) ? 'Set SCW_API_URL, SCW_USER and SCW_PASS to run' : null;

  TestWidgetsFlutterBinding.ensureInitialized();
  // flutter_test blocks real HTTP by default; this test needs the network.
  HttpOverrides.global = null;

  late ApiClient api;
  late AuthService auth;

  setUpAll(() async {
    if (skip != null) return;
    SharedPreferences.setMockInitialValues({});
    final prefs = await SharedPreferences.getInstance();
    final config = AppConfig(prefs);
    await config.setApiUrl(url!);
    api = ApiClient(config);
    auth = AuthService(api, prefs);
    await auth.login(user!, pass!);
    Future<ByteData> f(String n) async => ByteData.sublistView(File('assets/fonts/$n').readAsBytesSync());
    await (FontLoader('NotoSansGujarati')
          ..addFont(f('NotoSansGujarati-Regular.ttf'))
          ..addFont(f('NotoSansGujarati-SemiBold.ttf'))
          ..addFont(f('NotoSansGujarati-Bold.ttf')))
        .load();
  });

  test('login returns a user', () {
    expect(auth.isLoggedIn, isTrue);
    expect(auth.user!.username, isNotEmpty);
  }, skip: skip);

  test('translate suggests Gujarati for an English name', () async {
    final s = await TranslateService(api).suggest('Rameshbhai Patel');
    expect(s, isNotNull);
    expect(hasGujarati(s), isTrue);
  }, skip: skip);

  test('party search matches both scripts', () async {
    final svc = PartiesService(api);
    final en = await svc.list(q: 'Ramesh');
    final gu = await svc.list(q: 'રમેશ');
    expect(en, isNotEmpty);
    expect(gu.map((p) => p.id), containsAll(en.where((p) => p.nameGu.contains('રમેશ')).map((p) => p.id)));
    expect(en.first.label, contains(' · '));
  }, skip: skip);

  test('client preview matches server totals and bill PDF renders', () async {
    final bills = BillsService(api);
    final settings = await SettingsService(api).load();
    final page = await bills.list(BillFilter(q: 'SCW/2026-27/0004'));
    expect(page.items, isNotEmpty, reason: 'expects the seeded bill SCW/2026-27/0004');
    final bill = await bills.get(page.items.first.id);
    final t = calculateBill(
      items: bill.items
          .map((i) => TaxLine(description: i.description, hsn: i.hsn, qty: i.qty, rate: i.rate, gstRate: i.gstRate))
          .toList(),
      discount: bill.discount,
      freight: bill.freight,
      shipStateCode: bill.shipStateCode,
      partyStateCode: bill.partyStateCode,
      companyStateCode: (settings['state_code'] ?? '').isEmpty ? '24' : settings['state_code']!,
    );
    expect(t.total, bill.total);
    expect(t.tax, closeTo(bill.tax, 0.001));

    final fonts = <String, ByteData>{};
    BillPdfFonts.files.forEach((k, n) => fonts[k] = ByteData.sublistView(File('assets/fonts/$n').readAsBytesSync()));
    final bytes = await buildBillPdf(bill, settings, BillPdfFonts.fromBytes(fonts));
    Directory('build/test_output').createSync(recursive: true);
    File('build/test_output/live-${bill.billNo.replaceAll('/', '-')}.pdf').writeAsBytesSync(bytes);
    expect(bytes.length, greaterThan(10000));
  }, skip: skip);

  test('Send to Website is idempotent (client_ref)', () async {
    final bills = BillsService(api);
    final parties = await PartiesService(api).list();
    final ref = DraftsService.newClientRef();
    final payload = {
      'bill_date': '2026-11-30',
      'party_id': parties.first.id,
      'status': 'draft',
      'source': 'app',
      'client_ref': ref,
      'items': [
        {'description': 'App idempotency test', 'qty': 1, 'rate': 10, 'unit': 'KGS', 'gst_rate': 0},
      ],
    };
    final a = await bills.create(payload);
    final b = await bills.create(payload);
    expect(a.duplicate, isFalse);
    expect(b.duplicate, isTrue);
    expect(b.bill.id, a.bill.id);
    expect(a.bill.source, 'app');
    if (auth.isAdmin) await bills.delete(a.bill.id);
  }, skip: skip ?? (env['SCW_LIVE_WRITE'] == '1' ? null : 'Set SCW_LIVE_WRITE=1 to create/delete a test draft bill'));

  test('manual CGST/SGST: server stores typed amounts, Auto recalculates, PDF renders', () async {
    final bills = BillsService(api);
    final settings = await SettingsService(api).load();
    final company = (settings['state_code'] ?? '').isEmpty ? '24' : settings['state_code']!;
    final parties = await PartiesService(api).list();
    final payload = {
      'bill_date': '2026-11-30',
      'party_id': parties.first.id,
      'ship_state_code': company, // intra-state, whatever the party's state
      'status': 'draft',
      'source': 'app',
      'client_ref': DraftsService.newClientRef(),
      'tax_manual': true,
      'cgst': 300,
      'sgst': 300,
      'igst': 0,
      'items': [
        {'description': 'App manual tax test', 'hsn': '5202', 'qty': 100, 'rate': 100, 'unit': 'KGS', 'gst_rate': 5},
      ],
    };
    final created = (await bills.create(payload)).bill;
    try {
      expect(created.taxManual, isTrue);
      expect(created.taxableValue, 10000);
      expect(created.cgst, 300);
      expect(created.sgst, 300);
      expect(created.igst, 0);
      expect(created.total, 10600);
      expect(created.roundOff, 0);
      expect(created.items.single.amount, 10000);

      // The client mirror gives the same totals for the same typed amounts.
      final t = calculateBill(
        items: const [TaxLine(description: 'x', hsn: '5202', qty: 100, rate: 100, gstRate: 5)],
        shipStateCode: company,
        companyStateCode: company,
        taxManual: true,
        cgst: 300,
        sgst: 300,
      );
      expect(t.total, created.total);
      expect(t.roundOff, created.roundOff);

      // GET returns tax_manual too; the PDF shows the stored amounts.
      final fetched = await bills.get(created.id);
      expect(fetched.taxManual, isTrue);
      final fonts = <String, ByteData>{};
      BillPdfFonts.files.forEach((k, n) => fonts[k] = ByteData.sublistView(File('assets/fonts/$n').readAsBytesSync()));
      final bytes = await buildBillPdf(fetched, settings, BillPdfFonts.fromBytes(fonts));
      Directory('build/test_output').createSync(recursive: true);
      File('build/test_output/live-manual-tax.pdf').writeAsBytesSync(bytes);
      expect(bytes.length, greaterThan(10000));

      // "Auto": tax_manual false → the server recalculates (5 % of 10,000 = 250 + 250).
      final auto = await bills.update(created.id, {...payload..remove('client_ref')..remove('source'), 'tax_manual': false});
      expect(auto.taxManual, isFalse);
      expect(auto.cgst, 250);
      expect(auto.sgst, 250);
      expect(auto.total, 10500);
    } finally {
      if (auth.isAdmin) await bills.delete(created.id);
    }
  }, skip: skip ?? (env['SCW_LIVE_WRITE'] == '1' ? null : 'Set SCW_LIVE_WRITE=1 to create/delete a test draft bill'));
}
