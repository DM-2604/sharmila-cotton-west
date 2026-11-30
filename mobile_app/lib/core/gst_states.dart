/// GST state codes (first two digits of a GSTIN).
const gstStates = <String, String>{
  '01': 'Jammu and Kashmir',
  '02': 'Himachal Pradesh',
  '03': 'Punjab',
  '04': 'Chandigarh',
  '05': 'Uttarakhand',
  '06': 'Haryana',
  '07': 'Delhi',
  '08': 'Rajasthan',
  '09': 'Uttar Pradesh',
  '10': 'Bihar',
  '11': 'Sikkim',
  '12': 'Arunachal Pradesh',
  '13': 'Nagaland',
  '14': 'Manipur',
  '15': 'Mizoram',
  '16': 'Tripura',
  '17': 'Meghalaya',
  '18': 'Assam',
  '19': 'West Bengal',
  '20': 'Jharkhand',
  '21': 'Odisha',
  '22': 'Chhattisgarh',
  '23': 'Madhya Pradesh',
  '24': 'Gujarat',
  '26': 'Dadra and Nagar Haveli and Daman and Diu',
  '27': 'Maharashtra',
  '29': 'Karnataka',
  '30': 'Goa',
  '31': 'Lakshadweep',
  '32': 'Kerala',
  '33': 'Tamil Nadu',
  '34': 'Puducherry',
  '35': 'Andaman and Nicobar Islands',
  '36': 'Telangana',
  '37': 'Andhra Pradesh',
  '38': 'Ladakh',
  '97': 'Other Territory',
};

String stateName(String? code) => gstStates[(code ?? '').padLeft(2, '0')] ?? '';

/// "Maharashtra (27)" or just the code when unknown.
String stateLabel(String? code, [String? name]) {
  final c = (code ?? '').trim();
  if (c.isEmpty) return (name ?? '').trim();
  final n = (name != null && name.trim().isNotEmpty) ? name.trim() : stateName(c);
  return n.isEmpty ? c : '$n ($c)';
}

/// Valid GSTIN shape (same check the server uses for the company GSTIN).
final gstinPattern = RegExp(r'^\d{2}[A-Z]{5}\d{4}[A-Z][1-9A-Z]Z[0-9A-Z]$');

const transportModes = <String, String>{'1': 'Road', '2': 'Rail', '3': 'Air', '4': 'Ship'};

const productUnits = ['KGS', 'QTL', 'BAGS', 'BALES', 'NOS'];
