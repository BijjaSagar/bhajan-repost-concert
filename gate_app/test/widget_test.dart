import 'dart:convert';

import 'package:flutter/material.dart';
import 'package:flutter_secure_storage/flutter_secure_storage.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:gate_app/main.dart';
import 'package:http/http.dart' as http;
import 'package:http/testing.dart';

void main() {
  late List<String> sent;
  late void Function(String) detect;
  late bool offline;
  late String result;

  setUp(() => FlutterSecureStorage.setMockInitialValues({}));

  Future<void> open(WidgetTester tester) async {
    sent = [];
    offline = false;
    final client = MockClient((req) async {
      final body = jsonDecode(req.body) as Map<String, dynamic>;
      if (body['action'] == 'login') {
        return req.headers['x-team-pin'] == '123456'
            ? http.Response('{"session":"tok"}', 200)
            : http.Response('{"error":"Wrong PIN."}', 401);
      }
      if (req.headers['x-team-pin'] != 'tok') return http.Response('{"error":"Wrong PIN."}', 401);
      sent.add('${body['action']}');
      if (offline) throw http.ClientException('offline');
      return http.Response(
          jsonEncode({
            'result': result,
            'code': body['code'],
            'at': result == 'used' ? 1000000000000 : null,
            'tier': 'gold',
            'name': 'Test Guest',
          }),
          200);
    });
    await tester.pumpWidget(GateApp(
        client: client,
        scanner: (onCode) {
          detect = onCode;
          return const SizedBox();
        }));
    await tester.enterText(find.byKey(const Key('pin')), '123456');
    await tester.tap(find.text('Continue'));
    await tester.pumpAndSettle();
  }

  Future<void> scan(WidgetTester tester, String reply) async {
    result = reply;
    detect('br-g-0001-abc234');
    await tester.pumpAndSettle();
  }

  testWidgets('wrong PIN stays on PIN screen', (tester) async {
    await tester.pumpWidget(GateApp(
        client: MockClient((_) async => http.Response('{"error":"Wrong PIN."}', 401)),
        scanner: (_) => const SizedBox()));
    await tester.enterText(find.byKey(const Key('pin')), 'nope');
    await tester.tap(find.text('Continue'));
    await tester.pumpAndSettle();
    expect(find.text('Wrong PIN.'), findsOneWidget);
    expect(find.byKey(const Key('code')), findsNothing);
  });

  testWidgets('ok then confirm admits once, repeats ignored', (tester) async {
    await open(tester);
    await scan(tester, 'ok');
    expect(find.text('Valid ticket'), findsOneWidget);
    expect(find.text('Test Guest'), findsOneWidget);
    expect(find.text('Pass: GOLD'), findsOneWidget);
    expect(find.text('BR-G-0001-ABC234'), findsOneWidget);
    detect('OTHER');
    await tester.pumpAndSettle();
    expect(sent, ['check']);
    await tester.tap(find.text('Confirm entry'));
    await tester.pumpAndSettle();
    expect(find.text('Entry confirmed'), findsOneWidget);
    expect(sent, ['check', 'scan']);
    await tester.tap(find.text('Next'));
    await tester.pumpAndSettle();
    expect(find.byKey(const Key('code')), findsOneWidget);
  });

  testWidgets('decline sends nothing', (tester) async {
    await open(tester);
    await scan(tester, 'ok');
    await tester.tap(find.text('Decline'));
    await tester.pumpAndSettle();
    expect(sent, ['check']);
    expect(find.byKey(const Key('code')), findsOneWidget);
  });

  testWidgets('typed duplicate shows first entry time', (tester) async {
    await open(tester);
    result = 'used';
    await tester.enterText(find.byKey(const Key('code')), 'br-g-0001-abc234');
    await tester.tap(find.text('Check'));
    await tester.pumpAndSettle();
    expect(find.text('DUPLICATE'), findsOneWidget);
    expect(find.textContaining('First entry:'), findsOneWidget);
    expect(find.text('Confirm entry'), findsNothing);
  });

  testWidgets('sign-in is kept until Log out', (tester) async {
    await open(tester);
    expect(await const FlutterSecureStorage().read(key: 'session'), 'tok');
    await tester.tap(find.byTooltip('Log out'));
    await tester.pumpAndSettle();
    await tester.tap(find.text('Log out'));
    await tester.pumpAndSettle();
    expect(find.byKey(const Key('pin')), findsOneWidget);
    expect(await const FlutterSecureStorage().read(key: 'session'), isNull);
  });

  testWidgets('saved sign-in skips the PIN, a changed PIN brings it back', (tester) async {
    await tester.pumpWidget(GateApp(
        client: MockClient((_) async => http.Response('{"error":"Wrong PIN."}', 401)),
        session: 'old',
        scanner: (onCode) {
          detect = onCode;
          return const SizedBox();
        }));
    expect(find.byKey(const Key('pin')), findsNothing);
    detect('BR-G-0001-ABC234');
    await tester.pumpAndSettle();
    expect(find.byKey(const Key('pin')), findsOneWidget);
  });

  testWidgets('invalid ticket', (tester) async {
    await open(tester);
    await scan(tester, 'invalid');
    expect(find.text('Not a valid ticket'), findsOneWidget);
    expect(find.text('Confirm entry'), findsNothing);
  });

  testWidgets('network error on confirm never admits, retry works', (tester) async {
    await open(tester);
    await scan(tester, 'ok');
    offline = true;
    await tester.tap(find.text('Confirm entry'));
    await tester.pumpAndSettle();
    expect(find.text('Not admitted'), findsOneWidget);
    expect(find.text('Entry confirmed'), findsNothing);
    offline = false;
    await tester.tap(find.text('Retry'));
    await tester.pumpAndSettle();
    expect(find.text('Entry confirmed'), findsOneWidget);
    expect(sent, ['check', 'scan', 'scan']);
  });

  testWidgets('reply without a result is an error', (tester) async {
    await open(tester);
    await scan(tester, 'whatever');
    expect(find.text('Not admitted'), findsOneWidget);
    expect(find.text('Confirm entry'), findsNothing);
  });
}
