/// App language: follows the phone's language by default, or English / Gujarati chosen in Settings.
///
/// Usage: `Text('Bills'.tr)` or `'Bill {no} saved'.trf({'no': bill.billNo})`.
/// The English text is the key; a missing Gujarati entry simply shows the English text.
library;

import 'package:flutter/widgets.dart';
import 'package:shared_preferences/shared_preferences.dart';

enum AppLanguage { system, en, gu }

class AppLang extends ChangeNotifier with WidgetsBindingObserver {
  AppLang._();
  static final AppLang instance = AppLang._();
  static const _kPref = 'app_language';

  SharedPreferences? _prefs;
  AppLanguage _choice = AppLanguage.system;
  bool _observing = false;

  AppLanguage get choice => _choice;

  /// Effective language code shown on screen: 'gu' or 'en'.
  String get code => switch (_choice) {
        AppLanguage.gu => 'gu',
        AppLanguage.en => 'en',
        AppLanguage.system => _phoneIsGujarati ? 'gu' : 'en',
      };
  bool get isGujarati => code == 'gu';
  Locale get locale => Locale(code, 'IN');

  bool get _phoneIsGujarati {
    final locales = WidgetsBinding.instance.platformDispatcher.locales;
    return locales.isNotEmpty && locales.first.languageCode == 'gu';
  }

  void load(SharedPreferences prefs) {
    _prefs = prefs;
    _choice = AppLanguage.values.asNameMap()[prefs.getString(_kPref)] ?? AppLanguage.system;
    if (!_observing) {
      WidgetsBinding.instance.addObserver(this);
      _observing = true;
    }
  }

  Future<void> set(AppLanguage choice) async {
    if (choice == _choice) return;
    _choice = choice;
    if (choice == AppLanguage.system) {
      await _prefs?.remove(_kPref);
    } else {
      await _prefs?.setString(_kPref, choice.name);
    }
    notifyListeners();
  }

  /// The phone's language changed while the app was open.
  @override
  void didChangeLocales(List<Locale>? locales) {
    if (_choice == AppLanguage.system) notifyListeners();
  }

  String translate(String en) => isGujarati ? (_gu[en] ?? en) : en;
}

extension Tr on String {
  /// This text in the app language.
  String get tr => AppLang.instance.translate(this);

  /// Translates, then fills `{name}` placeholders.
  String trf(Map<String, Object?> args) {
    var s = tr;
    args.forEach((k, v) => s = s.replaceAll('{$k}', '${v ?? ''}'));
    return s;
  }
}

/// Rebuilds every widget below [context] so `.tr` texts pick up a new language
/// without losing screen state or the navigation stack.
void rebuildAll(BuildContext context) {
  void mark(Element e) {
    e.markNeedsBuild();
    e.visitChildren(mark);
  }

  (context as Element).visitChildren(mark);
}

// Business terms that people use in English anyway (GST, GSTIN, HSN, PIN, PDF, JSON, CSV, EWB) stay in English.
const Map<String, String> _gu = {
  // general
  'Cancel': 'રદ કરો',
  'Confirm': 'ખાતરી કરો',
  'OK': 'બરાબર',
  'Save': 'સાચવો',
  'Delete': 'કાઢી નાખો',
  'Back': 'પાછા',
  'Change': 'બદલો',
  'Clear': 'સાફ કરો',
  'Try again': 'ફરી પ્રયાસ કરો',
  'Could not load': 'લોડ થઈ શક્યું નહીં',
  'Required': 'જરૂરી',
  'None': 'કોઈ નહીં',
  'Any': 'કોઈપણ',
  'Nothing found': 'કંઈ મળ્યું નહીં',
  'No records yet.': 'હજી કોઈ રેકોર્ડ નથી.',
  'No match for "{q}".': '"{q}" માટે કંઈ મળ્યું નહીં.',
  'No match': 'કંઈ મળ્યું નહીં',
  'Nothing changed': 'કંઈ બદલાયું નથી',
  'Filters': 'ફિલ્ટર',
  'Website': 'વેબસાઇટ',
  'App': 'ઍપ',
  'Total': 'કુલ',
  'Date': 'તારીખ',
  'Status': 'સ્થિતિ',
  'Notes': 'નોંધ',
  'Notes (optional)': 'નોંધ (વૈકલ્પિક)',
  'Send': 'મોકલો',
  'Print': 'પ્રિન્ટ',
  'Mode': 'પ્રકાર',
  'Road': 'રોડ',
  'Distance': 'અંતર',
  '{n} km': '{n} કિ.મી.',
  'Himatnagar · Gujarat': 'હિંમતનગર · ગુજરાત',
  'SHARMILA COTTON WEST': 'શર્મિલા કોટન વેસ્ટ',
  'PURE COTTON · HONEST TRADE': 'શુદ્ધ કપાસ · પ્રામાણિક વેપાર',

  // network errors
  'The server took too long to respond. Check your connection and try again.':
      'સર્વરે જવાબ આપવામાં બહુ સમય લીધો. ઇન્ટરનેટ તપાસો અને ફરી પ્રયાસ કરો.',
  'Network error: {e}': 'નેટવર્ક ભૂલ: {e}',
  'Unexpected response from server': 'સર્વર તરફથી અણધાર્યો જવાબ',
  'Request failed ({code})': 'વિનંતી નિષ્ફળ ({code})',
  'Cannot reach the server. Check your internet connection.': 'સર્વર સુધી પહોંચી શકાતું નથી. ઇન્ટરનેટ કનેક્શન તપાસો.',

  // navigation
  'Home': 'હોમ',
  'Bills': 'બિલ',
  'Products': 'ઉત્પાદનો',
  'Gallery': 'ગેલેરી',
  'Settings': 'સેટિંગ્સ',
  'Customers': 'ગ્રાહકો',

  // login
  'Staff login': 'સ્ટાફ લૉગિન',
  'Billing, e-way bills, products and gallery': 'બિલિંગ, ઇ-વે બિલ, ઉત્પાદનો અને ગેલેરી',
  'Username': 'યુઝરનેમ',
  'Enter your username': 'તમારું યુઝરનેમ લખો',
  'Password': 'પાસવર્ડ',
  'Enter your password': 'તમારો પાસવર્ડ લખો',
  'Log in': 'લૉગિન કરો',

  // dashboard
  'Good morning': 'સુપ્રભાત',
  'Good afternoon': 'શુભ બપોર',
  'Good evening': 'શુભ સાંજ',
  '{greeting}, {name}': '{greeting}, {name}',
  'New Bill': 'નવું બિલ',
  '{n} drafts not sent': '{n} ડ્રાફ્ટ મોકલવાના બાકી',
  '1 draft not sent': '1 ડ્રાફ્ટ મોકલવાનો બાકી',
  'Today': 'આજે',
  '{n} bills today': 'આજે {n} બિલ',
  'This month': 'આ મહિને',
  '{n} bills': '{n} બિલ',
  '1 bill': '1 બિલ',
  'vs last': 'ગયા મહિના સામે',
  'Unpaid': 'બાકી',
  'E-way pending': 'ઇ-વે બાકી',
  "Today's sales": 'આજનું વેચાણ',
  'outstanding': 'બાકી રકમ',
  'Monthly sales': 'માસિક વેચાણ',
  'all time · {n} bills': 'કુલ · {n} બિલ',
  'Top customers': 'મુખ્ય ગ્રાહકો',
  'No sales yet': 'હજી કોઈ વેચાણ નથી',

  // bills list
  'Export CSV': 'CSV નિકાસ',
  'Export CSV (one row per bill)': 'CSV નિકાસ (દરેક બિલની એક લાઇન)',
  'Export CSV with items': 'વસ્તુઓ સાથે CSV નિકાસ',
  'SCW bills export': 'SCW બિલ નિકાસ',
  'Bill no, customer / ગ્રાહક, vehicle, EWB': 'બિલ નં., ગ્રાહક, વાહન, EWB',
  'Taxable': 'કરપાત્ર',
  'Tax': 'ટૅક્સ',
  'Drafts (not yet sent)': 'ડ્રાફ્ટ (હજી મોકલ્યા નથી)',
  'On the website': 'વેબસાઇટ પર',
  'No bills found': 'કોઈ બિલ મળ્યું નહીં',
  'Try a different search or clear the filters.': 'બીજી શોધ કરો અથવા ફિલ્ટર સાફ કરો.',
  '· end of list ·': '· યાદી પૂરી ·',
  '(no customer)': '(ગ્રાહક નથી)',
  '{n} items': '{n} વસ્તુ',
  '1 item': '1 વસ્તુ',
  'Manual tax': 'હાથે ટૅક્સ',
  'Already on the website: {no}': 'પહેલેથી વેબસાઇટ પર છે: {no}',
  'Sent to website: {no}': 'વેબસાઇટ પર મોકલ્યું: {no}',

  // bill filter
  'Filter bills': 'બિલ ફિલ્ટર કરો',
  'Clear all': 'બધું સાફ કરો',
  'This FY': 'આ નાણાકીય વર્ષ',
  'Any date': 'કોઈપણ તારીખ',
  'Customer': 'ગ્રાહક',
  'All customers': 'બધા ગ્રાહકો',
  'Final': 'ફાઇનલ',
  'Draft': 'ડ્રાફ્ટ',
  'Cancelled': 'રદ',
  'Payment': 'ચુકવણી',
  'Part paid': 'અંશતઃ ચૂકવેલ',
  'Paid': 'ચૂકવેલ',
  'E-way bill': 'ઇ-વે બિલ',
  'Generated': 'બનાવેલ',
  'Not generated': 'બનાવેલ નથી',
  'Made on': 'ક્યાં બનાવ્યું',
  'Bill total (₹)': 'બિલની કુલ રકમ (₹)',
  'Min': 'ઓછામાં ઓછું',
  'Max': 'વધુમાં વધુ',
  'Sort': 'ક્રમ',
  'Newest first': 'નવા પહેલા',
  'Oldest first': 'જૂના પહેલા',
  'Highest total': 'સૌથી વધુ રકમ',
  'Lowest total': 'સૌથી ઓછી રકમ',
  'Apply filters': 'ફિલ્ટર લાગુ કરો',

  // bill detail
  'Bill': 'બિલ',
  'Cancel bill?': 'બિલ રદ કરવું છે?',
  'Bill {no} will be marked as cancelled. This cannot be undone from the app.':
      'બિલ {no} રદ તરીકે નોંધાશે. ઍપમાંથી આ પાછું ફેરવી શકાશે નહીં.',
  'This bill has e-way bill {no}. Cancel it on ewaybillgst.gov.in as well (within 24 hours of generation).':
      'આ બિલનું ઇ-વે બિલ {no} છે. તેને ewaybillgst.gov.in પર પણ રદ કરો (બનાવ્યાના 24 કલાકમાં).',
  'Cancel bill': 'બિલ રદ કરો',
  'Bill cancelled': 'બિલ રદ થયું',
  'Delete draft bill?': 'ડ્રાફ્ટ બિલ કાઢી નાખવું છે?',
  'This removes the draft bill from the website.': 'આનાથી ડ્રાફ્ટ બિલ વેબસાઇટ પરથી નીકળી જશે.',
  'Bill deleted': 'બિલ કાઢી નાખ્યું',
  'Payment updated': 'ચુકવણી અપડેટ થઈ',
  'E-way bill generated': 'ઇ-વે બિલ બની ગયું',
  'E-way bill JSON ready': 'ઇ-વે બિલ JSON તૈયાર',
  'Share or save the JSON file (Files, Drive, WhatsApp to yourself…).':
      'JSON ફાઇલ શેર કરો અથવા સાચવો (Files, Drive, પોતાને WhatsApp…).',
  'Open ewaybillgst.gov.in → e-Waybill → Generate Bulk, and upload the file.':
      'ewaybillgst.gov.in ખોલો → e-Waybill → Generate Bulk, અને ફાઇલ અપલોડ કરો.',
  'Enter the 12-digit EWB number the portal gives you below.': 'પોર્ટલ જે 12 અંકનો EWB નંબર આપે તે નીચે લખો.',
  'Share / save JSON': 'JSON શેર / સાચવો',
  'Enter EWB no.': 'EWB નં. લખો',
  'E-way bill number': 'ઇ-વે બિલ નંબર',
  '12-digit EWB no.': '12 અંકનો EWB નં.',
  'Must be exactly 12 digits': 'બરાબર 12 અંક હોવા જોઈએ',
  'Valid up to (optional)': 'માન્યતા સુધી (વૈકલ્પિક)',
  'Valid up to {date}': '{date} સુધી માન્ય',
  'E-way bill number saved': 'ઇ-વે બિલ નંબર સચવાયો',
  'Fix these before the e-way bill': 'ઇ-વે બિલ પહેલાં આ સુધારો',
  'Edit bill': 'બિલ બદલો',
  'Share PDF': 'PDF શેર કરો',
  'Delete draft': 'ડ્રાફ્ટ કાઢી નાખો',
  'Download e-way JSON again': 'ઇ-વે JSON ફરી ડાઉનલોડ કરો',
  'Enter EWB number': 'EWB નંબર લખો',
  'Print bill': 'બિલ પ્રિન્ટ કરો',
  'Create E-Way Bill': 'ઇ-વે બિલ બનાવો',
  'TAX INVOICE': 'ટૅક્સ ઇન્વૉઇસ',
  'INVOICE': 'ઇન્વૉઇસ',
  'Made in app': 'ઍપમાં બનાવેલ',
  'EWB no.': 'EWB નં.',
  'Valid up to': 'માન્યતા સુધી',
  'JSON exported — waiting for the EWB number from the portal.': 'JSON નિકાસ થયું — પોર્ટલ પરથી EWB નંબરની રાહ.',
  'JSON again': 'JSON ફરી',
  'GSTIN: {v}': 'GSTIN: {v}',
  'Ph: {v}': 'ફોન: {v}',
  'SHIP TO': 'માલ મોકલવાનું સરનામું',
  'Items': 'વસ્તુઓ',
  'Totals': 'સરવાળો',
  'Manual GST': 'હાથે GST',
  'Sub total': 'પેટા સરવાળો',
  'Discount': 'વળતર',
  'Freight': 'ભાડું',
  'Taxable value': 'કરપાત્ર રકમ',
  'Net value': 'ચોખ્ખી રકમ',
  'Effective GST': 'અસરકારક GST',
  'Round off': 'રાઉન્ડ ઓફ',
  'Grand total': 'કુલ રકમ',
  'Transport': 'વાહનવ્યવહાર',
  'Vehicle no.': 'વાહન નં.',
  'Transporter': 'ટ્રાન્સપોર્ટર',
  'Transporter ID': 'ટ્રાન્સપોર્ટર ID',
  'LR no.': 'LR નં.',
  'Place of supply': 'પુરવઠાનું સ્થળ',

  // bill form
  'Select the customer': 'ગ્રાહક પસંદ કરો',
  'Add at least one item with a product and quantity': 'ઉત્પાદન અને જથ્થા સાથે ઓછામાં ઓછી એક વસ્તુ ઉમેરો',
  'Enter the quantity for every item': 'દરેક વસ્તુનો જથ્થો લખો',
  'Saved on this phone as a draft': 'આ ફોનમાં ડ્રાફ્ટ તરીકે સચવાયું',
  'The bill is kept as a draft — send it again later.': 'બિલ ડ્રાફ્ટ તરીકે રાખ્યું છે — પછી ફરી મોકલો.',
  'Bill updated': 'બિલ અપડેટ થયું',
  'Unsaved changes': 'ન સાચવેલા ફેરફાર',
  'Save your changes to {no} before leaving?': 'જતાં પહેલાં {no} ના ફેરફાર સાચવવા છે?',
  'Keep this bill as a draft on the phone, or discard it?': 'આ બિલ ફોનમાં ડ્રાફ્ટ તરીકે રાખવું છે કે કાઢી નાખવું છે?',
  'Update bill': 'બિલ અપડેટ કરો',
  'Save draft': 'ડ્રાફ્ટ સાચવો',
  'Discard': 'કાઢી નાખો',
  'Stay': 'અહીં રહો',
  'Edit {no}': '{no} બદલો',
  'Draft bill': 'ડ્રાફ્ટ બિલ',
  'New bill': 'નવું બિલ',
  'Delete draft?': 'ડ્રાફ્ટ કાઢી નાખવો છે?',
  'This draft is only on this phone and will be removed.': 'આ ડ્રાફ્ટ ફક્ત આ ફોનમાં છે અને નીકળી જશે.',
  'Bill date': 'બિલ તારીખ',
  'Add item': 'વસ્તુ ઉમેરો',
  'Charges': 'ખર્ચ',
  'Discount (₹)': 'વળતર (₹)',
  'Freight (₹)': 'ભાડું (₹)',
  'Mark as draft on the website': 'વેબસાઇટ પર ડ્રાફ્ટ તરીકે રાખો',
  'Draft bills cannot get an e-way bill': 'ડ્રાફ્ટ બિલનું ઇ-વે બિલ બની શકતું નથી',
  'Send to Website': 'વેબસાઇટ પર મોકલો',
  'Select customer / ગ્રાહક પસંદ કરો': 'ગ્રાહક પસંદ કરો',
  'GSTIN {v}': 'GSTIN {v}',
  'PIN {v}': 'PIN {v}',
  'Select product / ઉત્પાદન': 'ઉત્પાદન પસંદ કરો',
  'Phone (website)': 'ફોન (વેબસાઇટ)',
  'Phone numbers on bills': 'બિલ પર ફોન નંબર',
  'Comma separated. Blank = the phone above.': 'અલ્પવિરામથી અલગ કરો. ખાલી = ઉપરનો ફોન.',
  'Next invoice number starts from': 'આગલો બિલ નંબર અહીંથી શરૂ',
  'e.g. 98 → SCW/2026-27/0098': 'દા.ત. 98 → SCW/2026-27/0098',
  'Line above "TAX INVOICE"': '"TAX INVOICE" ઉપરની લાઇન',
  'Signed by': 'સહી કરનાર',
  'Login ID & password': 'લોગિન ID અને પાસવર્ડ',
  'Login ID (email)': 'લોગિન ID (ઈમેલ)',
  'Leave blank to keep the current password': 'હાલનો પાસવર્ડ રાખવા ખાલી રાખો',
  'Login details saved': 'લોગિન વિગતો સાચવી',
  'Show password': 'પાસવર્ડ બતાવો',
  'Hide password': 'પાસવર્ડ છુપાવો',
  'E-way bill connection': 'ઈ-વે બિલ જોડાણ',
  'JSON upload, sandbox or production': 'JSON અપલોડ, સેન્ડબોક્સ અથવા પ્રોડક્શન',
  'Off – JSON upload': 'બંધ – JSON અપલોડ',
  'Sandbox – testing': 'સેન્ડબોક્સ – ટેસ્ટિંગ',
  'Production – live': 'પ્રોડક્શન – લાઇવ',
  'Sandbox (testing)': 'સેન્ડબોક્સ (ટેસ્ટિંગ)',
  'Production (live)': 'પ્રોડક્શન (લાઇવ)',
  'In use': 'ઉપયોગમાં',
  'Save connection': 'જોડાણ સાચવો',
  'E-way bill connection saved': 'ઈ-વે બિલ જોડાણ સાચવ્યું',
  'Test sandbox connection': 'સેન્ડબોક્સ જોડાણ તપાસો',
  'Test production connection': 'પ્રોડક્શન જોડાણ તપાસો',
  'Saved ✓ – type to replace': 'સાચવેલ ✓ – બદલવા માટે લખો',
  'Not saved yet': 'હજી સાચવેલ નથી',
  'Will be removed when you save': 'સાચવશો ત્યારે દૂર થશે',
  'Remove': 'દૂર કરો',
  'Switch': 'બદલો',
  'Switch to production?': 'પ્રોડક્શન પર બદલવું છે?',
  'Not eligible for an e-way bill yet': 'હજી ઈ-વે બિલ માટે યોગ્ય નથી',
  '{n} thing(s) to fix:': '{n} બાબત સુધારવાની છે:',
  'Also note:': 'આ પણ ધ્યાનમાં લો:',
  'Please check:': 'કૃપા કરીને તપાસો:',
  'Continue': 'આગળ વધો',
  'Create a LIVE e-way bill?': 'લાઇવ ઈ-વે બિલ બનાવવું છે?',
  'Create a TEST e-way bill?': 'ટેસ્ટ ઈ-વે બિલ બનાવવું છે?',
  'Create the e-way bill JSON?': 'ઈ-વે બિલ JSON બનાવવી છે?',
  'Test e-way bill created (sandbox)': 'ટેસ્ટ ઈ-વે બિલ બન્યું (સેન્ડબોક્સ)',
  'Delivery': 'ડિલિવરી',
  'Other': 'અન્ય',
  'Checking e-way bill…': 'ઈ-વે બિલ તપાસી રહ્યા છીએ…',
  'Not eligible for e-way bill': 'ઈ-વે બિલ માટે યોગ્ય નથી',
  'E-way bill details': 'ઈ-વે બિલ વિગતો',
  'Eligible. Please check the details': 'યોગ્ય છે. કૃપા કરીને વિગતો તપાસો',
  'Bill amount is below {amt}: no e-way bill needed.': 'બિલની રકમ {amt} થી ઓછી છે: ઈ-વે બિલની જરૂર નથી.',
  'Document': 'દસ્તાવેજ',
  'From': 'થી',
  'To': 'પ્રતિ',
  'Type': 'પ્રકાર',
  'No. / date': 'નંબર / તારીખ',
  'Place': 'સ્થળ',
  'Ship to': 'માલ મોકલવાનું સ્થળ',
  'Doc no. / date': 'દસ્તાવેજ નં. / તારીખ',
  'Part B': 'ભાગ B',
  'Included': 'સામેલ',
  'Not yet (Part A only)': 'હજી નહીં (ફક્ત ભાગ A)',
  'Auto (from PIN codes)': 'આપોઆપ (પિન કોડ પરથી)',
  'URP (unregistered)': 'URP (નોંધણી વગર)',
  'Values': 'રકમ',
  'Invoice total': 'બિલ કુલ',
  'E-way bill needed from (₹)': 'ઈ-વે બિલ આ રકમથી જરૂરી (₹)',
  'Empty = ₹50,000': 'ખાલી = ₹50,000',
  'I have checked these details': 'મેં આ વિગતો તપાસી લીધી છે',
  'I have checked these details (a real e-way bill will be created)': 'મેં આ વિગતો તપાસી લીધી છે (સાચું ઈ-વે બિલ બનશે)',
  'Check the e-way bill details and tick “I have checked these details” first.': 'પહેલા ઈ-વે બિલ વિગતો તપાસો અને “મેં આ વિગતો તપાસી લીધી છે” પર ટિક કરો.',
  'Your e-way bill API login': 'તમારું ઈ-વે બિલ API લૉગિન',
  'E-way API username': 'ઈ-વે API યુઝરનેમ',
  'E-way API password': 'ઈ-વે API પાસવર્ડ',
  'Add your GSTIN in Company profile, or type it here.': 'કંપની પ્રોફાઇલમાં GSTIN ઉમેરો, અથવા અહીં લખો.',
  'Empty = {g} from Company profile.': 'ખાલી = કંપની પ્રોફાઇલનો {g}.',
  'Where do I get the username and password?': 'યુઝરનેમ અને પાસવર્ડ ક્યાંથી મળે?',
  'Open ewaybillgst.gov.in and log in with your normal e-way bill login.': 'ewaybillgst.gov.in ખોલો અને તમારા સામાન્ય ઈ-વે બિલ લૉગિનથી લૉગિન કરો.',
  'Open the e-way bill sandbox site (your provider gives the test site and test GSTIN) and log in.': 'ઈ-વે બિલ સેન્ડબોક્સ સાઇટ ખોલો (ટેસ્ટ સાઇટ અને ટેસ્ટ GSTIN તમારો પ્રોવાઇડર આપે છે) અને લૉગિન કરો.',
  'Go to Registration → For GSP and verify with the OTP sent to your registered mobile.': 'Registration → For GSP પર જાઓ અને નોંધાયેલા મોબાઇલ પર આવેલા OTP થી ખાતરી કરો.',
  'Choose Add / New, select your provider (GSP) from the list, and create a username and password for it.': 'Add / New પસંદ કરો, યાદીમાંથી તમારો પ્રોવાઇડર (GSP) પસંદ કરો અને તેના માટે યુઝરનેમ અને પાસવર્ડ બનાવો.',
  'Enter that username and password here. It is a separate login only for the API, not your normal portal password.': 'એ યુઝરનેમ અને પાસવર્ડ અહીં લખો. આ ફક્ત API માટેનું અલગ લૉગિન છે, તમારો સામાન્ય પોર્ટલ પાસવર્ડ નહીં.',
  'Provider details': 'પ્રોવાઇડર વિગતો',
  '{n} missing': '{n} બાકી',
  'Complete': 'પૂર્ણ',
  'Set once by Caret IT or whoever holds the e-way bill provider (GSP) account, e.g. Masters India. Staff do not need them.': 'Caret IT અથવા ઈ-વે બિલ પ્રોવાઇડર (GSP) ખાતું ધરાવનાર એકવાર ભરે છે, દા.ત. Masters India. સ્ટાફને તેની જરૂર નથી.',
  'No login needed. “Create e-way bill” gives a JSON file to upload on ewaybillgst.gov.in yourself.': 'લૉગિનની જરૂર નથી. “ઈ-વે બિલ બનાવો” JSON ફાઇલ આપે છે, જે તમે ewaybillgst.gov.in પર અપલોડ કરો.',
  'Check connection': 'જોડાણ તપાસો',
  'Remove item': 'વસ્તુ કાઢો',
  'Type or select product': 'ઉત્પાદન લખો અથવા પસંદ કરો',
  'Qty ({unit})': 'જથ્થો ({unit})',
  'Rate ₹': 'ભાવ ₹',
  'Amount': 'રકમ',
  'Transport & e-way details': 'વાહન અને ઇ-વે વિગતો',
  'Vehicle, transporter, LR, ship-to': 'વાહન, ટ્રાન્સપોર્ટર, LR, મોકલવાનું સરનામું',
  'Transporter name': 'ટ્રાન્સપોર્ટરનું નામ',
  'Transporter ID (GSTIN)': 'ટ્રાન્સપોર્ટર ID (GSTIN)',
  'Distance (km)': 'અંતર (કિ.મી.)',
  '0 = auto by PIN': '0 = PIN પરથી આપોઆપ',
  'LR date': 'LR તારીખ',
  'Ship to (leave empty if same as customer)': 'માલ મોકલવાનું સરનામું (ગ્રાહક જેવું જ હોય તો ખાલી રાખો)',
  'Ship-to address': 'મોકલવાનું સરનામું',
  'Ship-to PIN': 'મોકલવાનો PIN',
  'Ship-to state': 'મોકલવાનું રાજ્ય',
  'Same as customer': 'ગ્રાહક જેવું જ',
  'GST amounts': 'GST રકમ',
  'Manual': 'હાથે',
  'Auto': 'આપોઆપ',
  'Effective GST {rate}%': 'અસરકારક GST {rate}%',
  'GST typed by hand — the website keeps these amounts and recalculates the total.':
      'GST હાથે લખ્યો — વેબસાઇટ આ રકમ રાખે છે અને કુલ રકમ ફરી ગણે છે.',
  'Preview — the website calculates the final amounts.': 'પૂર્વાવલોકન — અંતિમ રકમ વેબસાઇટ ગણે છે.',
  'Place of supply: {state} · {kind}': 'પુરવઠાનું સ્થળ: {state} · {kind}',

  // gallery
  'Product photos': 'ઉત્પાદનના ફોટા',
  'Memories': 'યાદો',
  'Add photo': 'ફોટો ઉમેરો',
  'No product photos': 'ઉત્પાદનના ફોટા નથી',
  'No memories yet': 'હજી કોઈ યાદો નથી',
  'Photos added here appear on the website gallery.': 'અહીં ઉમેરેલા ફોટા વેબસાઇટની ગેલેરીમાં દેખાશે.',
  '(untitled)': '(શીર્ષક નથી)',
  'Photo saved': 'ફોટો સચવાયો',
  'Delete photo?': 'ફોટો કાઢી નાખવો છે?',
  'It will be removed from the website gallery.': 'તે વેબસાઇટની ગેલેરીમાંથી નીકળી જશે.',
  'Photo deleted': 'ફોટો કાઢી નાખ્યો',
  'Edit photo': 'ફોટો બદલો',
  'Replace': 'બદલો',
  'Product photo': 'ઉત્પાદનનો ફોટો',
  'Memory': 'યાદ',
  'Title': 'શીર્ષક',
  'Caption': 'વર્ણન',
  'Album (e.g. Diwali 2026, Factory)': 'આલ્બમ (દા.ત. દિવાળી 2026, ફેક્ટરી)',
  'Date taken': 'ફોટાની તારીખ',
  'Linked product (optional)': 'જોડાયેલ ઉત્પાદન (વૈકલ્પિક)',

  // customers
  'Search name / નામ, GSTIN, city, phone': 'નામ, GSTIN, શહેર, ફોન શોધો',
  'New customer': 'નવો ગ્રાહક',
  'No customers yet': 'હજી કોઈ ગ્રાહક નથી',
  'Add the buyers you bill.': 'જેમને બિલ આપો છો તે ખરીદદારો ઉમેરો.',
  'Try another name, city, GSTIN or phone.': 'બીજું નામ, શહેર, GSTIN અથવા ફોન અજમાવો.',
  'Customer saved': 'ગ્રાહક સચવાયો',
  'Delete customer?': 'ગ્રાહક કાઢી નાખવો છે?',
  '"{name}" will be removed. Existing bills keep their details.': '"{name}" નીકળી જશે. જૂના બિલમાં વિગતો રહેશે.',
  'Customer deleted': 'ગ્રાહક કાઢી નાખ્યો',
  'Edit customer': 'ગ્રાહક બદલો',
  'GSTIN (optional)': 'GSTIN (વૈકલ્પિક)',
  'State is filled from the first two digits': 'પહેલા બે અંક પરથી રાજ્ય ભરાય છે',
  'GSTIN looks wrong (15 characters, e.g. 24ABCDE1234F1Z5)': 'GSTIN ખોટો લાગે છે (15 અક્ષર, દા.ત. 24ABCDE1234F1Z5)',
  'State': 'રાજ્ય',
  'Address': 'સરનામું',
  'City': 'શહેર',
  'PIN code': 'PIN કોડ',
  'Needed for e-way bills': 'ઇ-વે બિલ માટે જરૂરી',
  '6 digits': '6 અંક',
  'Contact': 'સંપર્ક',
  'Phone': 'ફોન',
  'Email': 'ઇમેઇલ',
  'Save customer': 'ગ્રાહક સાચવો',
  'Enter the name in English or Gujarati': 'નામ અંગ્રેજી અથવા ગુજરાતીમાં લખો',
  'Name (English)': 'નામ (અંગ્રેજી)',
  'Suggested from Gujarati — edit if needed': 'ગુજરાતી પરથી સૂચન — જરૂર હોય તો બદલો',
  'Suggested from English — edit if needed': 'અંગ્રેજી પરથી સૂચન — જરૂર હોય તો બદલો',

  // products
  'Product saved': 'ઉત્પાદન સચવાયું',
  'Delete product?': 'ઉત્પાદન કાઢી નાખવું છે?',
  '"{name}" will be removed. Old bills keep their item text.': '"{name}" નીકળી જશે. જૂના બિલમાં લખાણ રહેશે.',
  'Product deleted': 'ઉત્પાદન કાઢી નાખ્યું',
  'New product': 'નવું ઉત્પાદન',
  'Edit product': 'ઉત્પાદન બદલો',
  'Photo': 'ફોટો',
  'Name': 'નામ',
  'Category (e.g. Waste, Lint)': 'શ્રેણી (દા.ત. વેસ્ટ, લિન્ટ)',
  'Billing': 'બિલિંગ',
  'Rate (₹)': 'ભાવ (₹)',
  'Unit': 'એકમ',
  'HSN code': 'HSN કોડ',
  'GST %': 'GST %',
  '0 if not charged': 'ન લાગતો હોય તો 0',
  'Description (shown on website)': 'વર્ણન (વેબસાઇટ પર દેખાશે)',
  'Show on website': 'વેબસાઇટ પર બતાવો',
  'Sort order (lower first)': 'ક્રમ (નાનો નંબર પહેલા)',
  'Save product': 'ઉત્પાદન સાચવો',
  'Shown on website': 'વેબસાઇટ પર દેખાય છે',
  'Hidden from website': 'વેબસાઇટ પર છુપાયેલું',
  'Search product / ઉત્પાદન': 'ઉત્પાદન શોધો',
  'Add product': 'ઉત્પાદન ઉમેરો',
  'No products yet': 'હજી કોઈ ઉત્પાદન નથી',
  'Add the cotton products you sell.': 'તમે વેચો છો તે કપાસના ઉત્પાદનો ઉમેરો.',
  'Try another name, HSN or category.': 'બીજું નામ, HSN અથવા શ્રેણી અજમાવો.',
  'Select customer': 'ગ્રાહક પસંદ કરો',
  'Select product': 'ઉત્પાદન પસંદ કરો',

  // images
  'Take photo': 'ફોટો પાડો',
  'Choose from gallery': 'ગેલેરીમાંથી પસંદ કરો',
  'Paste image URL': 'ફોટાની URL પેસ્ટ કરો',
  'Photo upload is not set up on the server yet. Paste an image URL instead.':
      'સર્વર પર ફોટો અપલોડ હજી ચાલુ નથી. તેના બદલે ફોટાની URL પેસ્ટ કરો.',
  'Image URL': 'ફોટાની URL',
  'Use URL': 'URL વાપરો',
  'Enter a full URL starting with https://': 'https:// થી શરૂ થતી પૂરી URL લખો',

  // settings
  'Change password': 'પાસવર્ડ બદલો',
  'Current password': 'હાલનો પાસવર્ડ',
  'New password': 'નવો પાસવર્ડ',
  'At least 8 characters': 'ઓછામાં ઓછા 8 અક્ષર',
  'Repeat new password': 'નવો પાસવર્ડ ફરી લખો',
  'Passwords do not match': 'પાસવર્ડ મેળ ખાતા નથી',
  'Password changed': 'પાસવર્ડ બદલાયો',
  'Admin': 'ઍડમિન',
  'Staff': 'સ્ટાફ',
  'Data': 'ડેટા',
  'Company profile, bank & terms': 'કંપની પ્રોફાઇલ, બેંક અને શરતો',
  'Printed on every bill': 'દરેક બિલ પર છપાય છે',
  'Log out': 'લૉગ આઉટ',
  'Log out?': 'લૉગ આઉટ કરવું છે?',
  'Drafts saved on this phone are kept.': 'આ ફોનમાં સાચવેલા ડ્રાફ્ટ રહેશે.',
  'App language': 'ઍપની ભાષા',
  'Phone language': 'ફોનની ભાષા',
  'English': 'English',
  'Follows the phone setting': 'ફોનના સેટિંગ પ્રમાણે',

  // company settings
  'Company profile': 'કંપની પ્રોફાઇલ',
  'Company': 'કંપની',
  'Company name (English)': 'કંપનીનું નામ (અંગ્રેજી)',
  'Tagline': 'ટૅગલાઇન',
  'Phone (printed on bills)': 'ફોન (બિલ પર છપાશે)',
  'Google Maps link': 'Google Maps લિંક',
  'About (website)': 'અમારા વિશે (વેબસાઇટ)',
  'Bank (printed on bills)': 'બેંક (બિલ પર છપાશે)',
  'Bank name': 'બેંકનું નામ',
  'Account number': 'ખાતા નંબર',
  'Branch': 'શાખા',
  'Bill number prefix': 'બિલ નંબરની શરૂઆત',
  'Terms & conditions': 'શરતો અને નિયમો',
  'One per line. They are numbered 1, 2, 3… on the bill.': 'દરેક લાઇનમાં એક. બિલ પર 1, 2, 3… નંબર લાગશે.',
  'Settings saved': 'સેટિંગ્સ સચવાયા',
  'State code (decides CGST/SGST vs IGST)': 'રાજ્ય કોડ (CGST/SGST કે IGST નક્કી કરે છે)',
  'Bill language (names and item descriptions on the PDF)': 'બિલની ભાષા (PDF પર નામ અને વસ્તુનું વર્ણન)',
  'Both': 'બંને',
  'Copies to print': 'છાપવાની નકલો',
  'Original for Recipient, Duplicate for Transporter, Triplicate for Supplier':
      'ખરીદનાર માટે અસલ, ટ્રાન્સપોર્ટર માટે બીજી, વેચનાર માટે ત્રીજી નકલ',
  '1 – Original only': '1 – ફક્ત અસલ',
  '2 – Original + Duplicate': '2 – અસલ + બીજી નકલ',
  '3 – Original + Duplicate + Triplicate': '3 – અસલ + બીજી + ત્રીજી નકલ',
  'Save settings': 'સેટિંગ્સ સાચવો',

  'IGST (inter-state)': 'IGST (આંતર-રાજ્ય)',
  '{n} drafts on this phone not yet sent to the website': 'આ ફોનમાં {n} ડ્રાફ્ટ હજી વેબસાઇટ પર મોકલ્યા નથી',
  '1 draft on this phone not yet sent to the website': 'આ ફોનમાં 1 ડ્રાફ્ટ હજી વેબસાઇટ પર મોકલ્યો નથી',
  'Could not open the camera: {e}': 'કૅમેરા ખોલી શકાયો નહીં: {e}',
  'Could not open the gallery: {e}': 'ગેલેરી ખોલી શકાઈ નહીં: {e}',

  // badges
  'E-way ✓': 'ઇ-વે ✓',
  'E-way JSON': 'ઇ-વે JSON',
  'E-way cancelled': 'ઇ-વે રદ',
};

/// Letter-spacing that is safe for Gujarati: extra or negative tracking pulls the parts of a Gujarati
/// conjunct/vowel sign apart (looks like a space inside the word), so it is 0 whenever Gujarati is shown.
double tracking(double v, [String? text]) =>
    (AppLang.instance.isGujarati || (text != null && RegExp(r'[\u0A80-\u0AFF]').hasMatch(text))) ? 0 : v;
