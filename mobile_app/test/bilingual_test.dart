import 'package:flutter_test/flutter_test.dart';
import 'package:scw_app/core/bilingual.dart';
import 'package:scw_app/models/models.dart';

void main() {
  group('single-line bilingual label', () {
    test('Gujarati first, then English', () {
      expect(bilingualLabel('રમેશભાઈ પટેલ', 'Rameshbhai Patel'), 'રમેશભાઈ પટેલ · Rameshbhai Patel');
    });
    test('falls back to the name that exists', () {
      expect(bilingualLabel('', 'Rameshbhai Patel'), 'Rameshbhai Patel');
      expect(bilingualLabel('રમેશભાઈ પટેલ', null), 'રમેશભાઈ પટેલ');
    });
    test('collapses spaces and does not repeat identical names', () {
      expect(bilingualLabel('  રમેશભાઈ   પટેલ ', ' Rameshbhai\n Patel '), 'રમેશભાઈ પટેલ · Rameshbhai Patel');
      expect(bilingualLabel('ABC Traders', 'abc traders'), 'ABC Traders');
    });
    test('models expose the label', () {
      final p = Party.fromJson({'id': 2, 'name': 'Rameshbhai Patel', 'name_gu': 'રમેશભાઈ પટેલ', 'city': 'Himatnagar'});
      expect(p.label, 'રમેશભાઈ પટેલ · Rameshbhai Patel');
      expect(p.label.contains('\n'), isFalse);
    });
  });

  group('bilingual search filter', () {
    const fields = ['Rameshbhai Patel', 'રમેશભાઈ પટેલ', 'Himatnagar'];
    test('matches English, case-insensitive', () {
      expect(matchesQuery('ramesh', fields), isTrue);
      expect(matchesQuery('PATEL', fields), isTrue);
    });
    test('matches Gujarati', () {
      expect(matchesQuery('રમેશ', fields), isTrue);
      expect(matchesQuery('પટેલ', fields), isTrue);
    });
    test('whitespace-normalised and multi-word', () {
      expect(matchesQuery('  rameshbhai    patel ', fields), isTrue);
      expect(matchesQuery('રમેશભાઈ   પટેલ', fields), isTrue);
      expect(matchesQuery('patel himat', fields), isTrue);
    });
    test('rejects non-matches; empty query matches all', () {
      expect(matchesQuery('suresh', fields), isFalse);
      expect(matchesQuery('', fields), isTrue);
    });
  });

  test('clean trims and collapses spaces', () {
    expect(clean('  Demo   Spinners  Pvt.  Ltd. '), 'Demo Spinners Pvt. Ltd.');
    expect(cleanMultiline(' Plot 1 ,  Textile Park \n\n  Bhiwandi '), 'Plot 1 , Textile Park\nBhiwandi');
  });

  test('billText follows bill_language', () {
    expect(billText(BillLanguage.both, 'કપાસ', 'Cotton'), (primary: 'કપાસ', secondary: 'Cotton'));
    expect(billText(BillLanguage.gu, 'કપાસ', 'Cotton'), (primary: 'કપાસ', secondary: null));
    expect(billText(BillLanguage.en, 'કપાસ', 'Cotton'), (primary: 'Cotton', secondary: null));
    expect(billText(BillLanguage.both, '', 'Cotton'), (primary: 'Cotton', secondary: null));
    expect(billLanguageOf(null), BillLanguage.both);
  });
}
