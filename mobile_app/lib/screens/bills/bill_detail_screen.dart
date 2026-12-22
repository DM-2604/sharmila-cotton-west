import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:provider/provider.dart';

import '../../core/formatters.dart';
import '../../core/gst_states.dart';
import '../../core/tax.dart';
import '../../core/theme.dart';
import '../../models/models.dart';
import '../../services/auth_service.dart';
import '../../services/bills_service.dart';
import '../../services/settings_service.dart';
import '../../services/share_service.dart';
import '../../widgets/common.dart';
import 'bill_form_screen.dart';
import '../../core/i18n.dart';
import '../../widgets/brand.dart';

class BillDetailScreen extends StatefulWidget {
  final int billId;
  const BillDetailScreen({super.key, required this.billId});
  @override
  State<BillDetailScreen> createState() => _BillDetailScreenState();
}

class _BillDetailScreenState extends State<BillDetailScreen> {
  Bill? _bill;
  Object? _error;

  @override
  void initState() {
    super.initState();
    _load();
  }

  Future<void> _load() async {
    try {
      final b = await context.read<BillsService>().get(widget.billId);
      if (mounted) {
        setState(() {
          _bill = b;
          _error = null;
        });
        _loadEwayCheck(b);
      }
    } catch (e) {
      if (mounted) setState(() => _error = e);
    }
  }

  /// E-way bill eligibility, so "Create E-Way Bill" is only offered for an eligible invoice.
  /// null = still checking; if the check itself fails, the button is shown (the server checks again).
  EwayCheck? _ewbCheck;
  bool _ewbChecking = false;
  bool _ewbTicked = false; // "I have checked these details" — required before Create
  Future<void> _loadEwayCheck(Bill b) async {
    if (b.isCancelled || b.ewayGenerated) return;
    setState(() {
      _ewbChecking = true;
      _ewbCheck = null;
      _ewbTicked = false;
    });
    EwayCheck? c;
    try {
      c = await _bills.checkEway(b.id);
    } catch (_) {}
    if (mounted) {
      setState(() {
        _ewbCheck = c;
        _ewbChecking = false;
      });
    }
  }

  BillsService get _bills => context.read<BillsService>();

  Future<Map<String, String>> _settings() => context.read<SettingsService>().load();

  Future<void> _print() async {
    final b = _bill!;
    await runBusy(context, () async => ShareService.printBill(b, await _settings()));
  }

  Future<void> _sharePdf() async {
    final b = _bill!;
    await runBusy(context, () async => ShareService.shareBill(b, await _settings()));
  }

  Future<void> _edit() async {
    final changed = await Navigator.push<bool>(context, MaterialPageRoute(builder: (_) => BillFormScreen(bill: _bill)));
    if (changed == true) _load();
  }

  Future<void> _cancel() async {
    final hasEwb = _bill!.ewayStatus == 'generated';
    if (!await confirm(
      context,
      'Cancel bill?'.tr,
      [
        'Bill {no} will be marked as cancelled. This cannot be undone from the app.'.trf({'no': _bill!.billNo}),
        if (hasEwb)
          'This bill has e-way bill {no}. Cancel it on ewaybillgst.gov.in as well (within 24 hours of generation).'.tr
              .trf({'no': _bill!.ewayBillNo}),
      ].join('\n\n'),
      ok: 'Cancel bill'.tr,
      destructive: true,
    )) {
      return;
    }
    if (!mounted) return;
    final b = await runBusy(context, () => _bills.cancel(_bill!.id, ewbCancelled: hasEwb), success: 'Bill cancelled'.tr);
    if (b != null) setState(() => _bill = b);
  }

  Future<void> _delete() async {
    if (!await confirm(
      context,
      'Delete draft bill?'.tr,
      'This removes the draft bill from the website.'.tr,
      ok: 'Delete'.tr,
      destructive: true,
    )) {
      return;
    }
    if (!mounted) return;
    final ok = await runBusy(context, () async {
      await _bills.delete(_bill!.id);
      return true;
    }, success: 'Bill deleted'.tr);
    if (ok == true && mounted) Navigator.pop(context);
  }

  Future<void> _setPayment(String s) async {
    final b = await runBusy(context, () => _bills.setPayment(_bill!.id, s), success: 'Payment updated'.tr);
    if (b != null) setState(() => _bill = b);
  }

  // ---------- e-way bill ----------
  Future<void> _createEway() async {
    final bill = _bill!;
    // 1) Check everything the e-way bill needs.
    EwayCheck? check;
    try {
      check = await runBusyThrowing(() => _bills.checkEway(bill.id));
    } catch (e) {
      if (mounted) showSnack(context, errorText(e), error: true);
      return;
    }
    if (!mounted || check == null) return;
    if (!check.eligible) {
      _showEwayErrors(check.errors, check.warnings);
      return;
    }
    // 2) Warnings, or a live/test connection: confirm first.
    if (check.warnings.isNotEmpty || check.mode != 'off') {
      if (await _confirmEway(check) != true || !mounted) return;
    }
    // 3) Create.
    EwayResult? r;
    try {
      r = await runBusyThrowing(() => _bills.createEway(bill.id));
    } on EwayValidationException catch (e) {
      if (mounted) _showEwayErrors(e.errors, e.warnings);
      return;
    } catch (e) {
      if (mounted) showSnack(context, errorText(e), error: true);
      return;
    }
    if (!mounted || r == null) return;
    if (r.mode == 'sandbox') {
      await showDialog<void>(
        context: context,
        builder: (c) => AlertDialog(
          icon: const Icon(Icons.science_outlined, color: AppColors.sand, size: 40),
          title: Text('Test e-way bill created (sandbox)'.tr),
          content: Column(mainAxisSize: MainAxisSize.min, children: [
            SelectableText(Fmt.ewb(r!.ewayBillNo),
                textAlign: TextAlign.center, style: const TextStyle(fontSize: 22, fontWeight: FontWeight.w700)),
            const SizedBox(height: 10),
            Text('This is a test number from the sandbox. It is not real and was not saved on the bill.'.tr,
                textAlign: TextAlign.center),
          ]),
          actions: [FilledButton(onPressed: () => Navigator.pop(c), child: Text('OK'.tr))],
        ),
      );
      return;
    }
    if (r.mode == 'api') {
      if (r.bill != null) setState(() => _bill = r!.bill);
      await showDialog<void>(
        context: context,
        builder: (c) => AlertDialog(
          icon: const Icon(Icons.check_circle, color: AppColors.leaf, size: 40),
          title: Text('E-way bill generated'.tr),
          content: SelectableText(
            Fmt.ewb(r!.ewayBillNo),
            textAlign: TextAlign.center,
            style: const TextStyle(fontSize: 22, fontWeight: FontWeight.w700, color: AppColors.leaf),
          ),
          actions: [FilledButton(onPressed: () => Navigator.pop(c), child: Text('OK'.tr))],
        ),
      );
      _load();
      return;
    }
    await _shareEwayJson(r.filename ?? 'EWB-${ShareService.safeName(bill.billNo)}.json', r.json!);
    _load();
  }

  Future<T?> runBusyThrowing<T>(Future<T> Function() task) async {
    showDialog<void>(
      context: context,
      barrierDismissible: false,
      builder: (_) => const Center(child: BrandLoader(size: 84)),
    );
    try {
      return await task();
    } finally {
      if (mounted) Navigator.of(context, rootNavigator: true).pop();
    }
  }

  Future<void> _redownloadJson() async {
    final bill = _bill!;
    final json = await runBusy(context, () => _bills.ewayJson(bill.id));
    if (json != null && mounted) {
      await _shareEwayJson('EWB-${bill.billNo.replaceAll('/', '-')}.json', json);
    }
  }

  Future<void> _shareEwayJson(String filename, Map<String, dynamic> json) async {
    final file = await ShareService.saveJson(filename, json);
    if (!mounted) return;
    await showModalBottomSheet<void>(
      context: context,
      isScrollControlled: true,
      useSafeArea: true,
      builder: (c) => Padding(
        padding: EdgeInsets.fromLTRB(20, 0, 20, 20 + MediaQuery.of(c).viewInsets.bottom),
        child: Column(
          mainAxisSize: MainAxisSize.min,
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Text('E-way bill JSON ready'.tr, style: Theme.of(c).textTheme.titleLarge),
            const SizedBox(height: 6),
            Text(filename, style: const TextStyle(color: AppColors.muted)),
            const SizedBox(height: 14),
            _step('1', 'Share or save the JSON file (Files, Drive, WhatsApp to yourself…).'.tr),
            _step('2', 'Open ewaybillgst.gov.in → e-Waybill → Generate Bulk, and upload the file.'.tr),
            _step('3', 'Enter the 12-digit EWB number the portal gives you below.'.tr),
            const SizedBox(height: 14),
            Row(
              children: [
                Expanded(
                  child: OutlinedButton.icon(
                    onPressed: () => ShareService.shareFile(file, mime: 'application/json', subject: filename),
                    icon: const Icon(Icons.share_outlined),
                    label: Text('Share / save JSON'.tr),
                  ),
                ),
                const SizedBox(width: 10),
                Expanded(
                  child: FilledButton.icon(
                    onPressed: () {
                      Navigator.pop(c);
                      _enterEwayNo();
                    },
                    icon: const Icon(Icons.pin_outlined),
                    label: Text('Enter EWB no.'.tr),
                  ),
                ),
              ],
            ),
          ],
        ),
      ),
    );
  }

  Widget _step(String n, String text) => Padding(
    padding: const EdgeInsets.only(bottom: 8),
    child: Row(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        CircleAvatar(
          radius: 11,
          backgroundColor: AppColors.sandLight,
          child: Text(
            n,
            style: const TextStyle(color: AppColors.forest, fontSize: 12, fontWeight: FontWeight.w700),
          ),
        ),
        const SizedBox(width: 10),
        Expanded(child: Text(text)),
      ],
    ),
  );

  Future<void> _enterEwayNo() async {
    final ctrl = TextEditingController();
    final formKey = GlobalKey<FormState>();
    DateTime? validUpto;
    final ok = await showDialog<bool>(
      context: context,
      builder: (c) => StatefulBuilder(
        builder: (c, setD) => AlertDialog(
          title: Text('E-way bill number'.tr),
          content: Form(
            key: formKey,
            child: Column(
              mainAxisSize: MainAxisSize.min,
              children: [
                TextFormField(
                  controller: ctrl,
                  autofocus: true,
                  keyboardType: TextInputType.number,
                  inputFormatters: [FilteringTextInputFormatter.digitsOnly, LengthLimitingTextInputFormatter(12)],
                  decoration: InputDecoration(labelText: '12-digit EWB no.'.tr, counterText: ''),
                  maxLength: 12,
                  validator: (v) => RegExp(r'^\d{12}$').hasMatch(v ?? '') ? null : 'Must be exactly 12 digits'.tr,
                ),
                const SizedBox(height: 10),
                OutlinedButton.icon(
                  onPressed: () async {
                    final d = await showDatePicker(
                      context: c,
                      initialDate: DateTime.now().add(const Duration(days: 1)),
                      firstDate: DateTime.now().subtract(const Duration(days: 30)),
                      lastDate: DateTime.now().add(const Duration(days: 60)),
                    );
                    if (d != null) setD(() => validUpto = d);
                  },
                  icon: const Icon(Icons.event),
                  label: Text(validUpto == null ? 'Valid up to (optional)'.tr : 'Valid up to {date}'.trf({'date': Fmt.dateOf(validUpto!)})),
                ),
              ],
            ),
          ),
          actions: [
            TextButton(onPressed: () => Navigator.pop(c, false), child: Text('Cancel'.tr)),
            FilledButton(
              onPressed: () {
                if (formKey.currentState!.validate()) Navigator.pop(c, true);
              },
              child: Text('Save'.tr),
            ),
          ],
        ),
      ),
    );
    if (ok != true || !mounted) return;
    final b = await runBusy(
      context,
      () => _bills.saveEwayNo(
        _bill!.id,
        ctrl.text,
        date: Fmt.isoDate(DateTime.now()),
        validUpto: validUpto == null ? null : Fmt.isoDate(validUpto!),
      ),
      success: 'E-way bill number saved'.tr,
    );
    if (b != null) setState(() => _bill = b);
  }

  static const _warnText = Color(0xFF8A5A12); // dark amber: readable on white (sand is decorative only)

  /// E-way bill details as they will be filed (like the e-waybill tab in Odoo), shown before creating it.
  List<Widget> _ewbSection(EwayCheck c) {
    if (c.notNeeded) {
      return [
        SectionTitle('E-way bill'.tr),
        Panel(
          child: Row(children: [
            const Icon(Icons.info_outline, color: AppColors.sage),
            const SizedBox(width: 10),
            Expanded(child: Text('Bill amount is below {amt}: no e-way bill needed.'.trf({'amt': Fmt.money(c.minAmount)}))),
          ]),
        ),
      ];
    }
    if (!c.eligible) {
      return [
        SectionTitle('E-way bill'.tr),
        Panel(
          color: const Color(0xFFFEF1F1),
          child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
            Text('Not eligible for an e-way bill yet'.tr, style: const TextStyle(fontWeight: FontWeight.w800, color: AppColors.rose)),
            _issueList(c.errors, AppColors.rose),
          ]),
        ),
      ];
    }
    final p = c.preview;
    if (p == null) return const [];
    Map<String, dynamic> m(String k) => Map<String, dynamic>.from((p[k] as Map?) ?? const {});
    final d = m('document'), f = m('from'), to = m('to'), t = m('transport'), v = m('values');
    String s(Object? x) => x == null ? '' : '$x';
    String join(List<Object?> xs, [String sep = ' – ']) => xs.map(s).where((e) => e.isNotEmpty).join(sep);
    Widget head(String x) => Padding(
          padding: const EdgeInsets.only(top: 10, bottom: 2),
          child: Text(x.tr.toUpperCase(), style: TextStyle(fontSize: 11, fontWeight: FontWeight.w800, color: AppColors.muted, letterSpacing: tracking(.6))),
        );
    Widget row(String k, String val, {bool strong = false}) => val.isEmpty ? const SizedBox.shrink() : InfoRow(k.tr, val, strong: strong);
    final items = (p['items'] as List? ?? const []).whereType<Map>().toList();
    final mode = c.mode == 'production' ? ' (LIVE)' : c.mode == 'sandbox' ? ' (TEST)' : '';
    return [
      SectionTitle('E-way bill details'.tr),
      Panel(
        child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
          Row(children: [
            const Icon(Icons.check_circle, color: AppColors.leaf, size: 18),
            const SizedBox(width: 6),
            Expanded(child: Text('${'Eligible. Please check the details'.tr}$mode',
                style: const TextStyle(color: AppColors.leaf, fontWeight: FontWeight.w700))),
          ]),
          head('Document'),
          row('Type', join([d['supply_type'], d['sub_type'], d['document_type']], ' · ')),
          row('No. / date', join([d['document_no'], d['document_date']], ' · ')),
          head('From'),
          row('GSTIN', s(f['gstin'])),
          row('Place', join([f['place'], f['pincode']])),
          row('State', s(f['state'])),
          head('To'),
          row('Name', s(to['name'])),
          row('GSTIN', to['gstin'] == 'URP' ? 'URP (unregistered)'.tr : s(to['gstin'])),
          row('Place', join([to['place'], to['pincode']])),
          row('State', s(to['state'])),
          row('Ship to', s(to['ship_to'])),
          head('Transport'),
          row('Mode', s(t['mode'])),
          row('Distance', (t['distance_km'] ?? 0) == 0 ? 'Auto (from PIN codes)'.tr : '${t['distance_km']} km'),
          row('Transporter', join([t['transporter_name'], t['transporter_id']], ' · ')),
          row('Vehicle no.', s(t['vehicle_no'])),
          row('Doc no. / date', join([t['doc_no'], t['doc_date']], ' · ')),
          row('Part B', t['part_b'] == true ? 'Included'.tr : 'Not yet (Part A only)'.tr),
          head('Items'),
          for (final i in items)
            row('HSN ${s(i['hsn'])}', '${s(i['name'])} · ${s(i['qty'])} ${s(i['unit'])} · ${Fmt.money(i['taxable'] as num?)} @ ${s(i['rate'])}%'),
          head('Values'),
          row('Taxable', Fmt.money(v['taxable'] as num?)),
          if (((v['igst'] as num?) ?? 0) > 0)
            row('IGST', Fmt.money(v['igst'] as num?))
          else ...[
            row('CGST', Fmt.money(v['cgst'] as num?)),
            row('SGST', Fmt.money(v['sgst'] as num?)),
          ],
          row('Invoice total', Fmt.money(v['total'] as num?), strong: true),
          if (c.warnings.isNotEmpty) ...[
            const SizedBox(height: 8),
            Text('Please check:'.tr, style: const TextStyle(fontWeight: FontWeight.w700, color: _warnText)),
            _issueList(c.warnings, _warnText),
          ],
          const SizedBox(height: 10),
          Material(
            color: AppColors.mist,
            borderRadius: BorderRadius.circular(12),
            child: CheckboxListTile(
              key: const ValueKey('ewb-tick'),
              value: _ewbTicked,
              onChanged: (v) => setState(() => _ewbTicked = v ?? false),
              controlAffinity: ListTileControlAffinity.leading,
              dense: true,
              shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(12)),
              title: Text(
                c.mode == 'production' ? 'I have checked these details (a real e-way bill will be created)'.tr : 'I have checked these details'.tr,
                style: const TextStyle(fontWeight: FontWeight.w600),
              ),
            ),
          ),
        ]),
      ),
    ];
  }

  /// Issues grouped by section (Company / Customer / Items / Transport …).
  Widget _issueList(List<EwayIssue> list, Color color) {
    final groups = <String, List<EwayIssue>>{};
    for (final i in list) {
      (groups[i.section.isEmpty ? 'Other' : i.section] ??= []).add(i);
    }
    return Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
      for (final g in groups.entries) ...[
        Padding(
          padding: const EdgeInsets.only(top: 8, bottom: 4),
          child: Text(g.key.tr.toUpperCase(), style: TextStyle(fontWeight: FontWeight.w800, fontSize: 12, color: color, letterSpacing: tracking(.5))),
        ),
        for (final i in g.value)
          Padding(
            padding: const EdgeInsets.only(bottom: 6),
            child: Row(crossAxisAlignment: CrossAxisAlignment.start, children: [
              Text('•  ', style: TextStyle(color: color, fontWeight: FontWeight.w700)),
              Expanded(child: Text(i.message)),
            ]),
          ),
      ],
    ]);
  }

  void _showEwayErrors(List<EwayIssue> errors, [List<EwayIssue> warnings = const []]) => showDialog<void>(
    context: context,
    builder: (c) => AlertDialog(
      icon: const Icon(Icons.error_outline, color: AppColors.rose, size: 36),
      title: Text('Not eligible for an e-way bill yet'.tr),
      content: SingleChildScrollView(
        child: Column(mainAxisSize: MainAxisSize.min, crossAxisAlignment: CrossAxisAlignment.start, children: [
          Text('{n} thing(s) to fix:'.trf({'n': '${errors.length}'}), style: const TextStyle(fontWeight: FontWeight.w700)),
          _issueList(errors, AppColors.rose),
          if (warnings.isNotEmpty) ...[
            const SizedBox(height: 8),
            Text('Also note:'.tr, style: const TextStyle(fontWeight: FontWeight.w700)),
            _issueList(warnings, _warnText),
          ],
        ]),
      ),
      actions: [
        if ((_bill?.canEdit ?? false) && errors.any((e) => e.fix == 'bill' || e.fix == 'customer'))
          TextButton(
            onPressed: () {
              Navigator.pop(c);
              _edit();
            },
            child: Text('Edit bill'.tr),
          ),
        FilledButton(onPressed: () => Navigator.pop(c), child: Text('OK'.tr)),
      ],
    ),
  );

  Future<bool?> _confirmEway(EwayCheck c) => showDialog<bool>(
    context: context,
    builder: (d) => AlertDialog(
      icon: Icon(c.mode == 'production' ? Icons.local_shipping : Icons.fact_check_outlined,
          color: c.mode == 'production' ? AppColors.rose : AppColors.sage, size: 36),
      title: Text(c.mode == 'production'
          ? 'Create a LIVE e-way bill?'.tr
          : c.mode == 'sandbox'
              ? 'Create a TEST e-way bill?'.tr
              : 'Create the e-way bill JSON?'.tr),
      content: SingleChildScrollView(
        child: Column(mainAxisSize: MainAxisSize.min, crossAxisAlignment: CrossAxisAlignment.start, children: [
          Text(c.mode == 'production'
              ? 'All required details are present. This creates a real e-way bill on the government system.'.tr
              : c.mode == 'sandbox'
                  ? 'All required details are present. This uses the test system; the number is not saved.'.tr
                  : 'All required details are present. You will get a JSON file to upload on the portal.'.tr),
          if (c.warnings.isNotEmpty) ...[
            const SizedBox(height: 10),
            Text('Please check:'.tr, style: const TextStyle(fontWeight: FontWeight.w700)),
            _issueList(c.warnings, _warnText),
          ],
        ]),
      ),
      actions: [
        TextButton(onPressed: () => Navigator.pop(d, false), child: Text('Back'.tr)),
        FilledButton(onPressed: () => Navigator.pop(d, true), child: Text('Continue'.tr)),
      ],
    ),
  );

  // ---------- UI ----------
  @override
  Widget build(BuildContext context) {
    final b = _bill;
    final isAdmin = context.watch<AuthService>().isAdmin;
    return Scaffold(
      appBar: AppBar(
        leading: IconButton(
          tooltip: 'Back'.tr,
          icon: const Icon(Icons.arrow_back),
          onPressed: () => Navigator.maybePop(context),
        ),
        title: Text(b?.billNo ?? 'Bill'.tr),
        actions: [
          if (b != null) ...[
            IconButton(tooltip: 'Share PDF'.tr, onPressed: _sharePdf, icon: const Icon(Icons.share_outlined)),
            PopupMenuButton<String>(
              onSelected: (v) {
                switch (v) {
                  case 'print':
                    _print();
                  case 'edit':
                    _edit();
                  case 'cancel':
                    _cancel();
                  case 'delete':
                    _delete();
                  case 'json':
                    _redownloadJson();
                  case 'ewbno':
                    _enterEwayNo();
                }
              },
              itemBuilder: (_) => [
                PopupMenuItem(value: 'print', child: Text('Print'.tr)),
                if (b.canEdit) PopupMenuItem(value: 'edit', child: Text('Edit bill'.tr)),
                if (!b.isCancelled) PopupMenuItem(value: 'cancel', child: Text('Cancel bill'.tr)),
                if (isAdmin && b.status == 'draft') PopupMenuItem(value: 'delete', child: Text('Delete draft'.tr)),
                if (b.ewayStatus == 'json_exported') ...[
                  PopupMenuItem(value: 'json', child: Text('Download e-way JSON again'.tr)),
                  PopupMenuItem(value: 'ewbno', child: Text('Enter EWB number'.tr)),
                ],
              ],
            ),
          ],
        ],
      ),
      body: b == null
          ? (_error != null ? ErrorView(error: _error!, onRetry: _load) : const LoadingView())
          : RefreshIndicator(onRefresh: _load, child: _content(b)),
      bottomNavigationBar: b == null ? null : _bottomBar(b),
    );
  }

  Widget? _bottomBar(Bill b) {
    if (b.isCancelled) return null;
    return SafeArea(
      child: Container(
        padding: const EdgeInsets.fromLTRB(16, 12, 16, 12),
        decoration: const BoxDecoration(
          color: Colors.white,
          boxShadow: [BoxShadow(color: Color(0x141E3D34), blurRadius: 20, offset: Offset(0, -4))],
        ),
        child: Row(
          children: [
            if (b.ewayGenerated)
              Expanded(
                child: OutlinedButton.icon(
                  onPressed: _sharePdf,
                  icon: const Icon(Icons.picture_as_pdf_outlined),
                  label: Text('Share PDF'.tr),
                ),
              )
            else
              // Icon-only so "Create E-Way Bill" keeps one line on a 360dp phone.
              OutlinedButton(
                style: OutlinedButton.styleFrom(minimumSize: const Size(54, 50), padding: EdgeInsets.zero),
                onPressed: _print,
                child: Tooltip(message: 'Print bill'.tr, child: const Icon(Icons.print_outlined)),
              ),
            const SizedBox(width: 10),
            Expanded(
              child: (b.ewayGenerated || (_ewbCheck?.notNeeded ?? false))
                  ? FilledButton.icon(
                      style: FilledButton.styleFrom(backgroundColor: AppColors.leaf),
                      onPressed: _print,
                      icon: const Icon(Icons.print_outlined),
                      label: Text('Print'.tr),
                    )
                  : _ewbChecking
                      ? FilledButton.icon(
                          onPressed: null,
                          icon: const SizedBox.square(dimension: 18, child: CircularProgressIndicator(strokeWidth: 2)),
                          label: Text('Checking e-way bill…'.tr),
                        )
                      : (_ewbCheck != null && !_ewbCheck!.eligible)
                          // Not eligible: no create button, only what is missing.
                          ? OutlinedButton.icon(
                              style: OutlinedButton.styleFrom(
                                minimumSize: const Size(0, 50),
                                foregroundColor: AppColors.rose,
                                side: const BorderSide(color: AppColors.rose),
                              ),
                              onPressed: () => _showEwayErrors(_ewbCheck!.errors, _ewbCheck!.warnings),
                              icon: const Icon(Icons.info_outline),
                              label: Text('Not eligible for e-way bill'.tr, maxLines: 1, overflow: TextOverflow.ellipsis),
                            )
                          : FilledButton.icon(
                              onPressed: b.status != 'final'
                                  ? null
                                  : (_ewbCheck?.preview != null && !_ewbTicked)
                                      ? () => showSnack(context, 'Check the e-way bill details and tick “I have checked these details” first.'.tr)
                                      : _createEway,
                              style: (_ewbCheck?.preview != null && !_ewbTicked)
                                  ? FilledButton.styleFrom(backgroundColor: AppColors.sage.withValues(alpha: .45))
                                  : null,
                              icon: const Icon(Icons.local_shipping_outlined),
                              label: Text('Create E-Way Bill'.tr),
                            ),
            ),
          ],
        ),
      ),
    );
  }

  Widget _content(Bill b) {
    final eway = StatusBadge.eway(b.ewayStatus);
    final pos = b.posStateCode;
    final rates = b.items.where((e) => e.gstRate > 0).map((e) => e.gstRate).toSet();
    final single = rates.length == 1 ? rates.first : null;
    String withRate(String n, double? r) => r == null ? n : '$n @ ${Fmt.rate(r)}%';
    // Manual tax: the typed amounts may not follow the item rates, so show each head's effective rate.
    String head(String n, double amount, double? autoRate) =>
        b.taxManual ? withRate(n, effectiveGstRate(amount, b.taxableValue)) : withRate(n, autoRate);

    return ListView(
      padding: const EdgeInsets.fromLTRB(16, 8, 16, 28),
      physics: const AlwaysScrollableScrollPhysics(),
      children: [
        Panel(
          gradient: b.isCancelled ? null : AppColors.gradient,
          color: b.isCancelled ? AppColors.muted : null,
          radius: 20,
          padding: const EdgeInsets.fromLTRB(18, 16, 18, 18),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Row(
                children: [
                  Expanded(
                    child: Text(
                      b.hasTax ? 'TAX INVOICE'.tr : 'INVOICE'.tr,
                      style: TextStyle(color: Colors.white, letterSpacing: tracking(2), fontSize: 12, fontWeight: FontWeight.w700),
                    ),
                  ),
                  Text(Fmt.date(b.billDate), style: const TextStyle(color: Colors.white70)),
                ],
              ),
              const SizedBox(height: 8),
              Text(
                b.partyLabel,
                maxLines: 1,
                overflow: TextOverflow.ellipsis,
                style: const TextStyle(color: Colors.white, fontSize: 18, fontWeight: FontWeight.w700),
              ),
              const SizedBox(height: 4),
              Text(
                Fmt.money(b.total),
                style: const TextStyle(color: Colors.white, fontSize: 30, fontWeight: FontWeight.w800, letterSpacing: -0.6),
              ),
              const SizedBox(height: 10),
              Wrap(
                spacing: 6,
                runSpacing: 6,
                children: [
                  _onDark(StatusBadge.status(b.status)),
                  if (!b.isCancelled) _onDark(StatusBadge.payment(b.paymentStatus)),
                  if (eway != null) _onDark(eway),
                  if (b.taxManual) _onDark(StatusBadge('Manual tax'.tr, AppColors.sand)),
                  if (b.source == 'app') _onDark(StatusBadge('Made in app'.tr, AppColors.forest, icon: Icons.phone_android)),
                ],
              ),
            ],
          ),
        ),
        if (!b.isCancelled) ...[const SizedBox(height: 12), _paymentChips(b)],
        if (b.ewayGenerated || b.ewayStatus == 'json_exported') ...[
          SectionTitle('E-way bill'.tr),
          Panel(
            color: b.ewayGenerated ? AppColors.mist : AppColors.sandLight,
            child: b.ewayGenerated
                ? Column(
                    children: [
                      InfoRow('EWB no.'.tr, Fmt.ewb(b.ewayBillNo), strong: true, color: AppColors.leaf),
                      if (b.ewayBillDate.isNotEmpty) InfoRow('Date'.tr, Fmt.date(b.ewayBillDate)),
                      if (b.ewayValidUpto.isNotEmpty) InfoRow('Valid up to'.tr, Fmt.date(b.ewayValidUpto)),
                    ],
                  )
                : Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(
                        'JSON exported — waiting for the EWB number from the portal.'.tr,
                        style: const TextStyle(color: AppColors.forest, fontWeight: FontWeight.w600),
                      ),
                      const SizedBox(height: 8),
                      Row(
                        children: [
                          TextButton.icon(
                            onPressed: _redownloadJson,
                            icon: const Icon(Icons.download),
                            label: Text('JSON again'.tr),
                          ),
                          const Spacer(),
                          FilledButton.tonalIcon(
                            onPressed: _enterEwayNo,
                            icon: const Icon(Icons.pin_outlined),
                            label: Text('Enter EWB no.'.tr),
                          ),
                        ],
                      ),
                    ],
                  ),
          ),
        ],
        if (b.status == 'final' && !b.ewayGenerated && _ewbCheck != null) ..._ewbSection(_ewbCheck!),
        SectionTitle('Customer'.tr),
        Panel(
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text(
                b.partyLabel,
                maxLines: 1,
                overflow: TextOverflow.ellipsis,
                style: const TextStyle(fontWeight: FontWeight.w700, fontSize: 15),
              ),
              const SizedBox(height: 4),
              if (b.partyAddress.isNotEmpty) Text(b.partyAddress),
              Text(
                [b.partyCity, stateLabel(b.partyStateCode, b.partyState), b.partyPincode].where((e) => e.isNotEmpty).join(', '),
                style: const TextStyle(color: AppColors.muted),
              ),
              if (b.partyGstin.isNotEmpty) Text('GSTIN: ${b.partyGstin}', style: const TextStyle(fontWeight: FontWeight.w600)),
              if (b.partyPhone.isNotEmpty) Text('Ph: {v}'.trf({'v': b.partyPhone})),
              if (b.shipTo.isNotEmpty) ...[
                const Divider(height: 18),
                Text(
                  'SHIP TO'.tr,
                  style: TextStyle(fontSize: 11, letterSpacing: tracking(1.2), color: AppColors.sage, fontWeight: FontWeight.w800),
                ),
                Text(b.shipTo),
                Text(
                  [stateLabel(b.shipStateCode), b.shipPincode].where((e) => e.isNotEmpty).join(' – '),
                  style: const TextStyle(color: AppColors.muted),
                ),
              ],
            ],
          ),
        ),
        SectionTitle('Items'.tr),
        Panel(
          padding: EdgeInsets.zero,
          child: Column(
            children: [
              for (var i = 0; i < b.items.length; i++) ...[
                if (i > 0) const Divider(),
                Padding(
                  padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 12),
                  child: Row(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      CircleAvatar(
                        radius: 12,
                        backgroundColor: AppColors.mist,
                        child: Text(
                          '${i + 1}',
                          style: const TextStyle(color: AppColors.sage, fontSize: 11.5, fontWeight: FontWeight.w800),
                        ),
                      ),
                      const SizedBox(width: 10),
                      Expanded(
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            Text(
                              b.items[i].label,
                              maxLines: 1,
                              overflow: TextOverflow.ellipsis,
                              style: const TextStyle(fontWeight: FontWeight.w600),
                            ),
                            const SizedBox(height: 2),
                            Text(
                              '${Fmt.qty(b.items[i].qty)} ${b.items[i].unit} × ${Fmt.money(b.items[i].rate)}',
                              style: const TextStyle(color: AppColors.muted, fontSize: 12.5),
                            ),
                          ],
                        ),
                      ),
                      Text(Fmt.money(b.items[i].amount), style: const TextStyle(fontWeight: FontWeight.w700)),
                    ],
                  ),
                ),
              ],
            ],
          ),
        ),
        SectionTitle('Totals'.tr, trailing: b.taxManual && b.hasTax ? Pill('Manual GST'.tr, icon: Icons.edit_outlined) : null),
        Panel(
          child: Column(
            children: [
              InfoRow('Sub total'.tr, Fmt.money(b.subtotal)),
              if (b.discount > 0) InfoRow('Discount'.tr, '− ${Fmt.money(b.discount)}'),
              if (b.freight > 0) InfoRow('Freight'.tr, Fmt.money(b.freight)),
              InfoRow(b.hasTax ? 'Taxable value'.tr : 'Net value'.tr, Fmt.money(b.taxableValue), strong: true),
              if (b.cgst > 0) InfoRow(head('CGST', b.cgst, single == null ? null : single / 2), Fmt.money(b.cgst)),
              if (b.sgst > 0) InfoRow(head('SGST', b.sgst, single == null ? null : single / 2), Fmt.money(b.sgst)),
              if (b.igst > 0) InfoRow(head('IGST', b.igst, single), Fmt.money(b.igst)),
              if (b.hasTax) InfoRow('Effective GST'.tr, '${Fmt.rate(effectiveGstRate(b.tax, b.taxableValue))}%'),
              if (b.roundOff != 0) InfoRow('Round off'.tr, Fmt.signed(b.roundOff)),
              const Divider(height: 20),
              InfoRow('Grand total'.tr, Fmt.money(b.total), strong: true, color: AppColors.sage),
            ],
          ),
        ),
        SectionTitle('Transport'.tr),
        Panel(
          child: Column(
            children: [
              InfoRow('Vehicle no.'.tr, b.vehicleNo),
              InfoRow('Transporter'.tr, b.transporterName),
              if (b.transporterId.isNotEmpty) InfoRow('Transporter ID'.tr, b.transporterId),
              InfoRow('Mode'.tr, transportModes[b.transportMode] ?? 'Road'.tr),
              if (b.distanceKm > 0) InfoRow('Distance'.tr, '{n} km'.trf({'n': b.distanceKm})),
              InfoRow('LR no.'.tr, [b.lrNo, Fmt.date(b.lrDate)].where((e) => e.isNotEmpty).join(' · ')),
              InfoRow('Place of supply'.tr, stateLabel(pos)),
            ],
          ),
        ),
        if (b.notes.isNotEmpty) ...[SectionTitle('Notes'.tr), Panel(child: Text(b.notes))],
      ],
    );
  }

  Widget _onDark(Widget w) => DecoratedBox(
    decoration: BoxDecoration(color: Colors.white, borderRadius: BorderRadius.circular(20)),
    child: w,
  );

  /// Payment status as one segmented control; fits a 360dp phone.
  Widget _paymentChips(Bill b) => Row(
    children: [
      Text('Payment'.tr, style: const TextStyle(color: AppColors.muted, fontWeight: FontWeight.w600)),
      const SizedBox(width: 12),
      Expanded(
        child: SegmentedButton<String>(
          showSelectedIcon: false,
          style: SegmentedButton.styleFrom(
            backgroundColor: Colors.white,
            selectedBackgroundColor: AppColors.mist,
            selectedForegroundColor: AppColors.forest,
            side: const BorderSide(color: AppColors.line),
            visualDensity: VisualDensity.compact,
            textStyle: const TextStyle(
              fontFamily: AppFonts.body,
              fontFamilyFallback: [AppFonts.gujarati],
              fontWeight: FontWeight.w700,
              fontSize: 13,
            ),
          ),
          segments: [
            ButtonSegment(value: 'unpaid', label: Text('Unpaid'.tr)),
            ButtonSegment(value: 'partial', label: Text('Part paid'.tr)),
            ButtonSegment(value: 'paid', label: Text('Paid'.tr)),
          ],
          selected: {b.paymentStatus},
          onSelectionChanged: (v) {
            if (v.first != b.paymentStatus) _setPayment(v.first);
          },
        ),
      ),
    ],
  );
}
