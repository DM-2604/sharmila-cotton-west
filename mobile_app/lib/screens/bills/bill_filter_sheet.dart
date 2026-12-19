import 'package:flutter/material.dart';


import '../../core/formatters.dart';
import '../../core/theme.dart';
import '../../models/models.dart';
import '../../widgets/pickers.dart';
import '../../core/i18n.dart';

/// Bottom sheet with every bill filter the API supports. Returns the new filter or null.
Future<BillFilter?> showBillFilterSheet(BuildContext context, BillFilter current) => showModalBottomSheet<BillFilter>(
  context: context,
  isScrollControlled: true,
  useSafeArea: true,
  builder: (_) => _FilterSheet(current.copy()),
);

class _FilterSheet extends StatefulWidget {
  final BillFilter f;
  const _FilterSheet(this.f);
  @override
  State<_FilterSheet> createState() => _FilterSheetState();
}

class _FilterSheetState extends State<_FilterSheet> {
  late final BillFilter f = widget.f;
  late final _min = TextEditingController(text: f.min);
  late final _max = TextEditingController(text: f.max);

  @override
  void dispose() {
    _min.dispose();
    _max.dispose();
    super.dispose();
  }

  Future<void> _pickRange() async {
    final now = DateTime.now();
    final r = await showDateRangePicker(
      context: context,
      firstDate: DateTime(2020),
      lastDate: DateTime(now.year + 1),
      initialDateRange: f.from != null && f.to != null ? DateTimeRange(start: f.from!, end: f.to!) : null,
    );
    if (r != null) {
      setState(() {
        f.from = r.start;
        f.to = r.end;
      });
    }
  }

  void _preset(String p) {
    final now = DateTime.now();
    final today = DateTime(now.year, now.month, now.day);
    setState(() {
      switch (p) {
        case 'today':
          f.from = today;
          f.to = today;
        case 'month':
          f.from = DateTime(now.year, now.month, 1);
          f.to = today;
        case 'fy':
          final startYear = now.month >= 4 ? now.year : now.year - 1;
          f.from = DateTime(startYear, 4, 1);
          f.to = today;
      }
    });
  }

  Widget _choices(String label, String? value, Map<String?, String> options, void Function(String?) onChanged) => Column(
    crossAxisAlignment: CrossAxisAlignment.start,
    children: [
      Padding(
        padding: const EdgeInsets.only(top: 14, bottom: 6),
        child: Text(label, style: const TextStyle(fontWeight: FontWeight.w800, color: AppColors.ink)),
      ),
      Wrap(
        spacing: 8,
        runSpacing: 6,
        children: [
          for (final e in options.entries)
            ChoiceChip(label: Text(e.value), selected: value == e.key, onSelected: (_) => setState(() => onChanged(e.key))),
        ],
      ),
    ],
  );

  @override
  Widget build(BuildContext context) {
    final range = f.from == null ? 'Any date'.tr : '${Fmt.dateOf(f.from!)} → ${f.to == null ? '' : Fmt.dateOf(f.to!)}';
    return Padding(
      padding: EdgeInsets.only(bottom: MediaQuery.of(context).viewInsets.bottom),
      child: DraggableScrollableSheet(
        expand: false,
        initialChildSize: 0.85,
        maxChildSize: 0.95,
        builder: (_, ctrl) => Column(
          children: [
            Padding(
              padding: const EdgeInsets.symmetric(horizontal: 16),
              child: Row(
                children: [
                  Expanded(child: Text('Filter bills'.tr, style: Theme.of(context).textTheme.titleLarge)),
                  TextButton(
                    onPressed: () => Navigator.pop(context, BillFilter(q: f.q)),
                    child: Text('Clear all'.tr),
                  ),
                ],
              ),
            ),
            Expanded(
              child: ListView(
                controller: ctrl,
                keyboardDismissBehavior: ScrollViewKeyboardDismissBehavior.onDrag,
                padding: const EdgeInsets.fromLTRB(16, 0, 16, 16),
                children: [
                  Padding(
                    padding: const EdgeInsets.only(top: 8, bottom: 6),
                    child: Text('Date'.tr, style: const TextStyle(fontWeight: FontWeight.w800, color: AppColors.ink)),
                  ),
                  OutlinedButton.icon(onPressed: _pickRange, icon: const Icon(Icons.date_range), label: Text(range)),
                  const SizedBox(height: 6),
                  Wrap(
                    spacing: 8,
                    children: [
                      ActionChip(label: Text('Today'.tr), onPressed: () => _preset('today')),
                      ActionChip(label: Text('This month'.tr), onPressed: () => _preset('month')),
                      ActionChip(label: Text('This FY'.tr), onPressed: () => _preset('fy')),
                      if (f.from != null)
                        ActionChip(
                          label: Text('Any date'.tr),
                          onPressed: () => setState(() {
                            f.from = null;
                            f.to = null;
                          }),
                        ),
                    ],
                  ),
                  Padding(
                    padding: const EdgeInsets.only(top: 14, bottom: 6),
                    child: Text('Customer'.tr, style: const TextStyle(fontWeight: FontWeight.w800, color: AppColors.ink)),
                  ),
                  ListTile(
                    contentPadding: const EdgeInsets.symmetric(horizontal: 12),
                    shape: RoundedRectangleBorder(
                      borderRadius: BorderRadius.circular(AppRadius.field),
                      side: const BorderSide(color: AppColors.line),
                    ),
                    tileColor: Colors.white,
                    leading: const Icon(Icons.person_search_outlined, color: AppColors.sage),
                    title: f.party == null
                        ? Text('All customers'.tr)
                        : BilingualOptionText(f.party!.label, muted: f.party!.city),
                    trailing: f.party == null
                        ? const Icon(Icons.chevron_right)
                        : IconButton(icon: const Icon(Icons.close), onPressed: () => setState(() => f.party = null)),
                    onTap: () async {
                      final p = await pickParty(context, allowCreate: false);
                      if (p != null) setState(() => f.party = p);
                    },
                  ),
                  _choices('Status'.tr, f.status, {
                    null: 'Any'.tr,
                    'final': 'Final'.tr,
                    'draft': 'Draft'.tr,
                    'cancelled': 'Cancelled'.tr,
                  }, (v) => f.status = v),
                  _choices('Payment'.tr, f.paymentStatus, {
                    null: 'Any'.tr,
                    'unpaid': 'Unpaid'.tr,
                    'partial': 'Part paid'.tr,
                    'paid': 'Paid'.tr,
                  }, (v) => f.paymentStatus = v),
                  _choices('E-way bill'.tr, f.eway, {null: 'Any'.tr, 'yes': 'Generated'.tr, 'no': 'Not generated'.tr}, (v) => f.eway = v),
                  _choices('Made on'.tr, f.source, {null: 'Any'.tr, 'app': 'App'.tr, 'web': 'Website'.tr}, (v) => f.source = v),
                  Padding(
                    padding: const EdgeInsets.only(top: 14, bottom: 6),
                    child: Text('Bill total (₹)'.tr, style: const TextStyle(fontWeight: FontWeight.w800, color: AppColors.ink)),
                  ),
                  Row(
                    children: [
                      Expanded(
                        child: TextField(
                          controller: _min,
                          keyboardType: TextInputType.number,
                          decoration: InputDecoration(labelText: 'Min'.tr),
                        ),
                      ),
                      const SizedBox(width: 12),
                      Expanded(
                        child: TextField(
                          controller: _max,
                          keyboardType: TextInputType.number,
                          decoration: InputDecoration(labelText: 'Max'.tr),
                        ),
                      ),
                    ],
                  ),
                  _choices('Sort'.tr, f.sort, {
                    'date_desc': 'Newest first'.tr,
                    'date_asc': 'Oldest first'.tr,
                    'total_desc': 'Highest total'.tr,
                    'total_asc': 'Lowest total'.tr,
                  }, (v) => f.sort = v ?? 'date_desc'),
                ],
              ),
            ),
            SafeArea(
              top: false,
              child: Padding(
                padding: const EdgeInsets.fromLTRB(16, 8, 16, 12),
                child: SizedBox(
                  width: double.infinity,
                  child: FilledButton(
                    onPressed: () {
                      f.min = _min.text.replaceAll(',', '').trim();
                      f.max = _max.text.replaceAll(',', '').trim();
                      Navigator.pop(context, f);
                    },
                    child: Text('Apply filters'.tr),
                  ),
                ),
              ),
            ),
          ],
        ),
      ),
    );
  }
}
