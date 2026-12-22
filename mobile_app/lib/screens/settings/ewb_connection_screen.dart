import 'package:flutter/material.dart';
import 'package:provider/provider.dart';

import '../../core/api_client.dart';
import '../../core/i18n.dart';
import '../../core/theme.dart';
import '../../widgets/common.dart';

/// Settings → E-way bill connection (admin only).
/// Off = JSON upload on the portal. Sandbox = provider's test system. Production = live e-way bills.
/// Passwords / client secrets are write-only: the server only reports whether one is saved.
class EwbConnectionScreen extends StatefulWidget {
  const EwbConnectionScreen({super.key});

  @override
  State<EwbConnectionScreen> createState() => _EwbConnectionScreenState();
}

const _envs = ['sandbox', 'production'];
const _plain = [
  ('provider', 'Provider (GSP) name', 'e.g. Masters India, ClearTax'),
  ('api_base', 'API address', 'https://… from the provider'),
  ('client_id', 'Client ID', ''),
  ('username', 'E-way API username', 'Created on ewaybillgst.gov.in → Registration → For GSP'),
  ('gstin', 'GSTIN', 'Your 15-character GSTIN'),
];
const _secret = [('client_secret', 'Client secret'), ('password', 'E-way API password')];

class _EwbConnectionScreenState extends State<EwbConnectionScreen> {
  Map<String, dynamic>? _cfg;
  Object? _error;
  String _mode = 'off';
  final _c = <String, TextEditingController>{};
  final _clear = <String>{}; // secrets to remove on save
  final _show = <String>{};

  ApiClient get _api => context.read<ApiClient>();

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

  TextEditingController _ctl(String key) => _c.putIfAbsent(key, TextEditingController.new);

  Future<void> _load() async {
    try {
      final cfg = Map<String, dynamic>.from(await _api.get('/api/eway/config') as Map);
      if (!mounted) return;
      setState(() {
        _cfg = cfg;
        _mode = '${cfg['mode']}';
        _clear.clear();
        for (final e in _envs) {
          final m = Map<String, dynamic>.from(cfg[e] as Map);
          for (final f in _plain) {
            _ctl('$e.${f.$1}').text = '${m[f.$1] ?? ''}';
          }
          for (final f in _secret) {
            _ctl('$e.${f.$1}').clear();
          }
        }
      });
    } catch (e) {
      if (mounted) setState(() => _error = e);
    }
  }

  bool _saved(String env, String key) => (_cfg?[env] as Map?)?['has_$key'] == true;

  Future<void> _save() async {
    if (_mode == 'production' && _cfg?['mode'] != 'production') {
      final ok = await confirm(context, 'Switch to production?'.tr,
          'From now on "Create e-way bill" makes real e-way bills on the government system.'.tr,
          ok: 'Switch'.tr, destructive: true);
      if (!ok || !mounted) return;
    }
    final body = <String, dynamic>{'mode': _mode};
    for (final e in _envs) {
      final m = <String, dynamic>{for (final f in _plain) f.$1: _ctl('$e.${f.$1}').text.trim()};
      for (final f in _secret) {
        final k = '$e.${f.$1}';
        if (_clear.contains(k)) {
          m[f.$1] = '';
        } else if (_ctl(k).text.isNotEmpty) {
          m[f.$1] = _ctl(k).text;
        }
      }
      body[e] = m;
    }
    final res = await runBusy(context, () => _api.put('/api/eway/config', body), success: 'E-way bill connection saved'.tr);
    if (res != null) _load();
  }

  Future<void> _test(String env) async {
    final res = await runBusy(context, () => _api.post('/api/eway/test', {'mode': env}));
    if (res is Map && mounted) {
      showDialog<void>(
        context: context,
        builder: (c) => AlertDialog(
          icon: Icon(res['ok'] == true ? Icons.check_circle : Icons.warning_amber, color: res['ok'] == true ? AppColors.leaf : AppColors.rose),
          content: Text('${res['message']}'),
          actions: [FilledButton(onPressed: () => Navigator.pop(c), child: Text('OK'.tr))],
        ),
      );
    }
  }

  Widget _modeTile(String value, String title, String help) => RadioListTile<String>(
        value: value,
        title: Text(title.tr, style: const TextStyle(fontWeight: FontWeight.w700)),
        subtitle: Text(help.tr),
        contentPadding: EdgeInsets.zero,
      );

  Widget _plainField(String env, String key, String label, {String? hint, String? placeholder}) => Padding(
        padding: const EdgeInsets.only(bottom: 12),
        child: TextField(
          controller: _ctl('$env.$key'),
          autocorrect: false,
          keyboardType: key == 'api_base' ? TextInputType.url : TextInputType.text,
          textCapitalization: key == 'gstin' ? TextCapitalization.characters : TextCapitalization.none,
          decoration: InputDecoration(labelText: label.tr, hintText: placeholder, helperText: hint, helperMaxLines: 2),
        ),
      );

  Widget _secretField(String env, String key, String label) {
    final k = '$env.$key';
    final saved = _saved(env, key);
    final removing = _clear.contains(k);
    return Padding(
      padding: const EdgeInsets.only(bottom: 12),
      child: TextField(
        controller: _ctl(k),
        obscureText: !_show.contains(k),
        autocorrect: false,
        enableSuggestions: false,
        onChanged: (_) => setState(() => _clear.remove(k)),
        decoration: InputDecoration(
          labelText: label.tr,
          helperText: removing ? 'Will be removed when you save'.tr : saved ? 'Saved ✓ – type to replace'.tr : 'Not saved yet'.tr,
          suffixIcon: Row(mainAxisSize: MainAxisSize.min, children: [
            if (saved && !removing)
              IconButton(
                tooltip: 'Remove'.tr,
                icon: const Icon(Icons.delete_outline),
                onPressed: () => setState(() {
                  _clear.add(k);
                  _ctl(k).clear();
                }),
              ),
            IconButton(
              tooltip: _show.contains(k) ? 'Hide password'.tr : 'Show password'.tr,
              icon: Icon(_show.contains(k) ? Icons.visibility_off_outlined : Icons.visibility_outlined),
              onPressed: () => setState(() => _show.contains(k) ? _show.remove(k) : _show.add(k)),
            ),
          ]),
        ),
      ),
    );
  }

  int _providerMissing(String env) => [
        if (_ctl('$env.api_base').text.trim().isEmpty) 'api_base',
        if (_ctl('$env.client_id').text.trim().isEmpty) 'client_id',
        if (!(_saved(env, 'client_secret') && !_clear.contains('$env.client_secret')) && _ctl('$env.client_secret').text.isEmpty) 'client_secret',
      ].length;

  /// Only the selected mode: the login first; where to get it; provider details folded away.
  Widget _envPanel(String env) {
    final companyGstin = '${_cfg?['company_gstin'] ?? ''}';
    final missing = _providerMissing(env);
    return Panel(
      child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
        Text('Your e-way bill API login'.tr, style: Theme.of(context).textTheme.titleMedium),
        const SizedBox(height: 12),
        _plainField(env, 'username', 'E-way API username'),
        _secretField(env, 'password', 'E-way API password'),
        _plainField(env, 'gstin', 'GSTIN',
            placeholder: companyGstin.isEmpty ? null : companyGstin,
            hint: companyGstin.isEmpty
                ? 'Add your GSTIN in Company profile, or type it here.'.tr
                : 'Empty = {g} from Company profile.'.trf({'g': companyGstin})),
        ExpansionTile(
          tilePadding: EdgeInsets.zero,
          childrenPadding: const EdgeInsets.only(bottom: 8),
          expandedCrossAxisAlignment: CrossAxisAlignment.start,
          title: Text('Where do I get the username and password?'.tr, style: const TextStyle(fontWeight: FontWeight.w700)),
          children: [
            for (final (i, step) in [
              env == 'sandbox'
                  ? 'Open the e-way bill sandbox site (your provider gives the test site and test GSTIN) and log in.'
                  : 'Open ewaybillgst.gov.in and log in with your normal e-way bill login.',
              'Go to Registration → For GSP and verify with the OTP sent to your registered mobile.',
              'Choose Add / New, select your provider (GSP) from the list, and create a username and password for it.',
              'Enter that username and password here. It is a separate login only for the API, not your normal portal password.',
            ].indexed)
              Padding(
                padding: const EdgeInsets.only(bottom: 6),
                child: Text('${i + 1}. ${step.tr}'),
              ),
          ],
        ),
        ExpansionTile(
          tilePadding: EdgeInsets.zero,
          initiallyExpanded: missing > 0,
          expandedCrossAxisAlignment: CrossAxisAlignment.start,
          title: Row(children: [
            Flexible(child: Text('Provider details'.tr, style: const TextStyle(fontWeight: FontWeight.w700))),
            const SizedBox(width: 8),
            StatusBadge(missing > 0 ? '{n} missing'.trf({'n': '$missing'}) : 'Complete'.tr, missing > 0 ? AppColors.rose : AppColors.leaf),
          ]),
          children: [
            Text('Set once by Caret IT or whoever holds the e-way bill provider (GSP) account, e.g. Masters India. Staff do not need them.'.tr,
                style: const TextStyle(color: AppColors.muted)),
            const SizedBox(height: 12),
            _plainField(env, 'provider', 'Provider (GSP) name', hint: 'e.g. Masters India, ClearTax'.tr),
            _plainField(env, 'api_base', 'API address', hint: 'https://… from the provider'.tr),
            _plainField(env, 'client_id', 'Client ID'),
            _secretField(env, 'client_secret', 'Client secret'),
          ],
        ),
        const SizedBox(height: 4),
        OutlinedButton.icon(onPressed: () => _test(env), icon: const Icon(Icons.wifi_tethering), label: Text('Check connection'.tr)),
      ]),
    );
  }

  @override
  Widget build(BuildContext context) => Scaffold(
        appBar: AppBar(title: Text('E-way bill connection'.tr)),
        body: _cfg == null
            ? (_error != null ? Center(child: Text(errorText(_error!))) : const LoadingView())
            : ListView(padding: const EdgeInsets.fromLTRB(16, 8, 16, 100), children: [
                Text('Passwords and secrets are stored encrypted and are never shown again.'.tr,
                    style: const TextStyle(color: AppColors.muted)),
                SectionTitle('Mode'.tr),
                Panel(
                  child: RadioGroup<String>(
                    groupValue: _mode,
                    onChanged: (v) => setState(() => _mode = v ?? _mode),
                    child: Column(children: [
                      _modeTile('off', 'Off – JSON upload', 'Download a JSON file and upload it on ewaybillgst.gov.in yourself. Free, no provider needed.'),
                      _modeTile('sandbox', 'Sandbox – testing', 'Creates TEST e-way bills on the provider’s test system. Never saved on a bill.'),
                      _modeTile('production', 'Production – live', 'Creates real e-way bills and saves the number on the bill.'),
                    ]),
                  ),
                ),
                if (_mode == 'off')
                  Padding(
                    padding: const EdgeInsets.only(top: 12),
                    child: Text('No login needed. “Create e-way bill” gives a JSON file to upload on ewaybillgst.gov.in yourself.'.tr,
                        style: const TextStyle(color: AppColors.muted)),
                  )
                else ...[
                  SectionTitle(_mode == 'production' ? 'Production (live)'.tr : 'Sandbox (testing)'.tr),
                  _envPanel(_mode),
                ],
              ]),
        bottomNavigationBar: _cfg == null
            ? null
            : SafeArea(
                minimum: const EdgeInsets.fromLTRB(16, 8, 16, 12),
                child: FilledButton.icon(onPressed: _save, icon: const Icon(Icons.check), label: Text('Save connection'.tr)),
              ),
      );
}
