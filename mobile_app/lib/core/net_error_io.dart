import 'dart:io';

String? platformNetworkError(Object error, String apiUrl) {
  if (error is SocketException) {
    return 'Cannot reach the server at $apiUrl. Check your internet connection or the API URL in Settings.';
  }
  if (error is HttpException) {
    return 'Network error: ${error.message}';
  }
  return null;
}
