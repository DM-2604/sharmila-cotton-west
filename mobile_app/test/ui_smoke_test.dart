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
  await family('Inter', ['$a/Inter-Regular.ttf', '$a/Inter-Medium.ttf', '$a/Inter-SemiBold.ttf', '$a/Inter-Bold.ttf']);
  await family('PlayfairDisplay', ['$a/PlayfairDisplay-SemiBold.ttf', '$a/PlayfairDisplay-Bold.ttf']);
  await family('NotoSansGujarati',
      ['$a/NotoSansGujarati-Regular.ttf', '$a/NotoSansGujarati-SemiBold.ttf', '$a/NotoSansGujarati-Bold.ttf']);
  final sdk = Platform.environment['FLUTTER_ROOT'] ?? '';
  final icons = File('$sdk/bin/cache/artifacts/material_fonts/MaterialIcons-Regular.otf');
  if (icons.existsSync()) await family('MaterialIcons', [icons.path]);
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

http.Response j(Object body, [int status = 200]) =>
    http.Response.bytes(utf8.encode(jsonEncode(body)), status, headers: {'content-type': 'application/json'});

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
  if (p == '/api/bills') {
    return j({
      'items': [bill(), {...bill(), 'id': 3, 'bill_no': 'SCW/2026-27/0003', 'party_name': 'Demo Spinners Pvt. Ltd.',
        'party_name_gu': 'ડેમો સ્પિનર્સ પ્રા. લિ.', 'total': 155555, 'eway_status': 'generated', 'payment_status': 'paid', 'source': 'web'}],
      'page': 1, 'limit': 25, 'count': 2, 'pages': 1,
      'summary': {'bills': 2, 'taxable': 148897.5, 'tax': 7407.38, 'total': 156305},
    });
  }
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

Future<void> boot(WidgetTester t, {bool loggedIn = true}) async {
  t.view.physicalSize = const Size(1080, 2340);
  t.view.devicePixelRatio = 2.75;
  addTearDown(t.view.reset);
  SharedPreferences.setMockInitialValues(loggedIn ? {'auth_token': 't', 'auth_user': jsonEncode(user)} : {});
  final prefs = await SharedPreferences.getInstance();
  await t.pumpWidget(RepaintBoundary(key: shotKey, child: buildApp(prefs, client: api)));
  await t.pump(const Duration(milliseconds: 1500)); // splash
  await settle(t);
}

void main() {
  setUpAll(loadFonts);

  testWidgets('login screen', (t) async {
    await boot(t, loggedIn: false);
    expect(find.text('Staff login'), findsOneWidget);
    await shot(t, '01-login');
  });

  testWidgets('dashboard, bills, bill detail, new bill with pickers', (t) async {
    await boot(t);
    expect(find.text('MONTHLY SALES'), findsOneWidget);
    await shot(t, '02-dashboard');
    final top = find.textContaining('ડેમો સ્પિનર્સ પ્રા. લિ. · Demo Spinners');
    await t.scrollUntilVisible(top, 300, scrollable: find.byType(Scrollable).first);
    expect(top, findsOneWidget);

    await t.tap(find.text('Bills').last);
    await settle(t);
    expect(find.text('રમેશભાઈ પટેલ · Rameshbhai Patel'), findsWidgets);
    await shot(t, '03-bills');

    await t.tap(find.text('SCW/2026-27/0004'));
    await settle(t);
    expect(find.text('Create E-Way Bill'), findsOneWidget);
    expect(find.text('INVOICE'), findsOneWidget);
    await shot(t, '04-bill-detail');
    await t.pageBack();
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

    await t.tap(find.text('Select product / ઉત્પાદન'));
    await settle(t);
    await t.tap(find.textContaining('કપાસ કોમ્બર નોઈલ · Cotton Comber Noil'));
    await settle(t);
    await t.enterText(find.widgetWithText(TextFormField, 'Qty (KGS)'), '1000.5');
    await t.enterText(find.widgetWithText(TextFormField, 'Freight (₹)'), '500');
    await settle(t);
    await shot(t, '06-new-bill');
    final grand = find.text('₹95,548.00'); // 95,047.50 + 500 freight, no GST, rounded to the rupee
    await t.scrollUntilVisible(grand, 300, scrollable: find.byType(Scrollable).first);
    expect(grand, findsOneWidget);
    expect(find.textContaining('CGST'), findsNothing); // zero tax rows hidden
    expect(find.text('Send to Website'), findsOneWidget);
    await shot(t, '06b-new-bill-total');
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
