const fs = require('fs');
const path = require('path');
const { execSync } = require('child_process');
const { Client } = require('pg');

const LIVE = 'https://studylink-kappa.vercel.app';
const NAMES = {1:'Repo hygiene',2:'Sign-in security',3:'Database matches the ERD',4:'Seed content',5:'Accounts and privacy',6:'Courses',7:'Study groups',8:'Sessions',9:'Resources and uploads',10:'Reporting and moderation',11:'Notifications and live updates',12:'StudyLink AI',13:'Audit and admin',14:'Screens match the report',15:'Accessibility',16:'Performance',17:'Reliability',18:'Installable app',19:'Android app and download',20:'Tests and traceability',21:'End-to-end tests',22:'Security hardening',23:'Deployment and CI',24:'Docs and demo readiness'};
const results = [];
const read = (f) => { try { return fs.readFileSync(f, 'utf8'); } catch { return ''; } };
const exists = (f) => fs.existsSync(f);
const envPath = '.env.local';
if (exists(envPath)) {
  for (const line of read(envPath).split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#') || !trimmed.includes('=')) continue;
    const idx = trimmed.indexOf('=');
    const key = trimmed.slice(0, idx).trim();
    const value = trimmed.slice(idx + 1).trim();
    if (!process.env[key]) process.env[key] = value.replace(/^['"]|['"]$/g, '');
  }
}
const sh = (cmd) => { try { return execSync(cmd, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim(); } catch { return ''; } };
const ignored = (p) => sh('git check-ignore "' + p + '"') !== '';
const add = (phase, name, ok, note) => results.push({ phase, name, ok: Boolean(ok), note: note || '' });
const count = (text, re) => (text.match(re) || []).length;
function walk(dir, out = []) {
  if (!fs.existsSync(dir)) return out;
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) { if (!['node_modules', 'dist', '.git', '.expo'].includes(e.name)) walk(p, out); }
    else out.push(p);
  }
  return out;
}
const webFiles = walk('apps/web/src').filter((f) => /\.(ts|tsx)$/.test(f));
const webText = webFiles.map(read).join('\n');
const apiFiles = walk('apps/api/backend').filter((f) => f.endsWith('.js') && !/server\.(min|dev)\.js$/.test(f));
const apiText = apiFiles.map(read).join('\n');
const server = read('apps/api/backend/server.js');
const status = async (url) => { try { const r = await fetch(url, { redirect: 'manual', signal: AbortSignal.timeout(20000) }); return r.status; } catch { return 0; } };

(async () => {
  // 1 Repo hygiene
  add(1, '.env.local is git-ignored', ignored('.env.local'));
  add(1, 'supabase/.temp is git-ignored', ignored('supabase/.temp/pooler-url'));
  const backups = fs.readdirSync('.').filter((n) => n.startsWith('supabase-migration-backup'));
  add(1, 'old data backup folder is git-ignored', backups.every((b) => ignored(b)), backups.join(', ') || 'no backup folder');
  add(1, 'old demo servers removed', !exists('apps/api/backend/server.min.js') && !exists('apps/api/backend/server.dev.js') && !exists('apps/api/backend/data.json'));
  const trackedEnv = sh('git ls-files').split(/\r?\n/).filter((f) => /(^|\/)\.env(\.|$)/.test(f) && !/example/.test(f));
  add(1, 'only safe env files are tracked', trackedEnv.every((f) => f.endsWith('.env.production')), trackedEnv.join(', ') || 'none');

  // 2 Sign-in security
  add(2, 'expired token signs the user out', /rawApiFetch/.test(read('apps/web/src/lib/apiClient.ts')));
  add(2, 'unused duplicate API clients removed', !exists('apps/web/src/lib/api.ts') && !exists('apps/web/src/assets/images/api.ts'));
  add(2, 'lockout after failed sign-ins', /MAX_FAILED_LOGINS/.test(server));
  add(2, 'password policy enforced on the server', /(length\s*<\s*8|minLength|at least 8|8 characters)/i.test(server));
  add(2, 'token has an expiry', /(exp\b|expiresIn|expires)/i.test(read('apps/api/backend/lib/auth.js')));

  // Database phases
  const db = new Client({ connectionString: process.env.DATABASE_URL, ssl: { rejectUnauthorized: false } });
  let dbOk = false;
  try { await db.connect(); dbOk = true; } catch (e) { add(3, 'database reachable', false, e.message); }
  if (dbOk) {
    const q = async (sql) => (await db.query(sql)).rows;
    const n = async (sql) => (await q(sql))[0].n;
    try {
      const have = new Set((await q("select tablename from pg_tables where schemaname='public'")).map((r) => r.tablename));
      const need = ['users','schools','courses','course_enrollments','resources','study_groups','group_enrollments','sessions','session_enrollments','audit_logs','content_reports','notifications','ai_interactions'];
      const missing = need.filter((t) => !have.has(t));
      add(3, 'all ERD tables exist', missing.length === 0, missing.length ? 'missing: ' + missing.join(', ') : need.length + ' of ' + need.length);
      const cols = async (t) => new Set((await q("select column_name from information_schema.columns where table_schema='public' and table_name='" + t + "'")).map((r) => r.column_name));
      const al = await cols('audit_logs');
      add(3, 'audit log has module, description, ip_address', ['module','description','ip_address'].every((c) => al.has(c)));
      const us = await cols('users');
      add(3, 'users have lockout and suspension fields', ['failed_login_count','locked_until','is_suspended','role'].every((c) => us.has(c)));
      add(3, 'audit trigger present', (await q("select 1 from pg_trigger where tgname='audit_logs_fill_defaults'")).length > 0);
      const noRls = await q("select tablename from pg_tables where schemaname='public' and not rowsecurity");
      add(3, 'row-level security on every table', noRls.length === 0, noRls.map((r) => r.tablename).join(', '));
      const localMig = exists('supabase/migrations') ? fs.readdirSync('supabase/migrations').filter((f) => f.endsWith('.sql')).length : 0;
      let applied = 'unknown';
      try { applied = await n('select count(*)::int as n from supabase_migrations.schema_migrations'); } catch (e) { applied = 'unreadable'; }
      add(3, 'local migrations match applied migrations', applied === localMig, 'local ' + localMig + ', applied ' + applied);

      const schools = await n('select count(*)::int n from schools');
      add(4, 'seven schools seeded', schools >= 7, schools + ' schools');
      const programs = await n('select count(*)::int n from programs');
      add(4, 'programmes seeded', programs > 0, programs + ' programmes');
      const courses = await n('select count(*)::int n from courses');
      const unlinked = await n('select count(*)::int n from courses where program_id is null');
      add(4, 'courses linked to a programme', courses > 0 && unlinked === 0, (courses - unlinked) + ' of ' + courses + ' linked');
      const resources = await n('select count(*)::int n from resources');
      add(4, 'learning resources seeded', resources > 0, resources + ' resources');
      const links = await n('select count(*)::int n from curated_links');
      add(4, 'curated links seeded', links > 0, links + ' links');

      const actions = (await q('select distinct action from audit_logs')).map((r) => r.action);
      add(13, 'audit log has recorded events', actions.length > 0, actions.join(', '));
      const groups = await n('select count(*)::int n from study_groups');
      const sessions = await n('select count(*)::int n from sessions');
      const usersN = await n('select count(*)::int n from users');
      add(24, 'demo data exists (groups, sessions, several users)', groups > 0 && sessions > 0 && usersN >= 3, groups + ' groups, ' + sessions + ' sessions, ' + usersN + ' users');
      const roles = (await q('select distinct role from users')).map((r) => r.role);
      add(24, 'student, moderator and admin accounts exist', ['student','moderator','admin'].every((r) => roles.includes(r)), roles.join(', '));
    } catch (e) { add(3, 'database checks ran without error', false, e.message); }
    await db.end();
  }

  // 5 Accounts and privacy
  const signup = read('apps/web/src/pages/SignUp.tsx');
  add(5, 'sign-up collects institution and programme', /(program|university)/i.test(signup));
  add(5, 'sign-up shows a privacy notice or consent', /(privacy|consent|terms)/i.test(signup));
  add(5, 'user can delete their own account', /app\.delete\('\/api\/(profile|me|account)/.test(server));
  add(5, 'user can export their data', /\/api\/(profile|me|account)\/export/.test(server));

  // 6-8 Courses, groups, sessions
  add(6, 'course enrol and withdraw routes', /app\.post\('\/api\/courses\/:id\/enroll'/.test(server) && /app\.delete\('\/api\/courses\/:id\/enroll'/.test(server));
  add(6, 'course search or filters in the UI', /(search|filter)/i.test(read('apps/web/src/pages/Courses.tsx')));
  add(7, 'group join and leave routes', /app\.post\('\/api\/groups\/:id\/enroll'/.test(server) && /app\.delete\('\/api\/groups\/:id\/enroll'/.test(server));
  add(7, 'capacity and join type enforced on the server', /capacity/.test(server) && /(join_type|joinType)/.test(server));
  add(7, 'group rules shown in the UI', /(group_rules|groupRules)/.test(read('apps/web/src/pages/GroupDetail.tsx')));
  add(8, 'session enrol and leave routes', /app\.post\('\/api\/sessions\/:id\/enroll'/.test(server) && /app\.delete\('\/api\/sessions\/:id\/enroll'/.test(server));
  add(8, 'session agenda and cancelled status supported', /agenda/.test(read('apps/web/src/pages/Sessions.tsx')) && /cancel/i.test(server));

  // 9 Resources and uploads
  const usesStorage = /(storage\.from|@supabase\/supabase-js|createClient)/.test(apiText);
  add(9, 'uploads stored in durable storage, not local disk', usesStorage, usesStorage ? 'cloud storage' : 'local disk: files vanish on Vercel');
  add(9, 'upload size and type limits', /(5\s*\*\s*1024\s*\*\s*1024|5 MiB|fileSize|MAX_UPLOAD)/i.test(server));

  // 10 Reporting and moderation
  add(10, 'report and moderation routes', /app\.post\('\/api\/reports'/.test(server) && /app\.patch\('\/api\/admin\/reports\/:id'/.test(server));
  const ri = server.indexOf("app.patch('/api/admin/reports/:id'");
  add(10, 'reporter is notified of the decision', ri >= 0 && /createNotification/.test(server.slice(ri, ri + 3500)));
  add(10, 'admin can suspend and restore accounts', /\/suspension'/.test(server));

  // 11 Live updates
  const poll = (f) => /(setInterval|usePolling|useLiveData)/.test(read(f));
  add(11, 'notification bell refreshes automatically', poll('apps/web/src/components/NotificationBell.tsx'));
  add(11, 'dashboard refreshes automatically', poll('apps/web/src/pages/Dashboard.tsx'));
  add(11, 'sessions page refreshes automatically', poll('apps/web/src/pages/Sessions.tsx'));

  // 12 AI
  add(12, 'AI requests are logged', count(server, /logAiInteraction/g) >= 3, count(server, /logAiInteraction/g) + ' references');
  add(12, 'AI page shows a privacy / verify-answers notice', /(privacy|personal (data|information)|verify|double-check)/i.test(read('apps/web/src/pages/StudyLinkAI.tsx')));
  add(12, 'AI replies can be reported', /\/api\/ai\/report/.test(server));

  // 13 Audit and admin
  add(13, 'audit log screen exists and is routed', exists('apps/web/src/pages/AuditLog.tsx') && /admin\/audit/.test(read('apps/web/src/App.tsx')));
  add(13, 'audit API supports filters and paging', /Figure 31/.test(server));
  const needed = ['sign_in','sign_in_failed','account_locked','user_suspended','profile_updated'];
  const present = needed.filter((a) => apiText.includes("'" + a + "'"));
  add(13, 'key events are written to the audit log', present.length === needed.length, 'found: ' + present.join(', '));

  // 14 Screens
  const pages = ['Home','Login','SignUp','Dashboard','Schools','Courses','CourseDetail','StudyGroups','GroupDetail','Sessions','LearningHub','Resources','StudyLinkAI','Profile','AdminUsers','ReportQueue','AuditLog','About','Contact'];
  const missingPages = pages.filter((p) => !exists('apps/web/src/pages/' + p + '.tsx'));
  add(14, 'all screens from the report exist', missingPages.length === 0, missingPages.length ? 'missing: ' + missingPages.join(', ') : pages.length + ' screens');

  // 15 Accessibility
  add(15, 'page language declared', /<html[^>]*lang=/i.test(read('apps/web/index.html')));
  const ariaCount = count(webText, /aria-[a-z]+/g);
  add(15, 'ARIA attributes used across the app', ariaCount >= 30, ariaCount + ' found');
  add(15, 'automated accessibility tooling (axe)', /axe/.test(read('package.json') + read('apps/web/package.json')));
  add(15, 'visible keyboard focus styles', /:focus-visible/.test(read('apps/web/src/App.css') + read('apps/web/src/workspace.css')));

  // 16 Performance
  let logoKb = -1;
  try { logoKb = Math.round(fs.statSync('apps/web/src/assets/images/studylinklogo.png').size / 1024); } catch (e) { logoKb = -1; }
  add(16, 'logo image under 200 KB', logoKb >= 0 && logoKb < 200, logoKb + ' KB');
  add(16, 'pages load on demand (code splitting)', /lazy\(/.test(read('apps/web/src/App.tsx')));

  // 17 Reliability
  add(17, 'error boundary catches page crashes', /(ErrorBoundary|componentDidCatch)/.test(webText));
  add(17, 'offline fallback in service worker', /offline/i.test(read('apps/web/public/sw.js')));

  // 18 Installable app
  add(18, 'manifest, service worker and both icons exist', ['manifest.webmanifest','sw.js','icons/studylink-192.png','icons/studylink-512.png'].every((f) => exists('apps/web/public/' + f)));
  add(18, 'in-app install button handled', /beforeinstallprompt/.test(webText));
  for (const p of ['/manifest.webmanifest', '/sw.js', '/icons/studylink-512.png', '/install']) { const s = await status(LIVE + p); add(18, 'live site serves ' + p, s === 200, 'HTTP ' + s); }

  // 19 Android and download
  let pkgName = '';
  try { pkgName = JSON.parse(read('apps/mobile/app.json')).expo.android.package || ''; } catch (e) { pkgName = ''; }
  add(19, 'Android package name set', pkgName !== '', pkgName);
  add(19, 'eas.json exists', exists('apps/mobile/eas.json'));
  const ai = server.indexOf('studylink-android.apk');
  add(19, 'APK route no longer says "not available"', ai >= 0 && !/410/.test(server.slice(Math.max(0, ai - 50), ai + 400)));
  const apkStatus = await status(LIVE + '/api/downloads/studylink-android.apk');
  add(19, 'live APK link gives a download or redirect', [200, 301, 302, 307, 308].includes(apkStatus), 'HTTP ' + apkStatus);

  // 20 Tests and traceability
  const testSrc = read('apps/api/scripts/test-api.js');
  add(20, 'API test script has many assertions', count(testSrc, /assert\./g) >= 40, count(testSrc, /assert\./g) + ' assertions');
  add(20, 'requirements traceability file exists', exists('docs/requirements-traceability.md'));
  add(20, 'test results record exists for the supervisor', exists('docs/test-results.md'));

  // 21 End-to-end tests
  add(21, 'Playwright configured', ['playwright.config.ts','playwright.config.js','playwright.config.mjs','apps/web/playwright.config.ts'].some(exists));
  add(21, 'end-to-end test files exist', ['e2e','tests/e2e','apps/web/e2e'].some(exists));

  // 22 Security hardening
  const rl = count(server, /RateLimiter/g);
  add(22, 'rate limiting on many routes', rl >= 8, rl + ' uses');
  add(22, 'security headers set', /(helmet|X-Content-Type-Options|Content-Security-Policy)/i.test(server + read('vercel.json')));
  add(22, 'CORS restricted to the site', /CORS_ORIGIN/.test(server));
  add(22, 'input validation library', /(zod|joi|express-validator|ajv)/.test(read('apps/api/package.json')));

  // 23 Deployment and CI
  add(23, 'CI runs tests on every push', /npm test/.test(read('.github/workflows/ci.yml')));
  add(23, 'old Render files removed', !exists('render.yaml'), exists('render.yaml') ? 'render.yaml still present' : '');
  let health = {};
  try { const r = await fetch(LIVE + '/api/health', { signal: AbortSignal.timeout(20000) }); health = await r.json(); } catch (e) { health = {}; }
  add(23, 'live API healthy and connected to the database', health.status === 'ok' && health.database === 'connected', JSON.stringify(health));
  const dirty = sh('git status --porcelain').split(/\r?\n/).filter(Boolean).length;
  add(23, 'all work committed', dirty === 0, dirty + ' uncommitted files');
  const ahead = sh('git rev-list --count @{u}..HEAD');
  add(23, 'all commits pushed to GitHub', ahead === '0', ahead === '' ? 'no upstream branch set' : ahead + ' commits not pushed');

  // 24 Docs and demo
  const readmeLen = read('README.md').length;
  add(24, 'README describes setup and deployment', readmeLen > 1500, readmeLen + ' characters');
  add(24, 'architecture document maps report figures to code', exists('docs/architecture.md'));
  add(24, 'demo script exists', exists('docs/DEMO_SCRIPT.md'));
  add(24, 'preflight check script exists', exists('scripts/preflight.mjs') || exists('scripts/preflight.js'));
  add(24, 'demo seed script exists', exists('scripts/seed-demo.mjs') || exists('scripts/seed-demo.js'));

  // Report
  const byPhase = {};
  for (const r of results) (byPhase[r.phase] = byPhase[r.phase] || []).push(r);
  let pass = 0;
  for (const p of Object.keys(byPhase).map(Number).sort((a, b) => a - b)) {
    const list = byPhase[p];
    const ok = list.filter((r) => r.ok).length;
    pass += ok;
    console.log('\nPHASE ' + p + ' - ' + NAMES[p] + '  [' + ok + '/' + list.length + ']');
    for (const r of list) console.log('  ' + (r.ok ? 'PASS' : 'FAIL') + '  ' + r.name + (r.note ? '  (' + r.note + ')' : ''));
  }
  console.log('\nTOTAL: ' + pass + ' of ' + results.length + ' checks pass');
})().catch((e) => { console.error('AUDIT FAILED:', e.message); process.exit(1); });
