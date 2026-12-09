import 'package:flutter/material.dart';
import 'package:provider/provider.dart';

import '../../core/bilingual.dart';
import '../../core/gst_states.dart';
import '../../services/pdf_service.dart' show billCopies;
import '../../services/settings_service.dart';
import '../../widgets/common.dart';

/// Admin-only editor for `/api/settings` (company profile, bank, terms, bill language).
class CompanySettingsScreen extends StatefulWidget {
  const CompanySettingsScreen({super.key});
  @override
  State<CompanySettingsScreen> createState() => _CompanySettingsScreenState();
}

class _Field {
  final String key;
  final String label;
  final int lines;
  final String? hint;
  final TextInputType? type;
  const _Field(this.key, this.label, {this.lines = 1, this.hint, this.type});
}

const _sections = <String, List<_Field>>{
  'Company': [
    _Field('company_name', 'Company name (English)'),
    _Field('company_name_gu', 'કંપનીનું નામ (ગુજરાતી)'),
    _Field('tagline', 'Tagline'),
    _Field('gstin', 'GSTIN'),
    _Field('pan', 'PAN'),
  ],
  'Address': [
    _Field('address', 'Address', lines: 2),
    _Field('city', 'City'),
    _Field('state', 'State'),
    _Field('pincode', 'PIN code', type: TextInputType.number),
  ],
  'Contact': [
    _Field('phone', 'Phone (printed on bills)', type: TextInputType.phone),
    _Field('whatsapp', 'WhatsApp', type: TextInputType.phone),
    _Field('email', 'Email', type: TextInputType.emailAddress),
    _Field('maps_url', 'Google Maps link', type: TextInputType.url),
    _Field('about', 'About (website)', lines: 3),
  ],
  'Bank (printed on bills)': [
    _Field('bank_name', 'Bank name'),
    _Field('bank_account', 'Account number'),
    _Field('bank_ifsc', 'IFSC'),
    _Field('bank_branch', 'Branch'),
  ],
  'Bills': [
    _Field('bill_prefix', 'Bill number prefix', hint: 'SCW → SCW/2026-27/0001'),
    _Field('terms', 'Terms & conditions', lines: 4, hint: 'One per line. They are numbered 1, 2, 3… on the bill.'),
  ],
};

class _CompanySettingsScreenState extends State<CompanySettingsScreen> {
  final Map<String, TextEditingController> _c = {};
  Map<String, String> _original = {};
  String _stateCode = '24';
  String _billLanguage = 'both';
  String _billCopies = '3';
  bool _loading = true;
  bool _saving = false;
  Object? _error;

  @override
  void initState() {
    super.initState();
    _load();
  }

  @override
  void dispose() {
    for (final c in _c.values) {
      c.dispose();
    }
    super.dispose();
  }

  Future<void> _load() async {
    try {
      final v = await context.read<SettingsService>().load(force: true);
      _original = Map.of(v);
      for (final f in _sections.values.expand((e) => e)) {
        _c.putIfAbsent(f.key, TextEditingController.new).text = v[f.key] ?? '';
      }
      _stateCode = (v['state_code'] ?? '').isEmpty ? '24' : v['state_code']!;
      _billLanguage = billLanguageOf(v['bill_language']).name;
      _billCopies = billCopies(v).toString();
      if (mounted) setState(() => _loading = false);
    } catch (e) {
      if (mounted) {
        setState(() {
          _error = e;
          _loading = false;
        });
      }
    }
  }

  Future<void> _save() async {
    final changes = <String, String>{};
    for (final e in _c.entries) {
      final v = e.key == 'address' || e.key == 'terms' || e.key == 'about' ? cleanMultiline(e.value.text) : clean(e.value.text);
      if (v != (_original[e.key] ?? '')) changes[e.key] = v;
    }
    if (_stateCode != _original['state_code']) changes['state_code'] = _stateCode;
    if (_billLanguage != (_original['bill_language'] ?? 'both')) changes['bill_language'] = _billLanguage;
    if (_billCopies != billCopies(_original).toString()) changes['bill_copies'] = _billCopies;
    if (changes.isEmpty) return showSnack(context, 'Nothing changed');
    setState(() => _saving = true);
    try {
      await context.read<SettingsService>().save(changes);
      _original = {..._original, ...changes};
      if (mounted) showSnack(context, 'Settings saved');
    } catch (e) {
      if (mounted) showSnack(context, errorText(e), error: true);
    } finally {
      if (mounted) setState(() => _saving = false);
    }
  }

  @override
  Widget build(BuildContext context) => Scaffold(
        appBar: AppBar(title: const Text('Company profile')),
        body: _loading
            ? const LoadingView()
            : _error != null
                ? ErrorView(error: _error!, onRetry: _load)
                : ListView(
                    padding: const EdgeInsets.fromLTRB(16, 0, 16, 28),
                    keyboardDismissBehavior: ScrollViewKeyboardDismissBehavior.onDrag,
                    children: [
                    for (final s in _sections.entries) ...[
                      SectionTitle(s.key),
                      for (final f in s.value) ...[
                        TextField(
                          controller: _c[f.key],
                          maxLines: f.lines,
                          keyboardType: f.type ?? (f.lines > 1 ? TextInputType.multiline : TextInputType.text),
                          decoration: InputDecoration(labelText: f.label, helperText: f.hint),
                        ),
                        const SizedBox(height: 10),
                      ],
                      if (s.key == 'Address')
                        DropdownButtonFormField<String>(
                          initialValue: gstStates.containsKey(_stateCode) ? _stateCode : '24',
                          isExpanded: true,
                          decoration: const InputDecoration(labelText: 'State code (decides CGST/SGST vs IGST)'),
                          items: [for (final e in gstStates.entries) DropdownMenuItem(value: e.key, child: Text('${e.value} (${e.key})'))],
                          onChanged: (v) => setState(() => _stateCode = v ?? '24'),
                        ),
                      if (s.key == 'Bills') ...[
                        const Padding(
                          padding: EdgeInsets.only(bottom: 8),
                          child: Text('Bill language (names and item descriptions on the PDF)'),
                        ),
                        SegmentedButton<String>(
                          segments: const [
                            ButtonSegment(value: 'both', label: Text('Both')),
                            ButtonSegment(value: 'gu', label: Text('ગુજરાતી')),
                            ButtonSegment(value: 'en', label: Text('English')),
                          ],
                          selected: {_billLanguage},
                          onSelectionChanged: (v) => setState(() => _billLanguage = v.first),
                        ),
                        const SizedBox(height: 16),
                        DropdownButtonFormField<String>(
                          initialValue: _billCopies,
                          isExpanded: true,
                          decoration: const InputDecoration(
                            labelText: 'Copies to print',
                            helperText: 'Original for Recipient, Duplicate for Transporter, Triplicate for Supplier',
                          ),
                          items: const [
                            DropdownMenuItem(value: '1', child: Text('1 – Original only')),
                            DropdownMenuItem(value: '2', child: Text('2 – Original + Duplicate')),
                            DropdownMenuItem(value: '3', child: Text('3 – Original + Duplicate + Triplicate')),
                          ],
                          onChanged: (v) => setState(() => _billCopies = v ?? '3'),
                        ),
                      ],
                    ],
                    const SizedBox(height: 24),
                    FilledButton.icon(onPressed: _saving ? null : _save, icon: const Icon(Icons.save_outlined), label: const Text('Save settings')),
                  ]),
      );
}
