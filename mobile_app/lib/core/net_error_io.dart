import 'dart:io';
import 'i18n.dart';

String? platformNetworkError(Object error, String apiUrl) {
  if (error is SocketException) {
    return 'Cannot reach the server. Check your internet connection.'.tr;
  }
  if (error is HttpException) {
    return 'Network error: {e}'.trf({'e': error.message});
  }
  return null;
}
