import 'package:fl_chart/fl_chart.dart';
import 'package:flutter/material.dart';
import 'package:intl/intl.dart';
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
import '../../core/i18n.dart';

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
              SliverFillRemaining(
                child: ErrorView(error: _error!, onRetry: _load),
              )
            else
              SliverPadding(
                padding: const EdgeInsets.fromLTRB(16, 4, 16, 96),
                sliver: SliverList.list(children: _content(_data!, drafts)),
              ),
          ],
        ),
      ),
      floatingActionButton: FloatingActionButton.extended(
        onPressed: _newBill,
        icon: const Icon(Icons.add),
        label: Text('New Bill'.tr),
      ),
    );
  }

  /// "Good morning, Admin" + weekday and DD-MM-YYYY, like the staff panel.
  Widget _header(String name) {
    final now = DateTime.now();
    return Padding(
      padding: EdgeInsets.fromLTRB(20, MediaQuery.of(context).padding.top + 18, 20, 14),
      child: Row(
        children: [
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  name.isEmpty ? greeting(now).tr : '${greeting(now).tr}, $name',
                  maxLines: 1,
                  overflow: TextOverflow.ellipsis,
                  style: const TextStyle(fontSize: 24, fontWeight: FontWeight.w800, letterSpacing: -0.5, color: AppColors.ink),
                ),
                const SizedBox(height: 2),
                Text(
                  headerDate(now),
                  style: const TextStyle(color: AppColors.muted, fontSize: 13.5, fontWeight: FontWeight.w500),
                ),
              ],
            ),
          ),
          const SizedBox(width: 12),
          const LogoTile(size: 46),
        ],
      ),
    );
  }

  List<Widget> _content(Dashboard d, int drafts) {
    final shell = HomeShell.of(context);
    final growth = monthGrowth(d);
    return [
      if (drafts > 0)
        Padding(
          padding: const EdgeInsets.only(bottom: 12),
          child: Panel(
            color: AppColors.sandLight,
            onTap: () => shell?.go(1),
            padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 12),
            child: Row(
              children: [
                const IconTile(Icons.cloud_upload_outlined, color: AppColors.forest, background: Colors.white, size: 36),
                const SizedBox(width: 12),
                Expanded(
                  child: Text(
                    (drafts == 1 ? '1 draft on this phone not yet sent to the website'.tr : '{n} drafts on this phone not yet sent to the website'.tr).trf({'n': drafts}),
                    style: const TextStyle(fontWeight: FontWeight.w600, color: AppColors.forest),
                  ),
                ),
                const Icon(Icons.chevron_right, color: AppColors.forest),
              ],
            ),
          ),
        ),
      Row(
        children: [
          Expanded(
            child: _stat(
              "Today's sales".tr,
              Fmt.moneyShort(d.todayTotal),
              (d.todayBills == 1 ? '1 bill'.tr : '{n} bills'.tr).trf({'n': d.todayBills}),
              highlight: true,
              onTap: () => shell?.go(1),
            ),
          ),
          const SizedBox(width: 12),
          Expanded(
            child: _stat(
              'This month'.tr,
              Fmt.moneyShort(d.monthTotal),
              growth == null ? '{n} bills'.trf({'n': d.monthBills}) : '${growth >= 0 ? '▲' : '▼'} ${growth.abs().toStringAsFixed(0)}% ${'vs last'.tr}',
              subColor: growth == null ? AppColors.muted : (growth >= 0 ? AppColors.sage : AppColors.rose),
            ),
          ),
        ],
      ),
      const SizedBox(height: 12),
      Row(
        children: [
          Expanded(
            child: _stat('Unpaid'.tr, Fmt.moneyShort(d.unpaid), 'outstanding'.tr, subColor: AppColors.rose, onTap: () => shell?.go(1)),
          ),
          const SizedBox(width: 12),
          Expanded(
            child: _stat(
              'E-way pending'.tr,
              '${d.pendingEway}',
              '≥ ₹50,000',
              subColor: d.pendingEway > 0 ? AppColors.rose : AppColors.sage,
              onTap: () => shell?.go(1),
            ),
          ),
        ],
      ),
      const SizedBox(height: 18),
      Row(
        children: [
          _quick(Icons.add_rounded, 'New Bill'.tr, _newBill),
          _quick(Icons.receipt_long_outlined, 'Bills'.tr, () => shell?.go(1)),
          _quick(Icons.inventory_2_outlined, 'Products'.tr, () => shell?.go(2)),
          _quick(Icons.photo_library_outlined, 'Gallery'.tr, () => shell?.go(3)),
          _quick(
            Icons.people_outline,
            'Customers'.tr,
            () => Navigator.push(context, MaterialPageRoute(builder: (_) => const PartiesScreen())),
          ),
        ],
      ),
      const SizedBox(height: 18),
      Panel(
        padding: const EdgeInsets.fromLTRB(18, 16, 18, 10),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Row(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Expanded(
                  child: Text('Monthly sales'.tr, style: TextStyle(fontWeight: FontWeight.w800, fontSize: 15, letterSpacing: tracking(-0.2))),
                ),
                Column(
                  crossAxisAlignment: CrossAxisAlignment.end,
                  children: [
                    Text(
                      Fmt.moneyShort(d.allTotal),
                      style: const TextStyle(fontWeight: FontWeight.w800, color: AppColors.ink),
                    ),
                    Text('all time · {n} bills'.trf({'n': d.allBills}), style: const TextStyle(fontSize: 11.5, color: AppColors.muted)),
                  ],
                ),
              ],
            ),
            const SizedBox(height: 14),
            SizedBox(height: 190, child: _chart(d)),
          ],
        ),
      ),
      if (d.topParties.isNotEmpty) ...[
        SectionTitle('Top customers'.tr),
        Panel(
          padding: const EdgeInsets.symmetric(vertical: 6),
          child: Column(
            children: [
              for (var i = 0; i < d.topParties.length; i++) ...[
                if (i > 0) const Divider(indent: 66, endIndent: 16),
                Padding(
                  padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 10),
                  child: Row(
                    children: [
                      CircleAvatar(
                        radius: 19,
                        backgroundColor: i == 0 ? AppColors.sandLight : AppColors.mist,
                        child: Text(
                          '${i + 1}',
                          style: TextStyle(fontWeight: FontWeight.w800, color: i == 0 ? AppColors.forest : AppColors.sage),
                        ),
                      ),
                      const SizedBox(width: 12),
                      Expanded(
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            Text(
                              d.topParties[i].party,
                              maxLines: 1,
                              overflow: TextOverflow.ellipsis,
                              style: const TextStyle(fontWeight: FontWeight.w600),
                            ),
                            Text((d.topParties[i].bills == 1 ? '1 bill'.tr : '{n} bills'.tr).trf({'n': d.topParties[i].bills}), style: const TextStyle(color: AppColors.muted, fontSize: 12)),
                          ],
                        ),
                      ),
                      Text(Fmt.moneyShort(d.topParties[i].total), style: const TextStyle(fontWeight: FontWeight.w800)),
                    ],
                  ),
                ),
              ],
            ],
          ),
        ),
      ],
    ];
  }

  Widget _stat(
    String label,
    String value,
    String sub, {
    bool highlight = false,
    Color subColor = AppColors.muted,
    VoidCallback? onTap,
  }) {
    final fg = highlight ? Colors.white : AppColors.ink;
    return Panel(
      gradient: highlight ? AppColors.gradient : null,
      onTap: onTap,
      padding: const EdgeInsets.fromLTRB(16, 14, 16, 14),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text(
            label,
            style: TextStyle(
              color: highlight ? Colors.white.withValues(alpha: 0.9) : AppColors.muted,
              fontSize: 12.5,
              fontWeight: FontWeight.w500,
            ),
          ),
          const SizedBox(height: 8),
          FittedBox(
            fit: BoxFit.scaleDown,
            alignment: Alignment.centerLeft,
            child: Text(
              value,
              style: TextStyle(fontSize: 23, fontWeight: FontWeight.w800, letterSpacing: -0.5, color: fg),
            ),
          ),
          const SizedBox(height: 4),
          Text(
            sub,
            maxLines: 1,
            overflow: TextOverflow.ellipsis,
            style: TextStyle(
              color: highlight ? Colors.white.withValues(alpha: 0.9) : subColor,
              fontSize: 12,
              fontWeight: FontWeight.w600,
            ),
          ),
        ],
      ),
    );
  }

  Widget _quick(IconData icon, String label, VoidCallback onTap) => Expanded(
    child: InkWell(
      borderRadius: BorderRadius.circular(16),
      onTap: onTap,
      child: Padding(
        padding: const EdgeInsets.symmetric(vertical: 6),
        child: Column(
          children: [
            Container(
              width: 52,
              height: 52,
              decoration: BoxDecoration(
                color: Colors.white,
                borderRadius: BorderRadius.circular(16),
                boxShadow: AppColors.shadow,
              ),
              child: Icon(icon, color: AppColors.sage),
            ),
            const SizedBox(height: 7),
            Text(
              label,
              style: const TextStyle(fontSize: 11.5, fontWeight: FontWeight.w600, color: AppColors.forest),
              maxLines: 1,
              overflow: TextOverflow.ellipsis,
            ),
          ],
        ),
      ),
    ),
  );

  Widget _chart(Dashboard d) {
    if (d.monthly.isEmpty) {
      return Center(
        child: Text('No sales yet'.tr, style: const TextStyle(color: AppColors.muted)),
      );
    }
    final maxY = d.monthly.map((m) => m.total).fold<double>(0, (a, b) => a > b ? a : b);
    final current = currentMonthIndex(d.monthly.map((m) => m.month).toList(), DateTime.now());
    return BarChart(
      BarChartData(
        maxY: maxY <= 0 ? 1 : maxY * 1.08,
        alignment: BarChartAlignment.spaceAround,
        gridData: const FlGridData(show: false),
        borderData: FlBorderData(show: false),
        titlesData: FlTitlesData(
          topTitles: const AxisTitles(),
          rightTitles: const AxisTitles(),
          leftTitles: const AxisTitles(),
          bottomTitles: AxisTitles(
            sideTitles: SideTitles(
              showTitles: true,
              reservedSize: 24,
              getTitlesWidget: (v, meta) {
                final i = v.toInt();
                if (i < 0 || i >= d.monthly.length) return const SizedBox.shrink();
                return SideTitleWidget(
                  meta: meta,
                  child: Text(
                    Fmt.monthLabel(d.monthly[i].month).split(' ').first,
                    style: TextStyle(
                      fontSize: 11,
                      color: i == current ? AppColors.forest : AppColors.muted,
                      fontWeight: i == current ? FontWeight.w700 : FontWeight.w500,
                    ),
                  ),
                );
              },
            ),
          ),
        ),
        barTouchData: BarTouchData(
          touchTooltipData: BarTouchTooltipData(
            getTooltipColor: (_) => AppColors.forest,
            tooltipBorderRadius: BorderRadius.circular(10),
            getTooltipItem: (g, gi, rod, ri) => BarTooltipItem(
              '${Fmt.monthLabel(d.monthly[g.x].month)}\n${Fmt.moneyShort(rod.toY)}',
              const TextStyle(color: Colors.white, fontSize: 12, fontWeight: FontWeight.w600),
            ),
          ),
        ),
        barGroups: [
          for (var i = 0; i < d.monthly.length; i++)
            BarChartGroupData(
              x: i,
              barRods: [
                BarChartRodData(
                  toY: d.monthly[i].total,
                  width: d.monthly.length > 8 ? 16 : 26,
                  color: i == current ? null : AppColors.sage.withValues(alpha: 0.38),
                  gradient: i == current ? AppColors.barGradient : null,
                  borderRadius: const BorderRadius.vertical(top: Radius.circular(8), bottom: Radius.circular(3)),
                ),
              ],
            ),
        ],
      ),
    );
  }
}

/// "Good morning" before 12:00, "Good afternoon" before 17:00, then "Good evening".
String greeting(DateTime now) => now.hour < 12 ? 'Good morning'.tr : (now.hour < 17 ? 'Good afternoon'.tr : 'Good evening'.tr);

/// "Monday, 30-11-2026"
String headerDate(DateTime d) {
  String day;
  try {
    day = DateFormat('EEEE', AppLang.instance.isGujarati ? 'gu' : 'en_IN').format(d);
  } catch (_) {
    day = DateFormat('EEEE', 'en_IN').format(d); // Gujarati date names not loaded (tests)
  }
  return '$day, ${Fmt.dateOf(d)}';
}

/// Index of the current month in "YYYY-MM" keys; the last bar when the current month has no sales yet.
int currentMonthIndex(List<String> months, DateTime now) {
  final key = '${now.year.toString().padLeft(4, '0')}-${now.month.toString().padLeft(2, '0')}';
  final i = months.indexOf(key);
  return i >= 0 ? i : months.length - 1;
}

/// This month vs the previous month in %, or null when there is nothing to compare.
double? monthGrowth(Dashboard d) {
  if (d.monthly.length < 2) return null;
  final now = DateTime.now();
  final months = d.monthly.map((m) => m.month).toList();
  final i = months.indexOf('${now.year.toString().padLeft(4, '0')}-${now.month.toString().padLeft(2, '0')}');
  if (i < 1) return null;
  final prev = d.monthly[i - 1].total;
  if (prev <= 0) return null;
  return (d.monthly[i].total - prev) / prev * 100;
}
