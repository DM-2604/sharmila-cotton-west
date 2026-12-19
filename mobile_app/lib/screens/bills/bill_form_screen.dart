import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:provider/provider.dart';

import '../../core/bilingual.dart';
import '../../core/formatters.dart';
import '../../core/gst_states.dart';
import '../../core/tax.dart';
import '../../core/theme.dart';
import '../../models/models.dart';
import '../../services/bills_service.dart';
import '../../services/drafts_service.dart';
import '../../services/products_service.dart';
import '../../services/settings_service.dart';
import '../../widgets/common.dart';
import '../../widgets/pickers.dart';
import 'bill_detail_screen.dart';
import '../../core/i18n.dart';

/// New bill (optionally from a local draft) or edit of an existing bill.
///
/// New bills: "Save draft" keeps the bill on the phone; "Send to Website" posts it with
/// `source: app` and the draft's `client_ref`, so a retry never creates a duplicate.
class BillFormScreen extends StatefulWidget {
  final LocalDraft? draft;
  final Bill? bill;
  const BillFormScreen({super.key, this.draft, this.bill});

  @override
  State<BillFormScreen> createState() => _BillFormScreenState();
}

class _ItemRow {
  int? productId;
  String description;
  String descriptionGu;
  String hsn;
  double gstRate;
  String unit;
  final qty = TextEditingController();
  final rate = TextEditingController();

  /// Product name as typed, or the picked product's label. Free text is allowed.
  final name = TextEditingController();
  final nameFocus = FocusNode();

  _ItemRow({this.productId, this.description = '', this.descriptionGu = '', this.hsn = '', this.gstRate = 0, this.unit = 'KGS'});

  factory _ItemRow.fromItem(BillItem it) =>
      _ItemRow(
          productId: it.productId,
          description: it.description,
          descriptionGu: it.descriptionGu,
          hsn: it.hsn,
          gstRate: it.gstRate,
          unit: it.unit,
        )
        ..qty.text = it.qty == 0 ? '' : Fmt.rate(it.qty)
        ..rate.text = it.rate == 0 ? '' : Fmt.rate(it.rate)
        ..name.text = bilingualLabel(it.descriptionGu, it.description);

  void applyProduct(Product p) {
    productId = p.id;
    description = p.name;
    descriptionGu = p.nameGu;
    hsn = p.hsn;
    gstRate = p.gstRate;
    unit = p.unit.isEmpty ? 'KGS' : p.unit;
    name.text = label;
    // The rate is not copied from the product: it is typed for every bill.
  }

  /// Name typed by hand. An exact product name links that product (HSN, GST, unit); anything else is a
  /// free-text item without HSN/GST, which the website accepts as it is.
  void applyTyped(String text, List<Product> products) {
    final t = clean(text).toLowerCase();
    if (t.isEmpty) {
      productId = null;
      description = descriptionGu = '';
      return;
    }
    if (t == clean(label).toLowerCase()) return; // unchanged
    for (final p in products) {
      if ([p.name, p.nameGu, p.label].any((n) => clean(n).toLowerCase() == t)) {
        final keep = name.selection;
        applyProduct(p);
        name.text = text;
        name.selection = keep;
        return;
      }
    }
    productId = null;
    hsn = '';
    gstRate = 0;
    if (hasGujarati(text)) {
      descriptionGu = clean(text);
      description = '';
    } else {
      description = clean(text);
      descriptionGu = '';
    }
  }

  bool get hasProduct => clean(description).isNotEmpty || clean(descriptionGu).isNotEmpty;
  String get label => bilingualLabel(descriptionGu, description);

  TaxLine toTaxLine() =>
      TaxLine(description: hasProduct ? 'x' : '', hsn: hsn, qty: parseNum(qty.text), rate: parseNum(rate.text), gstRate: gstRate);

  Map<String, dynamic> toJson() {
    final en = clean(description);
    final gu = clean(descriptionGu);
    return {
      'product_id': productId,
      // The server requires `description`; fall back to the Gujarati name when there is no English one.
      'description': en.isNotEmpty ? en : gu,
      'description_gu': gu,
      'hsn': clean(hsn),
      'qty': parseNum(qty.text),
      'unit': unit,
      'rate': parseNum(rate.text),
      'gst_rate': gstRate,
    };
  }

  void dispose() {
    qty.dispose();
    rate.dispose();
    name.dispose();
    nameFocus.dispose();
  }
}

class _BillFormScreenState extends State<BillFormScreen> {
  final _form = GlobalKey<FormState>();
  late String _clientRef;
  bool _dirty = false;
  bool _saving = false;

  DateTime _date = DateTime.now();
  Party? _party;
  final List<_ItemRow> _items = [];
  final _discount = TextEditingController();
  final _freight = TextEditingController();
  final _vehicle = TextEditingController();
  final _transporter = TextEditingController();
  final _transporterId = TextEditingController();
  String _mode = '1';
  final _distance = TextEditingController();
  final _lrNo = TextEditingController();
  DateTime? _lrDate;
  final _shipTo = TextEditingController();
  final _shipPin = TextEditingController();
  String _shipState = '';
  final _notes = TextEditingController();
  String _status = 'final';
  bool _wasFinal = false; // a final bill keeps its invoice number: it cannot go back to draft
  String _payment = 'unpaid';

  // CGST/SGST/IGST amounts. While [_taxManual] is false they mirror the live calculation;
  // typing in any of them switches to manual (server `tax_manual: true`).
  final _cgst = TextEditingController();
  final _sgst = TextEditingController();
  final _igst = TextEditingController();
  bool _taxManual = false;

  bool get _isEdit => widget.bill != null;

  @override
  void initState() {
    super.initState();
    _clientRef = widget.draft?.clientRef ?? DraftsService.newClientRef();
    if (widget.bill != null) {
      _loadFrom(widget.bill!.raw, widget.bill!.items);
    } else if (widget.draft != null) {
      _loadFrom(widget.draft!.payload, widget.draft!.items);
    }
    if (_items.isEmpty) _items.add(_ItemRow());
    context.read<SettingsService>().load().catchError((_) => <String, String>{});
    _loadProducts();
  }

  /// Products for the suggestions under the item name (typing still works if this fails).
  List<Product> _products = const [];
  Future<void> _loadProducts() async {
    try {
      final list = await context.read<ProductsService>().list();
      if (mounted) setState(() => _products = list);
    } catch (_) {}
  }

  void _loadFrom(Map<String, dynamic> j, List<BillItem> items) {
    String s(String k) => asStr(j[k]);
    _date = Fmt.parseIso(s('bill_date')) ?? DateTime.now();
    if (s('party_name').isNotEmpty || s('party_name_gu').isNotEmpty) {
      _party = Party(
        id: asIntOrNull(j['party_id']),
        name: s('party_name'),
        nameGu: s('party_name_gu'),
        gstin: s('party_gstin'),
        address: s('party_address'),
        city: s('party_city'),
        state: s('party_state'),
        stateCode: s('party_state_code'),
        pincode: s('party_pincode'),
        phone: s('party_phone'),
      );
    }
    _items.addAll(items.map(_ItemRow.fromItem));
    _discount.text = asDouble(j['discount']) == 0 ? '' : Fmt.rate(asDouble(j['discount']));
    _freight.text = asDouble(j['freight']) == 0 ? '' : Fmt.rate(asDouble(j['freight']));
    _vehicle.text = s('vehicle_no');
    _transporter.text = s('transporter_name');
    _transporterId.text = s('transporter_id');
    _mode = s('transport_mode').isEmpty ? '1' : s('transport_mode');
    _distance.text = asInt(j['distance_km']) == 0 ? '' : '${asInt(j['distance_km'])}';
    _lrNo.text = s('lr_no');
    _lrDate = Fmt.parseIso(s('lr_date'));
    _shipTo.text = s('ship_to');
    _shipPin.text = s('ship_pincode');
    _shipState = s('ship_state_code');
    _notes.text = s('notes');
    _status = s('status').isEmpty ? 'final' : s('status');
    _wasFinal = widget.bill != null && _status == 'final';
    _payment = s('payment_status').isEmpty ? 'unpaid' : s('payment_status');
    _taxManual = asBool(j['tax_manual']);
    if (_taxManual) {
      _cgst.text = _taxText(asDouble(j['cgst']));
      _sgst.text = _taxText(asDouble(j['sgst']));
      _igst.text = _taxText(asDouble(j['igst']));
    }
  }

  static String _taxText(double v) => v == 0 ? '0' : v.toStringAsFixed(2);

  /// Keeps the tax fields on the calculated amounts while the tax is automatic.
  void _syncAutoTax(BillTotals t) {
    if (_taxManual) return;
    for (final (c, v) in [(_cgst, t.autoCgst), (_sgst, t.autoSgst), (_igst, t.autoIgst)]) {
      final text = _taxText(v);
      if (c.text != text) c.text = text;
    }
  }

  void _onTaxEdited() => setState(() {
    _taxManual = true;
    _dirty = true;
  });

  /// "Auto": back to the calculated amounts (`tax_manual: false`).
  void _resetTax() => setState(() {
    _taxManual = false;
    _dirty = true;
  });

  @override
  void dispose() {
    for (final c in [
      _discount, _freight, _vehicle, _transporter, _transporterId, _distance, _lrNo, _shipTo, _shipPin, _notes, //
      _cgst, _sgst, _igst,
    ]) {
      c.dispose();
    }
    for (final i in _items) {
      i.dispose();
    }
    super.dispose();
  }

  void _touch() => setState(() => _dirty = true);

  BillTotals _totals(String companyState) => calculateBill(
    items: _items.map((e) => e.toTaxLine()).toList(),
    discount: parseNum(_discount.text),
    freight: parseNum(_freight.text),
    shipStateCode: _shipState,
    partyStateCode: _party?.stateCode,
    companyStateCode: companyState,
    taxManual: _taxManual,
    cgst: parseNum(_cgst.text),
    sgst: parseNum(_sgst.text),
    igst: parseNum(_igst.text),
  );

  Map<String, dynamic> _payload() {
    final p = _party;
    String? n(String? s) => nullIfEmpty(s);
    return {
      'bill_date': Fmt.isoDate(_date),
      'party_id': p?.id,
      'party_name': clean(p?.name).isNotEmpty ? clean(p?.name) : clean(p?.nameGu),
      'party_name_gu': clean(p?.nameGu),
      'party_gstin': n(p?.gstin),
      'party_address': n(cleanMultiline(p?.address)),
      'party_city': n(p?.city),
      'party_state': n(p?.state),
      'party_state_code': n(p?.stateCode),
      'party_pincode': n(p?.pincode),
      'party_phone': n(p?.phone),
      'ship_to': n(cleanMultiline(_shipTo.text)),
      'ship_pincode': n(_shipPin.text.replaceAll(' ', '')),
      'ship_state_code': n(_shipState),
      'vehicle_no': n(_vehicle.text.toUpperCase().replaceAll(RegExp(r'\s+'), '')),
      'transporter_name': n(_transporter.text),
      'transporter_id': n(_transporterId.text.toUpperCase().replaceAll(' ', '')),
      'transport_mode': _mode,
      'distance_km': parseNum(_distance.text).round(),
      'lr_no': n(_lrNo.text),
      'lr_date': _lrDate == null ? null : Fmt.isoDate(_lrDate!),
      'discount': parseNum(_discount.text),
      'freight': parseNum(_freight.text),
      'tax_manual': _taxManual,
      if (_taxManual) ...{'cgst': parseNum(_cgst.text), 'sgst': parseNum(_sgst.text), 'igst': parseNum(_igst.text)},
      'notes': n(cleanMultiline(_notes.text)),
      'status': _status,
      'payment_status': _payment,
      'source': 'app',
      'items': _items.where((i) => i.hasProduct && parseNum(i.qty.text) > 0).map((i) => i.toJson()).toList(),
    };
  }

  String? _validateForSend() {
    if (_party == null) return 'Select the customer'.tr;
    final valid = _items.where((i) => i.hasProduct && parseNum(i.qty.text) > 0);
    if (valid.isEmpty) return 'Add at least one item with a product and quantity'.tr;
    if (_items.any((i) => i.hasProduct && parseNum(i.qty.text) <= 0)) return 'Enter the quantity for every item'.tr;
    final t = _totals(context.read<SettingsService>().companyStateCode);
    if (t.error != null) return t.error;
    return null;
  }

  Future<void> _saveDraft({bool close = true}) async {
    await context.read<DraftsService>().save(_clientRef, _payload());
    _dirty = false;
    if (!mounted) return;
    showSnack(context, 'Saved on this phone as a draft'.tr);
    if (close) Navigator.pop(context);
  }

  Future<void> _send() async {
    if (!_form.currentState!.validate()) return;
    final err = _validateForSend();
    if (err != null) return showSnack(context, err, error: true);
    final drafts = context.read<DraftsService>();
    final bills = context.read<BillsService>();
    setState(() => _saving = true);
    // Keep a local copy first: if the network fails the bill is not lost, and the same
    // client_ref makes the next attempt safe.
    await drafts.save(_clientRef, _payload());
    try {
      final r = await drafts.send(bills, drafts.find(_clientRef)!);
      _dirty = false;
      if (!mounted) return;
      showSnack(context, (r.duplicate ? 'Already on the website: {no}'.tr : 'Sent to website: {no}'.tr).trf({'no': r.bill.billNo}));
      Navigator.pushReplacement(context, MaterialPageRoute(builder: (_) => BillDetailScreen(billId: r.bill.id)));
    } catch (e) {
      _dirty = false;
      if (mounted) {
        showSnack(context, '${errorText(e)}\n${'The bill is kept as a draft — send it again later.'.tr}', error: true);
      }
    } finally {
      if (mounted) setState(() => _saving = false);
    }
  }

  Future<void> _update() async {
    if (!_form.currentState!.validate()) return;
    final err = _validateForSend();
    if (err != null) return showSnack(context, err, error: true);
    final bills = context.read<BillsService>();
    final payload = _payload()..remove('source');
    setState(() => _saving = true);
    try {
      await bills.update(widget.bill!.id, payload);
      _dirty = false;
      if (mounted) {
        showSnack(context, 'Bill updated'.tr);
        Navigator.pop(context, true);
      }
    } catch (e) {
      if (mounted) showSnack(context, errorText(e), error: true);
    } finally {
      if (mounted) setState(() => _saving = false);
    }
  }

  /// Back (app bar arrow or Android system back). With unsaved changes the user chooses:
  /// new bill → Save draft / Discard / Stay; editing a saved bill → Update bill / Discard / Stay.
  Future<void> _onPop() async {
    if (!_dirty || _saving) {
      if (!_saving) Navigator.pop(context);
      return;
    }
    FocusScope.of(context).unfocus();
    final r = await showDialog<String>(
      context: context,
      builder: (c) => AlertDialog(
        icon: const Center(
          child: IconTile(Icons.edit_note, color: AppColors.forest, background: AppColors.sandLight, size: 52),
        ),
        title: Text('Unsaved changes'.tr),
        content: Column(
          mainAxisSize: MainAxisSize.min,
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            Text(
              _isEdit
                  ? 'Save your changes to {no} before leaving?'.trf({'no': widget.bill!.billNo})
                  : 'Keep this bill as a draft on the phone, or discard it?'.tr,
              textAlign: TextAlign.center,
              style: const TextStyle(color: AppColors.muted, height: 1.4),
            ),
            const SizedBox(height: 20),
            FilledButton.icon(
              onPressed: () => Navigator.pop(c, 'save'),
              icon: Icon(_isEdit ? Icons.save_outlined : Icons.save_as_outlined),
              label: Text(_isEdit ? 'Update bill'.tr : 'Save draft'.tr),
            ),
            const SizedBox(height: 8),
            OutlinedButton(
              style: OutlinedButton.styleFrom(foregroundColor: AppColors.rose),
              onPressed: () => Navigator.pop(c, 'discard'),
              child: Text('Discard'.tr),
            ),
            const SizedBox(height: 4),
            TextButton(onPressed: () => Navigator.pop(c, 'stay'), child: Text('Stay'.tr)),
          ],
        ),
      ),
    );
    if (!mounted) return;
    switch (r) {
      case 'discard':
        Navigator.pop(context);
      case 'save':
        _isEdit ? await _update() : await _saveDraft();
    }
  }

  Future<void> _choosePartyFor() async {
    final p = await pickParty(context);
    if (p != null) {
      setState(() => _party = p);
      _touch();
    }
  }

  Future<void> _chooseProduct(_ItemRow row) async {
    final p = await pickProduct(context);
    if (p != null) {
      setState(() => row.applyProduct(p));
      _touch();
    }
  }

  // ---------------- UI ----------------
  @override
  Widget build(BuildContext context) {
    final settings = context.watch<SettingsService>();
    final totals = _totals(settings.companyStateCode);
    _syncAutoTax(totals);
    return PopScope(
      canPop: false,
      onPopInvokedWithResult: (didPop, _) {
        if (!didPop) _onPop();
      },
      child: Scaffold(
        appBar: AppBar(
          leading: IconButton(
            tooltip: 'Back'.tr,
            icon: const Icon(Icons.arrow_back),
            onPressed: () => Navigator.maybePop(context),
          ),
          title: Text(_isEdit ? 'Edit {no}'.trf({'no': widget.bill!.billNo}) : (widget.draft != null ? 'Draft bill'.tr : 'New bill'.tr)),
          actions: [
            if (!_isEdit && widget.draft != null)
              IconButton(
                tooltip: 'Delete draft'.tr,
                icon: const Icon(Icons.delete_outline),
                onPressed: () async {
                  final drafts = context.read<DraftsService>();
                  if (await confirm(
                    context,
                    'Delete draft?'.tr,
                    'This draft is only on this phone and will be removed.'.tr,
                    ok: 'Delete'.tr,
                    destructive: true,
                  )) {
                    await drafts.remove(_clientRef);
                    if (mounted) Navigator.pop(this.context);
                  }
                },
              ),
          ],
        ),
        body: Form(
          key: _form,
          onChanged: _touch,
          child: ListView(
            padding: const EdgeInsets.fromLTRB(16, 4, 16, 28),
            keyboardDismissBehavior: ScrollViewKeyboardDismissBehavior.onDrag,
            children: [
              SectionTitle('Customer'.tr),
              _partyCard(),
              SectionTitle('Bill'.tr),
              Row(
                children: [
                  Expanded(child: _dateField('Bill date'.tr, _date, (d) => setState(() => _date = d ?? _date))),
                  const SizedBox(width: 10),
                  Expanded(
                    child: DropdownButtonFormField<String>(
                      initialValue: _payment,
                      decoration: InputDecoration(labelText: 'Payment'.tr),
                      items: [
                        DropdownMenuItem(value: 'unpaid', child: Text('Unpaid'.tr)),
                        DropdownMenuItem(value: 'partial', child: Text('Part paid'.tr)),
                        DropdownMenuItem(value: 'paid', child: Text('Paid'.tr)),
                      ],
                      onChanged: (v) => setState(() => _payment = v ?? 'unpaid'),
                    ),
                  ),
                ],
              ),
              SectionTitle(
                'Items'.tr,
                trailing: TextButton.icon(
                  onPressed: () => setState(() => _items.add(_ItemRow())),
                  icon: const Icon(Icons.add, size: 18),
                  label: Text('Add item'.tr),
                ),
              ),
              for (var i = 0; i < _items.length; i++) _itemCard(i),
              SectionTitle('Charges'.tr),
              Row(
                children: [
                  Expanded(child: _numField(_discount, 'Discount (₹)'.tr)),
                  const SizedBox(width: 10),
                  Expanded(child: _numField(_freight, 'Freight (₹)'.tr)),
                ],
              ),
              _transportSection(),
              SectionTitle('Notes'.tr),
              TextFormField(
                controller: _notes,
                maxLines: 2,
                decoration: InputDecoration(labelText: 'Notes (optional)'.tr),
              ),
              if (!_wasFinal && (_isEdit || widget.draft != null || _status == 'draft')) ...[
                const SizedBox(height: 10),
                SwitchListTile(
                  contentPadding: EdgeInsets.zero,
                  title: Text('Mark as draft on the website'.tr),
                  subtitle: Text('Draft bills cannot get an e-way bill'.tr),
                  value: _status == 'draft',
                  onChanged: (v) => setState(() => _status = v ? 'draft' : 'final'),
                ),
              ],
              SectionTitle('Total'.tr),
              _totalsCard(totals),
            ],
          ),
        ),
        bottomNavigationBar: _actions(),
      ),
    );
  }

  Widget _actions() => SafeArea(
    child: Container(
      padding: const EdgeInsets.fromLTRB(16, 12, 16, 12),
      decoration: const BoxDecoration(
        color: Colors.white,
        boxShadow: [BoxShadow(color: Color(0x141E3D34), blurRadius: 20, offset: Offset(0, -4))],
      ),
      child: _isEdit
          ? FilledButton.icon(
              onPressed: _saving ? null : _update,
              icon: const Icon(Icons.save_outlined),
              label: Text('Update bill'.tr),
            )
          : Row(
              children: [
                Expanded(
                  flex: 4,
                  child: OutlinedButton.icon(
                    onPressed: _saving ? null : () => _saveDraft(),
                    icon: const Icon(Icons.save_outlined),
                    label: Text('Save draft'.tr),
                  ),
                ),
                const SizedBox(width: 10),
                Expanded(
                  flex: 5,
                  child: FilledButton.icon(
                    style: FilledButton.styleFrom(minimumSize: const Size(48, 52)),
                    onPressed: _saving ? null : _send,
                    icon: _saving
                        ? const SizedBox(
                            width: 18,
                            height: 18,
                            child: CircularProgressIndicator(strokeWidth: 2, color: Colors.white),
                          )
                        : const Icon(Icons.cloud_upload_outlined),
                    label: Text('Send to Website'.tr),
                  ),
                ),
              ],
            ),
    ),
  );

  Widget _partyCard() {
    final p = _party;
    if (p == null) {
      return Panel(
        onTap: _choosePartyFor,
        child: Row(
          children: [
            const IconTile(Icons.person_add_alt_1_outlined, size: 42),
            const SizedBox(width: 12),
            Expanded(
              child: Text(
                'Select customer / ગ્રાહક પસંદ કરો'.tr,
                style: const TextStyle(fontWeight: FontWeight.w600, color: AppColors.sage),
              ),
            ),
            const Icon(Icons.chevron_right),
          ],
        ),
      );
    }
    final details = [
      [p.city, stateLabel(p.stateCode, p.state)].where((e) => e.isNotEmpty).join(', '),
      if (p.gstin.isNotEmpty) 'GSTIN ${p.gstin}',
      if (p.pincode.isNotEmpty) 'PIN ${p.pincode}',
    ].where((e) => e.isNotEmpty).join(' · ');
    return Panel(
      onTap: _choosePartyFor,
      child: Row(
        children: [
          const IconTile(Icons.person_outline, size: 42),
          const SizedBox(width: 12),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                BilingualOptionText(p.label),
                if (details.isNotEmpty)
                  Text(
                    details,
                    maxLines: 1,
                    overflow: TextOverflow.ellipsis,
                    style: const TextStyle(color: AppColors.muted, fontSize: 12.5),
                  ),
              ],
            ),
          ),
          Text(
            'Change'.tr,
            style: const TextStyle(color: AppColors.sage, fontWeight: FontWeight.w600),
          ),
        ],
      ),
    );
  }

  Widget _itemCard(int index) {
    final row = _items[index];
    final amount = r2(parseNum(row.qty.text) * parseNum(row.rate.text));
    return Padding(
      padding: const EdgeInsets.only(bottom: 12),
      child: Panel(
        padding: const EdgeInsets.fromLTRB(14, 10, 8, 14),
        child: Column(
          children: [
            Row(
              children: [
                CircleAvatar(
                  radius: 12,
                  backgroundColor: AppColors.sage,
                  child: Text(
                    '${index + 1}',
                    style: const TextStyle(color: Colors.white, fontSize: 12, fontWeight: FontWeight.w700),
                  ),
                ),
                const SizedBox(width: 10),
                Expanded(child: _productField(row)),
                IconButton(
                  tooltip: 'Remove item'.tr,
                  icon: const Icon(Icons.close, color: AppColors.muted),
                  onPressed: _items.length == 1
                      ? null
                      : () => setState(() {
                          _items.removeAt(index).dispose();
                          _dirty = true;
                        }),
                ),
              ],
            ),
            const SizedBox(height: 10),
            Padding(
              padding: const EdgeInsets.only(right: 6),
              child: Row(
                children: [
                  Expanded(child: _numField(row.qty, 'Qty ({unit})'.trf({'unit': row.unit}))),
                  const SizedBox(width: 10),
                  Expanded(child: _numField(row.rate, 'Rate ₹'.tr)),
                ],
              ),
            ),
            const SizedBox(height: 8),
            Row(
              children: [
                DropdownButton<String>(
                  value: productUnits.contains(row.unit) ? row.unit : null,
                  hint: Text(row.unit),
                  isDense: true,
                  underline: const SizedBox.shrink(),
                  items: [
                    for (final u in productUnits)
                      DropdownMenuItem(
                        value: u,
                        child: Text(u, style: const TextStyle(fontSize: 13)),
                      ),
                  ],
                  onChanged: (v) => setState(() {
                    row.unit = v ?? row.unit;
                    _dirty = true;
                  }),
                ),
                const Spacer(),
                Text('${'Amount'.tr}  ', style: const TextStyle(color: AppColors.muted)),
                Text(
                  Fmt.money(amount),
                  style: const TextStyle(fontWeight: FontWeight.w800, color: AppColors.ink),
                ),
                const SizedBox(width: 6),
              ],
            ),
          ],
        ),
      ),
    );
  }

  /// Item name: type freely (English or Gujarati); matching products are suggested, and the list
  /// button opens the full product picker (with "New product").
  Widget _productField(_ItemRow row) => RawAutocomplete<Product>(
        textEditingController: row.name,
        focusNode: row.nameFocus,
        displayStringForOption: (p) => p.label,
        optionsBuilder: (v) {
          final q = v.text.trim();
          if (q.isEmpty || q == row.label && row.productId != null) return const Iterable<Product>.empty();
          return _products.where((p) => matchesQuery(q, [p.name, p.nameGu, p.category])).take(8);
        },
        onSelected: (p) {
          setState(() => row.applyProduct(p));
          _touch();
        },
        fieldViewBuilder: (context, controller, focus, onSubmit) => TextFormField(
          key: const Key('item-name'),
          controller: controller,
          focusNode: focus,
          textCapitalization: TextCapitalization.words,
          decoration: InputDecoration(
            hintText: 'Type or select product'.tr,
            isDense: true,
            suffixIcon: IconButton(
              tooltip: 'Select product'.tr,
              icon: const Icon(Icons.list_alt_outlined, color: AppColors.sage),
              onPressed: () => _chooseProduct(row),
            ),
          ),
          onChanged: (t) {
            setState(() => row.applyTyped(t, _products));
            _touch();
          },
        ),
        optionsViewBuilder: (context, onSelected, options) => Align(
          alignment: Alignment.topLeft,
          child: Material(
            elevation: 6,
            borderRadius: BorderRadius.circular(12),
            child: ConstrainedBox(
              constraints: const BoxConstraints(maxHeight: 280, maxWidth: 360),
              child: ListView(
                padding: const EdgeInsets.symmetric(vertical: 6),
                shrinkWrap: true,
                children: [
                  for (final p in options)
                    ListTile(
                      dense: true,
                      title: BilingualOptionText(p.label),
                      subtitle: Text([if (p.hsn.isNotEmpty) 'HSN ${p.hsn}', 'GST ${Fmt.rate(p.gstRate)}%', p.unit].join(' · ')),
                      onTap: () => onSelected(p),
                    ),
                ],
              ),
            ),
          ),
        ),
      );

  Widget _transportSection() => Theme(
    data: Theme.of(context).copyWith(dividerColor: Colors.transparent),
    child: Padding(
      padding: const EdgeInsets.only(top: 12),
      child: Panel(
        padding: EdgeInsets.zero,
        child: ExpansionTile(
          initiallyExpanded: _vehicle.text.isNotEmpty || _transporter.text.isNotEmpty || _shipTo.text.isNotEmpty,
          leading: const Icon(Icons.local_shipping_outlined, color: AppColors.sage),
          title: Text('Transport & e-way details'.tr, style: const TextStyle(fontWeight: FontWeight.w600)),
          subtitle: Text(
            _vehicle.text.isEmpty ? 'Vehicle, transporter, LR, ship-to'.tr : _vehicle.text.toUpperCase(),
            style: const TextStyle(fontSize: 12, color: AppColors.muted),
          ),
          childrenPadding: const EdgeInsets.fromLTRB(12, 0, 12, 14),
          children: [
            TextFormField(
              controller: _vehicle,
              textCapitalization: TextCapitalization.characters,
              inputFormatters: [
                FilteringTextInputFormatter.allow(RegExp(r'[A-Za-z0-9]')),
                TextInputFormatter.withFunction((o, n) => n.copyWith(text: n.text.toUpperCase())),
              ],
              decoration: InputDecoration(labelText: 'Vehicle no.'.tr, hintText: 'GJ09AB1234'),
            ),
            const SizedBox(height: 10),
            TextFormField(
              controller: _transporter,
              decoration: InputDecoration(labelText: 'Transporter name'.tr),
            ),
            const SizedBox(height: 10),
            Row(
              children: [
                Expanded(
                  child: TextFormField(
                    controller: _transporterId,
                    textCapitalization: TextCapitalization.characters,
                    decoration: InputDecoration(labelText: 'Transporter ID (GSTIN)'.tr),
                  ),
                ),
                const SizedBox(width: 10),
                Expanded(
                  child: DropdownButtonFormField<String>(
                    initialValue: transportModes.containsKey(_mode) ? _mode : '1',
                    decoration: InputDecoration(labelText: 'Mode'.tr),
                    items: [for (final e in transportModes.entries) DropdownMenuItem(value: e.key, child: Text(e.value))],
                    onChanged: (v) => setState(() => _mode = v ?? '1'),
                  ),
                ),
              ],
            ),
            const SizedBox(height: 10),
            Row(
              children: [
                Expanded(child: _numField(_distance, 'Distance (km)'.tr, decimals: false, helper: '0 = auto by PIN'.tr)),
                const SizedBox(width: 10),
                Expanded(
                  child: TextFormField(
                    controller: _lrNo,
                    decoration: InputDecoration(labelText: 'LR no.'.tr),
                  ),
                ),
              ],
            ),
            const SizedBox(height: 10),
            _dateField('LR date'.tr, _lrDate, (d) => setState(() => _lrDate = d), optional: true),
            const SizedBox(height: 16),
            Align(
              alignment: Alignment.centerLeft,
              child: Text('Ship to (leave empty if same as customer)'.tr, style: const TextStyle(color: AppColors.muted, fontSize: 12.5)),
            ),
            const SizedBox(height: 8),
            TextFormField(
              controller: _shipTo,
              maxLines: 2,
              decoration: InputDecoration(labelText: 'Ship-to address'.tr),
            ),
            const SizedBox(height: 10),
            Row(
              children: [
                Expanded(
                  child: TextFormField(
                    controller: _shipPin,
                    keyboardType: TextInputType.number,
                    inputFormatters: [FilteringTextInputFormatter.digitsOnly, LengthLimitingTextInputFormatter(6)],
                    decoration: InputDecoration(labelText: 'Ship-to PIN'.tr),
                  ),
                ),
                const SizedBox(width: 10),
                Expanded(
                  child: DropdownButtonFormField<String>(
                    initialValue: _shipState,
                    isExpanded: true,
                    decoration: InputDecoration(labelText: 'Ship-to state'.tr),
                    items: [
                      DropdownMenuItem(value: '', child: Text('Same as customer'.tr)),
                      for (final e in gstStates.entries)
                        DropdownMenuItem(
                          value: e.key,
                          child: Text('${e.value} (${e.key})', overflow: TextOverflow.ellipsis),
                        ),
                    ],
                    onChanged: (v) => setState(() => _shipState = v ?? ''),
                  ),
                ),
              ],
            ),
          ],
        ),
      ),
    ),
  );

  Widget _totalsCard(BillTotals t) {
    final rates = _items.where((i) => i.hasProduct && i.gstRate > 0).map((i) => i.gstRate).toSet();
    final single = rates.length == 1 ? rates.first : null;
    final pos = placeOfSupply(
      shipStateCode: _shipState,
      partyStateCode: _party?.stateCode,
      companyStateCode: context.read<SettingsService>().companyStateCode,
    );
    final autoTax = r2(t.autoCgst + t.autoSgst + t.autoIgst);
    final rateHint = single == null ? '' : ' · items @ ${Fmt.rate(single)}%';
    return Panel(
      padding: const EdgeInsets.fromLTRB(16, 14, 16, 16),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          InfoRow('Sub total'.tr, Fmt.money(t.subtotal)),
          if (t.discount > 0) InfoRow('Discount'.tr, '− ${Fmt.money(t.discount)}'),
          if (t.freight > 0) InfoRow('Freight'.tr, Fmt.money(t.freight)),
          const Divider(height: 18),
          InfoRow(t.tax > 0 ? 'Taxable value'.tr : 'Net value'.tr, Fmt.money(t.taxableValue), strong: true),
          const SizedBox(height: 12),
          Row(
            children: [
              Text('GST amounts'.tr, style: const TextStyle(fontWeight: FontWeight.w700)),
              const SizedBox(width: 8),
              if (_taxManual) Pill('Manual'.tr, icon: Icons.edit_outlined),
              const Spacer(),
              if (_taxManual)
                TextButton.icon(
                  key: const ValueKey('tax-auto'),
                  style: TextButton.styleFrom(visualDensity: VisualDensity.compact),
                  onPressed: _resetTax,
                  icon: const Icon(Icons.autorenew, size: 18),
                  label: Text('Auto'.tr),
                ),
            ],
          ),
          const SizedBox(height: 8),
          Row(
            children: [
              Expanded(child: _taxField(_cgst, 'CGST ₹', 'tax-cgst')),
              const SizedBox(width: 8),
              Expanded(child: _taxField(_sgst, 'SGST ₹', 'tax-sgst')),
              const SizedBox(width: 8),
              Expanded(child: _taxField(_igst, 'IGST ₹', 'tax-igst')),
            ],
          ),
          const SizedBox(height: 8),
          Text(
            'Effective GST ${Fmt.rate(t.effectiveRate)}%'
            '${_taxManual ? ' · calculated ${Fmt.money(autoTax)}' : rateHint}',
            key: const ValueKey('tax-effective'),
            style: const TextStyle(color: AppColors.muted, fontSize: 12.5),
          ),
          if (t.roundOff != 0) ...[const SizedBox(height: 6), InfoRow('Round off'.tr, Fmt.signed(t.roundOff))],
          const SizedBox(height: 14),
          Container(
            padding: const EdgeInsets.fromLTRB(16, 14, 16, 14),
            decoration: BoxDecoration(gradient: AppColors.gradient, borderRadius: BorderRadius.circular(16)),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  'Grand total${t.tax > 0 ? ' · incl. GST ${Fmt.money(t.tax)}' : ''}',
                  style: TextStyle(color: Colors.white.withValues(alpha: 0.92), fontWeight: FontWeight.w600, fontSize: 12.5),
                ),
                const SizedBox(height: 4),
                Text(
                  Fmt.money(t.total),
                  key: const ValueKey('grand-total'),
                  style: const TextStyle(color: Colors.white, fontWeight: FontWeight.w800, fontSize: 26, letterSpacing: -0.5),
                ),
              ],
            ),
          ),
          if (t.error != null) ...[const SizedBox(height: 8), Text(t.error!, style: const TextStyle(color: AppColors.rose))],
          if (pos.isNotEmpty) ...[
            const SizedBox(height: 10),
            Text(
              'Place of supply: {state} · {kind}'.trf({'state': stateLabel(pos), 'kind': t.isIgst ? 'IGST (inter-state)'.tr : 'CGST + SGST'}),
              style: const TextStyle(color: AppColors.muted, fontSize: 12),
            ),
          ],
          const SizedBox(height: 4),
          Text(
            _taxManual
                ? 'GST typed by hand — the website keeps these amounts and recalculates the total.'.tr
                : 'Preview — the website calculates the final amounts.'.tr,
            style: const TextStyle(color: AppColors.muted, fontSize: 11.5),
          ),
        ],
      ),
    );
  }

  Widget _taxField(TextEditingController c, String label, String key) => TextFormField(
    key: ValueKey(key),
    controller: c,
    keyboardType: const TextInputType.numberWithOptions(decimal: true),
    inputFormatters: [FilteringTextInputFormatter.allow(RegExp(r'[0-9.,]'))],
    style: TextStyle(fontWeight: FontWeight.w700, color: _taxManual ? AppColors.ink : AppColors.forest),
    decoration: InputDecoration(
      labelText: label,
      contentPadding: const EdgeInsets.symmetric(horizontal: 11, vertical: 15),
      fillColor: _taxManual ? AppColors.sandLight.withValues(alpha: 0.55) : AppColors.cloud,
    ),
    onTap: () {
      // Select the value so typing replaces it.
      c.selection = TextSelection(baseOffset: 0, extentOffset: c.text.length);
    },
    onChanged: (_) => _onTaxEdited(),
  );

  Widget _numField(TextEditingController c, String label, {bool decimals = true, String? helper}) => TextFormField(
    controller: c,
    keyboardType: TextInputType.numberWithOptions(decimal: decimals),
    inputFormatters: [FilteringTextInputFormatter.allow(RegExp(decimals ? r'[0-9.,]' : r'[0-9]'))],
    decoration: InputDecoration(labelText: label, helperText: helper),
    onChanged: (_) => setState(() {}),
  );

  Widget _dateField(String label, DateTime? value, void Function(DateTime?) onPick, {bool optional = false}) => InkWell(
    borderRadius: BorderRadius.circular(12),
    onTap: () async {
      final d = await showDatePicker(
        context: context,
        initialDate: value ?? DateTime.now(),
        firstDate: DateTime(2020),
        lastDate: DateTime(DateTime.now().year + 1, 12, 31),
      );
      if (d != null) {
        onPick(d);
        _touch();
      }
    },
    child: InputDecorator(
      decoration: InputDecoration(
        labelText: label,
        suffixIcon: optional && value != null
            ? IconButton(icon: const Icon(Icons.close, size: 18), onPressed: () => onPick(null))
            : const Icon(Icons.calendar_today, size: 18),
      ),
      child: Text(value == null ? '—' : Fmt.dateOf(value)),
    ),
  );
}
