import 'dart:async';
import 'dart:convert';

import 'package:http/http.dart' as http;

const baseUrl = String.fromEnvironment('BASE_URL', defaultValue: 'https://www.bhajanrepost.in');

class ApiError implements Exception {
  ApiError(this.message, [this.status]);
  final String message;
  final int? status;
}

class Ticket {
  Ticket({required this.result, required this.code, this.at, this.tier, this.name, this.entered});
  final String result; // ok | used | invalid
  final String code;
  final DateTime? at;
  final String? tier, name;
  final int? entered;
}

class GateApi {
  GateApi(this.client, this.key);
  final http.Client client;
  final String key; // the typed PIN to sign in, the server's session token after that

  Future<Map<String, dynamic>> _post(String action, String code) async {
    final http.Response res;
    try {
      res = await client
          .post(Uri.parse('$baseUrl/api/team'),
              headers: {'content-type': 'application/json', 'x-team-pin': key},
              body: jsonEncode({'action': action, 'code': code}))
          .timeout(const Duration(seconds: 10));
    } catch (_) {
      throw ApiError('No connection to the server. Check the internet and retry.');
    }
    Object? body;
    try {
      body = jsonDecode(utf8.decode(res.bodyBytes));
    } catch (_) {}
    final data = body is Map<String, dynamic> ? body : null;
    if (res.statusCode != 200 || data == null) {
      final error = data?['error'];
      throw ApiError(error is String ? error : 'Server error (${res.statusCode}). Retry.', res.statusCode);
    }
    return data;
  }

  /// Trades the PIN for the session token that is kept on the phone.
  /// Throws [ApiError] if the PIN is not accepted.
  Future<String> login() async {
    final session = (await _post('login', ''))['session'];
    if (session is! String || session.isEmpty) throw ApiError('Unexpected reply from the server. Retry.');
    return session;
  }

  /// action: 'check' only looks, 'scan' admits once.
  Future<Ticket> ticket(String action, String code) async {
    final d = await _post(action, code);
    final result = d['result'];
    // Anything unexpected is an error, never an admission.
    if (result != 'ok' && result != 'used' && result != 'invalid') {
      throw ApiError('Unexpected reply from the server. Do not admit.');
    }
    final at = d['at'];
    return Ticket(
      result: result as String,
      code: d['code']?.toString() ?? code,
      at: at is num ? DateTime.fromMillisecondsSinceEpoch(at.toInt()) : null,
      tier: d['tier']?.toString(),
      name: d['name']?.toString(),
      entered: (d['entered'] as num?)?.toInt(),
    );
  }
}
