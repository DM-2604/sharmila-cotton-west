import 'package:flutter/material.dart';
import 'package:provider/provider.dart';

import '../../core/bilingual.dart';
import '../../core/gst_states.dart';
import '../../core/theme.dart';
import '../../models/models.dart';
import '../../services/parties_service.dart';
import '../../widgets/common.dart';
import '../../widgets/pickers.dart';
import 'party_form_screen.dart';

class PartiesScreen extends StatefulWidget {
  const PartiesScreen({super.key});
  @override
  State<PartiesScreen> createState() => _PartiesScreenState();
}

class _PartiesScreenState extends State<PartiesScreen> {
  List<Party>? _items;
  List<Party> _server = const [];
  Object? _error;
  String _q = '';

  @override
  void initState() {
    super.initState();
    _load();
  }

  Future<void> _load() async {
    try {
      final r = await context.read<PartiesService>().list();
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

  Future<void> _search(String v) async {
    setState(() => _q = v);
    final q = clean(v);
    if (q.isEmpty) return setState(() => _server = const []);
    try {
      final r = await context.read<PartiesService>().list(q: q);
      if (mounted && clean(_q) == q) setState(() => _server = r);
    } catch (_) {}
  }

  Future<void> _open([Party? p]) async {
    final r = await Navigator.push<Party>(context, MaterialPageRoute(builder: (_) => PartyFormScreen(party: p)));
    if (r != null) _load();
  }

  @override
  Widget build(BuildContext context) {
    final local = (_items ?? const <Party>[])
        .where((p) => matchesQuery(_q, [p.name, p.nameGu, p.city, p.gstin, p.phone]))
        .toList();
    final ids = local.map((e) => e.id).toSet();
    final list = [...local, ..._server.where((p) => !ids.contains(p.id))];
    return Scaffold(
      appBar: AppBar(
        title: const Text('Customers'),
        bottom: PreferredSize(
          preferredSize: const Size.fromHeight(64),
          child: Padding(
            padding: const EdgeInsets.fromLTRB(12, 0, 12, 12),
            child: TextField(
              onChanged: _search,
              decoration: const InputDecoration(hintText: 'Search name / નામ, GSTIN, city, phone', prefixIcon: Icon(Icons.search)),
            ),
          ),
        ),
      ),
      floatingActionButton: FloatingActionButton.extended(
        heroTag: 'party-add',
        onPressed: () => _open(),
        icon: const Icon(Icons.person_add_alt_1),
        label: const Text('New customer'),
      ),
      body: RefreshIndicator(
        onRefresh: _load,
        child: _items == null
            ? (_error != null ? ErrorView(error: _error!, onRetry: _load) : const LoadingView())
            : list.isEmpty
                ? ListView(children: [
                    const SizedBox(height: 80),
                    EmptyState(icon: Icons.people_outline, title: _q.isEmpty ? 'No customers yet' : 'No match'),
                  ])
                : ListView.separated(
                    padding: const EdgeInsets.only(bottom: 90),
                    itemCount: list.length,
                    separatorBuilder: (_, _) => const Divider(indent: 16),
                    itemBuilder: (_, i) {
                      final p = list[i];
                      return ListTile(
                        tileColor: Colors.white,
                        onTap: () => _open(p),
                        title: BilingualOptionText(p.label, muted: p.city),
                        subtitle: Text(
                          [stateLabel(p.stateCode, p.state), if (p.gstin.isNotEmpty) p.gstin, if (p.phone.isNotEmpty) p.phone]
                              .where((e) => e.isNotEmpty)
                              .join(' · '),
                          maxLines: 1,
                          overflow: TextOverflow.ellipsis,
                          style: const TextStyle(color: AppColors.muted, fontSize: 12.5),
                        ),
                        trailing: const Icon(Icons.chevron_right),
                      );
                    },
                  ),
      ),
    );
  }
}
