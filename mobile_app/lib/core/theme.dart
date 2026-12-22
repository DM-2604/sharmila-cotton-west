import 'package:flutter/material.dart';

import 'i18n.dart';

/// Brand palette "Cloud & Sage" — see docs/COLOR_PALETTE.md.
class AppColors {
  AppColors._();
  static const cloud = Color(0xFFF4F7F5); // page background
  static const surface = Color(0xFFFFFFFF); // cards, panels
  static const mist = Color(0xFFE6EEEA); // soft fills, table headers, active nav
  static const sage = Color(0xFF3F7D6B); // primary
  static const sageDark = Color(0xFF356B5C); // pressed primary
  static const forest = Color(0xFF1E3D34); // dark sections, heading accent
  static const sand = Color(0xFFD9A85B); // accent (decorative only, never text on white)
  static const sandLight = Color(0xFFF6EBD6); // accent pill backgrounds
  static const leaf = Color(0xFF2F8F5B); // success, paid, e-way generated
  static const rose = Color(0xFFC0504D); // errors, cancelled, unpaid
  static const ink = Color(0xFF0F1B17); // body text
  static const muted = Color(0xFF5E6F69); // labels, captions
  static const line = Color(0xFFDDE6E1); // borders, rules

  /// Signature gradient (135°): highlight cards, logo tile.
  static const gradient = LinearGradient(
    begin: Alignment.topLeft,
    end: Alignment.bottomRight,
    colors: [sage, sand],
  );

  /// Vertical variant for the chart's current bar (sand on top, sage at the base).
  static const barGradient = LinearGradient(
    begin: Alignment.bottomCenter,
    end: Alignment.topCenter,
    colors: [sage, sand],
  );

  /// Soft card shadow.
  static const shadow = [
    BoxShadow(color: Color(0x0F1E3D34), blurRadius: 24, offset: Offset(0, 8)),
    BoxShadow(color: Color(0x081E3D34), blurRadius: 3, offset: Offset(0, 1)),
  ];
}

class AppFonts {
  AppFonts._();
  static const body = 'PlusJakartaSans';
  static const heading = 'PlusJakartaSans';
  static const gujarati = 'NotoSansGujarati';
}

/// Shared corner radii (16–20 for cards and sheets).
class AppRadius {
  AppRadius._();
  static const card = 18.0;
  static const field = 14.0;
  static const sheet = 24.0;
}

/// Every explicit text style keeps Noto Sans Gujarati as fallback for Gujarati names.
const _gu = [AppFonts.gujarati];

class AppTheme {
  AppTheme._();

  static ThemeData light() {
    final scheme = ColorScheme.fromSeed(
      seedColor: AppColors.sage,
      brightness: Brightness.light,
    ).copyWith(
      primary: AppColors.sage,
      onPrimary: Colors.white,
      primaryContainer: AppColors.mist,
      onPrimaryContainer: AppColors.forest,
      secondary: AppColors.sand,
      onSecondary: AppColors.forest,
      secondaryContainer: AppColors.sandLight,
      onSecondaryContainer: AppColors.forest,
      tertiary: AppColors.leaf,
      error: AppColors.rose,
      surface: AppColors.cloud,
      onSurface: AppColors.ink,
      onSurfaceVariant: AppColors.muted,
      outline: AppColors.line,
      outlineVariant: AppColors.line,
      surfaceTint: Colors.transparent,
      surfaceContainerLowest: Colors.white,
      surfaceContainerLow: Colors.white,
      surfaceContainer: Colors.white,
      surfaceContainerHigh: Colors.white,
      surfaceContainerHighest: AppColors.mist,
    );

    final base = ThemeData(
      useMaterial3: true,
      colorScheme: scheme,
      fontFamily: AppFonts.body,
      // Gujarati names/descriptions render with the bundled Noto Sans Gujarati.
      fontFamilyFallback: const [AppFonts.gujarati],
      scaffoldBackgroundColor: AppColors.cloud,
    );

    // Tight tracking on large headings (-0.02em). Body styles keep the default so Gujarati is never spaced.
    TextStyle? heading(TextStyle? s, {FontWeight weight = FontWeight.w700}) => s?.copyWith(
          fontFamily: AppFonts.heading,
          fontWeight: weight,
          color: AppColors.ink,
          letterSpacing: tracking(-0.02 * (s.fontSize ?? 20)),
        );

    final text = base.textTheme.apply(bodyColor: AppColors.ink, displayColor: AppColors.ink).copyWith(
          displaySmall: heading(base.textTheme.displaySmall, weight: FontWeight.w800),
          headlineLarge: heading(base.textTheme.headlineLarge, weight: FontWeight.w800),
          headlineMedium: heading(base.textTheme.headlineMedium, weight: FontWeight.w800),
          headlineSmall: heading(base.textTheme.headlineSmall, weight: FontWeight.w800),
          titleLarge: heading(base.textTheme.titleLarge),
        );

    final fieldRadius = BorderRadius.circular(AppRadius.field);
    final buttonShape = RoundedRectangleBorder(borderRadius: BorderRadius.circular(AppRadius.field));
    return base.copyWith(
      textTheme: text,
      appBarTheme: AppBarTheme(
        backgroundColor: AppColors.cloud,
        foregroundColor: AppColors.ink,
        surfaceTintColor: Colors.transparent,
        elevation: 0,
        scrolledUnderElevation: 0,
        centerTitle: false,
        iconTheme: const IconThemeData(color: AppColors.forest),
        actionsIconTheme: const IconThemeData(color: AppColors.forest),
        titleTextStyle: TextStyle(
          fontFamily: AppFonts.heading, fontFamilyFallback: _gu,
          fontWeight: FontWeight.w800,
          fontSize: 21,
          letterSpacing: tracking(-0.4),
          color: AppColors.ink,
        ),
      ),
      cardTheme: CardThemeData(
        color: Colors.white,
        elevation: 0,
        margin: EdgeInsets.zero,
        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(AppRadius.card)),
      ),
      inputDecorationTheme: InputDecorationTheme(
        filled: true,
        fillColor: Colors.white,
        isDense: true,
        contentPadding: const EdgeInsets.symmetric(horizontal: 16, vertical: 15),
        border: OutlineInputBorder(borderRadius: fieldRadius, borderSide: const BorderSide(color: AppColors.line)),
        enabledBorder: OutlineInputBorder(borderRadius: fieldRadius, borderSide: const BorderSide(color: AppColors.line)),
        focusedBorder: OutlineInputBorder(borderRadius: fieldRadius, borderSide: const BorderSide(color: AppColors.sage, width: 1.6)),
        errorBorder: OutlineInputBorder(borderRadius: fieldRadius, borderSide: const BorderSide(color: AppColors.rose)),
        labelStyle: const TextStyle(color: AppColors.muted),
        hintStyle: const TextStyle(color: AppColors.muted),
        prefixIconColor: AppColors.muted,
        suffixIconColor: AppColors.muted,
      ),
      filledButtonTheme: FilledButtonThemeData(
        style: FilledButton.styleFrom(
          backgroundColor: AppColors.sage,
          foregroundColor: Colors.white,
          disabledBackgroundColor: AppColors.line,
          minimumSize: const Size(48, 50),
          padding: const EdgeInsets.symmetric(horizontal: 14),
          shape: buttonShape,
          textStyle: const TextStyle(fontFamily: AppFonts.body, fontFamilyFallback: _gu, fontWeight: FontWeight.w700, fontSize: 15),
        ),
      ),
      outlinedButtonTheme: OutlinedButtonThemeData(
        style: OutlinedButton.styleFrom(
          foregroundColor: AppColors.sage,
          backgroundColor: Colors.white,
          minimumSize: const Size(48, 50),
          padding: const EdgeInsets.symmetric(horizontal: 14),
          side: const BorderSide(color: AppColors.line, width: 1.2),
          shape: buttonShape,
          textStyle: const TextStyle(fontFamily: AppFonts.body, fontFamilyFallback: _gu, fontWeight: FontWeight.w700),
        ),
      ),
      textButtonTheme: TextButtonThemeData(
        style: TextButton.styleFrom(
          foregroundColor: AppColors.sage,
          shape: buttonShape,
          textStyle: const TextStyle(fontFamily: AppFonts.body, fontFamilyFallback: _gu, fontWeight: FontWeight.w700),
        ),
      ),
      floatingActionButtonTheme: FloatingActionButtonThemeData(
        backgroundColor: AppColors.sage,
        foregroundColor: Colors.white,
        elevation: 3,
        highlightElevation: 4,
        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(AppRadius.card)),
        extendedTextStyle: const TextStyle(fontFamily: AppFonts.body, fontFamilyFallback: _gu, fontWeight: FontWeight.w700, fontSize: 15),
      ),
      navigationBarTheme: NavigationBarThemeData(
        backgroundColor: Colors.white,
        surfaceTintColor: Colors.transparent,
        elevation: 0,
        height: 68,
        indicatorColor: AppColors.mist,
        indicatorShape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(14)),
        iconTheme: WidgetStateProperty.resolveWith((s) => IconThemeData(
              color: s.contains(WidgetState.selected) ? AppColors.sage : AppColors.muted,
            )),
        labelTextStyle: WidgetStateProperty.resolveWith((s) => TextStyle(
              fontFamily: AppFonts.body, fontFamilyFallback: _gu,
              fontSize: 12,
              fontWeight: s.contains(WidgetState.selected) ? FontWeight.w700 : FontWeight.w500,
              color: s.contains(WidgetState.selected) ? AppColors.forest : AppColors.muted,
            )),
      ),
      chipTheme: base.chipTheme.copyWith(
        backgroundColor: Colors.white,
        selectedColor: AppColors.mist,
        checkmarkColor: AppColors.sage,
        labelStyle: const TextStyle(fontFamily: AppFonts.body, fontFamilyFallback: _gu, fontWeight: FontWeight.w600, color: AppColors.ink),
        side: const BorderSide(color: AppColors.line),
        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(20)),
      ),
      tabBarTheme: const TabBarThemeData(
        labelColor: AppColors.sage,
        unselectedLabelColor: AppColors.muted,
        indicatorColor: AppColors.sage,
        dividerColor: AppColors.line,
        labelStyle: TextStyle(fontFamily: AppFonts.body, fontFamilyFallback: _gu, fontWeight: FontWeight.w700),
      ),
      listTileTheme: const ListTileThemeData(
        iconColor: AppColors.sage,
        titleTextStyle: TextStyle(fontFamily: AppFonts.body, fontFamilyFallback: _gu, fontWeight: FontWeight.w600, fontSize: 15, color: AppColors.ink),
        subtitleTextStyle: TextStyle(fontFamily: AppFonts.body, fontFamilyFallback: _gu, fontSize: 12.5, color: AppColors.muted),
      ),
      switchTheme: SwitchThemeData(
        thumbColor: WidgetStateProperty.resolveWith((s) => s.contains(WidgetState.selected) ? Colors.white : AppColors.muted),
        trackColor: WidgetStateProperty.resolveWith((s) => s.contains(WidgetState.selected) ? AppColors.sage : AppColors.mist),
        trackOutlineColor: WidgetStateProperty.all(Colors.transparent),
      ),
      dialogTheme: DialogThemeData(
        backgroundColor: Colors.white,
        surfaceTintColor: Colors.transparent,
        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(22)),
        titleTextStyle: TextStyle(
            fontFamily: AppFonts.heading, fontFamilyFallback: _gu, fontWeight: FontWeight.w800, fontSize: 20, letterSpacing: tracking(-0.4), color: AppColors.ink),
      ),
      popupMenuTheme: PopupMenuThemeData(
        color: Colors.white,
        surfaceTintColor: Colors.transparent,
        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(16)),
      ),
      progressIndicatorTheme: const ProgressIndicatorThemeData(color: AppColors.sage),
      dividerTheme: const DividerThemeData(color: AppColors.line, space: 1),
      snackBarTheme: SnackBarThemeData(
        behavior: SnackBarBehavior.floating,
        backgroundColor: AppColors.forest,
        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(14)),
      ),
      bottomSheetTheme: const BottomSheetThemeData(
        backgroundColor: AppColors.cloud,
        surfaceTintColor: Colors.transparent,
        showDragHandle: true,
        dragHandleColor: AppColors.line,
        shape: RoundedRectangleBorder(borderRadius: BorderRadius.vertical(top: Radius.circular(AppRadius.sheet))),
      ),
    );
  }
}
