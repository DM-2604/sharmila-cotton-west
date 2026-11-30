import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:provider/provider.dart';

import '../../core/bilingual.dart';
import '../../core/config.dart';
import '../../core/formatters.dart';
import '../../core/gst_states.dart';
import '../../core/theme.dart';
import '../../models/models.dart';
import '../../services/products_service.dart';
import '../../widgets/bilingual_name_fields.dart';
import '../../widgets/common.dart';
import '../../widgets/image_upload.dart';

/// Add/edit product. Pops with the saved [Product].
class ProductFormScreen extends StatefulWidget {
  final Product? product;
  const ProductFormScreen({super.key, this.product});
  @override
  State<ProductFormScreen> createState() => _ProductFormScreenState();
}

class _ProductFormScreenState extends State<ProductFormScreen> {
  final _form = GlobalKey<FormState>();
  late final Product? p = widget.product;
  late final _name = TextEditingController(text: p?.name);
  late final _nameGu = TextEditingController(text: p?.nameGu);
  late final _category = TextEditingController(text: p?.category);
  late final _desc = TextEditingController(text: p?.description);
  late final _hsn = TextEditingController(text: p?.hsn ?? '5202');
  late final _rate = TextEditingController(text: p == null || p!.rate == 0 ? '' : Fmt.rate(p!.rate));
  late final _gst = TextEditingController(text: p == null ? '0' : Fmt.rate(p!.gstRate));
  late final _sort = TextEditingController(text: '${p?.sortOrder ?? 0}');
  late String _unit = p?.unit ?? 'KGS';
  late String _image = p?.imageUrl ?? '';
  late bool _visible = p?.showOnWebsite ?? true;
  bool _saving = false;

  @override
  void dispose() {
    for (final c in [_name, _nameGu, _category, _desc, _hsn, _rate, _gst, _sort]) {
      c.dispose();
    }
    super.dispose();
  }

  Future<void> _save() async {
    if (!_form.currentState!.validate()) return;
    setState(() => _saving = true);
    try {
      final saved = await context.read<ProductsService>().save(Product(
            id: p?.id,
            name: clean(_name.text),
            nameGu: clean(_nameGu.text),
            category: _category.text,
            description: _desc.text,
            hsn: _hsn.text,
            unit: _unit,
            rate: parseNum(_rate.text),
            gstRate: parseNum(_gst.text),
            imageUrl: _image,
            showOnWebsite: _visible,
            sortOrder: parseNum(_sort.text).round(),
          ));
      if (mounted) {
        showSnack(context, 'Product saved');
        Navigator.pop(context, saved);
      }
    } catch (e) {
      if (mounted) showSnack(context, errorText(e), error: true);
    } finally {
      if (mounted) setState(() => _saving = false);
    }
  }

  Future<void> _delete() async {
    if (!await confirm(context, 'Delete product?', '"${p!.label}" will be removed. Old bills keep their item text.',
        ok: 'Delete', destructive: true)) {
      return;
    }
    if (!mounted) return;
    final svc = context.read<ProductsService>();
    final ok = await runBusy(context, () async {
      await svc.delete(p!.id!);
      return true;
    }, success: 'Product deleted');
    if (ok == true && mounted) Navigator.pop(context, p);
  }

  @override
  Widget build(BuildContext context) {
    final config = context.watch<AppConfig>();
    return Scaffold(
      appBar: AppBar(
        title: Text(p == null ? 'New product' : 'Edit product'),
        actions: [if (p?.id != null) IconButton(onPressed: _delete, icon: const Icon(Icons.delete_outline))],
      ),
      body: Form(
        key: _form,
        child: ListView(
            padding: const EdgeInsets.fromLTRB(16, 4, 16, 28),
            keyboardDismissBehavior: ScrollViewKeyboardDismissBehavior.onDrag,
            children: [
          GestureDetector(
            onTap: () async {
              final url = await pickAndUploadImage(context, folder: 'product');
              if (url != null) setState(() => _image = url);
            },
            child: ClipRRect(
              borderRadius: BorderRadius.circular(14),
              child: Stack(children: [
                NetImage(config.resolveUrl(_image), height: 180, width: double.infinity, placeholder: Icons.add_a_photo_outlined),
                Positioned(
                  right: 10,
                  bottom: 10,
                  child: Row(children: [
                    if (_image.isNotEmpty)
                      IconButton.filledTonal(onPressed: () => setState(() => _image = ''), icon: const Icon(Icons.delete_outline)),
                    const SizedBox(width: 6),
                    const Chip(avatar: Icon(Icons.photo_camera, size: 16), label: Text('Photo')),
                  ]),
                ),
              ]),
            ),
          ),
          const SectionTitle('Name'),
          BilingualNameFields(en: _name, gu: _nameGu, kind: 'product'),
          const SizedBox(height: 12),
          TextFormField(controller: _category, decoration: const InputDecoration(labelText: 'Category (e.g. Waste, Lint)')),
          const SectionTitle('Billing'),
          Row(children: [
            Expanded(
              child: TextFormField(
                controller: _rate,
                keyboardType: const TextInputType.numberWithOptions(decimal: true),
                inputFormatters: [FilteringTextInputFormatter.allow(RegExp(r'[0-9.]'))],
                decoration: const InputDecoration(labelText: 'Rate (₹)'),
              ),
            ),
            const SizedBox(width: 10),
            Expanded(
              child: DropdownButtonFormField<String>(
                initialValue: productUnits.contains(_unit) ? _unit : 'KGS',
                decoration: const InputDecoration(labelText: 'Unit'),
                items: [for (final u in productUnits) DropdownMenuItem(value: u, child: Text(u))],
                onChanged: (v) => setState(() => _unit = v ?? 'KGS'),
              ),
            ),
          ]),
          const SizedBox(height: 12),
          Row(children: [
            Expanded(
              child: TextFormField(
                controller: _hsn,
                keyboardType: TextInputType.number,
                inputFormatters: [FilteringTextInputFormatter.digitsOnly, LengthLimitingTextInputFormatter(8)],
                decoration: const InputDecoration(labelText: 'HSN code', helperText: 'Needed for e-way bills'),
              ),
            ),
            const SizedBox(width: 10),
            Expanded(
              child: TextFormField(
                controller: _gst,
                keyboardType: const TextInputType.numberWithOptions(decimal: true),
                inputFormatters: [FilteringTextInputFormatter.allow(RegExp(r'[0-9.]'))],
                decoration: const InputDecoration(labelText: 'GST %', helperText: '0 if not charged'),
                validator: (v) {
                  final n = parseNum(v);
                  return n < 0 || n > 28 ? '0 – 28' : null;
                },
              ),
            ),
          ]),
          const SectionTitle('Website'),
          TextFormField(controller: _desc, maxLines: 3, decoration: const InputDecoration(labelText: 'Description (shown on website)')),
          const SizedBox(height: 6),
          SwitchListTile(
            contentPadding: EdgeInsets.zero,
            title: const Text('Show on website'),
            value: _visible,
            activeThumbColor: AppColors.sand,
            onChanged: (v) => setState(() => _visible = v),
          ),
          TextFormField(
            controller: _sort,
            keyboardType: TextInputType.number,
            decoration: const InputDecoration(labelText: 'Sort order (lower first)'),
          ),
          const SizedBox(height: 24),
          FilledButton.icon(
            onPressed: _saving ? null : _save,
            icon: const Icon(Icons.save_outlined),
            label: const Text('Save product'),
          ),
        ]),
      ),
    );
  }
}
