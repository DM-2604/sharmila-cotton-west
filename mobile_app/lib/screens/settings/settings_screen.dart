import 'package:flutter/material.dart';
import 'package:provider/provider.dart';

import '../../core/i18n.dart';
import '../../core/theme.dart';
import '../../services/auth_service.dart';
import '../../widgets/common.dart';
import '../parties/parties_screen.dart';
import 'company_settings_screen.dart';
import 'ewb_connection_screen.dart';

class SettingsScreen extends StatelessWidget {
  const SettingsScreen({super.key});

  Future<void> _changeLogin(BuildContext context) async {
    final auth = context.read<AuthService>();
    final userC = TextEditingController(text: auth.user?.username ?? '');
    final oldC = TextEditingController();
    final newC = TextEditingController();
    final key = GlobalKey<FormState>();
    final ok = await showDialog<bool>(
      context: context,
      builder: (c) => AlertDialog(
        title: Text('Login ID & password'.tr),
        content: Form(
          key: key,
          child: SingleChildScrollView(
            child: Column(mainAxisSize: MainAxisSize.min, children: [
              TextFormField(controller: userC, keyboardType: TextInputType.emailAddress, autocorrect: false,
                  decoration: InputDecoration(labelText: 'Login ID (email)'.tr),
                  validator: (v) => (v ?? '').trim().isEmpty ? 'Required'.tr : null),
              const SizedBox(height: 10),
              _PasswordField(controller: oldC, label: 'Current password'.tr, required: true),
              const SizedBox(height: 10),
              _PasswordField(controller: newC, label: 'New password'.tr, helper: 'Leave blank to keep the current password'.tr),
            ]),
          ),
        ),
        actions: [
          TextButton(onPressed: () => Navigator.pop(c, false), child: Text('Cancel'.tr)),
          FilledButton(onPressed: () => key.currentState!.validate() ? Navigator.pop(c, true) : null, child: Text('Save'.tr)),
        ],
      ),
    );
    if (ok != true || !context.mounted) return;
    await runBusy(context,
        () => auth.changeLogin(oldPassword: oldC.text, newUsername: userC.text.trim(), newPassword: newC.text),
        success: 'Login details saved'.tr);
  }

  @override
  Widget build(BuildContext context) {
    final auth = context.watch<AuthService>();
    final user = auth.user;
    return Scaffold(
      appBar: AppBar(title: Text('Settings'.tr)),
      body: ListView(padding: const EdgeInsets.fromLTRB(16, 4, 16, 28), children: [
        Panel(
          gradient: AppColors.gradient,
          radius: 20,
          padding: const EdgeInsets.all(18),
          child: Row(children: [
            CircleAvatar(
              radius: 27,
              backgroundColor: Colors.white,
              child: Text((user?.name.isNotEmpty ?? false) ? user!.name[0].toUpperCase() : '?',
                  style: const TextStyle(color: AppColors.sage, fontSize: 21, fontWeight: FontWeight.w800)),
            ),
            const SizedBox(width: 14),
            Expanded(
              child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                Text(user?.name ?? '',
                    maxLines: 1,
                    overflow: TextOverflow.ellipsis,
                    style: const TextStyle(fontWeight: FontWeight.w800, fontSize: 17, color: Colors.white)),
                Text('@${user?.username ?? ''}', style: TextStyle(color: Colors.white.withValues(alpha: 0.9))),
              ]),
            ),
            DecoratedBox(
              decoration: BoxDecoration(color: Colors.white, borderRadius: BorderRadius.circular(20)),
              child: StatusBadge(auth.isAdmin ? 'Admin'.tr : 'Staff'.tr, AppColors.sage),
            ),
          ]),
        ),
        SectionTitle('Data'.tr),
        Panel(
          padding: const EdgeInsets.symmetric(vertical: 4),
          child: Column(children: [
            ListTile(
              leading: const IconTile(Icons.people_outline),
              title: Text('Customers'.tr),
              trailing: const Icon(Icons.chevron_right),
              onTap: () => Navigator.push(context, MaterialPageRoute(builder: (_) => const PartiesScreen())),
            ),
            if (auth.isAdmin) ...[
              const Divider(indent: 72),
              ListTile(
                leading: const IconTile(Icons.business_outlined),
                title: Text('Company profile, bank & terms'.tr),
                subtitle: Text('Printed on every bill'.tr),
                trailing: const Icon(Icons.chevron_right),
                onTap: () => Navigator.push(context, MaterialPageRoute(builder: (_) => const CompanySettingsScreen())),
              ),
              const Divider(indent: 72),
              ListTile(
                leading: const IconTile(Icons.local_shipping_outlined),
                title: Text('E-way bill connection'.tr),
                subtitle: Text('JSON upload, sandbox or production'.tr),
                trailing: const Icon(Icons.chevron_right),
                onTap: () => Navigator.push(context, MaterialPageRoute(builder: (_) => const EwbConnectionScreen())),
              ),
            ],
          ]),
        ),
        SectionTitle('App'.tr),
        Panel(
          padding: const EdgeInsets.symmetric(vertical: 4),
          child: Column(children: [
            ListTile(
              leading: const IconTile(Icons.translate),
              title: Text('App language'.tr),
              subtitle: Text(_languageLabel(AppLang.instance.choice)),
              trailing: const Icon(Icons.chevron_right),
              onTap: () => _pickLanguage(context),
            ),
            const Divider(indent: 72),
            ListTile(
              leading: const IconTile(Icons.password),
              title: Text('Login ID & password'.tr),
              subtitle: Text(user?.username ?? ''),
              trailing: const Icon(Icons.chevron_right),
              onTap: () => _changeLogin(context),
            ),
            const Divider(indent: 72),
            ListTile(
              leading: const IconTile(Icons.logout, color: AppColors.rose),
              title: Text('Log out'.tr, style: const TextStyle(color: AppColors.rose, fontWeight: FontWeight.w600)),
              onTap: () async {
                if (await confirm(context, 'Log out?'.tr, 'Drafts saved on this phone are kept.'.tr, ok: 'Log out'.tr) && context.mounted) {
                  context.read<AuthService>().logout();
                }
              },
            ),
          ]),
        ),
        const SizedBox(height: 24),
        const Center(child: Text('Sharmila Cotton West · v1.0.1', style: TextStyle(color: AppColors.muted, fontSize: 12))),
      ]),
    );
  }

  static String _languageLabel(AppLanguage l) => switch (l) {
        AppLanguage.system => '${'Phone language'.tr} (${AppLang.instance.isGujarati ? 'ગુજરાતી' : 'English'.tr})',
        AppLanguage.en => 'English'.tr,
        AppLanguage.gu => 'ગુજરાતી',
      };

  Future<void> _pickLanguage(BuildContext context) async {
    final picked = await showModalBottomSheet<AppLanguage>(
      context: context,
      showDragHandle: true,
      builder: (c) => SafeArea(
        child: RadioGroup<AppLanguage>(
          groupValue: AppLang.instance.choice,
          onChanged: (v) => Navigator.pop(c, v),
          child: Column(mainAxisSize: MainAxisSize.min, children: [
            Padding(
              padding: const EdgeInsets.fromLTRB(20, 0, 20, 8),
              child: Text('App language'.tr, style: Theme.of(c).textTheme.titleLarge),
            ),
            RadioListTile(
              value: AppLanguage.system,
              title: Text('Phone language'.tr),
              subtitle: Text('Follows the phone setting'.tr),
            ),
            RadioListTile(value: AppLanguage.en, title: Text('English'.tr)),
            const RadioListTile(value: AppLanguage.gu, title: Text('ગુજરાતી')),
            const SizedBox(height: 8),
          ]),
        ),
      ),
    );
    if (picked != null) await AppLang.instance.set(picked);
  }
}

/// Password box with a show/hide eye.
class _PasswordField extends StatefulWidget {
  const _PasswordField({required this.controller, required this.label, this.helper, this.required = false});
  final TextEditingController controller;
  final String label;
  final String? helper;
  final bool required;

  @override
  State<_PasswordField> createState() => _PasswordFieldState();
}

class _PasswordFieldState extends State<_PasswordField> {
  bool _show = false;

  @override
  Widget build(BuildContext context) => TextFormField(
        controller: widget.controller,
        obscureText: !_show,
        autocorrect: false,
        enableSuggestions: false,
        decoration: InputDecoration(
          labelText: widget.label,
          helperText: widget.helper,
          helperMaxLines: 2,
          suffixIcon: IconButton(
            tooltip: _show ? 'Hide password'.tr : 'Show password'.tr,
            icon: Icon(_show ? Icons.visibility_off_outlined : Icons.visibility_outlined),
            onPressed: () => setState(() => _show = !_show),
          ),
        ),
        validator: (v) => widget.required && (v ?? '').isEmpty ? 'Required'.tr : null,
      );
}
