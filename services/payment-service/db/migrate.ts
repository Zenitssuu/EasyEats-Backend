const url = process.env['DATABASE_URL'];
if (!url) {
  process.stderr.write('DATABASE_URL is required\n');
  process.exit(1);
}

const action = Bun.argv[2] ?? 'up';
if (action !== 'up' && action !== 'down' && action !== 'status') {
  process.stderr.write('usage: bun run db/migrate.ts <up|down|status>\n');
  process.exit(1);
}

const proc = Bun.spawn(
  ['bunx', 'dbmate', '--url', url, '--migrations-dir', 'db/migrations', '--no-dump-schema', action],
  { stdout: 'inherit', stderr: 'inherit', cwd: import.meta.dir + '/..' }
);

const code = await proc.exited;
process.exit(code);
