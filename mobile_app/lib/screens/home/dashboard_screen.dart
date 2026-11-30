import 'package:fl_chart/fl_chart.dart';
import 'package:flutter/material.dart';
import 'package:provider/provider.dart';

import '../../core/formatters.dart';
import '../../core/theme.dart';
import '../../models/models.dart';
import '../../services/auth_service.dart';
import '../../services/bills_service.dart';
import '../../services/drafts_service.dart';
import '../../widgets/brand.dart';
import '../../widgets/common.dart';
import '../bills/bill_form_screen.dart';
import '../parties/parties_screen.dart';
import 'home_shell.dart';

class DashboardScreen extends StatefulWidget {
  const DashboardScreen({super.key});
  @override
  State<DashboardScreen> createState() => _DashboardScreenState();
}

class _DashboardScreenState extends State<DashboardScreen> {
  Dashboard? _data;
  Object? _error;
  bool _loading = true;

  @override
  void initState() {
    super.initState();
    _load();
  }

  Future<void> _load() async {
    setState(() => _loading = _data == null);
    try {
      final d = await context.read<BillsService>().dashboard();
      if (mounted) {
        setState(() {
          _data = d;
          _error = null;
          _loading = false;
        });
      }
    } catch (e) {
      if (mounted) {
        setState(() {
          _error = e;
          _loading = false;
        });
      }
    }
  }

  Future<void> _newBill() async {
    await Navigator.push(context, MaterialPageRoute(builder: (_) => const BillFormScreen()));
    _load();
  }

  @override
  Widget build(BuildContext context) {
    final user = context.watch<AuthService>().user;
    final drafts = context.watch<DraftsService>().drafts.length;
    return Scaffold(
      body: RefreshIndicator(
        onRefresh: _load,
        child: CustomScrollView(
          physics: const AlwaysScrollableScrollPhysics(),
          slivers: [
            SliverToBoxAdapter(child: _header(user?.name ?? '')),
            if (_loading)
              const SliverFillRemaining(child: LoadingView())
            else if (_error != null && _data == null)
              SliverFillRemaining(child: ErrorView(error: _error!, onRetry: _load))
            else
              SliverPadding(
                padding: const EdgeInsets.fromLTRB(16, 16, 16, 32),
                sliver: SliverList.list(children: _content(_data!, drafts)),
              ),
          ],
        ),
      ),
      floatingActionButton: FloatingActionButton.extended(
        onPressed: _newBill,
        icon: const Icon(Icons.add),
        label: const Text('New Bill'),
      ),
    );
  }

  Widget _header(String name) => Container(
        padding: EdgeInsets.fromLTRB(20, MediaQuery.of(context).padding.top + 16, 20, 20),
        decoration: const BoxDecoration(
          color: AppColors.indigo,
          border: Border(bottom: BorderSide(color: AppColors.gold, width: 4)),
        ),
        child: Row(children: [
          const CottonMark(size: 48),
          const SizedBox(width: 14),
          Expanded(
            child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
              const Text('SHARMILA COTTON WEST',
                  style: TextStyle(fontFamily: AppFonts.heading, fontWeight: FontWeight.w700, fontSize: 18, color: Colors.white)),
              const SizedBox(height: 2),
              Text(name.isEmpty ? 'Welcome' : 'Welcome, $name',
                  style: const TextStyle(color: AppColors.goldLight, fontSize: 13)),
            ]),
          ),
        ]),
      );

  List<Widget> _content(Dashboard d, int drafts) {
    final shell = HomeShell.of(context);
    return [
      if (d.pendingEway > 0)
        Padding(
          padding: const EdgeInsets.only(bottom: 12),
          child: Panel(
            color: const Color(0xFFFFF6E5),
            onTap: () => shell?.go(1),
            child: Row(children: [
              const Icon(Icons.warning_amber_rounded, color: AppColors.gold),
              const SizedBox(width: 10),
              Expanded(
                child: Text(
                  '${d.pendingEway} bill${d.pendingEway == 1 ? '' : 's'} of ₹50,000 or more without an e-way bill',
                  style: const TextStyle(fontWeight: FontWeight.w600, color: AppColors.seed),
                ),
              ),
              const Icon(Icons.chevron_right, color: AppColors.seed),
            ]),
          ),
        ),
      if (drafts > 0)
        Padding(
          padding: const EdgeInsets.only(bottom: 12),
          child: Panel(
            color: AppColors.linen,
            onTap: () => shell?.go(1),
            child: Row(children: [
              const Icon(Icons.cloud_upload_outlined, color: AppColors.indigo),
              const SizedBox(width: 10),
              Expanded(child: Text('$drafts draft${drafts == 1 ? '' : 's'} on this phone not yet sent to the website')),
              const Icon(Icons.chevron_right),
            ]),
          ),
        ),
      GridView.count(
        crossAxisCount: 2,
        shrinkWrap: true,
        physics: const NeverScrollableScrollPhysics(),
        mainAxisSpacing: 12,
        crossAxisSpacing: 12,
        childAspectRatio: 1.45,
        children: [
          _stat('Today', Fmt.moneyShort(d.todayTotal), '${d.todayBills} bills', Icons.today, AppColors.indigo),
          _stat('This month', Fmt.moneyShort(d.monthTotal), '${d.monthBills} bills', Icons.calendar_month, AppColors.leaf),
          _stat('All time', Fmt.moneyShort(d.allTotal), '${d.allBills} bills', Icons.all_inclusive, AppColors.seed),
          _stat('Unpaid', Fmt.moneyShort(d.unpaid), 'outstanding', Icons.pending_actions, AppColors.rose),
        ],
      ),
      const SectionTitle('Quick actions'),
      Row(children: [
        _quick(Icons.add_circle_outline, 'New Bill', _newBill),
        _quick(Icons.receipt_long_outlined, 'Bills', () => shell?.go(1)),
        _quick(Icons.inventory_2_outlined, 'Products', () => shell?.go(2)),
        _quick(Icons.photo_library_outlined, 'Gallery', () => shell?.go(3)),
        _quick(Icons.people_outline, 'Customers',
            () => Navigator.push(context, MaterialPageRoute(builder: (_) => const PartiesScreen()))),
      ]),
      const SectionTitle('Monthly sales'),
      Panel(padding: const EdgeInsets.fromLTRB(8, 18, 16, 8), child: SizedBox(height: 200, child: _chart(d))),
      if (d.topParties.isNotEmpty) ...[
        const SectionTitle('Top customers'),
        Panel(
          padding: EdgeInsets.zero,
          child: Column(children: [
            for (final p in d.topParties)
              ListTile(
                dense: true,
                title: Text(p.party, maxLines: 1, overflow: TextOverflow.ellipsis, style: const TextStyle(fontWeight: FontWeight.w600)),
                subtitle: Text('${p.bills} bills'),
                trailing: Text(Fmt.moneyShort(p.total), style: const TextStyle(fontWeight: FontWeight.w700, color: AppColors.indigo)),
              ),
          ]),
        ),
      ],
    ];
  }

  Widget _stat(String label, String value, String sub, IconData icon, Color color) => Panel(
        child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
          Row(children: [
            Container(
              padding: const EdgeInsets.all(6),
              decoration: BoxDecoration(color: color.withValues(alpha: 0.12), borderRadius: BorderRadius.circular(8)),
              child: Icon(icon, size: 18, color: color),
            ),
            const SizedBox(width: 8),
            Text(label, style: const TextStyle(color: AppColors.muted, fontWeight: FontWeight.w500)),
          ]),
          const Spacer(),
          FittedBox(
            child: Text(value, style: const TextStyle(fontSize: 22, fontWeight: FontWeight.w700, color: AppColors.ink)),
          ),
          Text(sub, style: const TextStyle(color: AppColors.muted, fontSize: 12)),
        ]),
      );

  Widget _quick(IconData icon, String label, VoidCallback onTap) => Expanded(
        child: InkWell(
          borderRadius: BorderRadius.circular(12),
          onTap: onTap,
          child: Padding(
            padding: const EdgeInsets.symmetric(vertical: 8),
            child: Column(children: [
              Container(
                width: 48,
                height: 48,
                decoration: BoxDecoration(
                  color: Colors.white,
                  borderRadius: BorderRadius.circular(14),
                  border: Border.all(color: AppColors.line),
                ),
                child: Icon(icon, color: AppColors.indigo),
              ),
              const SizedBox(height: 6),
              Text(label, style: const TextStyle(fontSize: 11.5), maxLines: 1, overflow: TextOverflow.ellipsis),
            ]),
          ),
        ),
      );

  Widget _chart(Dashboard d) {
    if (d.monthly.isEmpty) {
      return const Center(child: Text('No sales yet', style: TextStyle(color: AppColors.muted)));
    }
    final maxY = d.monthly.map((m) => m.total).fold<double>(0, (a, b) => a > b ? a : b);
    return BarChart(BarChartData(
      maxY: maxY <= 0 ? 1 : maxY * 1.15,
      gridData: FlGridData(
        drawVerticalLine: false,
        getDrawingHorizontalLine: (_) => const FlLine(color: AppColors.line, strokeWidth: 1),
      ),
      borderData: FlBorderData(show: false),
      titlesData: FlTitlesData(
        topTitles: const AxisTitles(),
        rightTitles: const AxisTitles(),
        leftTitles: AxisTitles(
          sideTitles: SideTitles(
            showTitles: true,
            reservedSize: 42,
            getTitlesWidget: (v, meta) => SideTitleWidget(
              meta: meta,
              child: Text(Fmt.compact(v), style: const TextStyle(fontSize: 10, color: AppColors.muted)),
            ),
          ),
        ),
        bottomTitles: AxisTitles(
          sideTitles: SideTitles(
            showTitles: true,
            reservedSize: 26,
            getTitlesWidget: (v, meta) {
              final i = v.toInt();
              if (i < 0 || i >= d.monthly.length) return const SizedBox.shrink();
              return SideTitleWidget(
                meta: meta,
                child: Text(Fmt.monthLabel(d.monthly[i].month).split(' ').first,
                    style: const TextStyle(fontSize: 10, color: AppColors.muted)),
              );
            },
          ),
        ),
      ),
      barTouchData: BarTouchData(
        touchTooltipData: BarTouchTooltipData(
          getTooltipColor: (_) => AppColors.indigoDeep,
          getTooltipItem: (g, gi, rod, ri) => BarTooltipItem(
            '${Fmt.monthLabel(d.monthly[g.x].month)}\n${Fmt.moneyShort(rod.toY)}',
            const TextStyle(color: Colors.white, fontSize: 12, fontWeight: FontWeight.w600),
          ),
        ),
      ),
      barGroups: [
        for (var i = 0; i < d.monthly.length; i++)
          BarChartGroupData(x: i, barRods: [
            BarChartRodData(
              toY: d.monthly[i].total,
              width: 14,
              color: i == d.monthly.length - 1 ? AppColors.gold : AppColors.indigo,
              borderRadius: const BorderRadius.vertical(top: Radius.circular(4)),
            ),
          ]),
      ],
    ));
  }
}
