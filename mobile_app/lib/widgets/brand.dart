import 'package:flutter/material.dart';

import '../core/theme.dart';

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

/// Rounded tile with the sage → sand signature gradient and the cotton mark (app logo).
class LogoTile extends StatelessWidget {
  final double size;
  const LogoTile({super.key, this.size = 48});

  @override
  Widget build(BuildContext context) => Container(
        width: size,
        height: size,
        decoration: BoxDecoration(
          gradient: AppColors.gradient,
          borderRadius: BorderRadius.circular(size * 0.3),
          boxShadow: AppColors.shadow,
        ),
        alignment: Alignment.center,
        child: CottonMark(size: size * 0.72, withDisc: false),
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
        Text('SHARMILA COTTON WEST',
            textAlign: TextAlign.center,
            style: TextStyle(
                fontFamily: AppFonts.heading, fontWeight: FontWeight.w800, fontSize: size, color: color, letterSpacing: -0.02 * size)),
        const SizedBox(height: 6),
        Text('PURE COTTON · HONEST TRADE',
            style: TextStyle(fontSize: size * 0.42, letterSpacing: 2.5, color: taglineColor, fontWeight: FontWeight.w700)),
      ]);
}
