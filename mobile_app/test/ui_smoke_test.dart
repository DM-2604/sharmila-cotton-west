// Boots the real app with a mock HTTP client (canned API responses), drives the main screens,
// fails on any layout/render exception and saves phone-sized screenshots to build/screenshots/.
import 'dart:convert';
import 'dart:io';
import 'dart:ui' as ui;

import 'package:flutter/material.dart';
import 'package:flutter/rendering.dart';
import 'package:flutter/services.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:http/http.dart' as http;
import 'package:http/testing.dart';
import 'package:scw_app/main.dart';
import 'package:scw_app/screens/bills/bill_detail_screen.dart';
import 'package:shared_preferences/shared_preferences.dart';

final shotKey = GlobalKey();

Future<void> loadFonts() async {
  Future<ByteData> f(String path) async => ByteData.sublistView(File(path).readAsBytesSync());
  Future<void> family(String name, List<String> files) async {
    final l = FontLoader(name);
    for (final file in files) {
      l.addFont(f(file));
    }
    await l.load();
  }

  const a = 'assets/fonts';
  await family('PlusJakartaSans', [
    for (final w in ['Regular', 'Medium', 'SemiBold', 'Bold', 'ExtraBold']) '$a/PlusJakartaSans-$w.ttf',
  ]);
  await family('NotoSansGujarati',
      ['$a/NotoSansGujarati-Regular.ttf', '$a/NotoSansGujarati-SemiBold.ttf', '$a/NotoSansGujarati-Bold.ttf']);
  final icons = materialIconsFont();
  if (icons != null) await family('MaterialIcons', [icons.path]);
}

/// MaterialIcons-Regular.otf from the Flutter SDK cache: via FLUTTER_ROOT, or by walking up from
/// the flutter_tester binary (…/flutter/bin/cache/artifacts/engine/PLATFORM/flutter_tester).
File? materialIconsFont() {
  const rel = 'bin/cache/artifacts/material_fonts/MaterialIcons-Regular.otf';
  final root = Platform.environment['FLUTTER_ROOT'];
  if (root != null && File('$root/$rel').existsSync()) return File('$root/$rel');
  var dir = File(Platform.resolvedExecutable).parent;
  for (var i = 0; i < 8; i++) {
    final f = File('${dir.path}/$rel');
    if (f.existsSync()) return f;
    dir = dir.parent;
  }
  return null;
}

const user = {'id': 1, 'name': 'Admin', 'username': 'admin', 'role': 'admin'};
const party = {
  'id': 2, 'name': 'Rameshbhai Patel', 'name_gu': 'રમેશભાઈ પટેલ', 'city': 'Himatnagar', 'state': 'Gujarat',
  'state_code': '24', 'pincode': '383001', 'gstin': '',
};
const party2 = {
  'id': 3, 'name': 'Demo Spinners Pvt. Ltd.', 'name_gu': 'ડેમો સ્પિનર્સ પ્રા. લિ.', 'city': 'Bhiwandi',
  'state': 'Maharashtra', 'state_code': '27', 'pincode': '421302', 'gstin': '27AAACD1234E1Z2',
};
const product = {
  'id': 1, 'name': 'Cotton Comber Noil', 'name_gu': 'કપાસ કોમ્બર નોઈલ', 'hsn': '5202', 'unit': 'KGS', 'rate': 95,
  'gst_rate': 0, 'show_on_website': 1, 'category': 'Waste',
};
Map<String, dynamic> bill() => {
      'id': 4, 'bill_no': 'SCW/2026-27/0004', 'bill_date': '2026-11-30', 'party_id': 2,
      'party_name': 'Rameshbhai Patel', 'party_name_gu': 'રમેશભાઈ પટેલ', 'party_city': 'Himatnagar',
      'party_state': 'Gujarat', 'party_state_code': '24', 'party_pincode': '383001', 'vehicle_no': 'GJ09AB1234',
      'transporter_name': 'શ્રી ક્ષેત્રપાલ ટ્રાન્સપોર્ટ', 'transport_mode': '1', 'subtotal': 750, 'discount': 0, 'freight': 0,
      'taxable_value': 750, 'cgst': 0, 'sgst': 0, 'igst': 0, 'is_igst': 0, 'round_off': 0, 'total': 750,
      'status': 'final', 'payment_status': 'unpaid', 'eway_status': 'none', 'source': 'app',
      'items': [
        {'description': 'Cotton Comber Noil', 'description_gu': 'કપાસ કોમ્બર નોઈલ', 'hsn': '5202', 'bags': 1, 'qty': 10,
          'unit': 'KGS', 'rate': 75, 'amount': 750, 'gst_rate': 0},
      ],
    };

/// Intra-state bill with CGST 300 + SGST 300 typed by hand (tax_manual = 1).
Map<String, dynamic> manualBill() => {
      ...bill(),
      'id': 5, 'bill_no': 'SCW/2026-27/0005', 'subtotal': 10000, 'taxable_value': 10000, 'cgst': 300, 'sgst': 300,
      'igst': 0, 'tax_manual': 1, 'round_off': 0, 'total': 10600,
      'items': [
        {'description': 'Cotton Comber Noil', 'description_gu': 'કપાસ કોમ્બર નોઈલ', 'hsn': '5202', 'qty': 100, 'unit': 'KGS',
          'rate': 100, 'amount': 10000, 'gst_rate': 5},
      ],
    };

/// Bodies of POST /api/bills, for payload checks.
final posted = <Map<String, dynamic>>[];

http.Response j(Object body, [int status = 200]) =>
    http.Response.bytes(utf8.encode(jsonEncode(body)), status, headers: {'content-type': 'application/json'});

final ewbSaved = <Map<String, dynamic>>[];
var ewbEligible = false;
const ewbConfig = {
  'mode': 'sandbox',
  'sandbox': {'provider': 'Example GSP', 'api_base': 'https://sandbox.example.in', 'client_id': 'demo', 'username': 'scw_api',
    'gstin': '24AAACT1234Q1ZA', 'has_client_secret': true, 'has_password': true},
  'production': {'provider': '', 'api_base': '', 'client_id': '', 'username': '', 'gstin': '', 'has_client_secret': false, 'has_password': false},
};

final api = MockClient((req) async {
  final p = req.url.path;
  if (p == '/api/auth/me') return j(user);
  if (p == '/api/auth/login') return j({'token': 't', 'user': user});
  if (p == '/api/settings') return j({'company_name': 'SHARMILA COTTON WEST', 'state_code': '24', 'phone': '9726466743'});
  if (p == '/api/dashboard') {
    return j({
      'today': {'bills': 2, 'total': 148898}, 'month': {'bills': 4, 'total': 404221},
      'all_time': {'bills': 4, 'total': 404221, 'unpaid': 255323},
      'monthly': [
        {'month': '2026-08', 'bills': 3, 'total': 210000}, {'month': '2026-09', 'bills': 5, 'total': 320000},
        {'month': '2026-10', 'bills': 2, 'total': 150000}, {'month': '2026-11', 'bills': 4, 'total': 404221},
      ],
      'top_parties': [
        {'party_name': 'Demo Spinners Pvt. Ltd.', 'party_name_gu': 'ડેમો સ્પિનર્સ પ્રા. લિ.', 'bills': 2, 'total': 255323},
        {'party_name': 'Rameshbhai Patel', 'party_name_gu': 'રમેશભાઈ પટેલ', 'bills': 1, 'total': 750},
      ],
      'pending_eway_over_50k': 1,
    });
  }
  if (p == '/api/bills' && req.method == 'POST') {
    final body = Map<String, dynamic>.from(jsonDecode(req.body) as Map);
    posted.add(body);
    return j({...manualBill(), 'duplicate': false});
  }
  if (p == '/api/bills/5') return j(manualBill());
  if (p == '/api/bills') {
    return j({
      'items': [bill(), {...bill(), 'id': 3, 'bill_no': 'SCW/2026-27/0003', 'party_name': 'Demo Spinners Pvt. Ltd.',
        'party_name_gu': 'ડેમો સ્પિનર્સ પ્રા. લિ.', 'total': 155555, 'eway_status': 'generated', 'payment_status': 'paid', 'source': 'web'}],
      'page': 1, 'limit': 25, 'count': 2, 'pages': 1,
      'summary': {'bills': 2, 'taxable': 148897.5, 'tax': 7407.38, 'total': 156305},
    });
  }
  if (p == '/api/bills/4/eway-check' && ewbEligible) {
    return j({'eligible': true, 'mode': 'off', 'errors': [], 'warnings': [], 'preview': {
      'document': {'supply_type': 'Outward', 'sub_type': 'Supply', 'document_type': 'Tax Invoice', 'document_no': 'SCW/2026-27/0004', 'document_date': '30/11/2026'},
      'from': {'gstin': '24AAACT1234Q1ZA', 'place': 'Himatnagar', 'pincode': 383001, 'state': 'Gujarat (24)'},
      'to': {'gstin': 'URP', 'name': 'Rameshbhai Patel', 'place': 'Gandhinagar', 'pincode': 382010, 'state': 'Gujarat (24)'},
      'transport': {'mode': 'Road', 'distance_km': 80, 'vehicle_no': 'GJ09AB1234', 'part_b': true},
      'items': [{'hsn': '5202', 'name': 'Cotton', 'qty': 1000, 'unit': 'KGS', 'taxable': 95000, 'rate': 5}],
      'values': {'taxable': 95000, 'cgst': 2375, 'sgst': 2375, 'igst': 0, 'total': 99750},
    }});
  }
  if (p == '/api/bills/4/eway-check') {
    return j({'eligible': false, 'mode': 'off', 'errors': [
      {'section': 'Customer', 'message': 'Customer PIN code is missing or not 6 digits.', 'fix': 'customer'},
      {'section': 'Items', 'message': 'Item 1 "Cotton": HSN code is missing.', 'fix': 'product'},
    ], 'warnings': [{'section': 'Transport', 'message': 'Distance is 0 km: the portal will calculate it from the two PIN codes.', 'fix': 'bill'}]});
  }
  if (p == '/api/eway/config' && req.method == 'PUT') {
    ewbSaved.add(Map<String, dynamic>.from(jsonDecode(req.body) as Map));
    return j(ewbConfig);
  }
  if (p == '/api/eway/config') return j(ewbConfig);
  if (p == '/api/bills/4') return j(bill());
  if (p == '/api/parties') {
    final q = (req.url.queryParameters['q'] ?? '').toLowerCase();
    return j([party, party2].where((e) => q.isEmpty || '${e['name']} ${e['name_gu']}'.toLowerCase().contains(q)).toList());
  }
  if (p == '/api/products') return j([product]);
  if (p == '/api/gallery') return j([]);
  if (p == '/api/translate') return j({'to': 'gu', 'suggestions': ['રમેશભાઈ પટેલ']});
  return j({'error': 'not mocked: $p'}, 404);
});

Future<void> settle(WidgetTester t, [int frames = 8]) async {
  for (var i = 0; i < frames; i++) {
    await t.pump(const Duration(milliseconds: 150));
  }
}

Future<void> shot(WidgetTester t, String name) async {
  await settle(t);
  final ro = shotKey.currentContext!.findRenderObject()! as RenderRepaintBoundary;
  await t.runAsync(() async {
    final img = await ro.toImage(pixelRatio: 2.75);
    final data = await img.toByteData(format: ui.ImageByteFormat.png);
    Directory('build/screenshots').createSync(recursive: true);
    File('build/screenshots/$name.png').writeAsBytesSync(data!.buffer.asUint8List());
  });
}

Future<void> boot(WidgetTester t, {bool loggedIn = true, Size dp = const Size(392.7, 850.9), Map<String, Object> prefs = const {}}) async {
  t.view.devicePixelRatio = 2.75;
  t.view.physicalSize = dp * 2.75;
  addTearDown(t.view.reset);
  SharedPreferences.setMockInitialValues({if (loggedIn) ...{'auth_token': 't', 'auth_user': jsonEncode(user)}, ...prefs});
  final sp = await SharedPreferences.getInstance();
  await t.pumpWidget(RepaintBoundary(key: shotKey, child: buildApp(sp, client: api)));
  await t.pump(const Duration(milliseconds: 1500)); // splash
  await settle(t);
}

Finder taxField(String head) => find.byKey(ValueKey('tax-$head'));
String fieldText(WidgetTester t, Finder f) =>
    t.widget<EditableText>(find.descendant(of: f, matching: find.byType(EditableText))).controller.text;

Future<void> scrollTo(WidgetTester t, Finder f) async {
  await t.scrollUntilVisible(f, 250, scrollable: find.byType(Scrollable).first);
  await settle(t, 3);
}

/// Opens "New Bill" and fills customer Rameshbhai + Cotton Comber Noil (0 % GST; the rate is typed per bill).
Future<void> startNewBill(WidgetTester t) async {
  await t.tap(find.text('New Bill').first);
  await settle(t);
  await t.tap(find.text('Select customer / ગ્રાહક પસંદ કરો'));
  await settle(t);
  await t.tap(find.textContaining('રમેશભાઈ પટેલ · Rameshbhai Patel'));
  await settle(t);
  await t.tap(find.byTooltip('Select product'));
  await settle(t);
  await t.tap(find.textContaining('કપાસ કોમ્બર નોઈલ · Cotton Comber Noil'));
  await settle(t);
}

void main() {
  setUpAll(loadFonts);
  setUp(posted.clear);

  testWidgets('login screen', (t) async {
    await boot(t, loggedIn: false);
    expect(find.text('Staff login'), findsOneWidget);
    await shot(t, '01-login');
  });

  testWidgets('dashboard, bills, filters, bill detail, new bill with pickers', (t) async {
    await boot(t);
    expect(find.textContaining(RegExp(r'^Good (morning|afternoon|evening), Admin$')), findsOneWidget);
    expect(find.textContaining(RegExp(r', \d\d-\d\d-\d{4}$')), findsOneWidget); // weekday, DD-MM-YYYY
    expect(find.text("Today's sales"), findsOneWidget);
    expect(find.text('Monthly sales'), findsOneWidget);
    await shot(t, '02-dashboard');
    final top = find.textContaining('ડેમો સ્પિનર્સ પ્રા. લિ. · Demo Spinners');
    await t.scrollUntilVisible(top, 300, scrollable: find.byType(Scrollable).first);
    expect(top, findsOneWidget);
    await shot(t, '02b-dashboard-scrolled');

    await t.tap(find.text('Bills').last);
    await settle(t);
    expect(find.text('રમેશભાઈ પટેલ · Rameshbhai Patel'), findsWidgets);
    await shot(t, '03-bills');
    await t.tap(find.byTooltip('Filters'));
    await settle(t);
    expect(find.text('Filter bills'), findsOneWidget);
    await shot(t, '03b-bill-filters');
    await t.tap(find.text('Apply filters'));
    await settle(t);

    await t.tap(find.text('SCW/2026-27/0004'));
    await settle(t);
    expect(find.text('Not eligible for e-way bill'), findsOneWidget); // ₹750 bill with missing details: no create button
    expect(find.text('INVOICE'), findsOneWidget);
    expect(find.textContaining('bag'), findsNothing); // Bags removed from bill detail
    await shot(t, '04-bill-detail');
    await t.tap(find.byTooltip('Back'));
    await settle(t);

    await t.tap(find.text('New Bill').first);
    await settle(t);
    await t.tap(find.text('Select customer / ગ્રાહક પસંદ કરો'));
    await settle(t);
    await t.enterText(find.byType(TextField).last, 'રમેશ');
    await settle(t);
    expect(find.textContaining('રમેશભાઈ પટેલ · Rameshbhai Patel'), findsOneWidget);
    expect(find.textContaining('Demo Spinners'), findsNothing);
    await shot(t, '05-customer-picker');
    await t.tap(find.textContaining('રમેશભાઈ પટેલ · Rameshbhai Patel'));
    await settle(t);

    await t.tap(find.byTooltip('Select product'));
    await settle(t);
    await t.tap(find.textContaining('કપાસ કોમ્બર નોઈલ · Cotton Comber Noil'));
    await settle(t);
    expect(find.widgetWithText(TextFormField, 'Bags'), findsNothing); // Bags removed from item rows
    expect(fieldText(t, find.widgetWithText(TextFormField, 'Rate ₹')), ''); // rate is not copied from the product
    await t.enterText(find.widgetWithText(TextFormField, 'Qty (KGS)'), '1000.5');
    await t.enterText(find.widgetWithText(TextFormField, 'Rate ₹'), '95');
    await t.enterText(find.widgetWithText(TextFormField, 'Freight (₹)'), '500');
    await settle(t);
    await shot(t, '06-new-bill');
    final grand = find.text('₹95,548.00'); // 95,047.50 + 500 freight, no GST, rounded to the rupee
    await scrollTo(t, grand);
    expect(grand, findsOneWidget);
    expect(fieldText(t, taxField('cgst')), '0'); // auto: no GST on this product
    expect(find.text('Manual'), findsNothing);
    expect(find.text('Send to Website'), findsOneWidget);
    await shot(t, '06b-new-bill-total');
  });

  testWidgets('item name: type freely, suggestions link a product, rate stays empty', (t) async {
    await boot(t);
    await t.tap(find.text('New Bill').first);
    await settle(t);
    final nameField = find.byKey(const Key('item-name'));
    expect(find.widgetWithText(TextFormField, 'Type or select product'), findsOneWidget);

    // Suggestion from the product list
    await t.enterText(nameField, 'comber');
    await settle(t);
    await t.tap(find.textContaining('કપાસ કોમ્બર નોઈલ · Cotton Comber Noil').last);
    await settle(t);
    expect(fieldText(t, nameField), 'કપાસ કોમ્બર નોઈલ · Cotton Comber Noil');
    expect(fieldText(t, find.widgetWithText(TextFormField, 'Rate ₹')), '');
    await shot(t, '06c-item-suggestion');

    // Free text that is not a product
    await t.enterText(nameField, 'Loose cotton waste');
    await settle(t);
    expect(find.textContaining('Cotton Comber Noil'), findsNothing);
  });

  testWidgets('manual CGST/SGST: live total, Manual chip, Auto reset, payload', (t) async {
    await boot(t);
    await startNewBill(t);
    await t.enterText(find.widgetWithText(TextFormField, 'Qty (KGS)'), '100');
    await t.enterText(find.widgetWithText(TextFormField, 'Rate ₹'), '100');
    await settle(t);
    await scrollTo(t, taxField('igst'));
    expect(find.byKey(const ValueKey('grand-total')), findsOneWidget);
    expect(find.text('₹10,000.00'), findsWidgets);

    await t.enterText(taxField('cgst'), '300');
    await t.enterText(taxField('sgst'), '300');
    await settle(t);
    await scrollTo(t, find.byKey(const ValueKey('grand-total')));
    expect(t.widget<Text>(find.byKey(const ValueKey('grand-total'))).data, '₹10,600.00');
    expect(find.text('Manual'), findsOneWidget);
    expect(t.widget<Text>(find.byKey(const ValueKey('tax-effective'))).data, startsWith('Effective GST 6%'));
    await shot(t, '08-manual-tax');

    await t.tap(find.byKey(const ValueKey('tax-auto')));
    await settle(t);
    expect(find.text('Manual'), findsNothing);
    expect(fieldText(t, taxField('cgst')), '0');
    expect(fieldText(t, taxField('sgst')), '0');
    expect(t.widget<Text>(find.byKey(const ValueKey('grand-total'))).data, '₹10,000.00');

    // Manual again, then Send to Website: the payload carries tax_manual + amounts and no bags.
    await t.enterText(taxField('cgst'), '300');
    await t.enterText(taxField('sgst'), '300');
    await settle(t);
    await t.tap(find.text('Send to Website'));
    await settle(t, 12);
    expect(posted, hasLength(1));
    final body = posted.single;
    expect(body['tax_manual'], isTrue);
    expect(body['cgst'], 300);
    expect(body['sgst'], 300);
    expect(body['igst'], 0);
    expect(body['source'], 'app');
    expect(body['client_ref'], isNotEmpty);
    expect((body['items'] as List).single as Map, isNot(contains('bags')));
    // The created bill opens; its totals show the stored manual amounts.
    expect(find.text('SCW/2026-27/0005'), findsOneWidget);
    expect(find.text('Manual tax'), findsWidgets);
    await shot(t, '09-manual-bill-detail');
    await scrollTo(t, find.text('Effective GST'));
    expect(find.text('CGST @ 3%'), findsOneWidget);
    await shot(t, '09b-manual-bill-totals');
  });

  testWidgets('back from a changed bill: Stay, then system back → Save draft keeps manual tax', (t) async {
    await boot(t);
    await startNewBill(t);
    await t.enterText(find.widgetWithText(TextFormField, 'Qty (KGS)'), '100');
    await t.enterText(find.widgetWithText(TextFormField, 'Rate ₹'), '100');
    await settle(t);
    await scrollTo(t, taxField('igst'));
    await t.enterText(taxField('igst'), '450');
    await settle(t);

    await t.tap(find.byTooltip('Back'));
    await settle(t);
    expect(find.text('Unsaved changes'), findsOneWidget);
    expect(find.text('Stay'), findsOneWidget);
    expect(find.text('Discard'), findsOneWidget);
    expect(find.text('Save draft'), findsWidgets);
    await shot(t, '10-unsaved-dialog');
    await t.tap(find.text('Stay'));
    await settle(t);
    expect(find.text('New bill'), findsOneWidget); // still on the form

    await t.binding.handlePopRoute(); // Android system back
    await settle(t);
    expect(find.text('Unsaved changes'), findsOneWidget);
    await t.tap(find.descendant(of: find.byType(AlertDialog), matching: find.text('Save draft')));
    await settle(t);
    expect(find.text('New bill'), findsNothing);
    final prefs = await SharedPreferences.getInstance();
    final drafts = jsonDecode(prefs.getString('local_bill_drafts_v1')!) as List;
    final payload = (drafts.single as Map)['payload'] as Map;
    expect(payload['tax_manual'], isTrue);
    expect(payload['igst'], 450);
    expect(payload['cgst'], 0);
    expect(posted, isEmpty);

    // Re-opening the draft restores the typed amounts and the Manual state.
    await t.tap(find.text('Bills').last);
    await settle(t);
    await t.tap(find.textContaining('saved'));
    await settle(t);
    await scrollTo(t, taxField('igst'));
    expect(fieldText(t, taxField('igst')), '450.00');
    expect(find.text('Manual'), findsOneWidget);
    expect(find.text('₹10,450.00'), findsOneWidget);
  });

  testWidgets('editing a saved manual bill keeps tax_manual and its amounts', (t) async {
    await boot(t);
    await t.tap(find.text('Bills').last);
    await settle(t);
    navigatorKey.currentState!.push(MaterialPageRoute<void>(builder: (_) => const BillDetailScreen(billId: 5)));
    await settle(t);
    await t.tap(find.byType(PopupMenuButton<String>));
    await settle(t);
    await t.tap(find.text('Edit bill'));
    await settle(t);
    expect(find.text('Edit SCW/2026-27/0005'), findsOneWidget);
    await scrollTo(t, taxField('igst'));
    expect(fieldText(t, taxField('cgst')), '300.00');
    expect(fieldText(t, taxField('sgst')), '300.00');
    expect(find.text('Manual'), findsOneWidget);
    expect(t.widget<Text>(find.byKey(const ValueKey('grand-total'))).data, '₹10,600.00');
    await shot(t, '11-edit-manual-bill');
    // Back without changes leaves directly; after a change it asks Update / Discard / Stay.
    await t.enterText(taxField('cgst'), '310');
    await settle(t);
    await t.tap(find.byTooltip('Back'));
    await settle(t);
    expect(find.text('Update bill'), findsWidgets);
    await t.tap(find.text('Discard'));
    await settle(t);
    expect(find.text('SCW/2026-27/0005'), findsOneWidget);
  });

  testWidgets('other screens: products, gallery, settings, customers', (t) async {
    await boot(t);
    await t.tap(find.text('Products').last);
    await settle(t);
    await shot(t, '12-products');
    await t.tap(find.text('Gallery').last);
    await settle(t);
    expect(find.text('No product photos'), findsOneWidget);
    await shot(t, '13-gallery-empty');
    await t.tap(find.text('Settings').last);
    await settle(t);
    await shot(t, '14-settings');
    await t.tap(find.text('Customers'));
    await settle(t);
    await shot(t, '15-customers');
  });

  testWidgets('e-way bill: not-eligible check lists what to fix, grouped by section', (t) async {
    await boot(t);
    await t.tap(find.text('Bills').last);
    await settle(t);
    await t.tap(find.text('SCW/2026-27/0004'));
    await settle(t);
    expect(find.text('Create E-Way Bill'), findsNothing); // no create button for an ineligible bill
    await t.tap(find.text('Not eligible for e-way bill'));
    await settle(t);
    expect(find.text('Not eligible for an e-way bill yet'), findsWidgets);
    expect(find.text('CUSTOMER'), findsWidgets);
    expect(find.text('ITEMS'), findsWidgets);
    expect(find.textContaining('PIN code is missing'), findsWidgets);
    expect(find.textContaining('Distance is 0 km'), findsOneWidget);
    await shot(t, '16-ewb-not-eligible');
  });

  testWidgets('e-way bill: eligible bill shows the details and the create button', (t) async {
    ewbEligible = true;
    addTearDown(() => ewbEligible = false);
    await boot(t);
    await t.tap(find.text('Bills').last);
    await settle(t);
    await t.tap(find.text('SCW/2026-27/0004'));
    await settle(t);
    expect(find.text('Create E-Way Bill'), findsOneWidget);
    await scrollTo(t, find.text('E-way bill details'));
    expect(find.text('URP (unregistered)'), findsOneWidget);
    expect(find.text('GJ09AB1234'), findsOneWidget);
    // Create does nothing until the details are ticked as checked.
    await t.tap(find.text('Create E-Way Bill'));
    await settle(t, 3);
    expect(find.textContaining('tick “I have checked these details” first'), findsOneWidget);
    await scrollTo(t, find.byKey(const ValueKey('ewb-tick')));
    await t.tap(find.byKey(const ValueKey('ewb-tick')));
    await settle(t, 3);
    expect(t.widget<CheckboxListTile>(find.byKey(const ValueKey('ewb-tick'))).value, isTrue);
    await shot(t, '16b-ewb-details');
  });

  testWidgets('e-way bill connection: secrets are never shown, only replaced or removed', (t) async {
    ewbSaved.clear();
    await boot(t);
    await t.tap(find.text('Settings').last);
    await settle(t);
    await scrollTo(t, find.text('E-way bill connection'));
    await t.tap(find.text('E-way bill connection'));
    await settle(t);
    // Only the selected mode (sandbox) is shown: login first, provider details folded away when complete.
    expect(find.text('Saved ✓ – type to replace'), findsOneWidget); // the API password
    expect(find.text('Production (live)'), findsNothing);
    expect(find.text('Complete'), findsOneWidget);
    expect(find.text('scw_api'), findsOneWidget);
    await shot(t, '17-ewb-connection');
    await t.tap(find.text('Save connection'));
    await settle(t);
    expect(ewbSaved, hasLength(1));
    final sb = ewbSaved.single['sandbox'] as Map;
    expect(sb.containsKey('password'), isFalse); // untouched secret is not sent
    expect(sb['username'], 'scw_api');
    expect(ewbSaved.single['mode'], 'sandbox');
  });

  // Small phone (360 × 740 dp): every main screen must lay out without overflow.
  testWidgets('360dp phone: no overflow on main screens', (t) async {
    await boot(t, loggedIn: false, dp: const Size(360, 740));
    await shot(t, 's01-login');
    await t.enterText(find.widgetWithText(TextFormField, 'Username'), 'admin');
    await t.enterText(find.widgetWithText(TextFormField, 'Password'), 'x');
    await t.tap(find.text('Log in'));
    await settle(t);
    await shot(t, 's02-dashboard');
    await t.tap(find.text('Bills').last);
    await settle(t);
    await shot(t, 's03-bills');
    await t.tap(find.text('SCW/2026-27/0004'));
    await settle(t);
    await shot(t, 's04-bill-detail');
    await t.tap(find.byTooltip('Back'));
    await settle(t);
    await startNewBill(t);
    await t.enterText(find.widgetWithText(TextFormField, 'Qty (KGS)'), '1000.5');
    await t.enterText(find.widgetWithText(TextFormField, 'Rate ₹'), '95');
    await settle(t);
    await scrollTo(t, taxField('igst'));
    await t.enterText(taxField('cgst'), '12345.67');
    await settle(t);
    await shot(t, 's05-new-bill-tax');
    await t.tap(find.byTooltip('Back'));
    await settle(t);
    await t.tap(find.text('Discard'));
    await settle(t);
    for (final tab in ['Products', 'Gallery', 'Settings']) {
      await t.tap(find.text(tab).last);
      await settle(t);
    }
    await shot(t, 's06-settings');
  });

  // Phone set to Gujarati: the app follows it; every main screen lays out on a small phone.
  testWidgets('Gujarati phone: app follows phone language, no overflow, switch back to English', (t) async {
    t.platformDispatcher.localesTestValue = const [Locale('gu', 'IN')];
    addTearDown(t.platformDispatcher.clearLocalesTestValue);
    await boot(t, loggedIn: false, dp: const Size(360, 740));
    expect(find.text('સ્ટાફ લૉગિન'), findsOneWidget);
    await t.tap(find.text('લૉગિન કરો')); // empty form → messages in Gujarati
    await settle(t);
    expect(find.text('તમારું યુઝરનેમ લખો'), findsOneWidget);
    expect(find.text('તમારો પાસવર્ડ લખો'), findsOneWidget);
    await shot(t, 'gu01-login');
    await t.enterText(find.widgetWithText(TextFormField, 'યુઝરનેમ'), 'admin');
    await t.enterText(find.widgetWithText(TextFormField, 'પાસવર્ડ'), 'x');
    await t.tap(find.text('લૉગિન કરો'));
    await settle(t);
    await shot(t, 'gu02-dashboard');
    await t.tap(find.text('બિલ').last);
    await settle(t);
    await shot(t, 'gu03-bills');
    await t.tap(find.text('SCW/2026-27/0004'));
    await settle(t);
    await shot(t, 'gu04-bill-detail');
    await t.tap(find.byTooltip('પાછા'));
    await settle(t);
    await t.tap(find.text('નવું બિલ').first);
    await settle(t);
    await shot(t, 'gu05-new-bill');
    await t.tap(find.byTooltip('પાછા'));
    await settle(t);
    for (final tab in ['ઉત્પાદનો', 'ગેલેરી', 'સેટિંગ્સ']) {
      await t.tap(find.text(tab).last);
      await settle(t);
    }
    await shot(t, 'gu06-settings');
    // Settings → App language → English: the whole app switches at once.
    await scrollTo(t, find.text('ઍપની ભાષા'));
    await t.tap(find.text('ઍપની ભાષા'));
    await settle(t);
    await t.tap(find.text('English'));
    await settle(t);
    expect(find.text('App language'), findsOneWidget);
    expect(find.text('Settings').last, findsOneWidget);
    expect(find.text('Bills'), findsWidgets);
  });

  testWidgets('App language set to ગુજરાતી in Settings overrides an English phone', (t) async {
    await boot(t, prefs: {'app_language': 'gu'});
    expect(find.text('નવું બિલ'), findsWidgets);
    expect(find.text('હોમ'), findsOneWidget);
  });

  testWidgets('customer form suggests Gujarati name', (t) async {
    await boot(t);
    await t.tap(find.text('Settings').last);
    await settle(t);
    await t.tap(find.text('Customers'));
    await settle(t);
    await t.tap(find.text('New customer'));
    await settle(t);
    await t.enterText(find.widgetWithText(TextFormField, 'Name (English)'), 'Rameshbhai   Patel');
    await t.pump(const Duration(milliseconds: 700)); // 600 ms debounce
    await settle(t);
    expect(find.text('રમેશભાઈ પટેલ'), findsOneWidget);
    expect(find.text('suggested'), findsOneWidget);
    await shot(t, '07-customer-form');
  });
}
