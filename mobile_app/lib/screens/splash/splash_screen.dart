import 'package:flutter/material.dart';

import '../../core/theme.dart';
import '../../widgets/brand.dart';

class SplashScreen extends StatelessWidget {
  const SplashScreen({super.key});

  @override
  Widget build(BuildContext context) => Scaffold(
        backgroundColor: AppColors.indigo,
        body: Stack(children: [
          Positioned(left: 0, right: 0, bottom: 0, child: Container(height: 6, color: AppColors.gold)),
          const Center(
            child: Padding(
              padding: EdgeInsets.all(24),
              child: Column(mainAxisSize: MainAxisSize.min, children: [
                CottonMark(size: 104),
                SizedBox(height: 24),
                BrandTitle(size: 26),
                SizedBox(height: 36),
                SizedBox(width: 26, height: 26, child: CircularProgressIndicator(strokeWidth: 2.5, color: AppColors.gold)),
              ]),
            ),
          ),
          const Positioned(
            left: 0,
            right: 0,
            bottom: 28,
            child: Text('Himatnagar · Gujarat', textAlign: TextAlign.center, style: TextStyle(color: Color(0xFFC9D3E3), fontSize: 12, letterSpacing: 1.5)),
          ),
        ]),
      );
}
