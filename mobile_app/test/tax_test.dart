import 'package:flutter_test/flutter_test.dart';
import 'package:scw_app/core/tax.dart';

void main() {
  test('inter-state bill matches server (IGST)', () {
    final t = calculateBill(
      items: const [TaxLine(description: 'Cotton Comber Noil', hsn: '5202', qty: 1000.5, rate: 95, gstRate: 5)],
      freight: 500,
      partyStateCode: '27',
      companyStateCode: '24',
    );
    expect(t.subtotal, 95047.5);
    expect(t.taxableValue, 95547.5);
    expect(t.isIgst, isTrue);
    expect(t.igst, 4777.38);
    expect(t.cgst, 0);
    expect(t.sgst, 0);
    expect(t.total, 100325);
    expect(t.roundOff, 0.12);
  });

  test('intra-state bill splits CGST/SGST', () {
    final t = calculateBill(
      items: const [TaxLine(description: 'Cotton', qty: 1000.5, rate: 95, gstRate: 5)],
      freight: 500,
      partyStateCode: '24',
      companyStateCode: '24',
    );
    expect(t.isIgst, isFalse);
    expect(t.cgst, 2388.69);
    expect(t.sgst, 2388.69);
    expect(t.igst, 0);
    expect(t.cgst + t.sgst, closeTo(4777.38, 0.001));
    expect(t.total, 100325);
  });

  test('ship-to state decides place of supply', () {
    final t = calculateBill(
      items: const [TaxLine(description: 'Cotton', qty: 10, rate: 100, gstRate: 5)],
      partyStateCode: '24',
      shipStateCode: '27',
    );
    expect(t.isIgst, isTrue);
  });

  test('no GST (client default): zero tax, rounding to the rupee', () {
    final t = calculateBill(
      items: const [
        TaxLine(description: 'Comber', qty: 1000.5, rate: 95),
        TaxLine(description: 'Flat Strips', qty: 600, rate: 62),
        TaxLine(description: 'Yarn Waste', qty: 400, rate: 38.5),
      ],
      freight: 500,
      partyStateCode: '27',
    );
    expect(t.subtotal, 147647.5);
    expect(t.taxableValue, 148147.5);
    expect(t.tax, 0);
    expect(t.total, 148148);
    expect(t.roundOff, 0.5);
  });

  test('discount is spread proportionally and validated', () {
    final t = calculateBill(
      items: const [
        TaxLine(description: 'A', qty: 100, rate: 10, gstRate: 5),
        TaxLine(description: 'B', qty: 100, rate: 30, gstRate: 12),
      ],
      discount: 400,
    );
    // A: 1000 - 100 = 900 @5% = 45; B: 3000 - 300 = 2700 @12% = 324
    expect(t.tax, 369);
    expect(t.taxableValue, 3600);
    expect(calculateBill(items: const [TaxLine(description: 'A', qty: 1, rate: 10)], discount: 20).error, isNotNull);
  });

  test('negative round off uses JS rounding', () {
    final t = calculateBill(items: const [TaxLine(description: 'A', qty: 1, rate: 100.4)]);
    expect(t.total, 100);
    expect(t.roundOff, -0.4);
  });

  test('HSN summary groups by HSN and rate', () {
    final rows = hsnSummary(const [
      TaxLine(description: 'A', hsn: '5202', qty: 100, rate: 10, gstRate: 5),
      TaxLine(description: 'B', hsn: '5202', qty: 100, rate: 30, gstRate: 5),
      TaxLine(description: 'C', hsn: '5203', qty: 10, rate: 100, gstRate: 12),
    ], freight: 500);
    expect(rows.length, 2);
    expect(rows[0].hsn, '5202');
    expect(rows[0].taxable, 4400);
    expect(rows[0].tax, 220);
    expect(rows[1].taxable, 1100);
    expect(rows[1].tax, 132);
  });

  group('manual tax (tax_manual)', () {
    test('typed CGST 300 + SGST 300 on taxable 10000 gives 10600', () {
      final t = calculateBill(
        items: const [TaxLine(description: 'Cotton', hsn: '5202', qty: 100, rate: 100, gstRate: 5)],
        partyStateCode: '24',
        taxManual: true,
        cgst: 300,
        sgst: 300,
      );
      expect(t.taxableValue, 10000);
      expect(t.taxManual, isTrue);
      expect(t.cgst, 300);
      expect(t.sgst, 300);
      expect(t.igst, 0);
      expect(t.tax, 600);
      expect(t.total, 10600);
      expect(t.roundOff, 0);
      expect(t.effectiveRate, 6);
      // The calculated amounts stay available for the "Auto" reset.
      expect(t.autoCgst, 250);
      expect(t.autoSgst, 250);
    });

    test('auto (taxManual false) ignores typed amounts', () {
      final t = calculateBill(
        items: const [TaxLine(description: 'Cotton', qty: 100, rate: 100, gstRate: 5)],
        partyStateCode: '24',
        cgst: 300,
        sgst: 300,
      );
      expect(t.taxManual, isFalse);
      expect(t.cgst, 250);
      expect(t.total, 10500);
    });

    test('round off is recomputed from typed amounts', () {
      final t = calculateBill(
        items: const [TaxLine(description: 'Cotton', qty: 100, rate: 100)],
        partyStateCode: '24',
        taxManual: true,
        cgst: 250.4,
        sgst: 250.4,
      );
      expect(t.total, 10501);
      expect(t.roundOff, 0.2);
    });

    test('IGST only on an intra-state bill marks it IGST, like the server', () {
      final t = calculateBill(
        items: const [TaxLine(description: 'Cotton', qty: 100, rate: 100, gstRate: 5)],
        partyStateCode: '24',
        taxManual: true,
        igst: 500,
      );
      expect(t.isIgst, isTrue);
      expect(t.total, 10500);
    });

    test('negative amounts are an error', () {
      final t = calculateBill(
        items: const [TaxLine(description: 'Cotton', qty: 1, rate: 100)],
        taxManual: true,
        cgst: -1,
      );
      expect(t.error, isNotNull);
    });
  });

  group('HSN rows tie to stored totals', () {
    const items = [
      TaxLine(description: 'A', hsn: '5202', qty: 100, rate: 10, gstRate: 5),
      TaxLine(description: 'B', hsn: '5203', qty: 100, rate: 30, gstRate: 12),
      TaxLine(description: 'C', hsn: '9404', qty: 7, rate: 13.33, gstRate: 0),
    ];

    test('allocate splits exactly and keeps zero weights at 0', () {
      final a = allocate(100, [1, 1, 1]);
      expect(a.fold<double>(0, (x, y) => x + y), closeTo(100, 1e-9));
      expect(allocate(10, [0, 3, 1]), [0, 7.5, 2.5]);
    });

    test('manual CGST/SGST spread over HSN groups', () {
      final rows = hsnTaxRows(items, isIgst: false, taxManual: true, cgst: 301.37, sgst: 299.99);
      double sum(double Function(HsnTaxRow r) f) => rows.fold<double>(0, (a, r) => a + f(r));
      expect(sum((r) => r.cgst), closeTo(301.37, 1e-9));
      expect(sum((r) => r.sgst), closeTo(299.99, 1e-9));
      expect(sum((r) => r.igst), 0);
      expect(rows.map((r) => r.hsn), ['5202', '5203']); // the 0 % group carries no tax
    });

    test('manual tax on a bill with only 0 % items is spread by taxable value', () {
      final rows = hsnTaxRows(const [
        TaxLine(description: 'A', hsn: '5202', qty: 100, rate: 10),
        TaxLine(description: 'B', hsn: '5203', qty: 100, rate: 30),
      ], isIgst: true, taxManual: true, igst: 200);
      expect(rows.map((r) => r.igst), [50, 150]);
    });

    test('auto rows match the per-HSN calculation', () {
      final rows = hsnTaxRows(items, isIgst: true);
      expect(rows.length, 2);
      expect(rows[0].igst, 50);
      expect(rows[1].igst, 360);
    });
  });
}
