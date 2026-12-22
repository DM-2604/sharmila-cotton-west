import 'package:flutter/material.dart';

import '../core/api_client.dart';
import '../core/i18n.dart';
import '../core/theme.dart';
import 'brand.dart';

void showSnack(BuildContext context, String message, {bool error = false}) {
  final m = ScaffoldMessenger.maybeOf(context);
  m?.hideCurrentSnackBar();
  m?.showSnackBar(SnackBar(
    content: Text(message.tr),
    backgroundColor: error ? AppColors.rose : AppColors.forest,
  ));
}

String errorText(Object e) => e is ApiException ? e.message : e.toString();

Future<bool> confirm(BuildContext context, String title, String message,
    {String ok = 'Confirm', bool destructive = false}) async {
  final r = await showDialog<bool>(
    context: context,
    builder: (c) => AlertDialog(
      title: Text(title.tr),
      content: Text(message.tr),
      actions: [
        TextButton(onPressed: () => Navigator.pop(c, false), child: Text('Cancel'.tr)),
        FilledButton(
          style: destructive ? FilledButton.styleFrom(backgroundColor: AppColors.rose) : null,
          onPressed: () => Navigator.pop(c, true),
          child: Text(ok.tr),
        ),
      ],
    ),
  );
  return r ?? false;
}

/// Runs [task] behind a modal progress indicator; shows errors as a snackbar. Returns null on error.
Future<T?> runBusy<T>(BuildContext context, Future<T> Function() task, {String? success}) async {
  showDialog<void>(
    context: context,
    barrierDismissible: false,
    builder: (_) => const PopScope(canPop: false, child: Center(child: BrandLoader(size: 84))),
  );
  try {
    final r = await task();
    if (context.mounted) {
      Navigator.of(context, rootNavigator: true).pop();
      if (success != null) showSnack(context, success);
    }
    return r;
  } catch (e) {
    if (context.mounted) {
      Navigator.of(context, rootNavigator: true).pop();
      showSnack(context, errorText(e), error: true);
    }
    return null;
  }
}

class EmptyState extends StatelessWidget {
  final IconData icon;
  final String title;
  final String? message;
  final Widget? action;
  const EmptyState({super.key, required this.icon, required this.title, this.message, this.action});

  @override
  Widget build(BuildContext context) => Center(
        child: Padding(
          padding: const EdgeInsets.symmetric(horizontal: 32, vertical: 24),
          child: Column(mainAxisSize: MainAxisSize.min, children: [
            SizedBox(
              width: 112,
              height: 112,
              child: Stack(alignment: Alignment.center, children: [
                Container(
                  width: 112,
                  height: 112,
                  decoration: const BoxDecoration(color: AppColors.mist, shape: BoxShape.circle),
                ),
                Container(
                  width: 68,
                  height: 68,
                  decoration: BoxDecoration(
                    gradient: AppColors.gradient,
                    borderRadius: BorderRadius.circular(22),
                    boxShadow: AppColors.shadow,
                  ),
                  child: Icon(icon, size: 32, color: Colors.white),
                ),
              ]),
            ),
            const SizedBox(height: 18),
            Text(title.tr,
                textAlign: TextAlign.center,
                style: TextStyle(fontSize: 18, fontWeight: FontWeight.w800, letterSpacing: tracking(-0.3), color: AppColors.ink)),
            if (message != null) ...[
              const SizedBox(height: 6),
              Text(message!.tr, textAlign: TextAlign.center, style: const TextStyle(color: AppColors.muted, height: 1.4)),
            ],
            if (action != null) ...[const SizedBox(height: 18), action!],
          ]),
        ),
      );
}

/// Full-area error with retry; scrollable so pull-to-refresh still works.
class ErrorView extends StatelessWidget {
  final Object error;
  final VoidCallback onRetry;
  const ErrorView({super.key, required this.error, required this.onRetry});

  @override
  Widget build(BuildContext context) => ListView(
        physics: const AlwaysScrollableScrollPhysics(),
        children: [
          const SizedBox(height: 80),
          EmptyState(
            icon: Icons.cloud_off_rounded,
            title: 'Could not load',
            message: errorText(error),
            action: OutlinedButton.icon(onPressed: onRetry, icon: const Icon(Icons.refresh), label: Text('Try again'.tr)),
          ),
        ],
      );
}

class LoadingView extends StatelessWidget {
  final String? label;
  const LoadingView({super.key, this.label});
  @override
  Widget build(BuildContext context) => Center(
        child: Column(mainAxisSize: MainAxisSize.min, children: [
          const BrandLoader(size: 64),
          if (label != null) ...[
            const SizedBox(height: 14),
            Text(label!.tr, style: const TextStyle(color: AppColors.muted)),
          ],
        ]),
      );
}

/// White search box with a soft shadow, used under the app bar of list screens.
class SearchField extends StatelessWidget {
  final TextEditingController? controller;
  final String hint;
  final ValueChanged<String> onChanged;
  final VoidCallback? onClear;
  const SearchField({super.key, this.controller, required this.hint, required this.onChanged, this.onClear});

  @override
  Widget build(BuildContext context) {
    final r = BorderRadius.circular(AppRadius.field);
    final none = OutlineInputBorder(borderRadius: r, borderSide: const BorderSide(color: Colors.white));
    return DecoratedBox(
      decoration: BoxDecoration(borderRadius: r, boxShadow: AppColors.shadow),
      child: TextField(
        controller: controller,
        onChanged: onChanged,
        textInputAction: TextInputAction.search,
        decoration: InputDecoration(
          hintText: hint.tr,
          hintMaxLines: 1,
          prefixIcon: const Icon(Icons.search),
          border: none,
          enabledBorder: none,
          suffixIcon: controller == null || controller!.text.isEmpty || onClear == null
              ? null
              : IconButton(tooltip: 'Clear'.tr, icon: const Icon(Icons.close), onPressed: onClear),
        ),
      ),
    );
  }
}

/// App bar bottom that holds a [SearchField] (and optional trailing button).
class SearchBarBottom extends StatelessWidget implements PreferredSizeWidget {
  final Widget field;
  final Widget? trailing;
  const SearchBarBottom({super.key, required this.field, this.trailing});
  @override
  Size get preferredSize => const Size.fromHeight(66);
  @override
  Widget build(BuildContext context) => Padding(
        padding: const EdgeInsets.fromLTRB(16, 2, 16, 12),
        child: Row(children: [
          Expanded(child: field),
          if (trailing != null) ...[const SizedBox(width: 10), trailing!],
        ]),
      );
}

class StatusBadge extends StatelessWidget {
  final String label;
  final Color color;
  final IconData? icon;
  const StatusBadge(this.label, this.color, {super.key, this.icon});

  factory StatusBadge.payment(String s) => switch (s) {
        'paid' => const StatusBadge('Paid', AppColors.leaf),
        'partial' => const StatusBadge('Part paid', AppColors.sand),
        _ => const StatusBadge('Unpaid', AppColors.rose),
      };

  factory StatusBadge.status(String s) => switch (s) {
        'cancelled' => const StatusBadge('Cancelled', AppColors.rose),
        'draft' => const StatusBadge('Draft', AppColors.muted),
        _ => const StatusBadge('Final', AppColors.sage),
      };

  static StatusBadge? eway(String s) => switch (s) {
        'generated' => const StatusBadge('E-way ✓', AppColors.leaf, icon: Icons.local_shipping_outlined),
        'json_exported' => const StatusBadge('E-way JSON', AppColors.sand, icon: Icons.local_shipping_outlined),
        'cancelled' => const StatusBadge('E-way cancelled', AppColors.rose),
        _ => null,
      };

  @override
  Widget build(BuildContext context) {
    // Sand is decorative only: sand badges get a sand-light pill with forest text.
    final isSand = color == AppColors.sand;
    final fg = isSand ? AppColors.forest : color;
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 9, vertical: 4),
      decoration: BoxDecoration(
        color: isSand ? AppColors.sandLight : color.withValues(alpha: 0.10),
        borderRadius: BorderRadius.circular(20),
      ),
      child: Row(mainAxisSize: MainAxisSize.min, children: [
        if (icon != null) ...[Icon(icon, size: 12, color: fg), const SizedBox(width: 4)],
        Text(label.tr, style: TextStyle(color: fg, fontSize: 11, fontWeight: FontWeight.w700)),
      ]),
    );
  }
}

class SectionTitle extends StatelessWidget {
  final String text;
  final Widget? trailing;
  const SectionTitle(this.text, {super.key, this.trailing});
  @override
  Widget build(BuildContext context) => Padding(
        padding: const EdgeInsets.fromLTRB(4, 22, 4, 10),
        child: Row(children: [
          Expanded(
            child: Text(text.tr,
                style: TextStyle(fontSize: 15, letterSpacing: tracking(-0.2), fontWeight: FontWeight.w800, color: AppColors.ink)),
          ),
          ?trailing,
        ]),
      );
}

/// White rounded card with a soft shadow.
class Panel extends StatelessWidget {
  final Widget child;
  final EdgeInsets padding;
  final VoidCallback? onTap;
  final Color? color;
  final Gradient? gradient;
  final double radius;
  const Panel({
    super.key,
    required this.child,
    this.padding = const EdgeInsets.all(16),
    this.onTap,
    this.color,
    this.gradient,
    this.radius = AppRadius.card,
  });
  @override
  Widget build(BuildContext context) {
    final r = BorderRadius.circular(radius);
    return DecoratedBox(
      decoration: BoxDecoration(
        color: gradient == null ? (color ?? Colors.white) : null,
        gradient: gradient,
        borderRadius: r,
        boxShadow: AppColors.shadow,
      ),
      child: Material(
        type: MaterialType.transparency,
        borderRadius: r,
        clipBehavior: Clip.antiAlias,
        child: gradient == null
            ? InkWell(onTap: onTap, child: Padding(padding: padding, child: child))
            : Stack(children: [
                // Faint cover-print texture on gradient cards.
                const Positioned.fill(child: CoverPattern(opacity: 0.10)),
                InkWell(onTap: onTap, child: Padding(padding: padding, child: child)),
              ]),
      ),
    );
  }
}

/// Small rounded icon tile (mist background, sage icon) used in lists and settings.
class IconTile extends StatelessWidget {
  final IconData icon;
  final Color color;
  final Color? background;
  final double size;
  const IconTile(this.icon, {super.key, this.color = AppColors.sage, this.background, this.size = 40});
  @override
  Widget build(BuildContext context) => Container(
        width: size,
        height: size,
        decoration: BoxDecoration(
          color: background ?? (color == AppColors.sage ? AppColors.mist : color.withValues(alpha: 0.12)),
          borderRadius: BorderRadius.circular(size * 0.32),
        ),
        child: Icon(icon, size: size * 0.5, color: color),
      );
}

/// Small "Manual" / "Auto" style pill.
class Pill extends StatelessWidget {
  final String label;
  final Color background;
  final Color foreground;
  final IconData? icon;
  const Pill(this.label, {super.key, this.background = AppColors.sandLight, this.foreground = AppColors.forest, this.icon});
  @override
  Widget build(BuildContext context) => Container(
        padding: const EdgeInsets.symmetric(horizontal: 9, vertical: 3),
        decoration: BoxDecoration(color: background, borderRadius: BorderRadius.circular(20)),
        child: Row(mainAxisSize: MainAxisSize.min, children: [
          if (icon != null) ...[Icon(icon, size: 12, color: foreground), const SizedBox(width: 4)],
          Text(label.tr, style: TextStyle(color: foreground, fontSize: 11, fontWeight: FontWeight.w700)),
        ]),
      );
}

/// Label/value row used on detail screens.
class InfoRow extends StatelessWidget {
  final String label;
  final String value;
  final bool strong;
  final Color? color;
  const InfoRow(this.label, this.value, {super.key, this.strong = false, this.color});
  @override
  Widget build(BuildContext context) => Padding(
        padding: const EdgeInsets.symmetric(vertical: 4),
        child: Row(crossAxisAlignment: CrossAxisAlignment.start, children: [
          Expanded(flex: 2, child: Text(label.tr, style: TextStyle(color: strong ? AppColors.ink : AppColors.muted, fontWeight: strong ? FontWeight.w600 : FontWeight.w400))),
          const SizedBox(width: 10),
          Expanded(
            flex: 3,
            child: Text(value.isEmpty ? '—' : value,
                textAlign: TextAlign.right,
                style: TextStyle(
                  fontWeight: strong ? FontWeight.w700 : FontWeight.w500,
                  color: color ?? AppColors.ink,
                  fontFeatures: const [FontFeature.tabularFigures()],
                )),
          ),
        ]),
      );
}

/// Network image with a cotton-coloured placeholder.
class NetImage extends StatelessWidget {
  final String url;
  final double? width;
  final double? height;
  final BoxFit fit;
  final IconData placeholder;
  const NetImage(this.url, {super.key, this.width, this.height, this.fit = BoxFit.cover, this.placeholder = Icons.image_outlined});

  @override
  Widget build(BuildContext context) {
    final ph = Container(
      width: width,
      height: height,
      color: AppColors.mist,
      alignment: Alignment.center,
      child: Icon(placeholder, color: AppColors.sage),
    );
    if (url.isEmpty) return ph;
    return Image.network(
      url,
      width: width,
      height: height,
      fit: fit,
      errorBuilder: (_, _, _) => ph,
      loadingBuilder: (c, child, p) => p == null ? child : ph,
    );
  }
}
