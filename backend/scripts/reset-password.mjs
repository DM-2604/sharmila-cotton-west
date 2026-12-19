// Reset a portal / app user's password directly in the live D1 database.
//
//   cd backend && node scripts/reset-password.mjs <username>
//
// Run it in your own terminal. The new password is typed at a hidden prompt; it is
// hashed here (same PBKDF2 format as the API) and only the hash is sent to D1 via
// wrangler, which must be logged in to the Cloudflare account (`npx wrangler login`).
// Add --local to change the local dev database instead of the live one.
import { execFileSync } from 'node:child_process';
import { hashPassword } from '../src/util.js';

const args = process.argv.slice(2);
const local = args.includes('--local');
const username = args.find(a => !a.startsWith('--'));
if (!username) {
  console.error('Usage: node scripts/reset-password.mjs <username> [--local]');
  process.exit(1);
}

function askHidden(question) {
  return new Promise((resolve, reject) => {
    const { stdin, stdout } = process;
    if (!stdin.isTTY) return reject(new Error('Run this in an interactive terminal.'));
    stdout.write(question);
    stdin.setRawMode(true);
    stdin.resume();
    stdin.setEncoding('utf8');
    let value = '';
    // A chunk can hold many characters (pasted text), so walk it one character at a time.
    const onData = chunk => {
      for (const ch of chunk) {
        if (ch === '\u0003') { stdout.write('\n'); process.exit(130); } // Ctrl+C
        if (ch === '\r' || ch === '\n') {
          stdin.setRawMode(false);
          stdin.pause();
          stdin.off('data', onData);
          stdout.write('\n');
          return resolve(value);
        }
        if (ch === '\u007f' || ch === '\b') value = value.slice(0, -1);
        else value += ch;
      }
    };
    stdin.on('data', onData);
  });
}

const pass1 = await askHidden(`New password for "${username}": `);
if (pass1.length < 8) {
  console.error('Password must be at least 8 characters.');
  process.exit(1);
}
const pass2 = await askHidden('Type it again: ');
if (pass1 !== pass2) {
  console.error('The two passwords do not match. Nothing changed.');
  process.exit(1);
}

const hash = await hashPassword(pass1); // pbkdf2$100000$<base64>$<base64>: no quotes possible
const user = username.toLowerCase().trim().replace(/'/g, "''");
const sql = `UPDATE users SET password_hash = '${hash}', active = 1 WHERE username = '${user}' RETURNING username`;

// execFile (no shell), so the "$" characters in the hash are passed through untouched.
const out = execFileSync('npx', ['--no-install', 'wrangler', 'd1', 'execute', 'scw-db', local ? '--local' : '--remote', '--json', '--command', sql], {
  encoding: 'utf8',
  stdio: ['ignore', 'pipe', 'inherit'],
});
const updated = JSON.parse(out)?.[0]?.results ?? [];
if (updated.length === 1) console.log(`Password updated for "${username}". Log in with the new password.`);
else {
  console.error(`No user called "${username}" was found. Nothing changed.`);
  process.exit(1);
}
