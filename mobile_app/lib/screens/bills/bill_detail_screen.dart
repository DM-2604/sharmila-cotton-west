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
      }
    } catch (e) {
      if (mounted) setState(() => _error = e);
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
      'Cancel bill?',
      'Bill ${_bill!.billNo} will be marked as cancelled. This cannot be undone from the app.'
          '${hasEwb ? '\n\nThis bill has e-way bill ${_bill!.ewayBillNo}. Cancel it on ewaybillgst.gov.in as well (within 24 hours of generation).' : ''}',
      ok: 'Cancel bill',
      destructive: true,
    )) {
      return;
    }
    if (!mounted) return;
    final b = await runBusy(context, () => _bills.cancel(_bill!.id, ewbCancelled: hasEwb), success: 'Bill cancelled');
    if (b != null) setState(() => _bill = b);
  }

  Future<void> _delete() async {
    if (!await confirm(
      context,
      'Delete draft bill?',
      'This removes the draft bill from the website.',
      ok: 'Delete',
      destructive: true,
    )) {
      return;
    }
    if (!mounted) return;
    final ok = await runBusy(context, () async {
      await _bills.delete(_bill!.id);
      return true;
    }, success: 'Bill deleted');
    if (ok == true && mounted) Navigator.pop(context);
  }

  Future<void> _setPayment(String s) async {
    final b = await runBusy(context, () => _bills.setPayment(_bill!.id, s), success: 'Payment updated');
    if (b != null) setState(() => _bill = b);
  }

  // ---------- e-way bill ----------
  Future<void> _createEway() async {
    final bill = _bill!;
    EwayResult? r;
    try {
      r = await runBusyThrowing(() => _bills.createEway(bill.id));
    } on EwayValidationException catch (e) {
      if (mounted) _showEwayErrors(e.errors);
      return;
    } catch (e) {
      if (mounted) showSnack(context, errorText(e), error: true);
      return;
    }
    if (!mounted || r == null) return;
    if (r.mode == 'api') {
      if (r.bill != null) setState(() => _bill = r!.bill);
      await showDialog<void>(
        context: context,
        builder: (c) => AlertDialog(
          icon: const Icon(Icons.check_circle, color: AppColors.leaf, size: 40),
          title: const Text('E-way bill generated'),
          content: SelectableText(
            Fmt.ewb(r!.ewayBillNo),
            textAlign: TextAlign.center,
            style: const TextStyle(fontSize: 22, fontWeight: FontWeight.w700, color: AppColors.leaf),
          ),
          actions: [FilledButton(onPressed: () => Navigator.pop(c), child: const Text('OK'))],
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
      builder: (_) => const Center(child: CircularProgressIndicator()),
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
            Text('E-way bill JSON ready', style: Theme.of(c).textTheme.titleLarge),
            const SizedBox(height: 6),
            Text(filename, style: const TextStyle(color: AppColors.muted)),
            const SizedBox(height: 14),
            _step('1', 'Share or save the JSON file (Files, Drive, WhatsApp to yourself…).'),
            _step('2', 'Open ewaybillgst.gov.in → e-Waybill → Generate Bulk, and upload the file.'),
            _step('3', 'Enter the 12-digit EWB number the portal gives you below.'),
            const SizedBox(height: 14),
            Row(
              children: [
                Expanded(
                  child: OutlinedButton.icon(
                    onPressed: () => ShareService.shareFile(file, mime: 'application/json', subject: filename),
                    icon: const Icon(Icons.share_outlined),
                    label: const Text('Share / save JSON'),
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
                    label: const Text('Enter EWB no.'),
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
          title: const Text('E-way bill number'),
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
                  decoration: const InputDecoration(labelText: '12-digit EWB no.', counterText: ''),
                  maxLength: 12,
                  validator: (v) => RegExp(r'^\d{12}$').hasMatch(v ?? '') ? null : 'Must be exactly 12 digits',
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
                  label: Text(validUpto == null ? 'Valid up to (optional)' : 'Valid up to ${Fmt.dateOf(validUpto!)}'),
                ),
              ],
            ),
          ),
          actions: [
            TextButton(onPressed: () => Navigator.pop(c, false), child: const Text('Cancel')),
            FilledButton(
              onPressed: () {
                if (formKey.currentState!.validate()) Navigator.pop(c, true);
              },
              child: const Text('Save'),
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
      success: 'E-way bill number saved',
    );
    if (b != null) setState(() => _bill = b);
  }

  void _showEwayErrors(List<String> errors) => showDialog<void>(
    context: context,
    builder: (c) => AlertDialog(
      icon: const Icon(Icons.error_outline, color: AppColors.rose, size: 36),
      title: const Text('Fix these before the e-way bill'),
      content: Column(
        mainAxisSize: MainAxisSize.min,
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          for (final e in errors)
            Padding(
              padding: const EdgeInsets.only(bottom: 6),
              child: Row(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  const Text(
                    '•  ',
                    style: TextStyle(color: AppColors.rose, fontWeight: FontWeight.w700),
                  ),
                  Expanded(child: Text(e)),
                ],
              ),
            ),
        ],
      ),
      actions: [
        if (_bill?.canEdit ?? false)
          TextButton(
            onPressed: () {
              Navigator.pop(c);
              _edit();
            },
            child: const Text('Edit bill'),
          ),
        FilledButton(onPressed: () => Navigator.pop(c), child: const Text('OK')),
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
          tooltip: 'Back',
          icon: const Icon(Icons.arrow_back),
          onPressed: () => Navigator.maybePop(context),
        ),
        title: Text(b?.billNo ?? 'Bill'),
        actions: [
          if (b != null) ...[
            IconButton(tooltip: 'Share PDF', onPressed: _sharePdf, icon: const Icon(Icons.share_outlined)),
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
                const PopupMenuItem(value: 'print', child: Text('Print')),
                if (b.canEdit) const PopupMenuItem(value: 'edit', child: Text('Edit bill')),
                if (!b.isCancelled) const PopupMenuItem(value: 'cancel', child: Text('Cancel bill')),
                if (isAdmin && b.status == 'draft') const PopupMenuItem(value: 'delete', child: Text('Delete draft')),
                if (b.ewayStatus == 'json_exported') ...[
                  const PopupMenuItem(value: 'json', child: Text('Download e-way JSON again')),
                  const PopupMenuItem(value: 'ewbno', child: Text('Enter EWB number')),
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
                  label: const Text('Share PDF'),
                ),
              )
            else
              // Icon-only so "Create E-Way Bill" keeps one line on a 360dp phone.
              OutlinedButton(
                style: OutlinedButton.styleFrom(minimumSize: const Size(54, 50), padding: EdgeInsets.zero),
                onPressed: _print,
                child: const Tooltip(message: 'Print bill', child: Icon(Icons.print_outlined)),
              ),
            const SizedBox(width: 10),
            Expanded(
              child: b.ewayGenerated
                  ? FilledButton.icon(
                      style: FilledButton.styleFrom(backgroundColor: AppColors.leaf),
                      onPressed: _print,
                      icon: const Icon(Icons.print_outlined),
                      label: const Text('Print'),
                    )
                  : FilledButton.icon(
                      onPressed: b.status == 'final' ? _createEway : null,
                      icon: const Icon(Icons.local_shipping_outlined),
                      label: const Text('Create E-Way Bill'),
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
                      b.hasTax ? 'TAX INVOICE' : 'INVOICE',
                      style: const TextStyle(color: Colors.white, letterSpacing: 2, fontSize: 12, fontWeight: FontWeight.w700),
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
                  if (b.taxManual) _onDark(const StatusBadge('Manual tax', AppColors.sand)),
                  if (b.source == 'app') _onDark(const StatusBadge('Made in app', AppColors.forest, icon: Icons.phone_android)),
                ],
              ),
            ],
          ),
        ),
        if (!b.isCancelled) ...[const SizedBox(height: 12), _paymentChips(b)],
        if (b.ewayGenerated || b.ewayStatus == 'json_exported') ...[
          const SectionTitle('E-way bill'),
          Panel(
            color: b.ewayGenerated ? AppColors.mist : AppColors.sandLight,
            child: b.ewayGenerated
                ? Column(
                    children: [
                      InfoRow('EWB no.', Fmt.ewb(b.ewayBillNo), strong: true, color: AppColors.leaf),
                      if (b.ewayBillDate.isNotEmpty) InfoRow('Date', Fmt.date(b.ewayBillDate)),
                      if (b.ewayValidUpto.isNotEmpty) InfoRow('Valid up to', Fmt.date(b.ewayValidUpto)),
                    ],
                  )
                : Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      const Text(
                        'JSON exported — waiting for the EWB number from the portal.',
                        style: TextStyle(color: AppColors.forest, fontWeight: FontWeight.w600),
                      ),
                      const SizedBox(height: 8),
                      Row(
                        children: [
                          TextButton.icon(
                            onPressed: _redownloadJson,
                            icon: const Icon(Icons.download),
                            label: const Text('JSON again'),
                          ),
                          const Spacer(),
                          FilledButton.tonalIcon(
                            onPressed: _enterEwayNo,
                            icon: const Icon(Icons.pin_outlined),
                            label: const Text('Enter EWB no.'),
                          ),
                        ],
                      ),
                    ],
                  ),
          ),
        ],
        const SectionTitle('Customer'),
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
              if (b.partyPhone.isNotEmpty) Text('Ph: ${b.partyPhone}'),
              if (b.shipTo.isNotEmpty) ...[
                const Divider(height: 18),
                const Text(
                  'SHIP TO',
                  style: TextStyle(fontSize: 11, letterSpacing: 1.2, color: AppColors.sage, fontWeight: FontWeight.w800),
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
        const SectionTitle('Items'),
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
        SectionTitle('Totals', trailing: b.taxManual && b.hasTax ? const Pill('Manual GST', icon: Icons.edit_outlined) : null),
        Panel(
          child: Column(
            children: [
              InfoRow('Sub total', Fmt.money(b.subtotal)),
              if (b.discount > 0) InfoRow('Discount', '− ${Fmt.money(b.discount)}'),
              if (b.freight > 0) InfoRow('Freight', Fmt.money(b.freight)),
              InfoRow(b.hasTax ? 'Taxable value' : 'Net value', Fmt.money(b.taxableValue), strong: true),
              if (b.cgst > 0) InfoRow(head('CGST', b.cgst, single == null ? null : single / 2), Fmt.money(b.cgst)),
              if (b.sgst > 0) InfoRow(head('SGST', b.sgst, single == null ? null : single / 2), Fmt.money(b.sgst)),
              if (b.igst > 0) InfoRow(head('IGST', b.igst, single), Fmt.money(b.igst)),
              if (b.hasTax) InfoRow('Effective GST', '${Fmt.rate(effectiveGstRate(b.tax, b.taxableValue))}%'),
              if (b.roundOff != 0) InfoRow('Round off', Fmt.signed(b.roundOff)),
              const Divider(height: 20),
              InfoRow('Grand total', Fmt.money(b.total), strong: true, color: AppColors.sage),
            ],
          ),
        ),
        const SectionTitle('Transport'),
        Panel(
          child: Column(
            children: [
              InfoRow('Vehicle no.', b.vehicleNo),
              InfoRow('Transporter', b.transporterName),
              if (b.transporterId.isNotEmpty) InfoRow('Transporter ID', b.transporterId),
              InfoRow('Mode', transportModes[b.transportMode] ?? 'Road'),
              if (b.distanceKm > 0) InfoRow('Distance', '${b.distanceKm} km'),
              InfoRow('LR no.', [b.lrNo, Fmt.date(b.lrDate)].where((e) => e.isNotEmpty).join(' · ')),
              InfoRow('Place of supply', stateLabel(pos)),
            ],
          ),
        ),
        if (b.notes.isNotEmpty) ...[const SectionTitle('Notes'), Panel(child: Text(b.notes))],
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
      const Text('Payment', style: TextStyle(color: AppColors.muted, fontWeight: FontWeight.w600)),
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
          segments: const [
            ButtonSegment(value: 'unpaid', label: Text('Unpaid')),
            ButtonSegment(value: 'partial', label: Text('Part paid')),
            ButtonSegment(value: 'paid', label: Text('Paid')),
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
