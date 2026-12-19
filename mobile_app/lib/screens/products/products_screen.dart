import 'package:flutter/material.dart';
import 'package:provider/provider.dart';

import '../../core/bilingual.dart';
import '../../core/config.dart';
import '../../core/formatters.dart';
import '../../core/theme.dart';
import '../../models/models.dart';
import '../../services/products_service.dart';
import '../../widgets/common.dart';
import 'product_form_screen.dart';
import '../../core/i18n.dart';

class ProductsScreen extends StatefulWidget {
  const ProductsScreen({super.key});
  @override
  State<ProductsScreen> createState() => _ProductsScreenState();
}

class _ProductsScreenState extends State<ProductsScreen> {
  List<Product>? _items;
  Object? _error;
  String _q = '';

  @override
  void initState() {
    super.initState();
    _load();
  }

  Future<void> _load() async {
    try {
      final r = await context.read<ProductsService>().list();
      if (mounted) {
        setState(() {
          _items = r;
          _error = null;
        });
      }
    } catch (e) {
      if (mounted) setState(() => _error = e);
    }
  }

  Future<void> _open([Product? p]) async {
    final saved = await Navigator.push<Product>(context, MaterialPageRoute(builder: (_) => ProductFormScreen(product: p)));
    if (saved != null) _load();
  }

  Future<void> _toggle(Product p, bool v) async {
    final svc = context.read<ProductsService>();
    final updated = await runBusy(context, () => svc.setVisible(p, v), success: v ? 'Shown on website'.tr : 'Hidden from website'.tr);
    if (updated != null) {
      setState(() => _items = _items!.map((e) => e.id == p.id ? updated : e).toList());
    }
  }

  @override
  Widget build(BuildContext context) {
    final config = context.watch<AppConfig>();
    final list = (_items ?? const <Product>[])
        .where((p) => matchesQuery(_q, [p.name, p.nameGu, p.category, p.hsn]))
        .toList();
    return Scaffold(
      appBar: AppBar(
        title: Text('Products'.tr),
        bottom: SearchBarBottom(field: SearchField(hint: 'Search product / ઉત્પાદન'.tr, onChanged: (v) => setState(() => _q = v))),
      ),
      floatingActionButton: FloatingActionButton.extended(
        heroTag: 'products-add',
        onPressed: () => _open(),
        icon: const Icon(Icons.add),
        label: Text('Add product'.tr),
      ),
      body: RefreshIndicator(
        onRefresh: _load,
        child: _items == null
            ? (_error != null ? ErrorView(error: _error!, onRetry: _load) : const LoadingView())
            : list.isEmpty
                ? ListView(children: [
                    const SizedBox(height: 80),
                    EmptyState(
                      icon: Icons.inventory_2_outlined,
                      title: _q.isEmpty ? 'No products yet'.tr : 'No match'.tr,
                      message: _q.isEmpty ? 'Add the cotton products you sell.'.tr : 'Try another name, HSN or category.'.tr,
                    ),
                  ])
                : ListView.separated(
                    padding: const EdgeInsets.fromLTRB(16, 4, 16, 96),
                    itemCount: list.length,
                    separatorBuilder: (_, _) => const SizedBox(height: 10),
                    itemBuilder: (_, i) {
                      final p = list[i];
                      return Panel(
                        onTap: () => _open(p),
                        padding: const EdgeInsets.fromLTRB(12, 12, 6, 12),
                        child: Row(children: [
                          ClipRRect(
                            borderRadius: BorderRadius.circular(14),
                            child: NetImage(config.resolveUrl(p.imageUrl), width: 60, height: 60, placeholder: Icons.bed_outlined),
                          ),
                          const SizedBox(width: 12),
                          Expanded(
                            child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                              Text(p.label, maxLines: 1, overflow: TextOverflow.ellipsis, style: const TextStyle(fontWeight: FontWeight.w700, fontSize: 15)),
                              const SizedBox(height: 3),
                              Text(
                                [
                                  '${Fmt.money(p.rate)}/${p.unit}',
                                  if (p.hsn.isNotEmpty) 'HSN ${p.hsn}',
                                  if (p.gstRate > 0) 'GST ${Fmt.rate(p.gstRate)}%',
                                ].join(' · '),
                                style: const TextStyle(color: AppColors.muted, fontSize: 12.5),
                              ),
                            ]),
                          ),
                          Column(children: [
                            Switch(value: p.showOnWebsite, onChanged: (v) => _toggle(p, v)),
                            Text('Website'.tr, style: const TextStyle(fontSize: 10.5, color: AppColors.muted, fontWeight: FontWeight.w600)),
                          ]),
                        ]),
                      );
                    },
                  ),
      ),
    );
  }
}
