import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:provider/provider.dart';

import '../../core/bilingual.dart';
import '../../core/gst_states.dart';
import '../../models/models.dart';
import '../../services/parties_service.dart';
import '../../widgets/bilingual_name_fields.dart';
import '../../widgets/common.dart';

/// Add/edit customer (also used for quick-add from the bill form). Pops with the saved [Party].
class PartyFormScreen extends StatefulWidget {
  final Party? party;
  const PartyFormScreen({super.key, this.party});
  @override
  State<PartyFormScreen> createState() => _PartyFormScreenState();
}

class _PartyFormScreenState extends State<PartyFormScreen> {
  final _form = GlobalKey<FormState>();
  late final Party? p = widget.party;
  late final _name = TextEditingController(text: p?.name);
  late final _nameGu = TextEditingController(text: p?.nameGu);
  late final _gstin = TextEditingController(text: p?.gstin);
  late final _address = TextEditingController(text: p?.address);
  late final _city = TextEditingController(text: p?.city);
  late final _pincode = TextEditingController(text: p?.pincode);
  late final _phone = TextEditingController(text: p?.phone);
  late final _email = TextEditingController(text: p?.email);
  late String _stateCode = p?.stateCode ?? '24';
  bool _saving = false;

  @override
  void dispose() {
    for (final c in [_name, _nameGu, _gstin, _address, _city, _pincode, _phone, _email]) {
      c.dispose();
    }
    super.dispose();
  }

  void _onGstin(String v) {
    final g = v.toUpperCase();
    if (g.length >= 2 && gstStates.containsKey(g.substring(0, 2)) && g.substring(0, 2) != _stateCode) {
      setState(() => _stateCode = g.substring(0, 2));
    }
  }

  Future<void> _save() async {
    if (!_form.currentState!.validate()) return;
    setState(() => _saving = true);
    try {
      final saved = await context.read<PartiesService>().save(Party(
            id: p?.id,
            name: clean(_name.text),
            nameGu: clean(_nameGu.text),
            gstin: _gstin.text,
            address: _address.text,
            city: _city.text,
            state: stateName(_stateCode),
            stateCode: _stateCode,
            pincode: _pincode.text,
            phone: _phone.text,
            email: _email.text,
          ));
      if (mounted) {
        showSnack(context, 'Customer saved');
        Navigator.pop(context, saved);
      }
    } catch (e) {
      if (mounted) showSnack(context, errorText(e), error: true);
    } finally {
      if (mounted) setState(() => _saving = false);
    }
  }

  Future<void> _delete() async {
    if (!await confirm(context, 'Delete customer?', '"${p!.label}" will be removed. Existing bills keep their details.',
        ok: 'Delete', destructive: true)) {
      return;
    }
    if (!mounted) return;
    final svc = context.read<PartiesService>();
    final ok = await runBusy(context, () async {
      await svc.delete(p!.id!);
      return true;
    }, success: 'Customer deleted');
    if (ok == true && mounted) Navigator.pop(context, p);
  }

  @override
  Widget build(BuildContext context) => Scaffold(
        appBar: AppBar(
          title: Text(p == null ? 'New customer' : 'Edit customer'),
          actions: [if (p?.id != null) IconButton(onPressed: _delete, icon: const Icon(Icons.delete_outline))],
        ),
        body: Form(
          key: _form,
          child: ListView(
            padding: const EdgeInsets.fromLTRB(16, 4, 16, 28),
            keyboardDismissBehavior: ScrollViewKeyboardDismissBehavior.onDrag,
            children: [
            BilingualNameFields(en: _name, gu: _nameGu, kind: 'name', autofocus: p == null),
            const SectionTitle('Tax'),
            TextFormField(
              controller: _gstin,
              textCapitalization: TextCapitalization.characters,
              inputFormatters: [
                FilteringTextInputFormatter.allow(RegExp(r'[A-Za-z0-9]')),
                LengthLimitingTextInputFormatter(15),
                TextInputFormatter.withFunction((o, n) => n.copyWith(text: n.text.toUpperCase())),
              ],
              decoration: const InputDecoration(labelText: 'GSTIN (optional)', helperText: 'State is filled from the first two digits'),
              onChanged: _onGstin,
              validator: (v) {
                final g = (v ?? '').trim().toUpperCase();
                if (g.isEmpty) return null;
                return gstinPattern.hasMatch(g) ? null : 'GSTIN looks wrong (15 characters, e.g. 24ABCDE1234F1Z5)';
              },
            ),
            const SizedBox(height: 12),
            DropdownButtonFormField<String>(
              initialValue: gstStates.containsKey(_stateCode) ? _stateCode : null,
              isExpanded: true,
              decoration: const InputDecoration(labelText: 'State'),
              items: [for (final e in gstStates.entries) DropdownMenuItem(value: e.key, child: Text('${e.value} (${e.key})'))],
              onChanged: (v) => setState(() => _stateCode = v ?? '24'),
            ),
            const SectionTitle('Address'),
            TextFormField(controller: _address, maxLines: 2, decoration: const InputDecoration(labelText: 'Address')),
            const SizedBox(height: 12),
            Row(children: [
              Expanded(child: TextFormField(controller: _city, decoration: const InputDecoration(labelText: 'City'))),
              const SizedBox(width: 10),
              Expanded(
                child: TextFormField(
                  controller: _pincode,
                  keyboardType: TextInputType.number,
                  inputFormatters: [FilteringTextInputFormatter.digitsOnly, LengthLimitingTextInputFormatter(6)],
                  decoration: const InputDecoration(labelText: 'PIN code', helperText: 'Needed for e-way bills', helperMaxLines: 2),
                  validator: (v) => (v ?? '').isEmpty || RegExp(r'^\d{6}$').hasMatch(v!) ? null : '6 digits',
                ),
              ),
            ]),
            const SectionTitle('Contact'),
            TextFormField(
              controller: _phone,
              keyboardType: TextInputType.phone,
              decoration: const InputDecoration(labelText: 'Phone'),
            ),
            const SizedBox(height: 12),
            TextFormField(controller: _email, keyboardType: TextInputType.emailAddress, decoration: const InputDecoration(labelText: 'Email')),
            const SizedBox(height: 24),
            FilledButton.icon(onPressed: _saving ? null : _save, icon: const Icon(Icons.save_outlined), label: const Text('Save customer')),
          ]),
        ),
      );
}
