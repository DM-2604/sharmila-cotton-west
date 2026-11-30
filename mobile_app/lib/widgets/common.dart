import 'package:flutter/material.dart';

import '../core/api_client.dart';
import '../core/theme.dart';

void showSnack(BuildContext context, String message, {bool error = false}) {
  final m = ScaffoldMessenger.maybeOf(context);
  m?.hideCurrentSnackBar();
  m?.showSnackBar(SnackBar(
    content: Text(message),
    backgroundColor: error ? AppColors.rose : AppColors.indigoDeep,
  ));
}

String errorText(Object e) => e is ApiException ? e.message : e.toString();

Future<bool> confirm(BuildContext context, String title, String message,
    {String ok = 'Confirm', bool destructive = false}) async {
  final r = await showDialog<bool>(
    context: context,
    builder: (c) => AlertDialog(
      title: Text(title),
      content: Text(message),
      actions: [
        TextButton(onPressed: () => Navigator.pop(c, false), child: const Text('Cancel')),
        FilledButton(
          style: destructive ? FilledButton.styleFrom(backgroundColor: AppColors.rose) : null,
          onPressed: () => Navigator.pop(c, true),
          child: Text(ok),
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
    builder: (_) => const PopScope(canPop: false, child: Center(child: CircularProgressIndicator())),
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
          padding: const EdgeInsets.all(32),
          child: Column(mainAxisSize: MainAxisSize.min, children: [
            Container(
              width: 84,
              height: 84,
              decoration: BoxDecoration(color: AppColors.linen, borderRadius: BorderRadius.circular(42)),
              child: Icon(icon, size: 40, color: AppColors.seed),
            ),
            const SizedBox(height: 16),
            Text(title,
                textAlign: TextAlign.center,
                style: const TextStyle(fontFamily: AppFonts.heading, fontSize: 20, fontWeight: FontWeight.w700, color: AppColors.indigo)),
            if (message != null) ...[
              const SizedBox(height: 6),
              Text(message!, textAlign: TextAlign.center, style: const TextStyle(color: AppColors.muted)),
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
            action: OutlinedButton.icon(onPressed: onRetry, icon: const Icon(Icons.refresh), label: const Text('Try again')),
          ),
        ],
      );
}

class LoadingView extends StatelessWidget {
  const LoadingView({super.key});
  @override
  Widget build(BuildContext context) => const Center(child: CircularProgressIndicator());
}

class StatusBadge extends StatelessWidget {
  final String label;
  final Color color;
  final IconData? icon;
  const StatusBadge(this.label, this.color, {super.key, this.icon});

  factory StatusBadge.payment(String s) => switch (s) {
        'paid' => const StatusBadge('Paid', AppColors.leaf),
        'partial' => const StatusBadge('Part paid', AppColors.gold),
        _ => const StatusBadge('Unpaid', AppColors.rose),
      };

  factory StatusBadge.status(String s) => switch (s) {
        'cancelled' => const StatusBadge('Cancelled', AppColors.rose),
        'draft' => const StatusBadge('Draft', AppColors.muted),
        _ => const StatusBadge('Final', AppColors.indigo),
      };

  static StatusBadge? eway(String s) => switch (s) {
        'generated' => const StatusBadge('E-way ✓', AppColors.leaf, icon: Icons.local_shipping_outlined),
        'json_exported' => const StatusBadge('E-way JSON', AppColors.gold, icon: Icons.local_shipping_outlined),
        'cancelled' => const StatusBadge('E-way cancelled', AppColors.rose),
        _ => null,
      };

  @override
  Widget build(BuildContext context) => Container(
        padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 3),
        decoration: BoxDecoration(
          color: color.withValues(alpha: 0.12),
          borderRadius: BorderRadius.circular(20),
          border: Border.all(color: color.withValues(alpha: 0.35)),
        ),
        child: Row(mainAxisSize: MainAxisSize.min, children: [
          if (icon != null) ...[Icon(icon, size: 12, color: color), const SizedBox(width: 3)],
          Text(label, style: TextStyle(color: color, fontSize: 11, fontWeight: FontWeight.w600)),
        ]),
      );
}

class SectionTitle extends StatelessWidget {
  final String text;
  final Widget? trailing;
  const SectionTitle(this.text, {super.key, this.trailing});
  @override
  Widget build(BuildContext context) => Padding(
        padding: const EdgeInsets.fromLTRB(4, 18, 4, 8),
        child: Row(children: [
          Container(width: 4, height: 16, decoration: BoxDecoration(color: AppColors.gold, borderRadius: BorderRadius.circular(2))),
          const SizedBox(width: 8),
          Expanded(
            child: Text(text.toUpperCase(),
                style: const TextStyle(fontSize: 12, letterSpacing: 1.2, fontWeight: FontWeight.w700, color: AppColors.seed)),
          ),
          ?trailing,
        ]),
      );
}

/// White rounded card with padding.
class Panel extends StatelessWidget {
  final Widget child;
  final EdgeInsets padding;
  final VoidCallback? onTap;
  final Color? color;
  const Panel({super.key, required this.child, this.padding = const EdgeInsets.all(14), this.onTap, this.color});
  @override
  Widget build(BuildContext context) => Card(
        color: color,
        clipBehavior: Clip.antiAlias,
        child: InkWell(onTap: onTap, child: Padding(padding: padding, child: child)),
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
          Expanded(flex: 2, child: Text(label, style: const TextStyle(color: AppColors.muted))),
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
      color: AppColors.linen,
      alignment: Alignment.center,
      child: Icon(placeholder, color: AppColors.seed),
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
