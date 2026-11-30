import 'package:flutter/material.dart';

/// Brand palette — see docs/COLOR_PALETTE.md.
class AppColors {
  AppColors._();
  static const cotton = Color(0xFFFBF8F2);
  static const linen = Color(0xFFF1EAD9);
  static const indigo = Color(0xFF1F3A5F);
  static const indigoDeep = Color(0xFF13243D);
  static const gold = Color(0xFFC8963E);
  static const leaf = Color(0xFF4F7A4A);
  static const seed = Color(0xFF6B4E3D);
  static const rose = Color(0xFFB5485F);
  static const ink = Color(0xFF1B1F27);
  static const muted = Color(0xFF6B7280);
  static const line = Color(0xFFE3DCCB);
  static const goldLight = Color(0xFFE7C98F);
}

class AppFonts {
  AppFonts._();
  static const body = 'Inter';
  static const heading = 'PlayfairDisplay';
  static const gujarati = 'NotoSansGujarati';
}

class AppTheme {
  AppTheme._();

  static ThemeData light() {
    final scheme = ColorScheme.fromSeed(
      seedColor: AppColors.indigo,
      brightness: Brightness.light,
    ).copyWith(
      primary: AppColors.indigo,
      onPrimary: Colors.white,
      secondary: AppColors.gold,
      onSecondary: Colors.white,
      tertiary: AppColors.leaf,
      error: AppColors.rose,
      surface: AppColors.cotton,
      onSurface: AppColors.ink,
      outline: AppColors.line,
      outlineVariant: AppColors.line,
      surfaceContainerLowest: Colors.white,
      surfaceContainerLow: Colors.white,
      surfaceContainer: AppColors.cotton,
      surfaceContainerHigh: AppColors.linen,
      surfaceContainerHighest: AppColors.linen,
    );

    final base = ThemeData(
      useMaterial3: true,
      colorScheme: scheme,
      fontFamily: AppFonts.body,
      // Gujarati names/descriptions render with the bundled Noto Sans Gujarati.
      fontFamilyFallback: const [AppFonts.gujarati],
      scaffoldBackgroundColor: AppColors.cotton,
    );

    TextStyle? heading(TextStyle? s) =>
        s?.copyWith(fontFamily: AppFonts.heading, fontWeight: FontWeight.w700, color: AppColors.indigo);

    final text = base.textTheme.copyWith(
      displaySmall: heading(base.textTheme.displaySmall),
      headlineLarge: heading(base.textTheme.headlineLarge),
      headlineMedium: heading(base.textTheme.headlineMedium),
      headlineSmall: heading(base.textTheme.headlineSmall),
      titleLarge: heading(base.textTheme.titleLarge),
    );

    final radius = BorderRadius.circular(14);
    return base.copyWith(
      textTheme: text,
      appBarTheme: const AppBarTheme(
        backgroundColor: AppColors.indigo,
        foregroundColor: Colors.white,
        elevation: 0,
        centerTitle: false,
        titleTextStyle: TextStyle(
          fontFamily: AppFonts.heading,
          fontWeight: FontWeight.w700,
          fontSize: 20,
          color: Colors.white,
        ),
      ),
      cardTheme: CardThemeData(
        color: Colors.white,
        elevation: 0,
        margin: EdgeInsets.zero,
        shape: RoundedRectangleBorder(
          borderRadius: radius,
          side: const BorderSide(color: AppColors.line),
        ),
      ),
      inputDecorationTheme: InputDecorationTheme(
        filled: true,
        fillColor: Colors.white,
        isDense: true,
        contentPadding: const EdgeInsets.symmetric(horizontal: 14, vertical: 14),
        border: OutlineInputBorder(borderRadius: BorderRadius.circular(12), borderSide: const BorderSide(color: AppColors.line)),
        enabledBorder: OutlineInputBorder(borderRadius: BorderRadius.circular(12), borderSide: const BorderSide(color: AppColors.line)),
        focusedBorder: OutlineInputBorder(borderRadius: BorderRadius.circular(12), borderSide: const BorderSide(color: AppColors.indigo, width: 1.6)),
        labelStyle: const TextStyle(color: AppColors.muted),
      ),
      filledButtonTheme: FilledButtonThemeData(
        style: FilledButton.styleFrom(
          backgroundColor: AppColors.indigo,
          foregroundColor: Colors.white,
          minimumSize: const Size(48, 48),
          shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(12)),
          textStyle: const TextStyle(fontFamily: AppFonts.body, fontWeight: FontWeight.w600, fontSize: 15),
        ),
      ),
      outlinedButtonTheme: OutlinedButtonThemeData(
        style: OutlinedButton.styleFrom(
          foregroundColor: AppColors.indigo,
          minimumSize: const Size(48, 48),
          side: const BorderSide(color: AppColors.indigo),
          shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(12)),
          textStyle: const TextStyle(fontFamily: AppFonts.body, fontWeight: FontWeight.w600),
        ),
      ),
      floatingActionButtonTheme: const FloatingActionButtonThemeData(
        backgroundColor: AppColors.gold,
        foregroundColor: Colors.white,
      ),
      navigationBarTheme: NavigationBarThemeData(
        backgroundColor: Colors.white,
        indicatorColor: AppColors.gold.withValues(alpha: 0.22),
        labelTextStyle: WidgetStateProperty.all(
          const TextStyle(fontFamily: AppFonts.body, fontSize: 12, fontWeight: FontWeight.w500),
        ),
      ),
      chipTheme: base.chipTheme.copyWith(
        backgroundColor: Colors.white,
        selectedColor: AppColors.gold.withValues(alpha: 0.25),
        side: const BorderSide(color: AppColors.line),
        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(20)),
      ),
      tabBarTheme: const TabBarThemeData(
        labelColor: Colors.white,
        unselectedLabelColor: Color(0xFFC9D3E3),
        indicatorColor: AppColors.gold,
      ),
      dividerTheme: const DividerThemeData(color: AppColors.line, space: 1),
      snackBarTheme: const SnackBarThemeData(behavior: SnackBarBehavior.floating),
      bottomSheetTheme: const BottomSheetThemeData(
        backgroundColor: AppColors.cotton,
        showDragHandle: true,
      ),
    );
  }
}
