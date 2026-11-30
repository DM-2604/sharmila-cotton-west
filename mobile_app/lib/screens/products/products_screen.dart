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
    final updated = await runBusy(context, () => svc.setVisible(p, v), success: v ? 'Shown on website' : 'Hidden from website');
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
        title: const Text('Products'),
        bottom: PreferredSize(
          preferredSize: const Size.fromHeight(64),
          child: Padding(
            padding: const EdgeInsets.fromLTRB(12, 0, 12, 12),
            child: TextField(
              onChanged: (v) => setState(() => _q = v),
              decoration: const InputDecoration(hintText: 'Search product / ઉત્પાદન', prefixIcon: Icon(Icons.search)),
            ),
          ),
        ),
      ),
      floatingActionButton: FloatingActionButton.extended(
        heroTag: 'products-add',
        onPressed: () => _open(),
        icon: const Icon(Icons.add),
        label: const Text('Add product'),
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
                      title: _q.isEmpty ? 'No products yet' : 'No match',
                      message: _q.isEmpty ? 'Add the cotton products you sell.' : null,
                    ),
                  ])
                : ListView.separated(
                    padding: const EdgeInsets.fromLTRB(12, 12, 12, 90),
                    itemCount: list.length,
                    separatorBuilder: (_, _) => const SizedBox(height: 8),
                    itemBuilder: (_, i) {
                      final p = list[i];
                      return Panel(
                        onTap: () => _open(p),
                        padding: const EdgeInsets.fromLTRB(10, 10, 4, 10),
                        child: Row(children: [
                          ClipRRect(
                            borderRadius: BorderRadius.circular(10),
                            child: NetImage(config.resolveUrl(p.imageUrl), width: 58, height: 58, placeholder: Icons.grass),
                          ),
                          const SizedBox(width: 12),
                          Expanded(
                            child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                              Text(p.label, maxLines: 1, overflow: TextOverflow.ellipsis, style: const TextStyle(fontWeight: FontWeight.w600)),
                              const SizedBox(height: 2),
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
                            const Text('Website', style: TextStyle(fontSize: 10, color: AppColors.muted)),
                          ]),
                        ]),
                      );
                    },
                  ),
      ),
    );
  }
}
