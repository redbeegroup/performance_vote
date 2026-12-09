// End-to-end check against a running stack started with the "test" profile (includes Mailpit).
//   BASE=http://localhost:8080 MAIL=http://localhost:8025 node scripts/e2e.cjs
const { chromium, devices } = require('playwright');
const fs = require('node:fs');
const assert = require('node:assert/strict');

const BASE = process.env.BASE || 'http://localhost:8080';
const MAIL = process.env.MAIL || 'http://localhost:8025';
const ADMIN = { email: process.env.ADMIN_EMAIL || 'admin@example.com', password: process.env.ADMIN_PASSWORD || 'admin12345' };
const OUT = 'e2e-out';
const SCALE = Number(process.env.SCALE || 1);
let step = 0;
const ok = (msg) => console.log(`  ok ${++step}. ${msg}`);

async function call(ctx, method, path, data) {
  const res = await ctx.request.fetch(`${BASE}/api/${path}`, { method, data, failOnStatusCode: false });
  return { status: res.status(), body: await res.json().catch(() => ({})) };
}
const must = async (ctx, method, path, data) => { const r = await call(ctx, method, path, data); assert.equal(r.status, 200, `${method} ${path}: ${JSON.stringify(r.body)}`); return r.body; };
const mails = async () => (await (await fetch(`${MAIL}/api/v1/messages?limit=200`)).json()).messages;
const mailText = async (id) => (await (await fetch(`${MAIL}/api/v1/message/${id}`)).json()).Text;

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  await fetch(`${MAIL}/api/v1/messages`, { method: 'DELETE' });
  const browser = await chromium.launch();
  const desktop = { viewport: { width: 1440, height: 900 }, deviceScaleFactor: SCALE };
  const phone = { ...devices['iPhone 13'] };

  // --- Admin signs in through the page
  const admin = await browser.newContext(desktop);
  const ap = await admin.newPage();
  await ap.goto(`${BASE}/`);
  await ap.waitForURL('**/login');
  await ap.fill('#email', ADMIN.email); await ap.fill('#password', ADMIN.password);
  await ap.click('button:has-text("Sign in")');
  await ap.waitForURL('**/admin/control');
  ok('admin signs in and lands on voting control');
  await must(admin, 'POST', 'admin/reset-votes', { confirm: 'RESET' });
  await must(admin, 'POST', 'admin/control', { action: 'showMarks', value: false });

  // --- SMTP setup and test
  await must(admin, 'PUT', 'admin/smtp', { host: 'mailpit', port: 1025, security: 'none', username: '', password: '', fromName: 'Retreat Voting', fromEmail: 'voting@example.com' });
  await must(admin, 'POST', 'admin/smtp/test', { to: 'check@example.com' });
  assert.ok((await mails()).some((m) => m.Subject.startsWith('SMTP test')), 'test mail arrived');
  ok('SMTP saved, test email delivered');

  // --- Setup: emails, a fourth company, a Burmese title
  const performers = await must(admin, 'GET', 'admin/performers');
  const byCode = Object.fromEntries(performers.map((p) => [p.groupCode, p]));
  const upd = (code, patch) => must(admin, 'PUT', `admin/performers/${byCode[code].id}`, { ...byCode[code], ...patch });
  await upd('CCI-6', { email: 'cci6@example.com', groupName: 'CCI Stars', performanceTitle: 'ရိုးရာအက (Traditional Dance)' });
  await upd('CCI-4', { email: 'cci4@example.com', groupName: 'CCI Voices', performanceTitle: 'Harmony' });
  const companies = await must(admin, 'GET', 'admin/companies');
  if (!companies.some((c) => c.name === 'PARAMA')) await must(admin, 'POST', 'admin/companies', { name: 'PARAMA', sortOrder: 4 });
  const voters = await must(admin, 'GET', 'admin/voters');
  const cs = voters.filter((v) => v.role === 'csuite');
  await must(admin, 'PUT', `admin/voters/${cs[0].id}`, { ...cs[0], email: 'ceo1@example.com' });
  await must(admin, 'PUT', `admin/voters/${cs[1].id}`, { ...cs[1], email: 'ceo2@example.com' });
  const dup = await call(admin, 'PUT', `admin/voters/${cs[2].id}`, { ...cs[2], email: 'ceo1@example.com' });
  assert.equal(dup.status, 400, 'duplicate email refused');
  ok('performers, companies and voter emails set up; duplicate email refused');

  // --- Invites
  // On a fresh database "pending" covers exactly these four; on a rerun they are already active, so invite them by id.
  const four = (await must(admin, 'GET', 'admin/voters')).filter((v) => ['ceo1@example.com', 'ceo2@example.com', 'cci6@example.com', 'cci4@example.com'].includes(v.email));
  const inv = await must(admin, 'POST', 'admin/invites', { userIds: four.every((v) => v.invite !== 'active') ? 'pending' : four.map((v) => v.id) });
  assert.equal(inv.results.filter((r) => r.ok).length, 4);
  const links = {};
  for (const m of await mails()) {
    if (!m.Subject.startsWith('Your invitation')) continue;
    links[m.To[0].Address] = (await mailText(m.ID)).match(/https?:\/\/\S+\/invite\/[0-9a-f]+/)[0];
  }
  assert.equal(Object.keys(links).length, 4);
  ok('4 invite emails delivered with personal links');

  // --- Voter creates a password from the invite link on a phone
  const v1 = await browser.newContext(phone);
  const p1 = await v1.newPage();
  await p1.goto(links['ceo1@example.com']);
  await p1.fill('#pw', 'voter-pass-1'); await p1.fill('#pw2', 'voter-pass-1');
  await p1.screenshot({ path: `${OUT}/01-invite-phone.png` });
  await p1.click('button:has-text("Create password")');
  await p1.waitForURL('**/vote');
  await p1.getByText('No group is open right now').waitFor();
  ok('invite link -> password created -> voter lands on vote list');
  assert.equal((await call(v1, 'GET', `invite/${links['ceo1@example.com'].split('/').pop()}`)).status, 404, 'invite link is single use');
  ok('used invite link no longer works');

  // Other accounts activate through the API
  const activate = async (email, pw, opts = phone) => { const c = await browser.newContext(opts); await must(c, 'POST', `invite/${links[email].split('/').pop()}`, { password: pw }); return c; };
  const v2 = await activate('ceo2@example.com', 'voter-pass-2');
  const g6 = await activate('cci6@example.com', 'group-pass-6');
  const g4 = await activate('cci4@example.com', 'group-pass-4');

  const crit = (await must(v1, 'GET', 'voter/state')).criteria;
  const ballot = (marks) => Object.fromEntries(crit.map((c, i) => [c.id, marks[i]]));
  const id = (code) => byCode[code].id;

  // --- Rules enforced on the server
  let r = await call(v2, 'POST', 'voter/vote', { performerId: id('CCI-6'), scores: ballot([5, 5, 5, 10, 5]) });
  assert.equal(r.status, 400); assert.match(r.body.error, /not open/);
  ok('vote refused while the group is not open');

  await must(admin, 'POST', 'admin/control', { action: 'open', performerId: id('CCI-6') });
  r = await call(g6, 'POST', 'voter/vote', { performerId: id('CCI-6'), scores: ballot([5, 5, 5, 10, 5]) });
  assert.equal(r.status, 400); assert.match(r.body.error, /own group/);
  ok('group cannot vote for itself');
  r = await call(v2, 'POST', 'voter/vote', { performerId: id('CCI-6'), scores: ballot([6, 5, 5, 10, 5]) });
  assert.equal(r.status, 400);
  r = await call(v2, 'POST', 'voter/vote', { performerId: id('CCI-6'), scores: { [crit[0].id]: 5 } });
  assert.equal(r.status, 400);
  r = await call(admin, 'POST', 'voter/vote', { performerId: id('CCI-6'), scores: ballot([5, 5, 5, 10, 5]) });
  assert.equal(r.status, 403);
  ok('out-of-range, incomplete and admin ballots refused');

  // --- Voting on the phone: list updates by itself, tap marks, submit
  await p1.getByText('CCI Stars').first().waitFor({ timeout: 8000 });
  await p1.screenshot({ path: `${OUT}/02-vote-list-open-phone.png` });
  await p1.click('a:has-text("CCI Stars")');
  await p1.waitForURL('**/vote/*');
  const sets = p1.locator('fieldset');
  const marks = [5, 4, 5, 9, 5];
  for (let i = 0; i < marks.length; i++) await sets.nth(i).getByRole('button', { name: String(marks[i]), exact: true }).click();
  await p1.screenshot({ path: `${OUT}/03-ballot-phone.png`, fullPage: true });
  await p1.click('button:has-text("Submit marks")');
  await p1.getByText('Marks saved').waitFor();
  await p1.screenshot({ path: `${OUT}/04-ballot-saved-phone.png` });
  ok('voter marks 5 rules by tapping and submits (28/30)');

  // Projector live screen while voting is open
  const proj = await browser.newContext({ viewport: { width: 1920, height: 1080 }, deviceScaleFactor: SCALE });
  await must(proj, 'POST', 'auth/login', ADMIN);
  const pp = await proj.newPage();
  await pp.goto(`${BASE}/screen/live`);
  await pp.getByText('Voting open now').waitFor();
  await pp.waitForTimeout(1200);
  await pp.screenshot({ path: `${OUT}/05-projector-live.png` });
  assert.equal((await call(admin, 'GET', 'admin/control')).status, 200, 'admin stays signed in on two devices');
  ok('projector live screen shows the open group; admin stays signed in on both devices');

  // --- One device per account: second login ends the first session
  const v1b = await browser.newContext(phone);
  await must(v1b, 'POST', 'auth/login', { email: 'ceo1@example.com', password: 'voter-pass-1' });
  r = await call(v1, 'GET', 'voter/state');
  assert.equal(r.status, 401); assert.equal(r.body.code, 'session_ended');
  await p1.goto(`${BASE}/vote`);
  await p1.waitForURL('**/login**');
  await p1.goto(`${BASE}/login?reason=other-device`);
  await p1.getByText('signed in on another device').waitFor();
  await p1.screenshot({ path: `${OUT}/06-kicked-phone.png` });
  assert.equal((await call(v1b, 'GET', 'voter/state')).status, 200);
  ok('second login signs the first device out; the new device works');

  // --- Edit while open, then close locks it
  await must(v1b, 'POST', 'voter/vote', { performerId: id('CCI-6'), scores: ballot([5, 5, 5, 9, 5]) }); // 29
  await must(v2, 'POST', 'voter/vote', { performerId: id('CCI-6'), scores: ballot([4, 4, 4, 8, 4]) }); // 24
  await must(g4, 'POST', 'voter/vote', { performerId: id('CCI-6'), scores: ballot([3, 3, 3, 6, 3]) }); // 18 => 71
  await must(admin, 'POST', 'admin/control', { action: 'close', performerId: id('CCI-6') });
  r = await call(v2, 'POST', 'voter/vote', { performerId: id('CCI-6'), scores: ballot([5, 5, 5, 10, 5]) });
  assert.equal(r.status, 400);
  ok('marks can be changed while open and are locked after closing');

  // --- More groups: a tie for second place in CCI, and a clear grand prize winner in ZARLA
  const round = async (code, sheets) => {
    await must(admin, 'POST', 'admin/control', { action: 'open', performerId: id(code) });
    for (const [ctx, m] of sheets) await must(ctx, 'POST', 'voter/vote', { performerId: id(code), scores: ballot(m) });
  };
  await round('CCI-4', [[v1b, [4, 4, 4, 8, 4]], [v2, [4, 4, 4, 8, 4]]]);                 // 48
  await round('CCI-2', [[v1b, [4, 4, 4, 8, 4]], [v2, [4, 4, 4, 8, 4]]]);                 // 48 (tie)
  await round('CCI-1', [[v1b, [3, 3, 3, 6, 3]], [v2, [3, 3, 3, 6, 3]]]);                 // 36
  await round('CCI-5', [[v1b, [1, 1, 1, 2, 1]]]);                                         // 6
  await round('ZARLA-8', [[v1b, [5, 5, 5, 10, 5]], [v2, [5, 5, 5, 10, 5]], [g6, [5, 5, 5, 10, 5]], [g4, [5, 5, 5, 10, 5]]]); // 120
  await round('ZARLA-6', [[v1b, [2, 2, 2, 4, 2]]]);                                       // 12
  const ctl = await must(admin, 'GET', 'admin/control');
  assert.equal(ctl.performers.filter((p) => p.votingStatus === 'open').length, 1, 'only one group open at a time');
  await must(admin, 'POST', 'admin/control', { action: 'close', performerId: id('ZARLA-6') });
  ok('opening a group closes the previous one (single open mode)');

  const res = await must(admin, 'GET', 'admin/results');
  const cci = res.companies.find((c) => c.name === 'CCI');
  const names = (p) => p.winners.map((w) => w.groupCode).sort();
  assert.deepEqual(cci.prizes.map((p) => [p.prize.name, names(p)]), [['First Prize', ['CCI-6']], ['Second Prize', ['CCI-2', 'CCI-4']], ['Third Prize', ['CCI-1']]]);
  assert.equal(cci.ranking.find((x) => x.groupCode === 'CCI-6').total, 71);
  assert.deepEqual(names(res.grand[0]), ['ZARLA-8']);
  assert.deepEqual(names(res.companies.find((c) => c.name === 'ZARLA').prizes[0]), ['ZARLA-8']);
  ok('results: tie shares Second Prize, Third still awarded, Grand Prize winner also First in its company');

  r = await call(admin, 'PUT', `admin/criteria/${crit[0].id}`, { name: 'x', maxScore: 9, sortOrder: 1 });
  assert.equal(r.status, 400);
  ok('marking rules are locked once voting has started');

  const xl = await admin.request.get(`${BASE}/api/admin/export`);
  assert.equal(xl.status(), 200); assert.ok((await xl.body()).length > 5000);
  ok('Excel export downloads');

  // --- Access control
  assert.equal((await call(v2, 'GET', 'admin/results')).status, 403);
  assert.equal((await call(await browser.newContext(), 'GET', 'admin/results')).status, 401);
  const vp = await v2.newPage(); await vp.goto(`${BASE}/screen/final`); assert.match(vp.url(), /\/vote$/);
  ok('voters and visitors cannot reach admin data or projector screens');

  // --- Admin screens
  await ap.goto(`${BASE}/admin/control`); await ap.getByText('CCI Stars').first().waitFor();
  await ap.screenshot({ path: `${OUT}/07-admin-control.png`, fullPage: true });
  await ap.goto(`${BASE}/admin/results`); await ap.getByText('Grand Prize (all groups)').waitFor();
  await ap.screenshot({ path: `${OUT}/08-admin-results-prizes.png`, fullPage: true });
  await ap.click('button:has-text("Overall ranking")'); await ap.screenshot({ path: `${OUT}/09-admin-results-overall.png`, fullPage: true });
  await ap.click('button:has-text("Voters x groups")'); await ap.screenshot({ path: `${OUT}/10-admin-results-matrix.png`, fullPage: true });
  for (const [n, pg] of [['11', 'performers'], ['12', 'voters'], ['13', 'settings']]) { await ap.goto(`${BASE}/admin/${pg}`); await ap.waitForTimeout(900); await ap.screenshot({ path: `${OUT}/${n}-admin-${pg}.png`, fullPage: true }); }

  // --- Final reveal on the projector, driven by admin
  const cciId = res.companies.find((c) => c.name === 'CCI').id;
  await must(admin, 'POST', 'admin/control', { action: 'projector', view: 'company', companyId: cciId });
  let fin = await must(admin, 'GET', 'admin/screen/final');
  assert.ok(fin.slots.every((s) => !s.revealed && s.winners.length === 0), 'nothing leaks before reveal');
  await pp.goto(`${BASE}/screen/final`); await pp.getByText('Company prizes').waitFor();
  await pp.screenshot({ path: `${OUT}/14-projector-final-hidden.png` });
  await must(admin, 'POST', 'admin/control', { action: 'revealNext' });
  fin = await must(admin, 'GET', 'admin/screen/final');
  assert.equal(fin.showMarks, false, 'marks hidden by default');
  assert.ok(fin.slots.filter((x) => x.revealed).every((x) => x.winners.every((w) => w.total === null)), 'no marks sent while hidden');
  await pp.getByText('CCI-1').first().waitFor({ timeout: 8000 }); await pp.waitForTimeout(1200);
  assert.equal(await pp.getByText('marks', { exact: true }).count(), 0, 'no marks on screen while hidden');
  await pp.screenshot({ path: `${OUT}/14b-projector-final-marks-hidden.png` });
  await must(admin, 'POST', 'admin/control', { action: 'showMarks', value: true });
  fin = await must(admin, 'GET', 'admin/screen/final');
  assert.equal(fin.slots.find((x) => x.revealed).winners[0].total, 36, 'marks shown after the toggle');
  ok('final screen hides marks by default; the admin toggle shows them');
  await must(admin, 'POST', 'admin/control', { action: 'revealNext' });
  await pp.getByText('Shared prize').waitFor({ timeout: 8000 }); await pp.waitForTimeout(1200);
  await pp.screenshot({ path: `${OUT}/15-projector-final-two-revealed.png` });
  await must(admin, 'POST', 'admin/control', { action: 'revealNext' });
  await pp.getByText('CCI Stars').waitFor({ timeout: 8000 }); await pp.waitForTimeout(1200);
  await pp.screenshot({ path: `${OUT}/16-projector-final-company.png` });
  await must(admin, 'POST', 'admin/control', { action: 'projector', view: 'grand' });
  await must(admin, 'POST', 'admin/control', { action: 'revealNext' });
  await pp.getByText('ZARLA-8').first().waitFor({ timeout: 8000 }); await pp.waitForTimeout(1200);
  await pp.screenshot({ path: `${OUT}/17-projector-final-grand.png` });
  ok('projector: nothing shown before reveal; prizes revealed third -> first; Grand Prize view');

  await browser.close();
  console.log(`\nAll ${step} checks passed. Screenshots in ${OUT}/`);
})().catch((e) => { console.error('\nFAILED:', e.message); process.exit(1); });
