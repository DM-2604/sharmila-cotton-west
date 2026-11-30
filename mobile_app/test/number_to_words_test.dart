import 'package:flutter_test/flutter_test.dart';
import 'package:scw_app/core/number_to_words.dart';

void main() {
  group('numberToWords (Indian system)', () {
    test('lakh example from the bill design', () {
      expect(numberToWords(155555), 'One Lakh Fifty-Five Thousand Five Hundred Fifty-Five');
    });
    test('small numbers', () {
      expect(numberToWords(0), 'Zero');
      expect(numberToWords(7), 'Seven');
      expect(numberToWords(19), 'Nineteen');
      expect(numberToWords(20), 'Twenty');
      expect(numberToWords(99), 'Ninety-Nine');
      expect(numberToWords(100), 'One Hundred');
      expect(numberToWords(101), 'One Hundred One');
    });
    test('thousands, lakhs and crores', () {
      expect(numberToWords(1000), 'One Thousand');
      expect(numberToWords(100000), 'One Lakh');
      expect(numberToWords(148148), 'One Lakh Forty-Eight Thousand One Hundred Forty-Eight');
      expect(numberToWords(100325), 'One Lakh Three Hundred Twenty-Five');
      expect(numberToWords(10000000), 'One Crore');
      expect(numberToWords(123456789), 'Twelve Crore Thirty-Four Lakh Fifty-Six Thousand Seven Hundred Eighty-Nine');
      expect(numberToWords(1000000000), 'One Hundred Crore');
    });
  });

  group('amountInWords', () {
    test('rupees only', () {
      expect(amountInWords(155555), 'Indian Rupees One Lakh Fifty-Five Thousand Five Hundred Fifty-Five Only');
    });
    test('with paise', () {
      expect(amountInWords(1250.5), 'Indian Rupees One Thousand Two Hundred Fifty and Fifty Paise Only');
    });
  });
}
