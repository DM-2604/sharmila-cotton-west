import 'package:flutter/material.dart';
import 'package:provider/provider.dart';

import '../../core/bilingual.dart';
import '../../core/config.dart';
import '../../core/formatters.dart';
import '../../core/theme.dart';
import '../../models/models.dart';
import '../../services/gallery_service.dart';
import '../../services/products_service.dart';
import '../../widgets/common.dart';
import '../../widgets/image_upload.dart';
import '../../core/i18n.dart';

/// Website gallery manager: "Product photos" and "Memories" tabs.
class GalleryScreen extends StatelessWidget {
  const GalleryScreen({super.key});

  @override
  Widget build(BuildContext context) => const DefaultTabController(
        length: 2,
        child: Scaffold(
          appBar: _GalleryAppBar(),
          body: TabBarView(children: [_GalleryTab(type: 'product'), _GalleryTab(type: 'memory')]),
        ),
      );
}

class _GalleryAppBar extends StatelessWidget implements PreferredSizeWidget {
  const _GalleryAppBar();
  @override
  Size get preferredSize => const Size.fromHeight(kToolbarHeight + 48);
  @override
  Widget build(BuildContext context) => AppBar(
        title: Text('Gallery'.tr),
        bottom: TabBar(tabs: [Tab(text: 'Product photos'.tr), Tab(text: 'Memories'.tr)]),
      );
}

class _GalleryTab extends StatefulWidget {
  final String type;
  const _GalleryTab({required this.type});
  @override
  State<_GalleryTab> createState() => _GalleryTabState();
}

class _GalleryTabState extends State<_GalleryTab> with AutomaticKeepAliveClientMixin {
  List<GalleryItem>? _items;
  Object? _error;

  @override
  bool get wantKeepAlive => true;

  @override
  void initState() {
    super.initState();
    _load();
  }

  Future<void> _load() async {
    try {
      final r = await context.read<GalleryService>().list(widget.type);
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

  Future<void> _add() async {
    final url = await pickAndUploadImage(context, folder: widget.type);
    if (url == null || !mounted) return;
    final saved = await Navigator.push<GalleryItem>(
      context,
      MaterialPageRoute(builder: (_) => GalleryFormScreen(item: GalleryItem(type: widget.type, imageUrl: url))),
    );
    if (saved != null) _load();
  }

  Future<void> _edit(GalleryItem g) async {
    final saved = await Navigator.push<GalleryItem>(context, MaterialPageRoute(builder: (_) => GalleryFormScreen(item: g)));
    if (saved != null) _load();
  }

  @override
  Widget build(BuildContext context) {
    super.build(context);
    final config = context.watch<AppConfig>();
    final items = _items;
    return Scaffold(
      floatingActionButton: FloatingActionButton.extended(
        heroTag: 'gallery-${widget.type}',
        onPressed: _add,
        icon: const Icon(Icons.add_a_photo_outlined),
        label: Text('Add photo'.tr),
      ),
      body: RefreshIndicator(
        onRefresh: _load,
        child: items == null
            ? (_error != null ? ErrorView(error: _error!, onRetry: _load) : const LoadingView())
            : items.isEmpty
                ? ListView(children: [
                    const SizedBox(height: 80),
                    EmptyState(
                      icon: widget.type == 'product' ? Icons.grass : Icons.celebration_outlined,
                      title: widget.type == 'product' ? 'No product photos'.tr : 'No memories yet'.tr,
                      message: 'Photos added here appear on the website gallery.'.tr,
                    ),
                  ])
                : GridView.builder(
                    padding: const EdgeInsets.fromLTRB(16, 16, 16, 96),
                    gridDelegate: const SliverGridDelegateWithFixedCrossAxisCount(
                      crossAxisCount: 2,
                      mainAxisSpacing: 12,
                      crossAxisSpacing: 12,
                      childAspectRatio: 0.8,
                    ),
                    itemCount: items.length,
                    itemBuilder: (_, i) {
                      final g = items[i];
                      return Panel(
                        padding: EdgeInsets.zero,
                        onTap: () => _edit(g),
                        child: Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
                            Expanded(child: NetImage(config.resolveUrl(g.imageUrl))),
                            Padding(
                              padding: const EdgeInsets.fromLTRB(10, 8, 10, 10),
                              child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                                Text(g.title.isEmpty ? '(untitled)'.tr : g.title,
                                    maxLines: 1, overflow: TextOverflow.ellipsis, style: const TextStyle(fontWeight: FontWeight.w700)),
                                Text(
                                  [if (g.album.isNotEmpty) g.album, if (g.takenOn.isNotEmpty) Fmt.date(g.takenOn)].join(' · '),
                                  maxLines: 1,
                                  overflow: TextOverflow.ellipsis,
                                  style: const TextStyle(color: AppColors.muted, fontSize: 12),
                                ),
                              ]),
                            ),
                          ]),
                      );
                    },
                  ),
      ),
    );
  }
}

class GalleryFormScreen extends StatefulWidget {
  final GalleryItem item;
  const GalleryFormScreen({super.key, required this.item});
  @override
  State<GalleryFormScreen> createState() => _GalleryFormScreenState();
}

class _GalleryFormScreenState extends State<GalleryFormScreen> {
  late GalleryItem g = widget.item;
  late final _title = TextEditingController(text: g.title);
  late final _caption = TextEditingController(text: g.caption);
  late final _album = TextEditingController(text: g.album);
  late String _type = g.type;
  late DateTime? _date = Fmt.parseIso(g.takenOn);
  late String _image = g.imageUrl;
  int? _productId;
  List<Product> _products = const [];
  bool _saving = false;

  @override
  void initState() {
    super.initState();
    _productId = g.productId;
    context.read<ProductsService>().list().then((r) {
      if (mounted) setState(() => _products = r);
    }).catchError((_) {});
  }

  @override
  void dispose() {
    _title.dispose();
    _caption.dispose();
    _album.dispose();
    super.dispose();
  }

  Future<void> _save() async {
    setState(() => _saving = true);
    try {
      final saved = await context.read<GalleryService>().save(GalleryItem(
            id: g.id,
            type: _type,
            title: clean(_title.text),
            caption: _caption.text,
            album: _album.text,
            imageUrl: _image,
            productId: _type == 'product' ? _productId : null,
            takenOn: _date == null ? '' : Fmt.isoDate(_date!),
            sortOrder: g.sortOrder,
          ));
      if (mounted) {
        showSnack(context, 'Photo saved'.tr);
        Navigator.pop(context, saved);
      }
    } catch (e) {
      if (mounted) showSnack(context, errorText(e), error: true);
    } finally {
      if (mounted) setState(() => _saving = false);
    }
  }

  Future<void> _delete() async {
    if (!await confirm(context, 'Delete photo?'.tr, 'It will be removed from the website gallery.'.tr, ok: 'Delete'.tr, destructive: true)) return;
    if (!mounted) return;
    final svc = context.read<GalleryService>();
    final ok = await runBusy(context, () async {
      await svc.delete(g.id!);
      return true;
    }, success: 'Photo deleted'.tr);
    if (ok == true && mounted) Navigator.pop(context, g);
  }

  @override
  Widget build(BuildContext context) {
    final config = context.watch<AppConfig>();
    return Scaffold(
      appBar: AppBar(
        title: Text(g.id == null ? 'Add photo'.tr : 'Edit photo'.tr),
        actions: [if (g.id != null) IconButton(onPressed: _delete, icon: const Icon(Icons.delete_outline))],
      ),
      body: ListView(padding: const EdgeInsets.all(16), keyboardDismissBehavior: ScrollViewKeyboardDismissBehavior.onDrag, children: [
        ClipRRect(
          borderRadius: BorderRadius.circular(AppRadius.card),
          child: Stack(children: [
            NetImage(config.resolveUrl(_image), height: 220, width: double.infinity),
            Positioned(
              right: 10,
              bottom: 10,
              child: FilledButton.tonalIcon(
                onPressed: () async {
                  final url = await pickAndUploadImage(context, folder: _type);
                  if (url != null) setState(() => _image = url);
                },
                icon: const Icon(Icons.swap_horiz),
                label: Text('Replace'.tr),
              ),
            ),
          ]),
        ),
        const SizedBox(height: 16),
        SegmentedButton<String>(
          segments: [
            ButtonSegment(value: 'product', label: Text('Product photo'.tr), icon: const Icon(Icons.grass)),
            ButtonSegment(value: 'memory', label: Text('Memory'.tr), icon: const Icon(Icons.celebration_outlined)),
          ],
          selected: {_type},
          onSelectionChanged: (s) => setState(() => _type = s.first),
        ),
        const SizedBox(height: 14),
        TextField(controller: _title, decoration: InputDecoration(labelText: 'Title'.tr)),
        const SizedBox(height: 12),
        TextField(controller: _caption, maxLines: 2, decoration: InputDecoration(labelText: 'Caption'.tr)),
        const SizedBox(height: 12),
        TextField(controller: _album, decoration: InputDecoration(labelText: 'Album (e.g. Diwali 2026, Factory)'.tr)),
        const SizedBox(height: 12),
        InkWell(
          onTap: () async {
            final d = await showDatePicker(
              context: context,
              initialDate: _date ?? DateTime.now(),
              firstDate: DateTime(1990),
              lastDate: DateTime.now().add(const Duration(days: 1)),
            );
            if (d != null) setState(() => _date = d);
          },
          child: InputDecorator(
            decoration: InputDecoration(
              labelText: 'Date taken'.tr,
              suffixIcon: _date == null
                  ? const Icon(Icons.calendar_today, size: 18)
                  : IconButton(icon: const Icon(Icons.close, size: 18), onPressed: () => setState(() => _date = null)),
            ),
            child: Text(_date == null ? '—' : Fmt.dateOf(_date!)),
          ),
        ),
        if (_type == 'product' && _products.isNotEmpty) ...[
          const SizedBox(height: 12),
          DropdownButtonFormField<int?>(
            initialValue: _products.any((p) => p.id == _productId) ? _productId : null,
            isExpanded: true,
            decoration: InputDecoration(labelText: 'Linked product (optional)'.tr),
            items: [
              DropdownMenuItem<int?>(value: null, child: Text('None'.tr)),
              for (final p in _products)
                DropdownMenuItem<int?>(value: p.id, child: Text(p.label, maxLines: 1, overflow: TextOverflow.ellipsis)),
            ],
            onChanged: (v) => setState(() => _productId = v),
          ),
        ],
        const SizedBox(height: 24),
        FilledButton.icon(
          onPressed: _saving || _image.isEmpty ? null : _save,
          icon: const Icon(Icons.save_outlined),
          label: Text('Save'.tr),
        ),
      ]),
    );
  }
}
