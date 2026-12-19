import 'package:flutter/material.dart';

import '../bills/bills_screen.dart';
import '../gallery/gallery_screen.dart';
import '../products/products_screen.dart';
import '../settings/settings_screen.dart';
import 'dashboard_screen.dart';
import '../../core/i18n.dart';

/// Bottom-navigation shell. Tabs keep their state while switching.
class HomeShell extends StatefulWidget {
  const HomeShell({super.key});

  static HomeShellState? of(BuildContext context) => context.findAncestorStateOfType<HomeShellState>();

  @override
  State<HomeShell> createState() => HomeShellState();
}

class HomeShellState extends State<HomeShell> {
  int _index = 0;

  // Tabs are built the first time they are opened (not all at start-up), then kept alive.
  final _opened = <int>{0};
  void go(int i) => setState(() {
        _index = i;
        _opened.add(i);
      });
  static const _tabs = [DashboardScreen(), BillsScreen(), ProductsScreen(), GalleryScreen(), SettingsScreen()];

  @override
  Widget build(BuildContext context) => Scaffold(
    body: IndexedStack(
      index: _index,
      children: [for (var i = 0; i < _tabs.length; i++) _opened.contains(i) ? _tabs[i] : const SizedBox.shrink()],
    ),
    bottomNavigationBar: DecoratedBox(
      decoration: const BoxDecoration(
        color: Colors.white,
        boxShadow: [BoxShadow(color: Color(0x141E3D34), blurRadius: 20, offset: Offset(0, -4))],
      ),
      child: NavigationBar(
        selectedIndex: _index,
        onDestinationSelected: go,
        destinations: [
          NavigationDestination(
            icon: const Icon(Icons.space_dashboard_outlined),
            selectedIcon: const Icon(Icons.space_dashboard),
            label: 'Home'.tr,
          ),
          NavigationDestination(icon: const Icon(Icons.receipt_long_outlined), selectedIcon: const Icon(Icons.receipt_long), label: 'Bills'.tr),
          NavigationDestination(icon: const Icon(Icons.inventory_2_outlined), selectedIcon: const Icon(Icons.inventory_2), label: 'Products'.tr),
          NavigationDestination(
            icon: const Icon(Icons.photo_library_outlined),
            selectedIcon: const Icon(Icons.photo_library),
            label: 'Gallery'.tr,
          ),
          NavigationDestination(icon: const Icon(Icons.settings_outlined), selectedIcon: const Icon(Icons.settings), label: 'Settings'.tr),
        ],
      ),
    ),
  );
}
