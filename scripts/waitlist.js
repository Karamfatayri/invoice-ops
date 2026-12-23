// npm run waitlist                      shows the waiting list as CSV
// npm run waitlist -- remove <email>    removes someone who asked for it
require('dotenv').config();
const db = require('../src/config/database');

const [action, email] = process.argv.slice(2);

if (action === 'remove' && email) {
  const { changes } = db.prepare('DELETE FROM waitlist WHERE email = ?').run(email.trim().toLowerCase());
  console.log(changes ? `Removed ${email}` : `${email} is not on the list`);
} else if (action) {
  console.error('Use: npm run waitlist, or: npm run waitlist -- remove <email>');
  process.exitCode = 1;
} else {
  // A value that starts like a formula is quoted so a spreadsheet shows it as text
  const cell = (v) => `"${String(v ?? '').replace(/^([=+\-@])/, "'$1").replace(/"/g, '""')}"`;
  const columns = ['email', 'profile', 'clients', 'language', 'created_at'];
  console.log(columns.join(','));
  for (const row of db.prepare('SELECT * FROM waitlist ORDER BY created_at').all()) {
    console.log(columns.map((c) => cell(row[c])).join(','));
  }
}
