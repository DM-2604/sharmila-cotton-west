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
      await ShareService.saveAndShare(name, file.bytes, mime: 'text/csv', text: 'SCW bills export');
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
      showSnack(context, r.duplicate ? 'Already on the website: ${r.bill.billNo}' : 'Sent to website: ${r.bill.billNo}');
      _open(r.bill);
    }
  }

  @override
  Widget build(BuildContext context) {
    final drafts = context.watch<DraftsService>().drafts;
    final active = _filter.activeCount;
    return Scaffold(
      appBar: AppBar(
        title: const Text('Bills'),
        actions: [
          PopupMenuButton<String>(
            icon: const Icon(Icons.file_download_outlined),
            tooltip: 'Export CSV',
            onSelected: (v) => _export(items: v == 'items'),
            itemBuilder: (_) => const [
              PopupMenuItem(value: 'bills', child: Text('Export CSV (one row per bill)')),
              PopupMenuItem(value: 'items', child: Text('Export CSV with items')),
            ],
          ),
        ],
        bottom: PreferredSize(
          preferredSize: const Size.fromHeight(66),
          child: Padding(
            padding: const EdgeInsets.fromLTRB(16, 2, 16, 12),
            child: Row(
              children: [
                Expanded(
                  child: DecoratedBox(
                    decoration: BoxDecoration(borderRadius: BorderRadius.circular(AppRadius.field), boxShadow: AppColors.shadow),
                    child: TextField(
                      controller: _search,
                      onChanged: _onSearch,
                      textInputAction: TextInputAction.search,
                      decoration: InputDecoration(
                        hintText: 'Bill no, customer / ગ્રાહક, vehicle, EWB, GSTIN',
                        prefixIcon: const Icon(Icons.search),
                        suffixIcon: _search.text.isEmpty
                            ? null
                            : IconButton(
                                icon: const Icon(Icons.close),
                                onPressed: () {
                                  _search.clear();
                                  _onSearch('');
                                },
                              ),
                        enabledBorder: OutlineInputBorder(
                          borderRadius: BorderRadius.circular(AppRadius.field),
                          borderSide: const BorderSide(color: Colors.white),
                        ),
                      ),
                    ),
                  ),
                ),
                const SizedBox(width: 10),
                Badge(
                  isLabelVisible: active > 0,
                  label: Text('$active'),
                  backgroundColor: AppColors.sand,
                  child: IconButton.filled(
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
              ],
            ),
          ),
        ),
      ),
      floatingActionButton: FloatingActionButton.extended(
        heroTag: 'bills-new',
        onPressed: () => _newBill(),
        icon: const Icon(Icons.add),
        label: const Text('New Bill'),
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
    Widget cell(String label, String value, {bool strong = false}) => Expanded(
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
                children: [
                  cell('Bills', '${_summary.bills}'),
                  cell('Taxable', Fmt.moneyShort(_summary.taxable)),
                  cell('Tax', Fmt.moneyShort(_summary.tax)),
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
              child: Row(children: [cell('Total', Fmt.moneyShort(_summary.total), strong: true)]),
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
          'Drafts (not yet sent)',
          trailing: Text('${drafts.length}', style: const TextStyle(color: AppColors.muted)),
        ),
        for (final d in drafts) _draftTile(d),
        const SectionTitle('On the website'),
      ],
      if (_bills.isEmpty && !_loading)
        const Padding(
          padding: EdgeInsets.only(top: 40),
          child: EmptyState(
            icon: Icons.receipt_long_outlined,
            title: 'No bills found',
            message: 'Try a different search or clear the filters.',
          ),
        ),
      for (final b in _bills) _billTile(b),
      if (_loading && _bills.isNotEmpty)
        const Padding(
          padding: EdgeInsets.all(16),
          child: Center(child: CircularProgressIndicator()),
        ),
      if (!_loading && _page >= _pages && _bills.isNotEmpty)
        const Padding(
          padding: EdgeInsets.all(16),
          child: Center(
            child: Text('· end of list ·', style: TextStyle(color: AppColors.muted)),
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
                    d.partyName.isEmpty ? '(no customer)' : d.partyName,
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
              label: const Text('Send'),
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
                      if (b.taxManual) const StatusBadge('Manual tax', AppColors.sand),
                      if (b.source == 'app') const StatusBadge('App', AppColors.forest, icon: Icons.phone_android),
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
