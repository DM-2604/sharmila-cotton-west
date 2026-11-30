import 'dart:math' as math;
import 'dart:typed_data';
import 'dart:ui' as ui;

/// Gujarati text for the PDF, shaped by Flutter's own text engine (SkParagraph + HarfBuzz).
///
/// The Dart `pdf` package has no OpenType shaping for Indic scripts, so conjuncts and matras
/// (ક્ષ, પ્રા, શ્રી, the િ reordering) would come out broken if drawn as PDF text. Instead each
/// Gujarati string is laid out with dart:ui and embedded as a high-resolution PNG. Units are
/// PDF points (1 logical pixel = 1 pt), rendered at [RasterText.scale]x.
class RasterText {
  final Uint8List png;
  final double width;
  final double height;
  const RasterText(this.png, this.width, this.height);

  static const scale = 5.0;
  static const fontFamily = 'NotoSansGujarati';
}

class RasterRequest {
  final String text;
  final double fontSize;
  final int weight; // 400 | 600 | 700
  final int argb;
  final double maxWidth;
  final bool alignRight;
  const RasterRequest(this.text, this.fontSize, this.weight, this.argb, this.maxWidth, this.alignRight);

  String get key => '$text|$fontSize|$weight|$argb|${maxWidth.toStringAsFixed(1)}|$alignRight';
}

ui.FontWeight _weight(int w) => switch (w) {
      >= 700 => ui.FontWeight.w700,
      >= 600 => ui.FontWeight.w600,
      >= 500 => ui.FontWeight.w500,
      _ => ui.FontWeight.w400,
    };

Future<RasterText> rasterise(RasterRequest r) async {
  final style = ui.ParagraphStyle(
    fontFamily: RasterText.fontFamily,
    fontSize: r.fontSize,
    fontWeight: _weight(r.weight),
    textAlign: r.alignRight ? ui.TextAlign.right : ui.TextAlign.left,
    height: 1.3,
  );
  final b = ui.ParagraphBuilder(style)
    ..pushStyle(ui.TextStyle(
      color: ui.Color(r.argb),
      fontFamily: RasterText.fontFamily,
      fontFamilyFallback: const ['PlusJakartaSans'],
      fontSize: r.fontSize,
      fontWeight: _weight(r.weight),
    ))
    ..addText(r.text);
  final p = b.build()..layout(ui.ParagraphConstraints(width: r.maxWidth));
  final w = math.max(1.0, math.min(p.maxIntrinsicWidth, r.maxWidth)).ceilToDouble();
  final h = math.max(1.0, p.height).ceilToDouble();
  // Re-layout at the final width so right-aligned text lands at the right edge.
  p.layout(ui.ParagraphConstraints(width: w));

  final rec = ui.PictureRecorder();
  final canvas = ui.Canvas(rec)..scale(RasterText.scale);
  canvas.drawParagraph(p, ui.Offset.zero);
  final img = await rec.endRecording().toImage((w * RasterText.scale).ceil(), (h * RasterText.scale).ceil());
  final data = await img.toByteData(format: ui.ImageByteFormat.png);
  img.dispose();
  return RasterText(data!.buffer.asUint8List(), w, h);
}
