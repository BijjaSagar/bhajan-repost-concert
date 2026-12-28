import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_secure_storage/flutter_secure_storage.dart';
import 'package:http/http.dart' as http;
import 'package:mobile_scanner/mobile_scanner.dart';

import 'api.dart';

// Colours from the website's src/style.css.
const navy = Color(0xFF0C1759);
const deep = Color(0xFF040F3D);
const orange = Color(0xFFFF863F);
const yellow = Color(0xFFFFCE39);
const cream = Color(0xFFFEF8EC);
const green = Color(0xFF136F3A);
const red = Color(0xFFB3261E);

typedef ScannerBuilder = Widget Function(void Function(String code) onCode);

const _storage = FlutterSecureStorage();
const _sessionKey = 'session';

/// Storage trouble only means typing the PIN again, never a stuck app.
Future<String?> _readSession() async {
  try {
    return await _storage.read(key: _sessionKey);
  } catch (_) {
    return null;
  }
}

Future<void> _writeSession(String? session) async {
  try {
    await _storage.write(key: _sessionKey, value: session);
  } catch (_) {}
}

Future<void> main() async {
  WidgetsFlutterBinding.ensureInitialized();
  runApp(GateApp(client: http.Client(), session: await _readSession()));
}

Widget cameraScanner(void Function(String code) onCode) => MobileScanner(
      onDetect: (capture) {
        final code = capture.barcodes.firstOrNull?.rawValue;
        if (code != null) onCode(code);
      },
      errorBuilder: (context, error) => const Center(
        child: Padding(
          padding: EdgeInsets.all(16),
          child: Text('The camera is not available. Allow it in Settings, or type the code below.',
              textAlign: TextAlign.center),
        ),
      ),
    );

class GateApp extends StatelessWidget {
  const GateApp({super.key, required this.client, this.scanner = cameraScanner, this.session});
  final http.Client client;
  final String? session; // saved by an earlier sign-in
  final ScannerBuilder scanner;

  @override
  Widget build(BuildContext context) => MaterialApp(
        title: 'Bhajan Gate',
        debugShowCheckedModeBanner: false,
        theme: ThemeData(
          colorScheme: ColorScheme.fromSeed(seedColor: navy, brightness: Brightness.dark).copyWith(
            primary: yellow,
            onPrimary: deep,
            secondary: orange,
            surface: deep,
            onSurface: cream,
          ),
          scaffoldBackgroundColor: deep,
          appBarTheme: const AppBarTheme(backgroundColor: navy, foregroundColor: cream),
          inputDecorationTheme: const InputDecorationTheme(border: OutlineInputBorder()),
          filledButtonTheme: FilledButtonThemeData(
            style: FilledButton.styleFrom(
              minimumSize: const Size.fromHeight(56),
              textStyle: const TextStyle(fontSize: 18, fontWeight: FontWeight.bold),
            ),
          ),
        ),
        home: session == null
            ? PinScreen(client: client, scanner: scanner)
            : GateScreen(api: GateApi(client, session!), scanner: scanner),
      );
}

class PinScreen extends StatefulWidget {
  const PinScreen({super.key, required this.client, required this.scanner});
  final http.Client client;
  final ScannerBuilder scanner;

  @override
  State<PinScreen> createState() => _PinScreenState();
}

class _PinScreenState extends State<PinScreen> {
  final _pin = TextEditingController();
  bool _busy = false;
  String? _error;

  Future<void> _submit() async {
    if (_busy || _pin.text.isEmpty) return;
    setState(() {
      _busy = true;
      _error = null;
    });
    try {
      final session = await GateApi(widget.client, _pin.text).login();
      await _writeSession(session);
      if (!mounted) return;
      final api = GateApi(widget.client, session);
      await Navigator.of(context).pushReplacement(
          MaterialPageRoute<void>(builder: (_) => GateScreen(api: api, scanner: widget.scanner)));
    } on ApiError catch (e) {
      if (mounted) {
        setState(() {
          _busy = false;
          _error = e.message;
        });
      }
    }
  }

  @override
  void dispose() {
    _pin.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) => Scaffold(
        appBar: AppBar(title: const Text('Bhajan Gate')),
        body: ListView(
          padding: const EdgeInsets.all(24),
          children: [
            const Text('Enter the team PIN', style: TextStyle(fontSize: 20)),
            const SizedBox(height: 16),
            TextField(
              key: const Key('pin'),
              controller: _pin,
              obscureText: true,
              keyboardType: TextInputType.number,
              autocorrect: false,
              enableSuggestions: false,
              decoration: const InputDecoration(labelText: 'Team PIN'),
              onSubmitted: (_) => _submit(),
            ),
            if (_error != null)
              Padding(
                padding: const EdgeInsets.only(top: 12),
                child: Text(_error!, style: const TextStyle(color: orange, fontSize: 16)),
              ),
            const SizedBox(height: 16),
            FilledButton(onPressed: _busy ? null : _submit, child: Text(_busy ? 'Checking...' : 'Continue')),
          ],
        ),
      );
}

class GateScreen extends StatefulWidget {
  const GateScreen({super.key, required this.api, required this.scanner});
  final GateApi api;
  final ScannerBuilder scanner;

  @override
  State<GateScreen> createState() => _GateScreenState();
}

class _GateScreenState extends State<GateScreen> {
  final _code = TextEditingController();
  bool _busy = false;
  Ticket? _ticket;
  bool _admitted = false; // the shown ticket is the reply to 'scan'
  String? _error;
  String _action = 'check', _last = '';
  int? _entered;

  bool get _idle => !_busy && _ticket == null && _error == null;

  void _detected(String code) {
    final c = code.trim().toUpperCase();
    if (_idle && c.isNotEmpty) _send('check', c);
  }

  Future<void> _send(String action, String code) async {
    if (_busy) return;
    setState(() {
      _busy = true;
      _error = null;
      _action = action;
      _last = code;
    });
    try {
      final t = await widget.api.ticket(action, code);
      if (!mounted) return;
      setState(() {
        _busy = false;
        _ticket = t;
        _admitted = action == 'scan' && t.result == 'ok';
        _entered = t.entered ?? _entered;
      });
      t.result == 'ok' ? HapticFeedback.mediumImpact() : HapticFeedback.vibrate();
    } on ApiError catch (e) {
      if (!mounted) return;
      if (e.status == 401) return _logout(); // the PIN was changed
      setState(() {
        _busy = false;
        _ticket = null;
        _error = e.message;
      });
      HapticFeedback.vibrate();
    }
  }

  Future<void> _logout() async {
    await _writeSession(null);
    if (!mounted) return;
    await Navigator.of(context).pushReplacement(MaterialPageRoute<void>(
        builder: (_) => PinScreen(client: widget.api.client, scanner: widget.scanner)));
  }

  Future<void> _askLogout() async {
    final yes = await showDialog<bool>(
      context: context,
      builder: (context) => AlertDialog(
        title: const Text('Log out?'),
        content: const Text('You will need the team PIN to sign in again.'),
        actions: [
          TextButton(onPressed: () => Navigator.pop(context, false), child: const Text('Cancel')),
          TextButton(onPressed: () => Navigator.pop(context, true), child: const Text('Log out')),
        ],
      ),
    );
    if (yes == true) await _logout();
  }

  void _next() => setState(() {
        _ticket = null;
        _error = null;
        _admitted = false;
        _code.clear();
      });

  void _typed() {
    FocusScope.of(context).unfocus();
    _detected(_code.text);
  }

  @override
  void dispose() {
    _code.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) => Scaffold(
        appBar: AppBar(
          title: const Text('Bhajan Gate'),
          actions: [
            if (_entered != null)
              Padding(padding: const EdgeInsets.only(right: 8), child: Center(child: Text('Entered: $_entered'))),
            IconButton(tooltip: 'Log out', icon: const Icon(Icons.logout), onPressed: _askLogout),
          ],
        ),
        body: SafeArea(
          child: _busy
              ? const Center(child: CircularProgressIndicator())
              : _error != null
                  ? _errorView()
                  : _ticket != null
                      ? _resultView(_ticket!)
                      : _scanView(),
        ),
      );

  Widget _scanView() => Column(
        children: [
          Expanded(child: widget.scanner(_detected)),
          Padding(
            padding: const EdgeInsets.all(16),
            child: Column(
              children: [
                TextField(
                  key: const Key('code'),
                  controller: _code,
                  autocorrect: false,
                  textCapitalization: TextCapitalization.characters,
                  decoration: const InputDecoration(labelText: 'Ticket code', hintText: 'BR-G-0001-ABC234'),
                  onSubmitted: (_) => _typed(),
                ),
                const SizedBox(height: 12),
                FilledButton(onPressed: _typed, child: const Text('Check')),
              ],
            ),
          ),
        ],
      );

  Widget _panel(Color color, IconData icon, String title, List<String> lines, List<Widget> buttons) => Container(
        color: color,
        width: double.infinity,
        padding: const EdgeInsets.all(24),
        child: Column(
          children: [
            Expanded(
              child: Center(
                child: SingleChildScrollView(
                  child: Column(
                    children: [
                      Icon(icon, size: 96, color: cream),
                      const SizedBox(height: 16),
                      Text(title,
                          textAlign: TextAlign.center,
                          style: const TextStyle(fontSize: 32, fontWeight: FontWeight.bold, color: cream)),
                      for (final line in lines)
                        Padding(
                          padding: const EdgeInsets.only(top: 12),
                          child: Text(line,
                              textAlign: TextAlign.center, style: const TextStyle(fontSize: 20, color: cream)),
                        ),
                    ],
                  ),
                ),
              ),
            ),
            ...buttons,
          ],
        ),
      );

  Widget _button(String label, VoidCallback onPressed) => Padding(
        padding: const EdgeInsets.only(top: 12),
        child: FilledButton(
          style: FilledButton.styleFrom(backgroundColor: cream, foregroundColor: deep),
          onPressed: onPressed,
          child: Text(label),
        ),
      );

  Widget _errorView() => _panel(navy, Icons.wifi_off, 'Not admitted', [
        _error!,
        _last,
        if (_action == 'scan') 'If Retry shows DUPLICATE with the time of this attempt, the first try went through.',
      ], [
        _button('Retry', () => _send(_action, _last)),
        _button('Next', _next),
      ]);

  Widget _resultView(Ticket t) {
    final who = [
      if (t.name != null) t.name!,
      if (t.tier != null) 'Pass: ${t.tier!.toUpperCase()}',
      t.code,
    ];
    return switch (t.result) {
      'ok' when _admitted => _panel(green, Icons.check_circle, 'Entry confirmed', who, [_button('Next', _next)]),
      'ok' => _panel(green, Icons.confirmation_number, 'Valid ticket', who, [
          _button('Confirm entry', () => _send('scan', _last)),
          _button('Decline', _next),
        ]),
      'used' => _panel(red, Icons.block, 'DUPLICATE', [
          if (t.at != null) 'First entry: ${_when(t.at!)}',
          ...who,
        ], [_button('Next', _next)]),
      _ => _panel(red, Icons.cancel, 'Not a valid ticket', [t.code], [_button('Next', _next)]),
    };
  }
}

/// Local time, e.g. 28/12 18:05.
String _when(DateTime d) {
  String two(int n) => n.toString().padLeft(2, '0');
  return '${two(d.day)}/${two(d.month)} ${two(d.hour)}:${two(d.minute)}';
}
