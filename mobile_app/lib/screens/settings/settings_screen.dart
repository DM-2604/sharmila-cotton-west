import 'package:flutter/material.dart';
import 'package:provider/provider.dart';

import '../../core/config.dart';
import '../../core/theme.dart';
import '../../services/auth_service.dart';
import '../../widgets/common.dart';
import '../parties/parties_screen.dart';
import 'api_url_dialog.dart';
import 'company_settings_screen.dart';

class SettingsScreen extends StatelessWidget {
  const SettingsScreen({super.key});

  Future<void> _changePassword(BuildContext context) async {
    final oldC = TextEditingController();
    final newC = TextEditingController();
    final again = TextEditingController();
    final key = GlobalKey<FormState>();
    final ok = await showDialog<bool>(
      context: context,
      builder: (c) => AlertDialog(
        title: const Text('Change password'),
        content: Form(
          key: key,
          child: Column(mainAxisSize: MainAxisSize.min, children: [
            TextFormField(controller: oldC, obscureText: true, decoration: const InputDecoration(labelText: 'Current password'),
                validator: (v) => (v ?? '').isEmpty ? 'Required' : null),
            const SizedBox(height: 10),
            TextFormField(controller: newC, obscureText: true, decoration: const InputDecoration(labelText: 'New password'),
                validator: (v) => (v ?? '').length < 8 ? 'At least 8 characters' : null),
            const SizedBox(height: 10),
            TextFormField(controller: again, obscureText: true, decoration: const InputDecoration(labelText: 'Repeat new password'),
                validator: (v) => v != newC.text ? 'Passwords do not match' : null),
          ]),
        ),
        actions: [
          TextButton(onPressed: () => Navigator.pop(c, false), child: const Text('Cancel')),
          FilledButton(onPressed: () => key.currentState!.validate() ? Navigator.pop(c, true) : null, child: const Text('Change')),
        ],
      ),
    );
    if (ok != true || !context.mounted) return;
    final auth = context.read<AuthService>();
    await runBusy(context, () => auth.changePassword(oldC.text, newC.text), success: 'Password changed');
  }

  @override
  Widget build(BuildContext context) {
    final auth = context.watch<AuthService>();
    final config = context.watch<AppConfig>();
    final user = auth.user;
    return Scaffold(
      appBar: AppBar(title: const Text('Settings')),
      body: ListView(padding: const EdgeInsets.all(14), children: [
        Panel(
          child: Row(children: [
            CircleAvatar(
              radius: 26,
              backgroundColor: AppColors.indigo,
              child: Text((user?.name.isNotEmpty ?? false) ? user!.name[0].toUpperCase() : '?',
                  style: const TextStyle(color: Colors.white, fontSize: 20, fontWeight: FontWeight.w700)),
            ),
            const SizedBox(width: 14),
            Expanded(
              child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                Text(user?.name ?? '', style: const TextStyle(fontWeight: FontWeight.w700, fontSize: 16)),
                Text('@${user?.username ?? ''}', style: const TextStyle(color: AppColors.muted)),
              ]),
            ),
            StatusBadge(auth.isAdmin ? 'Admin' : 'Staff', auth.isAdmin ? AppColors.gold : AppColors.indigo),
          ]),
        ),
        const SectionTitle('Data'),
        Panel(
          padding: EdgeInsets.zero,
          child: Column(children: [
            ListTile(
              leading: const Icon(Icons.people_outline),
              title: const Text('Customers'),
              trailing: const Icon(Icons.chevron_right),
              onTap: () => Navigator.push(context, MaterialPageRoute(builder: (_) => const PartiesScreen())),
            ),
            if (auth.isAdmin) ...[
              const Divider(),
              ListTile(
                leading: const Icon(Icons.business_outlined),
                title: const Text('Company profile, bank & terms'),
                subtitle: const Text('Printed on every bill'),
                trailing: const Icon(Icons.chevron_right),
                onTap: () => Navigator.push(context, MaterialPageRoute(builder: (_) => const CompanySettingsScreen())),
              ),
            ],
          ]),
        ),
        const SectionTitle('App'),
        Panel(
          padding: EdgeInsets.zero,
          child: Column(children: [
            ListTile(
              leading: const Icon(Icons.dns_outlined),
              title: const Text('Server (API URL)'),
              subtitle: Text(config.apiUrl, maxLines: 1, overflow: TextOverflow.ellipsis),
              trailing: const Icon(Icons.edit_outlined),
              onTap: () => showApiUrlDialog(context),
            ),
            const Divider(),
            ListTile(
              leading: const Icon(Icons.password),
              title: const Text('Change password'),
              onTap: () => _changePassword(context),
            ),
            const Divider(),
            ListTile(
              leading: const Icon(Icons.logout, color: AppColors.rose),
              title: const Text('Log out', style: TextStyle(color: AppColors.rose, fontWeight: FontWeight.w600)),
              onTap: () async {
                if (await confirm(context, 'Log out?', 'Drafts saved on this phone are kept.', ok: 'Log out') && context.mounted) {
                  context.read<AuthService>().logout();
                }
              },
            ),
          ]),
        ),
        const SizedBox(height: 24),
        const Center(child: Text('SCW Billing · v1.0.0', style: TextStyle(color: AppColors.muted, fontSize: 12))),
      ]),
    );
  }
}
