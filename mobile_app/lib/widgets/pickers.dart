import 'dart:async';

import 'package:flutter/material.dart';
import 'package:provider/provider.dart';

import '../core/config.dart';
import '../core/bilingual.dart';
import '../core/formatters.dart';
import '../core/i18n.dart';
import '../core/theme.dart';
import '../models/models.dart';
import '../screens/parties/party_form_screen.dart';
import '../screens/products/product_form_screen.dart';
import '../services/parties_service.dart';
import '../services/products_service.dart';
import 'common.dart';

/// One line: "રમેશભાઈ પટેલ · Rameshbhai Patel" with an optional muted suffix (city / unit).
class BilingualOptionText extends StatelessWidget {
  final String label;
  final String? muted;
  final TextStyle? style;
  const BilingualOptionText(this.label, {super.key, this.muted, this.style});

  @override
  Widget build(BuildContext context) => Text.rich(
        TextSpan(children: [
          TextSpan(text: label, style: style ?? const TextStyle(fontWeight: FontWeight.w600, color: AppColors.ink)),
          if (muted != null && muted!.trim().isNotEmpty)
            TextSpan(text: '  ·  ${muted!.trim()}', style: const TextStyle(color: AppColors.muted, fontWeight: FontWeight.w400, fontSize: 13)),
        ]),
        maxLines: 1,
        overflow: TextOverflow.ellipsis,
      );
}

/// Searchable customer selection with "+ New customer" quick-add. Search matches both scripts.
Future<Party?> pickParty(BuildContext context, {bool allowCreate = true}) => showModalBottomSheet<Party>(
      context: context,
      isScrollControlled: true,
      useSafeArea: true,
      builder: (_) => _SearchSheet<Party>(
        title: 'Select customer'.tr,
        hint: 'Search name / નામ, GSTIN, city, phone'.tr,
        load: (q) => context.read<PartiesService>().list(q: q),
        idOf: (p) => p.id,
        fieldsOf: (p) => [p.name, p.nameGu, p.city, p.gstin, p.phone],
        createLabel: allowCreate ? 'New customer'.tr : null,
        onCreate: (ctx) => Navigator.of(ctx).push<Party>(MaterialPageRoute(builder: (_) => const PartyFormScreen())),
        emptyIcon: Icons.people_outline,
        itemBuilder: (p) => ListTile(
          dense: true,
          leading: CircleAvatar(
            radius: 18,
            backgroundColor: AppColors.mist,
            foregroundColor: AppColors.sage,
            child: Text(_initial(p.nameGu.isNotEmpty ? p.nameGu : p.name), style: const TextStyle(fontWeight: FontWeight.w700)),
          ),
          title: BilingualOptionText(p.label, muted: p.city),
        ),
      ),
    );

String _initial(String s) => s.isEmpty ? '?' : String.fromCharCodes(s.runes.take(1)).toUpperCase();

/// Searchable product selection (fills description, unit, rate; HSN and GST come along silently).
Future<Product?> pickProduct(BuildContext context, {bool allowCreate = true}) {
  final config = context.read<AppConfig>();
  return showModalBottomSheet<Product>(
    context: context,
    isScrollControlled: true,
    useSafeArea: true,
    builder: (_) => _SearchSheet<Product>(
      title: 'Select product'.tr,
      hint: 'Search product / ઉત્પાદન'.tr,
      load: (q) => context.read<ProductsService>().list(q: q),
      idOf: (p) => p.id,
      fieldsOf: (p) => [p.name, p.nameGu, p.category],
      createLabel: allowCreate ? 'New product'.tr : null,
      onCreate: (ctx) => Navigator.of(ctx).push<Product>(MaterialPageRoute(builder: (_) => const ProductFormScreen())),
      emptyIcon: Icons.inventory_2_outlined,
      itemBuilder: (p) => ListTile(
        dense: true,
        leading: ClipRRect(
          borderRadius: BorderRadius.circular(8),
          child: NetImage(config.resolveUrl(p.imageUrl), width: 40, height: 40, placeholder: Icons.grass),
        ),
        title: BilingualOptionText(p.label, muted: p.unit),
        trailing: Text(Fmt.money(p.rate), style: const TextStyle(fontWeight: FontWeight.w600, color: AppColors.sage)),
      ),
    ),
  );
}

class _SearchSheet<T> extends StatefulWidget {
  final String title;
  final String hint;
  final Future<List<T>> Function(String q) load;
  final Widget Function(T item) itemBuilder;
  final int? Function(T item) idOf;
  final List<String?> Function(T item) fieldsOf;
  final String? createLabel;
  final Future<T?> Function(BuildContext ctx)? onCreate;
  final IconData emptyIcon;

  const _SearchSheet({
    super.key,
    required this.title,
    required this.hint,
    required this.load,
    required this.itemBuilder,
    required this.idOf,
    required this.fieldsOf,
    this.createLabel,
    this.onCreate,
    required this.emptyIcon,
  });

  @override
  State<_SearchSheet<T>> createState() => _SearchSheetState<T>();
}

class _SearchSheetState<T> extends State<_SearchSheet<T>> {
  final _q = TextEditingController();
  Timer? _debounce;
  List<T>? _all; // everything loaded once (q = '')
  List<T> _server = const []; // server matches for the current query
  Object? _error;
  int _seq = 0;

  /// Local filter on both scripts, merged with the server's `q` results (deduplicated by id).
  List<T>? get _items {
    if (_all == null) return null;
    final q = _q.text;
    final local = _all!.where((e) => matchesQuery(q, widget.fieldsOf(e))).toList();
    final seen = local.map(widget.idOf).toSet();
    return [...local, ..._server.where((e) => !seen.contains(widget.idOf(e)))];
  }

  @override
  void initState() {
    super.initState();
    _loadAll();
  }

  Future<void> _loadAll() async {
    try {
      final r = await widget.load('');
      if (mounted) {
        setState(() {
          _all = r;
          _error = null;
        });
      }
    } catch (e) {
      if (mounted) setState(() => _error = e);
    }
  }

  @override
  void dispose() {
    _debounce?.cancel();
    _q.dispose();
    super.dispose();
  }

  Future<void> _fetch() async {
    final q = clean(_q.text);
    final seq = ++_seq;
    if (q.isEmpty) {
      setState(() => _server = const []);
      return;
    }
    try {
      final r = await widget.load(q);
      if (mounted && seq == _seq) setState(() => _server = r);
    } catch (_) {
      // Local results are still shown.
    }
  }

  Future<void> _create() async {
    final created = await widget.onCreate!(context);
    if (created != null && mounted) Navigator.pop(context, created);
  }

  @override
  Widget build(BuildContext context) {
    final h = MediaQuery.of(context).size.height;
    return Padding(
      padding: EdgeInsets.only(bottom: MediaQuery.of(context).viewInsets.bottom),
      child: SizedBox(
        height: h * 0.82,
        child: Column(children: [
          Padding(
            padding: const EdgeInsets.fromLTRB(16, 0, 8, 8),
            child: Row(children: [
              Expanded(child: Text(widget.title.tr, style: Theme.of(context).textTheme.titleLarge)),
              if (widget.createLabel != null)
                TextButton.icon(onPressed: _create, icon: const Icon(Icons.add), label: Text(widget.createLabel!.tr)),
            ]),
          ),
          Padding(
            padding: const EdgeInsets.symmetric(horizontal: 16),
            child: TextField(
              controller: _q,
              autofocus: false,
              decoration: InputDecoration(prefixIcon: const Icon(Icons.search), hintText: widget.hint.tr),
              onChanged: (_) {
                setState(() {});
                _debounce?.cancel();
                _debounce = Timer(const Duration(milliseconds: 300), _fetch);
              },
            ),
          ),
          const SizedBox(height: 8),
          Expanded(child: _body()),
        ]),
      ),
    );
  }

  Widget _body() {
    final items = _items;
    if (_error != null && items == null) return ErrorView(error: _error!, onRetry: _loadAll);
    if (items == null) return const LoadingView();
    if (items.isEmpty) {
      return EmptyState(
        icon: widget.emptyIcon,
        title: 'Nothing found'.tr,
        message: _q.text.isEmpty ? 'No records yet.'.tr : 'No match for "{q}".'.trf({'q': _q.text}),
        action: widget.createLabel == null
            ? null
            : FilledButton.icon(onPressed: _create, icon: const Icon(Icons.add), label: Text(widget.createLabel!.tr)),
      );
    }
    return ListView.separated(
      itemCount: items.length,
      separatorBuilder: (_, _) => const Divider(indent: 64),
      itemBuilder: (_, i) => InkWell(onTap: () => Navigator.pop(context, items[i]), child: widget.itemBuilder(items[i])),
    );
  }
}
