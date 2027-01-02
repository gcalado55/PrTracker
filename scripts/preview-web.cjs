const { spawn } = require('node:child_process');

// Local development preview uses its isolated database and synthetic account.
const child = spawn(process.execPath, [
  require.resolve('expo/bin/cli'), 'start', '--web', '--port', '8085',
], {
  stdio: 'inherit',
  env: { ...process.env, EXPO_PUBLIC_LOCAL_PREVIEW: '1' },
});
child.on('error', error => { console.error(error); process.exitCode = 1; });
child.on('exit', code => { process.exitCode = code ?? 1; });
