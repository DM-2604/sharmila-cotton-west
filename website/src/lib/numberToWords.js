// Amount in words, Indian numbering system (thousand, lakh, crore).
const ONES = ['', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten', 'Eleven', 'Twelve',
  'Thirteen', 'Fourteen', 'Fifteen', 'Sixteen', 'Seventeen', 'Eighteen', 'Nineteen'];
const TENS = ['', '', 'Twenty', 'Thirty', 'Forty', 'Fifty', 'Sixty', 'Seventy', 'Eighty', 'Ninety'];

function twoDigits(n) {
  if (n < 20) return ONES[n];
  return TENS[Math.floor(n / 10)] + (n % 10 ? '-' + ONES[n % 10] : '');
}
function threeDigits(n) {
  const h = Math.floor(n / 100), r = n % 100;
  return [h ? ONES[h] + ' Hundred' : '', r ? twoDigits(r) : ''].filter(Boolean).join(' ');
}

/** Integer -> words, e.g. 155555 -> "One Lakh Fifty-Five Thousand Five Hundred Fifty-Five" */
export function intToWords(num) {
  let n = Math.floor(Math.abs(Number(num) || 0));
  if (n === 0) return 'Zero';
  const parts = [];
  const crore = Math.floor(n / 1e7); n %= 1e7;
  const lakh = Math.floor(n / 1e5); n %= 1e5;
  const thousand = Math.floor(n / 1e3); n %= 1e3;
  if (crore) parts.push(intToWords(crore) + ' Crore'); // supports > 99 crore recursively
  if (lakh) parts.push(twoDigits(lakh) + ' Lakh');
  if (thousand) parts.push(twoDigits(thousand) + ' Thousand');
  if (n) parts.push(threeDigits(n));
  return parts.join(' ');
}

/** 4642.48 -> "Four Thousand Six Hundred Forty-Two And Forty-Eight Paisa Only" (classic tax-invoice wording) */
export function amountInWords(amount) {
  const v = Math.round(Math.abs(Number(amount) || 0) * 100);
  const rupees = Math.floor(v / 100), paise = v % 100;
  return intToWords(rupees) + (paise ? ' And ' + twoDigits(paise) + ' Paisa' : '') + ' Only';
}

/** 155555 -> "Indian Rupees One Lakh Fifty-Five Thousand Five Hundred Fifty-Five Only" */
export function rupeesInWords(amount) {
  const v = Math.round(Math.abs(Number(amount) || 0) * 100);
  const rupees = Math.floor(v / 100), paise = v % 100;
  let s = 'Indian Rupees ' + intToWords(rupees);
  if (paise) s += ' and ' + twoDigits(paise) + ' Paise';
  return s + ' Only';
}
