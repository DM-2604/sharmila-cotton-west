/// Converts numbers to words in the Indian numbering system (thousand, lakh, crore).
///
/// numberToWords(155555) → "One Lakh Fifty-Five Thousand Five Hundred Fifty-Five"
library;

const _ones = [
  '', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten',
  'Eleven', 'Twelve', 'Thirteen', 'Fourteen', 'Fifteen', 'Sixteen', 'Seventeen', 'Eighteen', 'Nineteen',
];
const _tens = ['', '', 'Twenty', 'Thirty', 'Forty', 'Fifty', 'Sixty', 'Seventy', 'Eighty', 'Ninety'];

String _belowHundred(int n) {
  if (n < 20) return _ones[n];
  final t = _tens[n ~/ 10];
  final o = n % 10;
  return o == 0 ? t : '$t-${_ones[o]}';
}

String _belowThousand(int n) {
  final parts = <String>[];
  if (n >= 100) {
    parts.add('${_ones[n ~/ 100]} Hundred');
    n %= 100;
  }
  if (n > 0) parts.add(_belowHundred(n));
  return parts.join(' ');
}

/// Whole number to words. 0 → "Zero".
String numberToWords(int n) {
  if (n == 0) return 'Zero';
  if (n < 0) return 'Minus ${numberToWords(-n)}';
  final parts = <String>[];
  final crore = n ~/ 10000000;
  n %= 10000000;
  final lakh = n ~/ 100000;
  n %= 100000;
  final thousand = n ~/ 1000;
  n %= 1000;
  if (crore > 0) parts.add('${numberToWords(crore)} Crore');
  if (lakh > 0) parts.add('${_belowHundred(lakh)} Lakh');
  if (thousand > 0) parts.add('${_belowHundred(thousand)} Thousand');
  if (n > 0) parts.add(_belowThousand(n));
  return parts.join(' ');
}

/// Classic tax-invoice wording: 4642.48 → "Four Thousand Six Hundred Forty Two And Forty Eight Paisa Only".
String amountInWordsPlain(num amount) {
  final paiseTotal = (amount.abs() * 100).round();
  final rupees = paiseTotal ~/ 100;
  final paise = paiseTotal % 100;
  return '${numberToWords(rupees)}${paise > 0 ? ' And ${_belowHundred(paise)} Paisa' : ''} Only';
}

/// Amount in words for invoices: "Indian Rupees One Lakh ... Only" (with paise when present).
String amountInWords(num amount) {
  final paiseTotal = (amount.abs() * 100).round();
  final rupees = paiseTotal ~/ 100;
  final paise = paiseTotal % 100;
  final b = StringBuffer('Indian Rupees ${numberToWords(rupees)}');
  if (paise > 0) b.write(' and ${_belowHundred(paise)} Paise');
  b.write(' Only');
  return b.toString();
}
