// Plain data models for the SCW API. Parsing is lenient because D1 returns numbers as
// int or double and optional text columns as null.

import '../core/bilingual.dart';

double asDouble(dynamic v) {
  if (v == null) return 0;
  if (v is num) return v.toDouble();
  return double.tryParse(v.toString()) ?? 0;
}

int asInt(dynamic v) {
  if (v == null) return 0;
  if (v is int) return v;
  if (v is num) return v.toInt();
  return int.tryParse(v.toString()) ?? 0;
}

int? asIntOrNull(dynamic v) => v == null ? null : asInt(v);

String asStr(dynamic v) => v == null ? '' : v.toString();

/// D1 returns 0/1, drafts store true/false.
bool asBool(dynamic v) => v is bool ? v : (v is num ? v != 0 : (v?.toString() == 'true' || v?.toString() == '1'));

String? nullIfEmpty(String? s) => clean(s).isEmpty ? null : clean(s);

class User {
  final int id;
  final String name;
  final String username;
  final String role;
  const User({required this.id, required this.name, required this.username, required this.role});

  bool get isAdmin => role == 'admin';

  factory User.fromJson(Map<String, dynamic> j) =>
      User(id: asInt(j['id']), name: asStr(j['name']), username: asStr(j['username']), role: asStr(j['role']));

  Map<String, dynamic> toJson() => {'id': id, 'name': name, 'username': username, 'role': role};
}

class Party {
  final int? id;
  final String name;
  final String nameGu;
  final String gstin;
  final String address;
  final String city;
  final String state;
  final String stateCode;
  final String pincode;
  final String phone;
  final String email;

  const Party({
    this.id,
    required this.name,
    this.nameGu = '',
    this.gstin = '',
    this.address = '',
    this.city = '',
    this.state = '',
    this.stateCode = '',
    this.pincode = '',
    this.phone = '',
    this.email = '',
  });

  factory Party.fromJson(Map<String, dynamic> j) => Party(
        id: asIntOrNull(j['id']),
        name: asStr(j['name']),
        nameGu: asStr(j['name_gu']),
        gstin: asStr(j['gstin']),
        address: asStr(j['address']),
        city: asStr(j['city']),
        state: asStr(j['state']),
        stateCode: asStr(j['state_code']),
        pincode: asStr(j['pincode']),
        phone: asStr(j['phone']),
        email: asStr(j['email']),
      );

  /// "રમેશભાઈ પટેલ · Rameshbhai Patel"
  String get label => bilingualLabel(nameGu, name);

  Map<String, dynamic> toJson() => {
        'name': clean(name),
        'name_gu': clean(nameGu),
        'gstin': clean(gstin).replaceAll(' ', '').toUpperCase(),
        'address': cleanMultiline(address),
        'city': clean(city),
        'state': clean(state),
        'state_code': clean(stateCode),
        'pincode': clean(pincode).replaceAll(' ', ''),
        'phone': clean(phone),
        'email': clean(email),
      };
}

class Product {
  final int? id;
  final String name;
  final String nameGu;
  final String category;
  final String description;
  final String hsn;
  final String unit;
  final double rate;
  final double gstRate;
  final String imageUrl;
  final bool showOnWebsite;
  final int sortOrder;

  const Product({
    this.id,
    required this.name,
    this.nameGu = '',
    this.category = '',
    this.description = '',
    this.hsn = '',
    this.unit = 'KGS',
    this.rate = 0,
    this.gstRate = 0,
    this.imageUrl = '',
    this.showOnWebsite = true,
    this.sortOrder = 0,
  });

  factory Product.fromJson(Map<String, dynamic> j) => Product(
        id: asIntOrNull(j['id']),
        name: asStr(j['name']),
        nameGu: asStr(j['name_gu']),
        category: asStr(j['category']),
        description: asStr(j['description']),
        hsn: asStr(j['hsn']),
        unit: j['unit'] == null || asStr(j['unit']).isEmpty ? 'KGS' : asStr(j['unit']),
        rate: asDouble(j['rate']),
        gstRate: asDouble(j['gst_rate']),
        imageUrl: asStr(j['image_url']),
        showOnWebsite: asInt(j['show_on_website'] ?? 1) == 1,
        sortOrder: asInt(j['sort_order']),
      );

  String get label => bilingualLabel(nameGu, name);

  Map<String, dynamic> toJson() => {
        'name': clean(name),
        'name_gu': clean(nameGu),
        'category': clean(category),
        'description': cleanMultiline(description),
        'hsn': clean(hsn).replaceAll(' ', ''),
        'unit': unit,
        'rate': rate,
        'gst_rate': gstRate,
        'image_url': clean(imageUrl),
        'show_on_website': showOnWebsite ? 1 : 0,
        'sort_order': sortOrder,
      };
}

class GalleryItem {
  final int? id;
  final String type; // product | memory
  final String title;
  final String caption;
  final String album;
  final String imageUrl;
  final int? productId;
  final String takenOn;
  final int sortOrder;

  const GalleryItem({
    this.id,
    required this.type,
    this.title = '',
    this.caption = '',
    this.album = '',
    required this.imageUrl,
    this.productId,
    this.takenOn = '',
    this.sortOrder = 0,
  });

  factory GalleryItem.fromJson(Map<String, dynamic> j) => GalleryItem(
        id: asIntOrNull(j['id']),
        type: asStr(j['type']).isEmpty ? 'memory' : asStr(j['type']),
        title: asStr(j['title']),
        caption: asStr(j['caption']),
        album: asStr(j['album']),
        imageUrl: asStr(j['image_url']),
        productId: asIntOrNull(j['product_id']),
        takenOn: asStr(j['taken_on']),
        sortOrder: asInt(j['sort_order']),
      );

  Map<String, dynamic> toJson() => {
        'type': type,
        'title': clean(title),
        'caption': cleanMultiline(caption),
        'album': clean(album),
        'image_url': clean(imageUrl),
        'product_id': productId,
        'taken_on': nullIfEmpty(takenOn),
        'sort_order': sortOrder,
      };
}

class BillItem {
  final int? productId;
  final String description;
  final String descriptionGu;
  final String hsn;
  final double qty;
  final String unit;
  final double rate;
  final double amount;
  final double gstRate;

  const BillItem({
    this.productId,
    required this.description,
    this.descriptionGu = '',
    this.hsn = '',
    required this.qty,
    this.unit = 'KGS',
    required this.rate,
    double? amount,
    this.gstRate = 0,
  }) : amount = amount ?? 0;

  factory BillItem.fromJson(Map<String, dynamic> j) => BillItem(
        productId: asIntOrNull(j['product_id']),
        description: asStr(j['description']),
        descriptionGu: asStr(j['description_gu']),
        hsn: asStr(j['hsn']),
        qty: asDouble(j['qty']),
        unit: asStr(j['unit']).isEmpty ? 'KGS' : asStr(j['unit']),
        rate: asDouble(j['rate']),
        amount: asDouble(j['amount']),
        gstRate: asDouble(j['gst_rate']),
      );

  String get label => bilingualLabel(descriptionGu, description);

  Map<String, dynamic> toJson() => {
        'product_id': productId,
        'description': clean(description),
        'description_gu': clean(descriptionGu),
        'hsn': hsn,
        'qty': qty,
        'unit': unit,
        'rate': rate,
        'gst_rate': gstRate,
      };
}

class Bill {
  final Map<String, dynamic> raw;
  final List<BillItem> items;
  Bill(this.raw, this.items);

  factory Bill.fromJson(Map<String, dynamic> j) => Bill(
        Map<String, dynamic>.from(j),
        ((j['items'] as List?) ?? const []).map((e) => BillItem.fromJson(Map<String, dynamic>.from(e as Map))).toList(),
      );

  String s(String k) => asStr(raw[k]);
  double d(String k) => asDouble(raw[k]);

  int get id => asInt(raw['id']);
  String get billNo => s('bill_no');
  String get billDate => s('bill_date');
  int? get partyId => asIntOrNull(raw['party_id']);
  String get partyName => s('party_name');
  String get partyNameGu => s('party_name_gu');
  String get partyLabel => bilingualLabel(partyNameGu, partyName);
  String get partyGstin => s('party_gstin');
  String get partyAddress => s('party_address');
  String get partyCity => s('party_city');
  String get partyState => s('party_state');
  String get partyStateCode => s('party_state_code');
  String get partyPincode => s('party_pincode');
  String get partyPhone => s('party_phone');
  String get shipTo => s('ship_to');
  String get shipPincode => s('ship_pincode');
  String get shipStateCode => s('ship_state_code');
  String get vehicleNo => s('vehicle_no');
  String get transporterName => s('transporter_name');
  String get transporterId => s('transporter_id');
  String get transportMode => s('transport_mode').isEmpty ? '1' : s('transport_mode');
  int get distanceKm => asInt(raw['distance_km']);
  String get lrNo => s('lr_no');
  String get lrDate => s('lr_date');
  bool get isIgst => asInt(raw['is_igst']) == 1;
  double get subtotal => d('subtotal');
  double get discount => d('discount');
  double get freight => d('freight');
  double get taxableValue => d('taxable_value');
  double get cgst => d('cgst');
  double get sgst => d('sgst');
  double get igst => d('igst');
  double get tax => cgst + sgst + igst;

  /// CGST/SGST/IGST were typed by staff instead of calculated.
  bool get taxManual => asBool(raw['tax_manual']);
  bool get hasTax => tax > 0;
  double get roundOff => d('round_off');
  double get total => d('total');
  String get notes => s('notes');
  String get status => s('status').isEmpty ? 'final' : s('status');
  String get paymentStatus => s('payment_status').isEmpty ? 'unpaid' : s('payment_status');
  String get ewayBillNo => s('eway_bill_no');
  String get ewayBillDate => s('eway_bill_date');
  String get ewayValidUpto => s('eway_valid_upto');
  String get ewayStatus => s('eway_status').isEmpty ? 'none' : s('eway_status');
  String get source => s('source');

  bool get isCancelled => status == 'cancelled';
  bool get ewayGenerated => ewayStatus == 'generated';
  bool get canEdit => !isCancelled && !ewayGenerated;

  /// Place-of-supply state code as the server uses it.
  String get posStateCode => shipStateCode.isNotEmpty ? shipStateCode : partyStateCode;
}

class BillFilter {
  String q;
  DateTime? from;
  DateTime? to;
  Party? party;
  String? status;
  String? paymentStatus;
  String? eway;
  String? source;
  String min;
  String max;
  String sort;

  BillFilter({
    this.q = '',
    this.from,
    this.to,
    this.party,
    this.status,
    this.paymentStatus,
    this.eway,
    this.source,
    this.min = '',
    this.max = '',
    this.sort = 'date_desc',
  });

  BillFilter copy() => BillFilter(
        q: q,
        from: from,
        to: to,
        party: party,
        status: status,
        paymentStatus: paymentStatus,
        eway: eway,
        source: source,
        min: min,
        max: max,
        sort: sort,
      );

  int get activeCount => [from, to, party, status, paymentStatus, eway, source]
          .where((e) => e != null)
          .length +
      (min.isNotEmpty ? 1 : 0) +
      (max.isNotEmpty ? 1 : 0) +
      (sort != 'date_desc' ? 1 : 0);

  Map<String, dynamic> toQuery() {
    String? iso(DateTime? d) => d == null
        ? null
        : '${d.year.toString().padLeft(4, '0')}-${d.month.toString().padLeft(2, '0')}-${d.day.toString().padLeft(2, '0')}';
    return {
      'q': q.trim(),
      'from': iso(from),
      'to': iso(to),
      'party_id': party?.id,
      'status': status,
      'payment_status': paymentStatus,
      'eway': eway,
      'source': source,
      'min': min.trim(),
      'max': max.trim(),
      'sort': sort,
    };
  }
}

class BillSummary {
  final int bills;
  final double taxable;
  final double tax;
  final double total;
  const BillSummary({this.bills = 0, this.taxable = 0, this.tax = 0, this.total = 0});

  factory BillSummary.fromJson(Map<String, dynamic>? j) => j == null
      ? const BillSummary()
      : BillSummary(
          bills: asInt(j['bills']),
          taxable: asDouble(j['taxable']),
          tax: asDouble(j['tax']),
          total: asDouble(j['total']),
        );
}

class BillPage {
  final List<Bill> items;
  final int page;
  final int pages;
  final int count;
  final BillSummary summary;
  const BillPage({required this.items, required this.page, required this.pages, required this.count, required this.summary});

  factory BillPage.fromJson(Map<String, dynamic> j) => BillPage(
        items: ((j['items'] as List?) ?? const []).map((e) => Bill.fromJson(Map<String, dynamic>.from(e as Map))).toList(),
        page: asInt(j['page']),
        pages: asInt(j['pages']),
        count: asInt(j['count']),
        summary: BillSummary.fromJson(j['summary'] == null ? null : Map<String, dynamic>.from(j['summary'] as Map)),
      );
}

class Dashboard {
  final int todayBills;
  final double todayTotal;
  final int monthBills;
  final double monthTotal;
  final int allBills;
  final double allTotal;
  final double unpaid;
  final List<({String month, int bills, double total})> monthly;
  final List<({String party, int bills, double total})> topParties;
  final int pendingEway;

  const Dashboard({
    required this.todayBills,
    required this.todayTotal,
    required this.monthBills,
    required this.monthTotal,
    required this.allBills,
    required this.allTotal,
    required this.unpaid,
    required this.monthly,
    required this.topParties,
    required this.pendingEway,
  });

  factory Dashboard.fromJson(Map<String, dynamic> j) {
    Map<String, dynamic> m(String k) => Map<String, dynamic>.from((j[k] as Map?) ?? const {});
    return Dashboard(
      todayBills: asInt(m('today')['bills']),
      todayTotal: asDouble(m('today')['total']),
      monthBills: asInt(m('month')['bills']),
      monthTotal: asDouble(m('month')['total']),
      allBills: asInt(m('all_time')['bills']),
      allTotal: asDouble(m('all_time')['total']),
      unpaid: asDouble(m('all_time')['unpaid']),
      monthly: ((j['monthly'] as List?) ?? const [])
          .map((e) => (month: asStr(e['month']), bills: asInt(e['bills']), total: asDouble(e['total'])))
          .toList(),
      topParties: ((j['top_parties'] as List?) ?? const [])
          .map((e) => (party: bilingualLabel(asStr(e['party_name_gu']), asStr(e['party_name'])), bills: asInt(e['bills']), total: asDouble(e['total'])))
          .toList(),
      pendingEway: asInt(j['pending_eway_over_50k']),
    );
  }
}

/// A bill saved only on this phone (not yet sent to the website).
class LocalDraft {
  final String clientRef;
  final DateTime updatedAt;
  final Map<String, dynamic> payload;

  const LocalDraft({required this.clientRef, required this.updatedAt, required this.payload});

  String get partyName => bilingualLabel(asStr(payload['party_name_gu']), asStr(payload['party_name']));
  String get billDate => asStr(payload['bill_date']);
  List<BillItem> get items =>
      ((payload['items'] as List?) ?? const []).map((e) => BillItem.fromJson(Map<String, dynamic>.from(e as Map))).toList();

  factory LocalDraft.fromJson(Map<String, dynamic> j) => LocalDraft(
        clientRef: asStr(j['client_ref']),
        updatedAt: DateTime.tryParse(asStr(j['updated_at'])) ?? DateTime.now(),
        payload: Map<String, dynamic>.from((j['payload'] as Map?) ?? const {}),
      );

  Map<String, dynamic> toJson() => {
        'client_ref': clientRef,
        'updated_at': updatedAt.toIso8601String(),
        'payload': payload,
      };
}
