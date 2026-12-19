import 'dart:async';

import 'package:flutter/material.dart';
import 'package:provider/provider.dart';

import '../../core/formatters.dart';
import '../../core/theme.dart';
import '../../models/models.dart';
import '../../services/bills_service.dart';
import '../../services/drafts_service.dart';
import '../../services/share_service.dart';
import '../../widgets/common.dart';
import 'bill_detail_screen.dart';
import 'bill_filter_sheet.dart';
import 'bill_form_screen.dart';
import '../../core/i18n.dart';
import '../../widgets/brand.dart';

class BillsScreen extends StatefulWidget {
  const BillsScreen({super.key});
  @override
  State<BillsScreen> createState() => _BillsScreenState();
}

class _BillsScreenState extends State<BillsScreen> {
  final _search = TextEditingController();
  final _scroll = ScrollController();
  Timer? _debounce;
  BillFilter _filter = BillFilter();

  final List<Bill> _bills = [];
  BillSummary _summary = const BillSummary();
  int _page = 0;
  int _pages = 1;
  bool _loading = false;
  Object? _error;
  int _seq = 0;

  @override
  void initState() {
    super.initState();
    _scroll.addListener(() {
      if (_scroll.position.pixels > _scroll.position.maxScrollExtent - 400) _loadMore();
    });
    _reload();
  }

  @override
  void dispose() {
    _debounce?.cancel();
    _search.dispose();
    _scroll.dispose();
    super.dispose();
  }

  Future<void> _reload() async {
    final seq = ++_seq;
    setState(() {
      _loading = true;
      _error = null;
    });
    try {
      final r = await context.read<BillsService>().list(_filter, page: 1);
      if (!mounted || seq != _seq) return;
      setState(() {
        _bills
          ..clear()
          ..addAll(r.items);
        _summary = r.summary;
        _page = 1;
        _pages = r.pages;
      });
    } catch (e) {
      if (mounted && seq == _seq) setState(() => _error = e);
    } finally {
      if (mounted && seq == _seq) setState(() => _loading = false);
    }
  }

  Future<void> _loadMore() async {
    if (_loading || _page >= _pages) return;
    final seq = _seq;
    setState(() => _loading = true);
    try {
      final r = await context.read<BillsService>().list(_filter, page: _page + 1);
      if (!mounted || seq != _seq) return;
      setState(() {
        _bills.addAll(r.items);
        _page = r.page;
        _pages = r.pages;
      });
    } catch (e) {
      if (mounted) showSnack(context, errorText(e), error: true);
    } finally {
      if (mounted && seq == _seq) setState(() => _loading = false);
    }
  }

  void _onSearch(String v) {
    _debounce?.cancel();
    _debounce = Timer(const Duration(milliseconds: 400), () {
      _filter.q = v;
      _reload();
    });
  }

  Future<void> _openFilters() async {
    final f = await showBillFilterSheet(context, _filter..q = _search.text);
    if (f != null) {
      setState(() => _filter = f);
      _reload();
    }
  }

  Future<void> _export({required bool items}) async {
    final bills = context.read<BillsService>();
    await runBusy(context, () async {
      final file = await bills.export(_filter, withItems: items);
      final name = file.filename ?? 'scw-bills-${Fmt.isoDate(DateTime.now())}${items ? '-items' : ''}.csv';
      await ShareService.saveAndShare(name, file.bytes, mime: 'text/csv', text: 'SCW bills export'.tr);
    });
  }

  Future<void> _open(Bill b) async {
    await Navigator.push(context, MaterialPageRoute(builder: (_) => BillDetailScreen(billId: b.id)));
    _reload();
  }

  Future<void> _newBill({LocalDraft? draft}) async {
    await Navigator.push(context, MaterialPageRoute(builder: (_) => BillFormScreen(draft: draft)));
    _reload();
  }

  Future<void> _sendDraft(LocalDraft d) async {
    final drafts = context.read<DraftsService>();
    final bills = context.read<BillsService>();
    final r = await runBusy(context, () => drafts.send(bills, d));
    if (r != null && mounted) {
      showSnack(context, (r.duplicate ? 'Already on the website: {no}'.tr : 'Sent to website: {no}'.tr).trf({'no': r.bill.billNo}));
      _open(r.bill);
    }
  }

  @override
  Widget build(BuildContext context) {
    final drafts = context.watch<DraftsService>().drafts;
    final active = _filter.activeCount;
    return Scaffold(
      appBar: AppBar(
        title: Text('Bills'.tr),
        actions: [
          PopupMenuButton<String>(
            icon: const Icon(Icons.file_download_outlined),
            tooltip: 'Export CSV'.tr,
            onSelected: (v) => _export(items: v == 'items'),
            itemBuilder: (_) => [
              PopupMenuItem(value: 'bills', child: Text('Export CSV (one row per bill)'.tr)),
              PopupMenuItem(value: 'items', child: Text('Export CSV with items'.tr)),
            ],
          ),
        ],
        bottom: SearchBarBottom(
          field: SearchField(
            controller: _search,
            hint: 'Bill no, customer / ગ્રાહક, vehicle, EWB'.tr,
            onChanged: (v) {
              setState(() {});
              _onSearch(v);
            },
            onClear: () {
              _search.clear();
              _onSearch('');
              setState(() {});
            },
          ),
          trailing: Badge(
            isLabelVisible: active > 0,
            label: Text('$active'),
            backgroundColor: AppColors.forest,
            child: IconButton.filled(
              tooltip: 'Filters'.tr,
              style: IconButton.styleFrom(
                backgroundColor: AppColors.sage,
                foregroundColor: Colors.white,
                fixedSize: const Size(50, 50),
                shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(AppRadius.field)),
              ),
              onPressed: _openFilters,
              icon: const Icon(Icons.tune),
            ),
          ),
        ),
      ),
      floatingActionButton: FloatingActionButton.extended(
        heroTag: 'bills-new',
        onPressed: () => _newBill(),
        icon: const Icon(Icons.add),
        label: Text('New Bill'.tr),
      ),
      body: Column(
        children: [
          _summaryStrip(),
          Expanded(
            child: RefreshIndicator(onRefresh: _reload, child: _body(drafts)),
          ),
        ],
      ),
    );
  }

  Widget _summaryStrip() {
    Widget cell(String label, String value, {bool strong = false, int flex = 1}) => Expanded(
      flex: flex,
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text(label, style: TextStyle(fontSize: 11.5, color: strong ? Colors.white.withValues(alpha: 0.9) : AppColors.muted)),
          const SizedBox(height: 2),
          FittedBox(
            fit: BoxFit.scaleDown,
            alignment: Alignment.centerLeft,
            child: Text(
              value,
              style: TextStyle(fontWeight: FontWeight.w800, fontSize: 15, color: strong ? Colors.white : AppColors.ink),
            ),
          ),
        ],
      ),
    );
    return Padding(
      padding: const EdgeInsets.fromLTRB(16, 0, 16, 8),
      child: Row(
        children: [
          Expanded(
            flex: 3,
            child: Panel(
              padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 12),
              child: Row(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  cell('Bills'.tr, '${_summary.bills}', flex: 2),
                  const SizedBox(width: 8),
                  cell('Taxable'.tr, Fmt.moneyShort(_summary.taxable), flex: 5),
                  const SizedBox(width: 8),
                  cell('Tax'.tr, Fmt.moneyShort(_summary.tax), flex: 4),
                ],
              ),
            ),
          ),
          const SizedBox(width: 10),
          Expanded(
            flex: 2,
            child: Panel(
              gradient: AppColors.gradient,
              padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 12),
              child: Row(children: [cell('Total'.tr, Fmt.moneyShort(_summary.total), strong: true)]),
            ),
          ),
        ],
      ),
    );
  }

  Widget _body(List<LocalDraft> drafts) {
    if (_error != null && _bills.isEmpty) return ErrorView(error: _error!, onRetry: _reload);
    if (_loading && _bills.isEmpty && drafts.isEmpty) return const LoadingView();
    final children = <Widget>[
      if (drafts.isNotEmpty) ...[
        SectionTitle(
          'Drafts (not yet sent)'.tr,
          trailing: Text('${drafts.length}', style: const TextStyle(color: AppColors.muted)),
        ),
        for (final d in drafts) _draftTile(d),
        SectionTitle('On the website'.tr),
      ],
      if (_bills.isEmpty && !_loading)
        Padding(
          padding: const EdgeInsets.only(top: 40),
          child: EmptyState(
            icon: Icons.receipt_long_outlined,
            title: 'No bills found'.tr,
            message: 'Try a different search or clear the filters.'.tr,
          ),
        ),
      for (final b in _bills) _billTile(b),
      if (_loading && _bills.isNotEmpty)
        const Padding(
          padding: EdgeInsets.all(16),
          child: Center(child: BrandLoader(size: 44)),
        ),
      if (!_loading && _page >= _pages && _bills.isNotEmpty)
        Padding(
          padding: const EdgeInsets.all(16),
          child: Center(
            child: Text('· end of list ·'.tr, style: const TextStyle(color: AppColors.muted)),
          ),
        ),
      const SizedBox(height: 80),
    ];
    return ListView(
      controller: _scroll,
      physics: const AlwaysScrollableScrollPhysics(),
      padding: const EdgeInsets.fromLTRB(16, 4, 16, 0),
      children: children,
    );
  }

  Widget _draftTile(LocalDraft d) {
    final items = d.items;
    return Padding(
      padding: const EdgeInsets.only(bottom: 10),
      child: Panel(
        onTap: () => _newBill(draft: d),
        padding: const EdgeInsets.fromLTRB(14, 12, 6, 12),
        child: Row(
          children: [
            const IconTile(Icons.edit_note, color: AppColors.forest, background: AppColors.sandLight),
            const SizedBox(width: 12),
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(
                    d.partyName.isEmpty ? '(no customer)'.tr : d.partyName,
                    maxLines: 1,
                    overflow: TextOverflow.ellipsis,
                    style: const TextStyle(fontWeight: FontWeight.w600),
                  ),
                  Text(
                    '${Fmt.date(d.billDate)} · ${items.length} item${items.length == 1 ? '' : 's'} · saved ${Fmt.dateOf(d.updatedAt)}',
                    style: const TextStyle(color: AppColors.muted, fontSize: 12),
                  ),
                ],
              ),
            ),
            TextButton.icon(
              onPressed: () => _sendDraft(d),
              icon: const Icon(Icons.cloud_upload_outlined, size: 18),
              label: Text('Send'.tr),
            ),
          ],
        ),
      ),
    );
  }

  Widget _billTile(Bill b) {
    final eway = StatusBadge.eway(b.ewayStatus);
    const meta = TextStyle(color: AppColors.muted, fontSize: 12.5);
    return Padding(
      padding: const EdgeInsets.only(bottom: 10),
      child: Panel(
        onTap: () => _open(b),
        padding: const EdgeInsets.fromLTRB(14, 14, 16, 14),
        child: Row(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            IconTile(
              b.isCancelled ? Icons.block : Icons.receipt_long_outlined,
              color: b.isCancelled ? AppColors.rose : AppColors.sage,
              size: 42,
            ),
            const SizedBox(width: 12),
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Row(
                    children: [
                      Expanded(
                        child: Text(
                          b.partyLabel,
                          maxLines: 1,
                          overflow: TextOverflow.ellipsis,
                          style: TextStyle(
                            fontWeight: FontWeight.w700,
                            fontSize: 15,
                            decoration: b.isCancelled ? TextDecoration.lineThrough : null,
                          ),
                        ),
                      ),
                      const SizedBox(width: 8),
                      Text(
                        Fmt.money(b.total),
                        style: TextStyle(fontWeight: FontWeight.w800, color: b.isCancelled ? AppColors.muted : AppColors.ink),
                      ),
                    ],
                  ),
                  const SizedBox(height: 3),
                  Row(
                    children: [
                      Text(b.billNo, style: meta),
                      const Text('  ·  ', style: meta),
                      Text(Fmt.date(b.billDate), style: meta),
                      if (b.vehicleNo.isNotEmpty) ...[
                        const Text('  ·  ', style: meta),
                        Flexible(
                          child: Text(b.vehicleNo, overflow: TextOverflow.ellipsis, style: meta),
                        ),
                      ],
                    ],
                  ),
                  const SizedBox(height: 8),
                  Wrap(
                    spacing: 6,
                    runSpacing: 4,
                    children: [
                      if (b.status != 'final') StatusBadge.status(b.status),
                      if (!b.isCancelled) StatusBadge.payment(b.paymentStatus),
                      ?eway,
                      if (b.taxManual) StatusBadge('Manual tax'.tr, AppColors.sand),
                      if (b.source == 'app') StatusBadge('App'.tr, AppColors.forest, icon: Icons.phone_android),
                    ],
                  ),
                ],
              ),
            ),
          ],
        ),
      ),
    );
  }
}
