import 'package:flutter/material.dart';

import '../../core/theme.dart';
import '../../widgets/brand.dart';

class SplashScreen extends StatelessWidget {
  const SplashScreen({super.key});

  @override
  Widget build(BuildContext context) => Scaffold(
        backgroundColor: AppColors.cloud,
        body: Stack(children: [
          const Center(
            child: Padding(
              padding: EdgeInsets.all(24),
              child: Column(mainAxisSize: MainAxisSize.min, children: [
                LogoTile(size: 104),
                SizedBox(height: 28),
                BrandTitle(size: 24),
                SizedBox(height: 40),
                SizedBox(width: 26, height: 26, child: CircularProgressIndicator(strokeWidth: 2.5, color: AppColors.sage)),
              ]),
            ),
          ),
          Positioned(
            left: 0,
            right: 0,
            bottom: 28,
            child: Column(children: [
              Container(
                width: 48,
                height: 4,
                decoration: BoxDecoration(gradient: AppColors.gradient, borderRadius: BorderRadius.circular(2)),
              ),
              const SizedBox(height: 12),
              const Text('Himatnagar · Gujarat',
                  textAlign: TextAlign.center, style: TextStyle(color: AppColors.muted, fontSize: 12, letterSpacing: 1.5)),
            ]),
          ),
        ]),
      );
}
