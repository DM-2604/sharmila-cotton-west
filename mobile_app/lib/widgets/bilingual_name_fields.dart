import 'dart:async';

import 'package:flutter/material.dart';
import 'package:provider/provider.dart';

import '../core/bilingual.dart';
import '../core/theme.dart';
import '../services/translate_service.dart';
import '../core/i18n.dart';

/// "Name (English)" + "નામ (ગુજરાતી)" with auto-suggestions from `/api/translate`.
///
/// After the user stops typing (600 ms) or leaves a field, the OTHER field is filled with the
/// server's suggestion — but only if that field is empty or was itself auto-filled. Typing into
/// an auto-filled field marks it as user-edited, so it is never overwritten again.
class BilingualNameFields extends StatefulWidget {
  final TextEditingController en;
  final TextEditingController gu;
  final String kind; // name | product
  final bool requiredField;
  final bool autofocus;

  const BilingualNameFields({
    super.key,
    required this.en,
    required this.gu,
    this.kind = 'name',
    this.requiredField = true,
    this.autofocus = false,
  });

  @override
  State<BilingualNameFields> createState() => _BilingualNameFieldsState();
}

class _BilingualNameFieldsState extends State<BilingualNameFields> {
  final _enFocus = FocusNode();
  final _guFocus = FocusNode();
  Timer? _debounce;
  // A field counts as user-edited when it had text on open or the user typed into it.
  late bool _enUser = widget.en.text.trim().isNotEmpty;
  late bool _guUser = widget.gu.text.trim().isNotEmpty;
  bool _enSuggested = false;
  bool _guSuggested = false;
  bool _busy = false;
  int _seq = 0;

  @override
  void initState() {
    super.initState();
    _enFocus.addListener(() {
      if (!_enFocus.hasFocus) _suggestFrom(fromEnglish: true);
    });
    _guFocus.addListener(() {
      if (!_guFocus.hasFocus) _suggestFrom(fromEnglish: false);
    });
  }

  @override
  void dispose() {
    _debounce?.cancel();
    _enFocus.dispose();
    _guFocus.dispose();
    super.dispose();
  }

  void _onChanged({required bool english}) {
    setState(() {
      if (english) {
        _enUser = widget.en.text.trim().isNotEmpty;
        _enSuggested = false;
      } else {
        _guUser = widget.gu.text.trim().isNotEmpty;
        _guSuggested = false;
      }
    });
    _debounce?.cancel();
    _debounce = Timer(const Duration(milliseconds: 600), () => _suggestFrom(fromEnglish: english));
  }

  Future<void> _suggestFrom({required bool fromEnglish}) async {
    _debounce?.cancel();
    final source = fromEnglish ? widget.en : widget.gu;
    final targetUserEdited = fromEnglish ? _guUser : _enUser;
    final text = clean(source.text);
    if (text.isEmpty || targetUserEdited) return;
    final seq = ++_seq;
    setState(() => _busy = true);
    try {
      final s = await context.read<TranslateService>().suggest(text, kind: widget.kind);
      if (!mounted || seq != _seq || s == null) return;
      // Re-check: the user may have typed into the target meanwhile.
      if (fromEnglish ? _guUser : _enUser) return;
      setState(() {
        if (fromEnglish) {
          widget.gu.text = s;
          _guSuggested = true;
        } else {
          widget.en.text = s;
          _enSuggested = true;
        }
      });
    } catch (_) {
      // Suggestions are optional (offline etc.).
    } finally {
      if (mounted && seq == _seq) setState(() => _busy = false);
    }
  }

  String? _validate(String? _) {
    if (!widget.requiredField) return null;
    return clean(widget.en.text).isEmpty && clean(widget.gu.text).isEmpty ? 'Enter the name in English or Gujarati'.tr : null;
  }

  Widget? _hint(bool suggested) => suggested
      ? const Padding(
          padding: EdgeInsets.only(right: 8),
          child: Chip(
            label: Text('suggested', style: TextStyle(fontSize: 11, color: AppColors.forest)),
            visualDensity: VisualDensity.compact,
            padding: EdgeInsets.zero,
            backgroundColor: AppColors.mist,
          ),
        )
      : null;

  @override
  Widget build(BuildContext context) => Column(children: [
        TextFormField(
          controller: widget.en,
          focusNode: _enFocus,
          autofocus: widget.autofocus,
          textCapitalization: TextCapitalization.words,
          decoration: InputDecoration(
            labelText: 'Name (English)'.tr,
            suffixIcon: _hint(_enSuggested),
            suffixIconConstraints: const BoxConstraints(),
            helperText: _enSuggested ? 'Suggested from Gujarati — edit if needed'.tr : null,
          ),
          onChanged: (_) => _onChanged(english: true),
          validator: _validate,
        ),
        const SizedBox(height: 12),
        TextFormField(
          controller: widget.gu,
          focusNode: _guFocus,
          style: const TextStyle(fontFamily: 'NotoSansGujarati'),
          decoration: InputDecoration(
            labelText: 'નામ (ગુજરાતી)',
            suffixIcon: _busy
                ? const Padding(
                    padding: EdgeInsets.all(12),
                    child: SizedBox(width: 16, height: 16, child: CircularProgressIndicator(strokeWidth: 2)),
                  )
                : _hint(_guSuggested),
            suffixIconConstraints: const BoxConstraints(),
            helperText: _guSuggested ? 'Suggested from English — edit if needed'.tr : null,
          ),
          onChanged: (_) => _onChanged(english: false),
          validator: _validate,
        ),
      ]);
}
