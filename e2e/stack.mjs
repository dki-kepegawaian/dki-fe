// Backend sekali pakai untuk E2E: `node e2e/stack.mjs up|reset|down`.
// Nama proyek, port, dan volume terpisah dari stack pengembangan `teralur`.
import { spawnSync } from 'node:child_process';
import { resolve } from 'node:path';

const be = process.env.E2E_BE_DIR ?? resolve(import.meta.dirname, '../../dki-be');
const env = {
  ...process.env,
  GOLANG_PORT: '18888',
  DB_PORT: '15434',
  S3_HOST_PORT: '13910',
  SEED_DEMO: 'true',
  PENGINGAT_TENGGAT: 'false'
};
const compose = (...args) => {
  const r = spawnSync('docker', ['compose', '-p', 'teralur-e2e', ...args], {
    cwd: be,
    env,
    stdio: 'inherit'
  });
  if (r.status) process.exit(r.status);
};

const aksi = process.argv[2];
if (!['up', 'reset', 'down'].includes(aksi)) throw new Error('Pakai: up | reset | down');
if (aksi !== 'up') compose('down', '-v');
if (aksi !== 'down') {
  compose('up', '-d', '--build', 'app');
  for (let i = 0; ; i++) {
    const siap = await fetch('http://localhost:18888/api/user/me').then(
      (r) => r.status === 401,
      () => false
    );
    if (siap) break;
    if (i > 60) throw new Error('Backend E2E tidak siap dalam 60 detik');
    await new Promise((r) => setTimeout(r, 1000));
  }
}
