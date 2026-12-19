import 'package:flutter/material.dart';

import '../core/theme.dart';
import '../core/i18n.dart';

/// The cotton boll mark from the bill design, drawn with Canvas so it needs no image asset.
class CottonMark extends StatelessWidget {
  final double size;
  final bool withDisc;
  const CottonMark({super.key, this.size = 64, this.withDisc = true});

  @override
  Widget build(BuildContext context) {
    final mark = CustomPaint(size: Size.square(size * (withDisc ? 0.66 : 1)), painter: _CottonPainter());
    if (!withDisc) return mark;
    return Container(
      width: size,
      height: size,
      decoration: const BoxDecoration(color: Colors.white, shape: BoxShape.circle, boxShadow: AppColors.shadow),
      alignment: Alignment.center,
      child: mark,
    );
  }
}

/// Meldi Maa logo (assets/branding, from design/branding/meldi-ma).
const meldiMaLogoAsset = 'assets/branding/meldi_ma_logo.png';

class MeldiMaLogo extends StatelessWidget {
  final double size;
  const MeldiMaLogo({super.key, this.size = 48});

  @override
  Widget build(BuildContext context) => Image.asset(
        meldiMaLogoAsset,
        width: size,
        height: size,
        fit: BoxFit.contain,
        filterQuality: FilterQuality.medium,
        semanticLabel: 'Meldi Maa',
      );
}

/// App logo: Meldi Maa on a soft cream tile with the sage → sand border.
class LogoTile extends StatelessWidget {
  final double size;
  const LogoTile({super.key, this.size = 48});

  @override
  Widget build(BuildContext context) => Container(
        width: size,
        height: size,
        padding: EdgeInsets.all(size * 0.045),
        decoration: BoxDecoration(
          gradient: AppColors.gradient,
          borderRadius: BorderRadius.circular(size * 0.3),
          boxShadow: AppColors.shadow,
        ),
        child: Container(
          decoration: BoxDecoration(color: const Color(0xFFFFFDF8), borderRadius: BorderRadius.circular(size * 0.26)),
          padding: EdgeInsets.all(size * 0.06),
          child: MeldiMaLogo(size: size),
        ),
      );
}

/// Loading indicator: the Meldi Maa logo inside a spinning sage ring.
class BrandLoader extends StatelessWidget {
  final double size;
  const BrandLoader({super.key, this.size = 64});

  @override
  Widget build(BuildContext context) => Semantics(
        label: 'Loading',
        child: SizedBox.square(
          dimension: size,
          child: Stack(alignment: Alignment.center, children: [
            Container(
              width: size,
              height: size,
              decoration: const BoxDecoration(color: Color(0xFFFFFDF8), shape: BoxShape.circle, boxShadow: AppColors.shadow),
            ),
            SizedBox.square(
              dimension: size,
              child: CircularProgressIndicator(strokeWidth: size * 0.045, color: AppColors.sage, strokeCap: StrokeCap.round),
            ),
            MeldiMaLogo(size: size * 0.72),
          ]),
        ),
      );
}

class _CottonPainter extends CustomPainter {
  @override
  void paint(Canvas canvas, Size size) {
    final k = size.width / 64;
    canvas.scale(k);
    final stem = Paint()
      ..color = AppColors.forest
      ..strokeWidth = 3
      ..strokeCap = StrokeCap.round
      ..style = PaintingStyle.stroke;
    canvas.drawLine(const Offset(32, 40), const Offset(22, 56), stem);
    canvas.drawLine(const Offset(32, 40), const Offset(42, 56), stem);
    canvas.drawLine(const Offset(32, 40), const Offset(32, 58), stem);
    final fill = Paint()..color = Colors.white;
    final edge = Paint()
      ..color = AppColors.line
      ..style = PaintingStyle.stroke
      ..strokeWidth = 1;
    for (final c in const [(22.0, 28.0, 11.0), (42.0, 28.0, 11.0), (32.0, 18.0, 12.0), (32.0, 34.0, 10.0)]) {
      canvas.drawCircle(Offset(c.$1, c.$2), c.$3, fill);
      canvas.drawCircle(Offset(c.$1, c.$2), c.$3, edge);
    }
    final bract = Paint()
      ..color = AppColors.sand
      ..strokeWidth = 3
      ..strokeCap = StrokeCap.round
      ..style = PaintingStyle.stroke;
    canvas.drawPath(Path()
      ..moveTo(18, 42)
      ..quadraticBezierTo(32, 50, 46, 42), bract);
  }

  @override
  bool shouldRepaint(covariant CustomPainter oldDelegate) => false;
}

class BrandTitle extends StatelessWidget {
  final Color color;
  final Color taglineColor;
  final double size;
  const BrandTitle({super.key, this.color = AppColors.forest, this.taglineColor = AppColors.sage, this.size = 26});
  @override
  Widget build(BuildContext context) => Column(mainAxisSize: MainAxisSize.min, children: [
        Text('SHARMILA COTTON WEST'.tr,
            textAlign: TextAlign.center,
            style: TextStyle(
                fontFamily: AppFonts.heading,
                fontWeight: FontWeight.w800,
                fontSize: size,
                color: color,
                letterSpacing: AppLang.instance.isGujarati ? 0 : -0.02 * size)),
        const SizedBox(height: 6),
        Text('PURE COTTON · HONEST TRADE'.tr,
            // Letter spacing splits Gujarati letters apart, so only the English tagline is spaced out.
            style: TextStyle(
                fontSize: size * 0.42,
                letterSpacing: AppLang.instance.isGujarati ? 0 : 2.5,
                color: taglineColor,
                fontWeight: FontWeight.w700)),
      ]);
}

/// Diamond lattice with small rosettes, after the cotton mattress cover print
/// (design/product-photos/mattress-cover-print.jpg). Drawn, not bundled, so it costs no asset size.
/// Used as a faint texture over the signature gradient.
class CoverPattern extends StatelessWidget {
  final double opacity;
  final double cell;
  const CoverPattern({super.key, this.opacity = 0.14, this.cell = 22});
  @override
  Widget build(BuildContext context) =>
      IgnorePointer(child: CustomPaint(painter: _CoverPainter(opacity, cell), size: Size.infinite));
}

class _CoverPainter extends CustomPainter {
  final double opacity;
  final double cell;
  _CoverPainter(this.opacity, this.cell);

  @override
  void paint(Canvas canvas, Size size) {
    final line = Paint()
      ..color = Colors.white.withValues(alpha: opacity)
      ..style = PaintingStyle.stroke
      ..strokeWidth = 1;
    final dot = Paint()..color = Colors.white.withValues(alpha: opacity * 1.4);
    final h = cell / 2;
    for (var y = -cell; y < size.height + cell; y += cell) {
      for (var x = -cell; x < size.width + cell; x += cell) {
        final c = Offset(x + h, y + h);
        canvas.drawPath(
          Path()
            ..moveTo(c.dx, c.dy - h)
            ..lineTo(c.dx + h, c.dy)
            ..lineTo(c.dx, c.dy + h)
            ..lineTo(c.dx - h, c.dy)
            ..close(),
          line,
        );
        // rosette: four petals around the centre of each diamond
        for (final o in const [Offset(0, -2.4), Offset(2.4, 0), Offset(0, 2.4), Offset(-2.4, 0)]) {
          canvas.drawCircle(c + o, 1.5, dot);
        }
      }
    }
  }

  @override
  bool shouldRepaint(covariant _CoverPainter old) => old.opacity != opacity || old.cell != cell;
}
