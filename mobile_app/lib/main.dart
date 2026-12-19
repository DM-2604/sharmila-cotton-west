import 'package:flutter/material.dart';
import 'package:http/http.dart' as http;
import 'package:flutter_localizations/flutter_localizations.dart';
import 'package:intl/date_symbol_data_local.dart';
import 'package:intl/intl.dart';
import 'package:provider/provider.dart';
import 'package:shared_preferences/shared_preferences.dart';

import 'core/api_client.dart';
import 'core/config.dart';
import 'core/i18n.dart';
import 'core/theme.dart';
import 'screens/home/home_shell.dart';
import 'screens/login/login_screen.dart';
import 'screens/splash/splash_screen.dart';
import 'services/auth_service.dart';
import 'services/bills_service.dart';
import 'services/drafts_service.dart';
import 'services/gallery_service.dart';
import 'services/parties_service.dart';
import 'services/products_service.dart';
import 'services/settings_service.dart';
import 'services/translate_service.dart';

final navigatorKey = GlobalKey<NavigatorState>();

Future<void> main() async {
  WidgetsFlutterBinding.ensureInitialized();
  await initializeDateFormatting('en_IN');
  await initializeDateFormatting('gu');
  Intl.defaultLocale = 'en_IN';
  final prefs = await SharedPreferences.getInstance();
  runApp(buildApp(prefs));
}

/// The app with all services. [client] lets tests inject a mock HTTP client.
Widget buildApp(SharedPreferences prefs, {http.Client? client}) {
  AppLang.instance.load(prefs);
  final config = AppConfig(prefs);
  final api = ApiClient(config, client: client);
  final auth = AuthService(api, prefs);
  return MultiProvider(
    providers: [
      ChangeNotifierProvider.value(value: config),
      Provider.value(value: api),
      ChangeNotifierProvider.value(value: auth),
      ChangeNotifierProvider(create: (_) => SettingsService(api)),
      ChangeNotifierProvider(create: (_) => DraftsService(prefs)),
      Provider(create: (_) => BillsService(api)),
      Provider(create: (_) => PartiesService(api)),
      Provider(create: (_) => ProductsService(api)),
      Provider(create: (_) => UploadService(api)),
      Provider(create: (_) => GalleryService(api)),
      Provider(create: (_) => TranslateService(api)),
    ],
    child: const ScwApp(),
  );
}

class ScwApp extends StatefulWidget {
  const ScwApp({super.key});
  @override
  State<ScwApp> createState() => _ScwAppState();
}

class _ScwAppState extends State<ScwApp> {
  @override
  void initState() {
    super.initState();
    AppLang.instance.addListener(_onLanguage);
  }

  @override
  void dispose() {
    AppLang.instance.removeListener(_onLanguage);
    super.dispose();
  }

  // New language: rebuild every screen (state and navigation are kept).
  void _onLanguage() {
    if (!mounted) return;
    setState(() {});
    rebuildAll(context);
  }

  @override
  Widget build(BuildContext context) => MaterialApp(
        title: 'Sharmila Cotton West',
        debugShowCheckedModeBanner: false,
        navigatorKey: navigatorKey,
        theme: AppTheme.light(),
        locale: AppLang.instance.locale,
        supportedLocales: const [Locale('en', 'IN'), Locale('gu', 'IN'), Locale('en', 'GB')],
        localizationsDelegates: GlobalMaterialLocalizations.delegates,
        home: const RootGate(),
      );
}

/// Splash → login or home, and back to login when the session ends.
class RootGate extends StatefulWidget {
  const RootGate({super.key});
  @override
  State<RootGate> createState() => _RootGateState();
}

class _RootGateState extends State<RootGate> {
  bool _splashDone = false;
  bool _wasLoggedIn = false;

  @override
  void initState() {
    super.initState();
    final auth = context.read<AuthService>();
    Future.wait([Future<void>.microtask(auth.init), Future<void>.delayed(const Duration(milliseconds: 500))])
        .then((_) => mounted ? setState(() => _splashDone = true) : null);
  }

  @override
  Widget build(BuildContext context) {
    final auth = context.watch<AuthService>();
    if (!_splashDone || !auth.ready) return const SplashScreen();
    if (_wasLoggedIn && !auth.isLoggedIn) {
      // Session ended (logout or expired token): drop any screens above the root.
      WidgetsBinding.instance.addPostFrameCallback((_) {
        navigatorKey.currentState?.popUntil((r) => r.isFirst);
        context.read<SettingsService>().clear();
      });
    }
    _wasLoggedIn = auth.isLoggedIn;
    return auth.isLoggedIn ? const HomeShell() : const LoginScreen();
  }
}
