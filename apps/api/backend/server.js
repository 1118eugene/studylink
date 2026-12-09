import crypto from 'node:crypto';
import express from 'express';
import 'express-async-errors';
import cors from 'cors';
import fs from 'fs';
import os from 'os';
import path from 'path';
import { fileURLToPath } from 'url';
import { Client } from 'pg';
import { createAuthToken, getBearerToken, hashPassword, isStrongPassword, verifyAuthToken, verifyPassword } from './lib/auth.js';
import {
  GoogleAuthNotConfiguredError,
  GoogleVerificationUnavailableError,
  InvalidGoogleIdentityError,
  verifyGoogleIdentityToken,
} from './lib/google-auth.js';
import { reportReasons } from '@studylink/shared';
import {
  createPromptSummary,
  getAiRequestRefusal,
  getAiGatewayStatus,
  isAiEnabled,
  prepareAiPrompt,
  requestStudyGuidance,
} from './ai/gateway.js';
import {
  deleteUserAccount,
  enrollInCourse,
  exportUserData,
  healthcheck,
  isLocalStore,
  listClassmates,
  listCourses,
  loadCourseDetails,
  loadUserProfile,
  query,
  updateUserProfile,
  withdrawFromCourse,
} from './lib/db.js';

const app = express();
app.set('trust proxy', 1);
const createClient = () => ({ storage: { from: () => ({ data: [] }) } });

const PORT = process.env.PORT || 4000;
const clientDistPath = path.resolve(process.cwd(), 'dist');
const clientIndexPath = path.join(clientDistPath, 'index.html');
const hasClientBuild = fs.existsSync(clientIndexPath);
const configuredOrigin = String(process.env.CORS_ORIGIN || '').trim();
const allowedOrigins = new Set(process.env.NODE_ENV === 'production'
  ? (configuredOrigin ? [configuredOrigin] : [])
  : [
    'http://localhost:5173',
    'http://127.0.0.1:5173',
    'http://localhost:8081',
    'http://127.0.0.1:8081',
    'http://localhost:19006',
    'http://127.0.0.1:19006',
    'http://localhost:4173',
    'http://127.0.0.1:4173',
    ...(configuredOrigin ? [configuredOrigin] : []),
  ]);

app.disable('x-powered-by');

app.use((req, res, next) => {
  const startedAt = Date.now();

  res.on('finish', () => {
    const duration = Date.now() - startedAt;
    // Keep logs compact so they remain readable in production terminals.
    console.log(`${req.method} ${req.path} ${res.statusCode} ${duration}ms`);
  });

  next();
});

app.use(
  cors({
    origin(origin, callback) {
      if (!origin || allowedOrigins.has(origin)) {
        callback(null, true);
      } else {
        callback(null, false);
      }
    },
  }),
);
app.use(express.json({ limit: '7mb' }));

function createRateLimiter(windowMs, maxRequests, getKey = (req) => req.ip || req.socket.remoteAddress || 'unknown') {
  const attempts = new Map();
  return (req, res, next) => {
    const now = Date.now();
    const key = getKey(req);
    const state = attempts.get(key);
    if (!state || now - state.startedAt >= windowMs) {
      attempts.set(key, { startedAt: now, count: 1 });
      return next();
    }
    if (state.count >= maxRequests) {
      res.setHeader('Retry-After', String(Math.ceil((windowMs - (now - state.startedAt)) / 1000)));
      return res.status(429).json({ message: 'Too many requests. Please wait and try again.' });
    }
    state.count += 1;
    if (attempts.size > 1000) {
      for (const [attemptKey, entry] of attempts) {
        if (now - entry.startedAt >= windowMs) attempts.delete(attemptKey);
      }
    }
    return next();
  };
}

const signupRateLimiter = createRateLimiter(15 * 60 * 1000, 10);
const loginRateLimiter = createRateLimiter(15 * 60 * 1000, 10);
const passwordRecoveryRateLimiter = createRateLimiter(15 * 60 * 1000, 10);
const googleAuthRateLimiter = createRateLimiter(15 * 60 * 1000, 30);
const reportRateLimiter = createRateLimiter(60 * 60 * 1000, 20);
const studentMessageRateLimiter = createRateLimiter(
  60 * 1000,
  30,
  (req) => req.user?.id ? `user:${req.user.id}` : req.ip || req.socket.remoteAddress || 'unknown',
);
const aiAskRateLimiter = createRateLimiter(
  60 * 1000,
  10,
  (req) => req.user?.id ? `user:${req.user.id}` : req.ip || req.socket.remoteAddress || 'unknown',
);
const uploadRateLimiter = createRateLimiter(60 * 60 * 1000, 30);
const maxUploadBytes = 5 * 1024 * 1024;
const allowedUploadExtensions = new Set(['.pdf', '.txt', '.md', '.doc', '.docx', '.ppt', '.pptx', '.png', '.jpg', '.jpeg', '.webp']);
const uploadResourceTypes = new Set(['note', 'pdf', 'podcast', 'mcq', 'past paper']);

function hasExpectedFileSignature(extension, buffer) {
  if (extension === '.pdf') return buffer.subarray(0, 5).toString('ascii') === '%PDF-';
  if (extension === '.png') return buffer.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]));
  if (extension === '.jpg' || extension === '.jpeg') return buffer.subarray(0, 3).equals(Buffer.from([255, 216, 255]));
  if (extension === '.webp') return buffer.subarray(0, 4).toString('ascii') === 'RIFF'
    && buffer.subarray(8, 12).toString('ascii') === 'WEBP';
  if (extension === '.doc' || extension === '.ppt') {
    return buffer.subarray(0, 8).equals(Buffer.from([208, 207, 17, 224, 161, 177, 26, 225]));
  }
  if (extension === '.docx' || extension === '.pptx') {
    return buffer.subarray(0, 2).toString('ascii') === 'PK';
  }
  if (extension === '.txt' || extension === '.md') {
    if (buffer.includes(0)) return false;
    try {
      new TextDecoder('utf-8', { fatal: true }).decode(buffer);
      return true;
    } catch {
      return false;
    }
  }
  return false;
}

// Simple in-memory cache for AI fetches (prototype) - key: `${courseCode}:${topic}` -> { ts, results }
const aiFetchCache = new Map();

// Helper to run an operation with a short-lived Postgres client if DATABASE_URL is provided.
async function withPgClient(fn) {
  const databaseUrl = process.env.DATABASE_URL;
  if (!databaseUrl) return null;
  const client = new Client({ connectionString: databaseUrl, ssl: { rejectUnauthorized: false } });
  await client.connect();
  try {
    return await fn(client);
  } finally {
    try { await client.end(); } catch (e) { /* ignore */ }
  }
}

async function getCuratedLinksFromDb(client, courseCode) {
  const res = await client.query('SELECT label, url, type, source, added_at, added_by, metadata FROM curated_links WHERE course_code = $1 ORDER BY added_at DESC;', [courseCode]);
  return res.rows.map((r) => ({ label: r.label, url: r.url, type: r.type, source: r.source, addedAt: r.added_at, addedBy: r.added_by, metadata: r.metadata }));
}

async function saveCuratedLinkToDb(client, courseCode, resource, addedBy) {
  const sql = `INSERT INTO curated_links (course_code, label, url, type, source, added_at, added_by, metadata) VALUES ($1,$2,$3,$4,$5,$6,$7,$8) RETURNING *;`;
  const metadata = { ...resource };
  delete metadata.label; delete metadata.url; delete metadata.type; delete metadata.source;
  const addedAt = new Date();
  const vals = [courseCode, resource.label || null, resource.url || null, resource.type || null, resource.source || null, addedAt, addedBy || null, metadata];
  const res = await client.query(sql, vals);
  return res.rows[0];
}

async function saveCurationFlagToDb(client, courseCode, resource, reason, flaggedBy) {
  const sql = `INSERT INTO curation_flags (course_code, url, reason, flagged_by, flagged_at, metadata) VALUES ($1,$2,$3,$4,$5,$6) RETURNING *;`;
  const metadata = { ...resource };
  delete metadata.label; delete metadata.url; delete metadata.type; delete metadata.source;
  const flaggedAt = new Date();
  const vals = [courseCode, resource.url || null, reason || null, flaggedBy || null, flaggedAt, metadata];
  const res = await client.query(sql, vals);
  return res.rows[0];
}

function toArray(value) {
  return Array.isArray(value) ? value : [];
}

function toNumber(value) {
  return Number(value) || 0;
}

function formatSessionDate(startsAt) {
  if (!startsAt) {
    return { time: '', date: '', dayOfWeek: '', month: '' };
  }

  const date = new Date(startsAt);
  if (Number.isNaN(date.getTime())) {
    return { time: '', date: '', dayOfWeek: '', month: '' };
  }

  return {
    time: date.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' }),
    date: String(date.getDate()).padStart(2, '0'),
    dayOfWeek: date.toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' }).toUpperCase(),
    month: date.toLocaleDateString('en-US', { month: 'short' }),
  };
}

function toPublicUser(row) {
  if (!row) {
    return null;
  }

  return {
    id: row.id,
    email: row.email,
    name: row.full_name,
    university: row.university || '',
    program: row.program || '',
    role: row.role || 'student',
    major: row.major || '',
    yearOfStudy: row.year_of_study || '',
    bio: row.bio || '',
    profileVisibility: row.profile_visibility || 'members',
    notificationPreferences: row.notification_preferences || { groups: true, sessions: true, moderation: true },
    status: row.status || (row.is_suspended ? 'suspended' : 'active'),
  };
}

function toGroupSummary(row) {
  return {
    id: row.id,
    name: row.name,
    description: row.description || '',
    goal: row.description || '',
    course: row.course_name || '',
    courseCode: row.course_code || '',
    meetingType: row.meeting_type || 'Hybrid',
    members: toNumber(row.member_count),
    isMember: Boolean(row.is_member),
    capacity: row.capacity ? Number(row.capacity) : null,
    joinType: row.join_type || 'open',
    image: row.image_url || '',
    ownerUserId: row.owner_user_id || null,
    joinRequirements: toArray(row.join_requirements),
    groupRules: toArray(row.group_rules),
    memberBenefits: toArray(row.member_benefits),
    newMemberSteps: toArray(row.new_member_steps),
    whoCanJoin: row.who_can_join || '',
    communicationChannel: row.communication_channel || '',
    scheduleNotes: row.schedule_notes || '',
    sessionCount: toNumber(row.session_count),
  };
}

function toSessionSummary(row) {
  const dateInfo = formatSessionDate(row.starts_at);

  return {
    id: row.id,
    title: row.title,
    startsAt: row.starts_at || null,
    time: dateInfo.time,
    location: row.location || '',
    group: row.group_name || '',
    groupId: row.group_id,
    courseCode: row.course_code || '',
    date: dateInfo.date,
    dayOfWeek: dateInfo.dayOfWeek,
    month: dateInfo.month,
    status: row.status || 'Upcoming',
    agenda: toArray(row.agenda),
    prepNotes: toArray(row.prep_notes),
    attendanceRules: toArray(row.attendance_rules),
    enrolledCount: toNumber(row.enrollment_count),
    isEnrolled: Boolean(row.is_enrolled),
    myRsvp: row.my_rsvp || null,
    canRsvp: Boolean(row.can_rsvp),
    createdByUserId: row.created_by_user_id || null,
    groupOwnerUserId: row.group_owner_user_id || null,
  };
}

const legacySampleResources = new Map([
  ['/assets/recursion.pdf', {
    title: 'Recursion in Computer Science',
    type: 'article',
    url: 'https://en.wikipedia.org/wiki/Recursion_(computer_science)',
  }],
  ['/assets/trees.pptx', {
    title: 'Binary Search Tree Visualization',
    type: 'interactive guide',
    url: 'https://www.cs.usfca.edu/~galles/visualization/BST.html',
  }],
]);

function toResourceSummary(row) {
  const legacySample = legacySampleResources.get(row.url);
  return {
    id: row.id,
    title: legacySample?.title || row.title,
    type: legacySample?.type || row.resource_type || row.type,
    url: legacySample?.url || row.url,
    description: row.description || '',
    usageNotes: row.usage_notes || '',
    audience: row.audience || '',
    sourceNote: row.source_note || '',
    courseCode: row.course_code || '',
    uploaderName: row.uploader_name || '',
    downloads: toNumber(row.download_count),
  };
}

async function findUserByEmail(email) {
  const result = await query(
    'SELECT id, email, full_name, university, program, role, password_hash, major, year_of_study, bio, is_suspended, status, profile_visibility, notification_preferences, failed_login_count, locked_until, auth_version FROM users WHERE lower(email) = lower($1) LIMIT 1;',
    [email],
  );
  return result.rows[0] || null;
}

async function findUserById(id) {
  const result = await query(
    'SELECT id, email, full_name, university, program, role, major, year_of_study, bio, is_suspended, status, profile_visibility, notification_preferences, auth_version FROM users WHERE id = $1 LIMIT 1;',
    [id],
  );
  return result.rows[0] || null;
}

async function requireAuth(req, res, next) {
  const token = getBearerToken(req.headers.authorization);
  const payload = verifyAuthToken(token);

  if (!payload) {
    return res.status(401).json({ message: 'Authentication required.' });
  }

  const user = await findUserById(Number(payload.sub));
  if (!user) {
    return res.status(401).json({ message: 'Authentication required.' });
  }
  if (Number(payload.authVersion ?? 0) !== Number(user.auth_version ?? 0)) {
    return res.status(401).json({ message: 'Authentication required.' });
  }
  if (user.is_suspended || user.status === 'suspended' || user.status === 'deleted') {
    return res.status(403).json({ message: 'This account has been suspended. Contact an administrator for help.' });
  }

  req.user = toPublicUser(user);
  req.auth = payload;
  return next();
}

function requireRole(...roles) {
  return (req, res, next) => {
    if (!req.user || !roles.includes(req.user.role)) {
      return res.status(403).json({ message: 'You do not have permission to access this resource.' });
    }
    return next();
  };
}

async function loadGroupById(id) {
  const result = await query(
    `SELECT
      g.*,
      (SELECT COUNT(*) FROM group_enrollments ge WHERE ge.group_id = g.id) AS member_count,
      (SELECT COUNT(*) FROM sessions s WHERE s.group_id = g.id) AS session_count
     FROM study_groups g
     WHERE g.id = $1
     LIMIT 1;`,
    [id],
  );

  return result.rows[0] || null;
}

async function loadSessionById(id) {
  const result = await query(
    `SELECT
      s.*,
      g.name AS group_name,
      g.course_code AS course_code,
      g.owner_user_id AS group_owner_user_id,
      (SELECT COUNT(*) FROM session_enrollments se WHERE se.session_id = s.id) AS enrollment_count
     FROM sessions s
     JOIN study_groups g ON g.id = s.group_id
     WHERE s.id = $1
     LIMIT 1;`,
    [id],
  );

  return result.rows[0] || null;
}

async function loadResourceById(id) {
  const result = await query(
    `SELECT
      r.*,
      u.full_name AS uploader_name,
      (SELECT COUNT(*) FROM resource_enrollments re WHERE re.resource_id = r.id) AS download_count
     FROM resources r
     LEFT JOIN users u ON u.id = r.created_by_user_id
     WHERE r.id = $1
     LIMIT 1;`,
    [id],
  );

  return result.rows[0] || null;
}

function canManageEntity(req, ownerUserId) {
  return req.user && (req.user.role === 'admin' || Number(ownerUserId) === Number(req.user.id));
}

function notificationEnabled(user, type) {
  return user.notificationPreferences?.[type] !== false;
}

async function createNotification(userId, type, title, message) {
  const recipient = await findUserById(userId);
  if (!recipient || !notificationEnabled(toPublicUser(recipient), type)) return;
  await query(
    `INSERT INTO notifications (user_id, type, title, message)
     VALUES ($1, $2, $3, $4)
     RETURNING id;`,
    [userId, type, title, message],
  );
}

async function notifyGroupMembers(groupId, actorId, title, message, type = 'sessions') {
  const group = await loadGroupById(groupId);
  if (!group) return;
  const members = await query('SELECT user_id FROM group_enrollments WHERE group_id = $1;', [groupId]);
  const recipients = new Set([
    Number(group.owner_user_id),
    ...members.rows.map((row) => Number(row.user_id)),
  ]);
  recipients.delete(Number(actorId));
  for (const userId of recipients) {
    if (userId > 0) await createNotification(userId, type, title, message);
  }
}

app.post('/api/auth/signup', signupRateLimiter, async (req, res) => {
  const { fullName, email, password } = req.body;
  const university = req.body?.institution ?? req.body?.university;
  const program = req.body?.programme ?? req.body?.program;

  if (req.body?.privacyAccepted !== true) {
    return res.status(400).json({ message: 'Please accept the privacy notice before creating an account.' });
  }
  if (typeof fullName !== 'string' || typeof email !== 'string' || typeof password !== 'string'
      || typeof university !== 'string' || typeof program !== 'string') {
    return res.status(400).json({ message: 'Name, email, password, institution, and programme are required.' });
  }
  const normalizedName = fullName.trim();
  const normalizedEmail = email.trim().toLowerCase();
  const normalizedUniversity = university.trim();
  const normalizedProgram = program.trim();
  if (normalizedName.length < 2 || normalizedName.length > 100
      || normalizedUniversity.length < 2 || normalizedUniversity.length > 160
      || normalizedProgram.length < 2 || normalizedProgram.length > 160) {
    return res.status(400).json({ message: 'Name, institution, and programme must be between 2 and 160 characters.' });
  }
  if (!isStrongPassword(password)) {
    return res.status(400).json({ message: 'Use a password of 12–128 characters with uppercase and lowercase letters, a number, and a symbol.' });
  }
  if (normalizedEmail.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail)) {
    return res.status(400).json({ message: 'Enter a valid email address.' });
  }

  const existingUser = await findUserByEmail(normalizedEmail);
  if (existingUser) {
    return res.status(409).json({ message: 'An account with that email already exists.' });
  }

  const passwordHash = hashPassword(password);
  const result = await query(
    `INSERT INTO users (email, full_name, password_hash, university, program, role, status)
     VALUES ($1, $2, $3, $4, $5, 'student', 'active')
     RETURNING id, email, full_name, university, program, role;`,
    [normalizedEmail, normalizedName, passwordHash, normalizedUniversity, normalizedProgram],
  );

  const user = toPublicUser(result.rows[0]);
  const token = createAuthToken(user);
  return res.status(201).json({ user, token });
});

app.post('/api/auth/google', googleAuthRateLimiter, async (req, res) => {
  if (typeof req.body?.credential !== 'string') {
    return res.status(400).json({ message: 'A Google sign-in credential is required.' });
  }
  if (req.body.portal !== undefined && !['student', 'admin'].includes(req.body.portal)) {
    return res.status(400).json({ message: 'The sign-in portal is invalid.' });
  }
  const portal = req.body.portal;

  let identity;
  try {
    identity = await verifyGoogleIdentityToken(req.body.credential);
  } catch (error) {
    if (error instanceof GoogleAuthNotConfiguredError) {
      return res.status(503).json({ message: 'Google sign-in is not configured for this deployment.' });
    }
    if (error instanceof InvalidGoogleIdentityError) {
      return res.status(401).json({ message: 'Google could not verify this sign-in. Please try again.' });
    }
    if (error instanceof GoogleVerificationUnavailableError) {
      return res.status(503).json({ message: 'Google identity verification is temporarily unavailable.' });
    }
    throw error;
  }

  const linkedUser = await query(
    `SELECT id, email, full_name, university, program, role, password_hash, major, year_of_study, bio,
            is_suspended, status, profile_visibility, notification_preferences, auth_version
     FROM users WHERE google_sub = $1 LIMIT 1;`,
    [identity.subject],
  );
  const linkedRecord = linkedUser.rows[0];
  if (linkedRecord) {
    const user = toPublicUser(linkedRecord);
    if ((portal === 'admin' && user.role !== 'admin')
        || (portal === 'student' && user.role === 'admin')) {
      return res.status(403).json({
        message: portal === 'admin'
          ? 'This Google account does not belong to an administrator account.'
          : 'Administrators must sign in through the administrator portal.',
      });
    }
    if (linkedRecord.is_suspended || user.status === 'suspended' || user.status === 'deleted') {
      await writeAudit({ req, actorId: user.id, module: 'auth', action: 'sign_in_failed', entityType: 'user', entityId: user.id, description: 'Google sign-in rejected for a suspended or deleted account.' });
      return res.status(403).json({ message: 'This account cannot sign in. Contact an administrator for help.' });
    }
    await writeAudit({ req, actorId: user.id, module: 'auth', action: 'sign_in', entityType: 'user', entityId: user.id, description: 'User signed in with Google.' });
    return res.json({ user, token: createAuthToken(user, linkedRecord.auth_version) });
  }

  if (portal === 'admin') {
    const adminAccount = await findUserByEmail(identity.email);
    if (!adminAccount || adminAccount.role !== 'admin') {
      return res.status(403).json({
        message: 'Google sign-in is available for existing administrator accounts only.',
      });
    }
    if (adminAccount.is_suspended || adminAccount.status === 'suspended' || adminAccount.status === 'deleted') {
      return res.status(403).json({ message: 'This account cannot sign in. Contact an administrator for help.' });
    }

    let linkedAccount;
    try {
      linkedAccount = await query(
        `UPDATE users SET google_sub = $1
         WHERE id = $2 AND google_sub IS NULL
         RETURNING id, email, full_name, university, program, role, password_hash, major, year_of_study, bio,
                   is_suspended, status, profile_visibility, notification_preferences, auth_version;`,
        [identity.subject, adminAccount.id],
      );
    } catch (error) {
      if (error?.code === '23505') {
        return res.status(409).json({ message: 'This Google account is already linked to another StudyLink account.' });
      }
      throw error;
    }

    let linkedAdmin = linkedAccount.rows[0];
    if (!linkedAdmin) {
      const currentLink = await query(
        `SELECT id, email, full_name, university, program, role, password_hash, major, year_of_study, bio,
                is_suspended, status, profile_visibility, notification_preferences, auth_version
         FROM users WHERE google_sub = $1 LIMIT 1;`,
        [identity.subject],
      );
      if (Number(currentLink.rows[0]?.id) !== Number(adminAccount.id)) {
        return res.status(409).json({ message: 'This administrator account is already linked to another Google account.' });
      }
      linkedAdmin = currentLink.rows[0];
    } else {
      await writeAudit({
        req,
        actorId: linkedAdmin.id,
        module: 'auth',
        action: 'google_identity_linked',
        entityType: 'user',
        entityId: linkedAdmin.id,
        description: 'Administrator linked a verified Google identity to their existing account.',
      });
    }

    const user = toPublicUser(linkedAdmin);
    await writeAudit({ req, actorId: user.id, module: 'auth', action: 'sign_in', entityType: 'user', entityId: user.id, description: 'Administrator signed in with Google.' });
    return res.json({ user, token: createAuthToken(user, linkedAdmin.auth_version) });
  }

  const university = typeof req.body.university === 'string' ? req.body.university.trim() : '';
  const program = typeof req.body.program === 'string' ? req.body.program.trim() : '';
  const fullName = identity.name || identity.email.split('@')[0];
  if (req.body.privacyAccepted !== true) {
    return res.status(400).json({ message: 'Please accept the privacy notice on the sign-up page before creating an account.' });
  }
  if (fullName.length < 2 || fullName.length > 100
      || university.length < 2 || university.length > 160
      || program.length < 2 || program.length > 160) {
    return res.status(400).json({ message: 'Enter a valid name, institution, and programme to create your account.' });
  }

  const existingEmail = await findUserByEmail(identity.email);
  if (existingEmail) {
    return res.status(409).json({
      message: 'An account already uses this email. Sign in with that account first; Google will not be linked automatically.',
    });
  }

  let result;
  try {
    result = await query(
      `INSERT INTO users (email, full_name, password_hash, university, program, role, status, google_sub)
       VALUES ($1, $2, NULL, $3, $4, 'student', 'active', $5)
       RETURNING id, email, full_name, university, program, role;`,
      [identity.email, fullName, university, program, identity.subject],
    );
  } catch (error) {
    if (error?.code === '23505') {
      return res.status(409).json({ message: 'This Google account is already registered. Please sign in instead.' });
    }
    throw error;
  }

  const user = toPublicUser(result.rows[0]);
  await writeAudit({ req, actorId: user.id, module: 'auth', action: 'sign_up', entityType: 'user', entityId: user.id, description: 'Student account created with Google.' });
  return res.status(201).json({ user, token: createAuthToken(user) });
});

const MAX_FAILED_LOGINS = 5;
const LOCKOUT_MINUTES = 15;

async function writeAudit({ req, actorId = null, module = 'system', action, entityType = 'system', entityId = '-', description = '', payload = {} }) {
  await query(
    `INSERT INTO audit_logs (actor_user_id, entity_type, entity_id, action, payload, module, description, ip_address)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8);`,
    [actorId, entityType, String(entityId), action, JSON.stringify(payload), module, description, (req && req.ip) || null],
  );
}

async function logAiInteraction(req, courseCode, topic, status = 'ok', latencyMs = null) {
  const questionLength = typeof topic === 'string' ? topic.length : 0;
  const safeCourseCode = /^[A-Za-z0-9_-]{1,20}$/.test(String(courseCode || ''))
    ? String(courseCode)
    : 'GENERAL';
  const result = await query(
    'INSERT INTO ai_interactions (user_id, course_code, prompt_summary, status) VALUES ($1, $2, $3, $4) RETURNING id;',
    [req.user ? req.user.id : null, safeCourseCode, createPromptSummary(topic), status],
  );
  console.log(`AI interaction ${JSON.stringify({
    userId: req.user ? req.user.id : null,
    courseCode: safeCourseCode,
    questionLength,
    timestamp: new Date().toISOString(),
    status,
    latencyMs,
  })}`);
  const replyId = Number(result.rows[0]?.id);
  if (!Number.isSafeInteger(replyId) || replyId < 1) {
    throw new Error('AI interaction ID could not be persisted safely.');
  }
  return replyId;
}
app.post('/api/auth/login', loginRateLimiter, async (req, res) => {
  const { email, password } = req.body;
  const normalizedEmail = typeof email === 'string' ? email.trim() : '';
  const suppliedPassword = typeof password === 'string' ? password : '';

  if (!normalizedEmail || !suppliedPassword) {
    return res.status(400).json({ message: 'Email and password are required.' });
  }

  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail)) {
    return res.status(400).json({ message: 'Enter a valid email address.' });
  }

  const userRecord = await findUserByEmail(normalizedEmail);

  if (userRecord && userRecord.status === 'deleted') {
    await writeAudit({ req, module: 'auth', action: 'sign_in_failed', description: 'Rejected sign-in for a deleted account.' });
    return res.status(401).json({ message: 'Invalid email or password.' });
  }

  if (userRecord && userRecord.locked_until && new Date(userRecord.locked_until) > new Date()) {
    await writeAudit({ req, actorId: userRecord.id, module: 'auth', action: 'sign_in_blocked', entityType: 'user', entityId: userRecord.id, description: 'Sign-in attempt while the account is temporarily locked.' });
    return res.status(429).json({ message: `Too many failed attempts. Try again in ${LOCKOUT_MINUTES} minutes.` });
  }

  const passwordOk = Boolean(userRecord && userRecord.password_hash && verifyPassword(suppliedPassword, userRecord.password_hash));

  if (userRecord && passwordOk && (Number(userRecord.failed_login_count) > 0 || userRecord.locked_until)) {
    await query('UPDATE users SET failed_login_count = 0, locked_until = NULL WHERE id = $1;', [userRecord.id]);
  }

  if (!passwordOk) {
    if (userRecord) {
      const attempts = Number(userRecord.failed_login_count || 0) + 1;
      const lock = attempts >= MAX_FAILED_LOGINS;
      await query(
        'UPDATE users SET failed_login_count = $1, locked_until = $2 WHERE id = $3;',
        [lock ? 0 : attempts, lock ? new Date(Date.now() + LOCKOUT_MINUTES * 60 * 1000) : null, userRecord.id],
      );
      await writeAudit({ req, actorId: userRecord.id, module: 'auth', action: lock ? 'account_locked' : 'sign_in_failed', entityType: 'user', entityId: userRecord.id, description: lock ? `Account locked for ${LOCKOUT_MINUTES} minutes after ${MAX_FAILED_LOGINS} failed sign-ins.` : `Failed sign-in attempt ${attempts} of ${MAX_FAILED_LOGINS}.` });
    } else {
      await writeAudit({ req, module: 'auth', action: 'sign_in_failed', description: 'Failed sign-in for an unknown email address.' });
    }
    return res.status(401).json({ message: 'Invalid email or password.' });
  }

  const user = toPublicUser(userRecord);
  if (userRecord.is_suspended || userRecord.status === 'suspended') {
    await writeAudit({ req, actorId: userRecord.id, module: 'auth', action: 'sign_in_failed', entityType: 'user', entityId: userRecord.id, description: 'Sign-in rejected for a suspended account.' });
    return res.status(403).json({ message: 'This account has been suspended. Contact an administrator for help.' });
  }
  await writeAudit({ req, actorId: user.id, module: 'auth', action: 'sign_in', entityType: 'user', entityId: user.id, description: 'User signed in successfully.' });
  const token = createAuthToken(user, userRecord.auth_version);
  return res.json({ user, token });
});

app.post('/api/auth/forgot-password', passwordRecoveryRateLimiter, async (req, res) => {
  const email = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
  if (!email || email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return res.status(400).json({ message: 'Enter a valid email address.' });
  }

  const { RESEND_API_KEY, RESET_EMAIL_FROM, FRONTEND_URL } = process.env;
  if (!RESEND_API_KEY || !RESET_EMAIL_FROM || !FRONTEND_URL) {
    return res.status(503).json({ message: 'Password recovery email is not configured.' });
  }
  if (!process.env.DATABASE_URL) {
    return res.status(503).json({ message: 'Password recovery requires a database connection.' });
  }

  let frontend;
  try {
    frontend = new URL(FRONTEND_URL);
    const isLocalHttp = frontend.protocol === 'http:' && ['localhost', '127.0.0.1'].includes(frontend.hostname);
    if ((!isLocalHttp && frontend.protocol !== 'https:') || frontend.username || frontend.password) {
      throw new Error('Unsupported frontend URL.');
    }
  } catch {
    return res.status(503).json({ message: 'Password recovery is not configured correctly.' });
  }

  try {
    const resetRequest = await withPgClient(async (client) => {
      await client.query('BEGIN');
      try {
        const account = await client.query(
          `SELECT id, email
           FROM users
           WHERE lower(email) = $1 AND status = 'active' AND password_hash IS NOT NULL
           LIMIT 1`,
          [email],
        );
        if (!account.rows.length) {
          await client.query('COMMIT');
          return null;
        }

        const user = account.rows[0];
        await client.query('SELECT pg_advisory_xact_lock($1::bigint)', [user.id]);
        const recentRequest = await client.query(
          `SELECT 1 FROM password_reset_tokens
           WHERE user_id = $1 AND created_at > NOW() - INTERVAL '10 minutes'
           LIMIT 1`,
          [user.id],
        );
        if (recentRequest.rows.length) {
          await client.query('COMMIT');
          return null;
        }

        const token = crypto.randomBytes(32).toString('hex');
        const tokenHash = crypto.createHash('sha256').update(token).digest('hex');
        await client.query(
          'UPDATE password_reset_tokens SET used_at = NOW() WHERE user_id = $1 AND used_at IS NULL',
          [user.id],
        );
        await client.query(
          `INSERT INTO password_reset_tokens (user_id, token_hash, expires_at)
           VALUES ($1, $2, NOW() + INTERVAL '30 minutes')`,
          [user.id, tokenHash],
        );
        await client.query('COMMIT');
        return { email: user.email, token, tokenHash };
      } catch (error) {
        await client.query('ROLLBACK');
        throw error;
      }
    });

    if (!resetRequest) {
      return res.status(202).json({
        message: 'If an active password-based account matches that email, a reset link will be sent.',
      });
    }

    const resetUrl = new URL('/reset-password', frontend.origin);
    resetUrl.hash = `token=${encodeURIComponent(resetRequest.token)}`;
    const emailResponse = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${RESEND_API_KEY}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        from: RESET_EMAIL_FROM,
        to: [resetRequest.email],
        subject: 'Reset your StudyLink password',
        text: `A password reset was requested for your StudyLink account.\n\nReset your password here:\n${resetUrl.toString()}\n\nThis link expires in 30 minutes and can be used only once. If you did not request this, ignore this email.`,
      }),
      signal: AbortSignal.timeout(10_000),
    });

    if (!emailResponse.ok) {
      await withPgClient((client) => client.query(
        'DELETE FROM password_reset_tokens WHERE token_hash = $1',
        [resetRequest.tokenHash],
      ));
      console.error('Password reset email delivery failed.');
      return res.status(503).json({ message: 'Unable to send recovery email. Please try again later.' });
    }

    return res.status(202).json({
      message: 'If an active password-based account matches that email, a reset link will be sent.',
    });
  } catch (error) {
    console.error('Password recovery request failed:', error instanceof Error ? error.message : 'unknown error');
    return res.status(500).json({ message: 'Password recovery is temporarily unavailable.' });
  }
});

app.post('/api/auth/reset-password', passwordRecoveryRateLimiter, async (req, res) => {
  const { token, newPassword } = req.body || {};
  if (typeof token !== 'string' || !/^[a-f0-9]{64}$/.test(token) || !isStrongPassword(newPassword)) {
    return res.status(400).json({
      message: 'Invalid reset link or password. Use 12–128 characters with uppercase and lowercase letters, a number, and a symbol.',
    });
  }

  if (!process.env.DATABASE_URL) {
    return res.status(503).json({ message: 'Password recovery requires a database connection.' });
  }

  const tokenHash = crypto.createHash('sha256').update(token).digest('hex');
  try {
    const updatedUserId = await withPgClient(async (client) => {
      await client.query('BEGIN');
      try {
        const candidate = await client.query(
          `SELECT id, user_id
           FROM password_reset_tokens
           WHERE token_hash = $1 AND used_at IS NULL AND expires_at > NOW()`,
          [tokenHash],
        );
        if (!candidate.rows.length) {
          await client.query('ROLLBACK');
          return null;
        }

        const { id: tokenId, user_id: userId } = candidate.rows[0];
        await client.query('SELECT pg_advisory_xact_lock($1::bigint)', [userId]);
        const resetToken = await client.query(
          `SELECT id
           FROM password_reset_tokens
           WHERE id = $1 AND token_hash = $2 AND used_at IS NULL AND expires_at > NOW()
           FOR UPDATE`,
          [tokenId, tokenHash],
        );
        if (!resetToken.rows.length) {
          await client.query('ROLLBACK');
          return null;
        }

        const result = await client.query(
          `UPDATE users
           SET password_hash = $1, auth_version = auth_version + 1, updated_at = NOW()
           WHERE id = $2 AND status = 'active' AND password_hash IS NOT NULL
           RETURNING id`,
          [hashPassword(newPassword), userId],
        );
        if (!result.rows.length) {
          await client.query('ROLLBACK');
          return null;
        }

        await client.query(
          'UPDATE password_reset_tokens SET used_at = NOW() WHERE user_id = $1 AND used_at IS NULL',
          [userId],
        );
        await client.query('COMMIT');
        return Number(userId);
      } catch (error) {
        await client.query('ROLLBACK');
        throw error;
      }
    });

    if (updatedUserId === null) {
      return res.status(400).json({ message: 'This reset link is invalid or has expired.' });
    }
    if (!Number.isSafeInteger(updatedUserId)) throw new Error('Reset password user ID was not safe.');

    await writeAudit({
      req,
      actorId: updatedUserId,
      module: 'auth',
      action: 'password_reset',
      entityType: 'user',
      entityId: updatedUserId,
      description: 'User reset their password using a recovery link.',
    });
    return res.json({ message: 'Password reset successfully. You can now sign in.' });
  } catch (error) {
    console.error('Password reset failed:', error instanceof Error ? error.message : 'unknown error');
    return res.status(500).json({ message: 'Unable to reset password.' });
  }
});

app.get('/api/auth/me', requireAuth, (req, res) => {
  return res.json({ user: req.user });
});

app.post('/api/auth/logout', (_req, res) => {
  return res.json({ message: 'Logged out successfully.' });
});

function getPublicAiProviderStatus() {
  const gateway = getAiGatewayStatus();
  const providerReady = gateway.enabled && gateway.configured;
  return {
    actor: 'external-ai-provider',
    actorType: 'external service',
    connected: false,
    lastSeenAt: null,
    statusCheckedAt: new Date().toISOString(),
    enabled: gateway.enabled,
    configured: gateway.configured,
    mode: providerReady ? 'provider-gateway' : 'not-configured',
    responseSource: providerReady ? 'External provider through StudyLink gateway' : 'No AI response until a server provider is configured',
    externalRequestsTracked: false,
    promptPrivacy: providerReady
      ? 'StudyLink redacts detected personal data before sending a question through its server-side gateway.'
      : 'Questions are not sent to an external AI provider while AI is disabled or unconfigured.',
  };
}

app.get('/api/ai/status', (_req, res) => {
  return res.json({ provider: getPublicAiProviderStatus() });
});

app.get('/api/downloads/studylink-android.apk', (_req, res) => {
  const installOrigin = String(process.env.CORS_ORIGIN || '').split(',')[0].trim();
  const installUrl = installOrigin ? `${installOrigin.replace(/\/+$/, '')}/install` : '/install';
  return res.redirect(302, installUrl);
});

app.get('/api/profile', requireAuth, async (req, res) => {
  const profile = await loadUserProfile(req.user.id);
  if (!profile) {
    return res.status(404).json({ message: 'Profile not found.' });
  }

  return res.json(profile);
});

const deleteProfileHandler = async (req, res) => {
  const deleted = await deleteUserAccount(req.user.id);
  if (!deleted) {
    return res.status(404).json({ message: 'Profile not found.' });
  }

  await writeAudit({
    req,
    actorId: req.user.id,
    module: 'privacy',
    action: 'account_deleted',
    entityType: 'user',
    entityId: req.user.id,
    description: 'User requested deletion of their own account and data.',
    payload: { accountDeleted: true },
  });

  return res.status(200).json({ message: 'Your account has been deleted.' });
};

app.get('/api/profile/export', requireAuth, async (req, res) => {
  const exportData = await exportUserData(req.user.id);
  if (!exportData) {
    return res.status(404).json({ message: 'Profile not found.' });
  }

  return res.json(exportData);
});
app.get('/api/me/export', requireAuth, async (req, res) => {
  return res.json(await exportUserData(req.user.id));
});
app.get('/api/account/export', requireAuth, async (req, res) => {
  return res.json(await exportUserData(req.user.id));
});

app.delete('/api/profile', requireAuth, deleteProfileHandler);
app.delete('/api/me', requireAuth, deleteProfileHandler);
app.delete('/api/account', requireAuth, deleteProfileHandler);

app.patch('/api/profile', requireAuth, async (req, res) => {
  const preferences = req.body?.notificationPreferences;
  if (preferences !== undefined && (!preferences || typeof preferences !== 'object' || Array.isArray(preferences)
      || ['groups', 'sessions', 'moderation'].some((key) => typeof preferences[key] !== 'boolean'))) {
    return res.status(400).json({ message: 'Notification preferences must contain boolean groups, sessions, and moderation values.' });
  }
  if (req.body?.profileVisibility !== undefined && !['members', 'private'].includes(req.body.profileVisibility)) {
    return res.status(400).json({ message: 'Profile visibility must be members or private.' });
  }
  const profile = await updateUserProfile(req.user.id, req.body || {});
  if (!profile) {
    return res.status(404).json({ message: 'Profile not found.' });
  }

  const updatedFields = [
    'name',
    'university',
    'major',
    'program',
    'yearOfStudy',
    'bio',
    'profileVisibility',
    'notificationPreferences',
  ].filter((field) => Object.prototype.hasOwnProperty.call(req.body || {}, field));
  if (updatedFields.length > 0) {
    await query(
      `INSERT INTO audit_logs (actor_user_id, entity_type, entity_id, action, payload, module, description, ip_address)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8);`,
      [req.user.id, 'user', String(req.user.id), 'profile_updated', JSON.stringify({ fields: updatedFields }), 'profile', 'User profile fields updated.', req.ip || null],
    );
  }

  return res.json(profile);
});

app.get('/api/classmates', requireAuth, async (req, res) => {
  const classmates = await listClassmates({
    viewerUserId: req.user.id,
    search: req.query.search || '',
    courseCode: req.query.courseCode || '',
  });

  return res.json({ classmates });
});

app.get('/api/courses', requireAuth, async (req, res) => {
  const searchValue = req.query.search ?? req.query.q;
  const search = typeof searchValue === 'string' ? searchValue.trim().toLowerCase() : '';
  const school = typeof req.query.school === 'string' ? req.query.school.trim().toLowerCase() : '';
  const programValue = req.query.program ?? req.query.programme;
  const program = typeof programValue === 'string' ? programValue.trim().toLowerCase() : '';
  const courses = (await listCourses(req.user.id)).filter((course) => {
    const searchMatch = !search || [course.code, course.title, course.school, course.program]
      .some((value) => String(value || '').toLowerCase().includes(search));
    const schoolMatch = !school || String(course.school || '').toLowerCase() === school;
    const programMatch = !program || String(course.program || '').toLowerCase() === program;
    return searchMatch && schoolMatch && programMatch;
  });
  return res.json({ courses });
});

app.get('/api/courses/:id', requireAuth, async (req, res) => {
  const course = await loadCourseDetails(req.params.id, req.user.id);
  if (!course) {
    return res.status(404).json({ message: 'Course not found.' });
  }

  if (req.user.role === 'student') {
    await query(
      `INSERT INTO learning_activity (user_id, resource_id, resource_title)
       VALUES ($1, NULL, $2);`,
      [req.user.id, `${course.code} - ${course.title}`],
    );
  }

  return res.json({ course });
});

app.post('/api/courses/:id/enroll', requireAuth, async (req, res) => {
  const course = await enrollInCourse(Number(req.params.id), req.user.id);
  if (!course) {
    return res.status(404).json({ message: 'Course not found.' });
  }

  return res.json({ course });
});

app.delete('/api/courses/:id/enroll', requireAuth, async (req, res) => {
  const course = await withdrawFromCourse(Number(req.params.id), req.user.id);
  if (!course) {
    return res.status(404).json({ message: 'Course not found.' });
  }
  return res.json({ course });
});

app.get('/api/notifications', requireAuth, async (req, res) => {
  const result = await query(
    `SELECT id, type, title, message, created_at, read_at
     FROM notifications WHERE user_id = $1
     ORDER BY created_at DESC LIMIT 100;`,
    [req.user.id],
  );
  return res.json({ notifications: result.rows });
});

app.patch('/api/notifications/:id/read', requireAuth, async (req, res) => {
  const result = await query(
    `UPDATE notifications SET read_at = NOW()
     WHERE id = $1 AND user_id = $2 RETURNING id;`,
    [Number(req.params.id), req.user.id],
  );
  if (!result.rows[0]) return res.status(404).json({ message: 'Notification not found.' });
  return res.json({ ok: true });
});

app.delete('/api/notifications', requireAuth, async (req, res) => {
  await query('DELETE FROM notifications WHERE user_id = $1;', [req.user.id]);
  return res.status(204).send();
});

app.get('/api/admin/users', requireAuth, requireRole('admin'), async (_req, res) => {
  const result = await query(
    `SELECT id, full_name, email, role, is_suspended, status, created_at
     FROM users ORDER BY created_at DESC, id DESC;`,
  );
  return res.json({ users: result.rows });
});

app.patch('/api/admin/users/:id/role', requireAuth, requireRole('admin'), async (req, res) => {
  const userId = Number(req.params.id);
  const role = req.body?.role;
  if (!Number.isSafeInteger(userId) || userId < 1 || !['student', 'admin'].includes(role)) {
    return res.status(400).json({ message: 'A valid user and role are required.' });
  }

  const postgresResult = await withPgClient(async (client) => {
    await client.query('BEGIN;');
    try {
      await client.query('LOCK TABLE users IN SHARE ROW EXCLUSIVE MODE;');
      const target = (await client.query('SELECT id, role FROM users WHERE id = $1 LIMIT 1;', [userId])).rows[0];
      if (!target) {
        await client.query('ROLLBACK;');
        return { status: 404, body: { message: 'User not found.' } };
      }
      if (target.role === 'admin' && role !== 'admin') {
        const admins = await client.query('SELECT COUNT(*) AS count FROM users WHERE role = $1;', ['admin']);
        if (Number(admins.rows[0]?.count || 0) <= 1) {
          await client.query('ROLLBACK;');
          return { status: 409, body: { message: 'At least one administrator must remain.' } };
        }
        if (userId === Number(req.user.id)) {
          await client.query('ROLLBACK;');
          return { status: 400, body: { message: 'You cannot demote your own administrator account.' } };
        }
      }
      await client.query('UPDATE users SET role = $1 WHERE id = $2;', [role, userId]);
      await client.query(
        `INSERT INTO audit_logs (actor_user_id, entity_type, entity_id, action, payload, module, description, ip_address)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8);`,
        [req.user.id, 'user', String(userId), 'user_role_changed', JSON.stringify({ from: target.role, to: role }), 'users', `Changed user role from ${target.role} to ${role}.`, req.ip || null],
      );
      await client.query('COMMIT;');
      return { status: 200, body: { id: userId, role } };
    } catch (error) {
      await client.query('ROLLBACK;');
      throw error;
    }
  });
  if (postgresResult) return res.status(postgresResult.status).json(postgresResult.body);

  const target = await findUserById(userId);
  if (!target) return res.status(404).json({ message: 'User not found.' });
  if (target.role === 'admin' && role !== 'admin') {
    const admins = await query('SELECT COUNT(*) AS count FROM users WHERE role = $1;', ['admin']);
    if (Number(admins.rows[0]?.count || 0) <= 1) {
      return res.status(409).json({ message: 'At least one administrator must remain.' });
    }
    if (userId === Number(req.user.id)) {
      return res.status(400).json({ message: 'You cannot demote your own administrator account.' });
    }
  }

  await query('UPDATE users SET role = $1 WHERE id = $2;', [role, userId]);
  await query(
    `INSERT INTO audit_logs (actor_user_id, entity_type, entity_id, action, payload, module, description, ip_address)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8);`,
    [req.user.id, 'user', String(userId), 'user_role_changed', JSON.stringify({ from: target.role, to: role }), 'users', `Changed user role from ${target.role} to ${role}.`, req.ip || null],
  );
  return res.json({ id: userId, role });
});

// Audit log listing with filters and paging (report Figure 31)
app.get('/api/admin/audit', requireAuth, requireRole('admin'), async (req, res) => {
  const limit = Math.min(Math.max(Number.parseInt(String(req.query.limit ?? '50'), 10) || 50, 1), 200);
  const offset = Math.max(Number.parseInt(String(req.query.offset ?? '0'), 10) || 0, 0);
  const conditions = [];
  const params = [];
  const moduleName = typeof req.query.module === 'string' ? req.query.module.trim() : '';
  const actionName = typeof req.query.action === 'string' ? req.query.action.trim() : '';
  if (moduleName) { params.push(moduleName); conditions.push(`a.module = $${params.length}`); }
  if (actionName) { params.push(actionName); conditions.push(`a.action = $${params.length}`); }
  const where = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';
  const countResult = await query(`SELECT COUNT(*)::int AS total FROM audit_logs a ${where};`, params);
  params.push(limit, offset);
  const result = await query(
    `SELECT a.id, a.actor_user_id, u.full_name AS actor_name, a.entity_type, a.entity_id,
            a.action, a.module, a.description, a.ip_address, a.payload, a.created_at
     FROM audit_logs a
     LEFT JOIN users u ON u.id = a.actor_user_id
     ${where}
     ORDER BY a.created_at DESC, a.id DESC
     LIMIT $${params.length - 1} OFFSET $${params.length};`,
    params,
  );
  return res.json({ events: result.rows, total: countResult.rows[0]?.total ?? 0, limit, offset });
});

app.get('/api/admin/ai-provider', requireAuth, requireRole('admin'), async (_req, res) => {
  const databaseCounts = await withPgClient(async (client) => {
    const [linksResult, flagsResult, recentLinksResult, recentFlagsResult] = await Promise.all([
      client.query('SELECT COUNT(*)::int AS count FROM curated_links;'),
      client.query('SELECT COUNT(*)::int AS count FROM curation_flags;'),
      client.query(
        'SELECT course_code, label, url, type, source, added_at, added_by FROM curated_links ORDER BY added_at DESC NULLS LAST LIMIT 20;',
      ),
      client.query(
        'SELECT course_code, url, reason, flagged_by, flagged_at FROM curation_flags ORDER BY flagged_at DESC LIMIT 20;',
      ),
    ]);
    return {
      curatedLinks: Number(linksResult.rows[0]?.count || 0),
      flaggedLinks: Number(flagsResult.rows[0]?.count || 0),
      recentLinks: recentLinksResult.rows.map((row) => ({
        courseCode: row.course_code,
        label: row.label || '',
        url: row.url || '',
        type: row.type || '',
        source: row.source || '',
        addedAt: row.added_at,
        addedBy: row.added_by || '',
      })),
      recentFlags: recentFlagsResult.rows.map((row) => ({
        courseCode: row.course_code || '',
        url: row.url || '',
        reason: row.reason || '',
        flaggedAt: row.flagged_at,
        flaggedBy: row.flagged_by || '',
      })),
    };
  });

  let counts = databaseCounts;
  if (!counts) {
    const linksPath = path.join(process.cwd(), 'backend', 'curated_links.json');
    const flagsPath = path.join(process.cwd(), 'backend', 'curation_flags.json');
    const savedLinks = fs.existsSync(linksPath) ? JSON.parse(fs.readFileSync(linksPath, 'utf8')) : {};
    const savedFlags = fs.existsSync(flagsPath) ? JSON.parse(fs.readFileSync(flagsPath, 'utf8')) : [];
    const recentLinks = Object.entries(savedLinks || {})
      .flatMap(([courseCode, entries]) => (Array.isArray(entries) ? entries.map((entry) => ({ ...entry, courseCode })) : []))
      .sort((left, right) => new Date(right.addedAt || 0).getTime() - new Date(left.addedAt || 0).getTime())
      .slice(0, 20);
    const recentFlags = (Array.isArray(savedFlags) ? savedFlags : [])
      .slice()
      .sort((left, right) => new Date(right.flaggedAt || 0).getTime() - new Date(left.flaggedAt || 0).getTime())
      .slice(0, 20);
    counts = {
      curatedLinks: Object.values(savedLinks || {}).reduce(
        (total, entries) => total + (Array.isArray(entries) ? entries.length : 0),
        0,
      ),
      flaggedLinks: Array.isArray(savedFlags) ? savedFlags.length : 0,
      recentLinks,
      recentFlags,
    };
  }

  return res.json({
    provider: {
      ...getPublicAiProviderStatus(),
      ...counts,
    },
  });
});

app.patch('/api/admin/users/:id/suspension', requireAuth, requireRole('admin'), async (req, res) => {
  const userId = Number(req.params.id);
  const suspended = req.body?.suspended;
  if (!Number.isSafeInteger(userId) || userId < 1 || typeof suspended !== 'boolean') {
    return res.status(400).json({ message: 'A valid user and suspension state are required.' });
  }
  if (userId === Number(req.user.id) && suspended) {
    return res.status(400).json({ message: 'You cannot suspend your own administrator account.' });
  }
  const target = await findUserById(userId);
  if (!target) return res.status(404).json({ message: 'User not found.' });
  if (target.role === 'admin') return res.status(409).json({ message: 'Administrator accounts cannot be suspended here.' });
  await query('UPDATE users SET is_suspended = $1, status = $2 WHERE id = $3;', [suspended, suspended ? 'suspended' : 'active', userId]);
  await writeAudit({
    req,
    actorId: req.user.id,
    module: 'users',
    action: suspended ? 'user_suspended' : 'user_unsuspended',
    entityType: 'user',
    entityId: userId,
    description: suspended ? 'Suspended user account.' : 'Reactivated user account.',
  });
  return res.json({ id: userId, suspended });
});

app.post('/api/contact', async (req, res) => {
  const { name, email, subject, message } = req.body;

  if (!name || !email || !message) {
    return res.status(400).json({ message: 'Name, email, and message are required.' });
  }

  await query(
    `INSERT INTO contact_messages (name, email, subject, message)
     VALUES ($1, $2, $3, $4);`,
    [String(name).trim(), String(email).trim(), subject ? String(subject).trim() : null, String(message).trim()],
  );

  return res.json({ message: 'Contact request received. Our team will follow up shortly.' });
});

app.get('/api/groups', requireAuth, async (req, res) => {
  const result = await query(
    `SELECT
      g.*,
      (SELECT COUNT(*) FROM group_enrollments ge WHERE ge.group_id = g.id) AS member_count,
      (SELECT COUNT(*) FROM sessions s WHERE s.group_id = g.id) AS session_count,
      (g.owner_user_id = $1 OR EXISTS(
        SELECT 1 FROM group_enrollments mine WHERE mine.group_id = g.id AND mine.user_id = $1
      )) AS is_member
     FROM study_groups g
     ORDER BY g.created_at DESC, g.id DESC;`,
    [req.user.id],
  );

  return res.json({ groups: result.rows.map(toGroupSummary) });
});

app.get('/api/groups/:id', requireAuth, async (req, res) => {
  const id = Number(req.params.id);
  const groupRow = await loadGroupById(id);
  if (!groupRow) {
    return res.status(404).json({ message: 'Group not found' });
  }

  const sessionsResult = await query(
    `SELECT
      s.*,
      g.name AS group_name,
      g.course_code AS course_code,
      (SELECT COUNT(*) FROM session_enrollments se WHERE se.session_id = s.id) AS enrollment_count
     FROM sessions s
     JOIN study_groups g ON g.id = s.group_id
     WHERE s.group_id = $1
     ORDER BY s.starts_at ASC NULLS LAST, s.id ASC;`,
    [id],
  );

  const membersResult = await query(
    `SELECT
      u.id,
      u.email,
      u.full_name AS name,
      ge.joined_at AS enrolled_at
     FROM group_enrollments ge
     JOIN users u ON u.id = ge.user_id
     WHERE ge.group_id = $1
     ORDER BY ge.joined_at ASC;`,
    [id],
  );

  return res.json({
    group: {
      ...toGroupSummary(groupRow),
      isMember: membersResult.rows.some((member) => Number(member.id) === Number(req.user.id)),
      sessions: sessionsResult.rows.map(toSessionSummary),
      membersList: membersResult.rows.map((row) => ({
        id: row.id,
        email: row.email,
        name: row.name,
        enrolledAt: row.enrolled_at,
      })),
    },
  });
});

app.post('/api/groups', requireAuth, async (req, res) => {
  const {
    name,
    description,
    goal,
    courseName,
    courseCode,
    meetingType,
    imageUrl,
    whoCanJoin,
    joinRequirements,
    groupRules,
    memberBenefits,
    newMemberSteps,
    communicationChannel,
    scheduleNotes,
    capacity,
    joinType,
  } = req.body;

  if (!name || !(goal || description)) {
    return res.status(400).json({ message: 'Group name and goal are required.' });
  }
  const normalizedCourseCode = String(courseCode || '').trim();
  if (!normalizedCourseCode) {
    return res.status(400).json({ message: 'Choose a course before creating a study group.' });
  }
  if (normalizedCourseCode) {
    const course = (await listCourses(req.user.id))
      .find((entry) => String(entry.code).toLowerCase() === normalizedCourseCode.toLowerCase());
    if (!course) {
      return res.status(400).json({
        message: 'Course groups must use a course in the enrollable course catalogue.',
      });
    }
    if (!course.isEnrolled) {
      return res.status(403).json({ message: 'Enroll in this course before creating its study group.' });
    }
  }
  const parsedCapacity = capacity === '' || capacity === undefined || capacity === null ? null : Number(capacity);
  if (parsedCapacity !== null && (!Number.isSafeInteger(parsedCapacity) || parsedCapacity < 2)) {
    return res.status(400).json({ message: 'Group capacity must be a whole number of at least 2.' });
  }
  if (joinType !== undefined && !['open', 'closed'].includes(joinType)) {
    return res.status(400).json({ message: 'Join type must be open or closed.' });
  }

  const result = await query(
    `INSERT INTO study_groups (
      name,
      description,
      course_name,
      course_code,
      meeting_type,
      image_url,
      who_can_join,
      join_requirements,
      group_rules,
      member_benefits,
      new_member_steps,
      communication_channel,
      schedule_notes,
      owner_user_id,
      capacity,
      join_type
    ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8::jsonb, $9::jsonb, $10::jsonb, $11::jsonb, $12, $13, $14, $15, $16)
    RETURNING *;`,
    [
      String(name).trim(),
      (goal || description) ? String(goal || description).trim() : null,
      courseName ? String(courseName).trim() : null,
      courseCode ? String(courseCode).trim() : null,
      meetingType || 'Hybrid',
      imageUrl ? String(imageUrl).trim() : null,
      whoCanJoin ? String(whoCanJoin).trim() : null,
      JSON.stringify(toArray(joinRequirements)),
      JSON.stringify(toArray(groupRules)),
      JSON.stringify(toArray(memberBenefits)),
      JSON.stringify(toArray(newMemberSteps)),
      communicationChannel ? String(communicationChannel).trim() : null,
      scheduleNotes ? String(scheduleNotes).trim() : null,
      req.user.id,
      parsedCapacity,
      joinType || 'open',
    ],
  );

  await query(
    `INSERT INTO group_enrollments (group_id, user_id)
     VALUES ($1, $2)
     ON CONFLICT (group_id, user_id) DO NOTHING;`,
    [result.rows[0].id, req.user.id],
  );
  const createdGroup = await loadGroupById(result.rows[0].id);
  return res.status(201).json({ group: toGroupSummary(createdGroup) });
});

app.patch('/api/groups/:id', requireAuth, async (req, res) => {
  const id = Number(req.params.id);
  const existing = await loadGroupById(id);
  if (!existing) {
    return res.status(404).json({ message: 'Group not found' });
  }

  if (!canManageEntity(req, existing.owner_user_id)) {
    return res.status(403).json({ message: 'You do not have permission to update this group.' });
  }

  const {
    name,
    description,
    goal,
    courseName,
    courseCode,
    meetingType,
    imageUrl,
    whoCanJoin,
    joinRequirements,
    groupRules,
    memberBenefits,
    newMemberSteps,
    communicationChannel,
    scheduleNotes,
    capacity,
    joinType,
  } = req.body;
  const parsedCapacity = capacity === undefined || capacity === null || capacity === '' ? null : Number(capacity);
  if (parsedCapacity !== null && (!Number.isSafeInteger(parsedCapacity) || parsedCapacity < 2)) {
    return res.status(400).json({ message: 'Group capacity must be a whole number of at least 2.' });
  }
  if (joinType !== undefined && !['open', 'closed'].includes(joinType)) {
    return res.status(400).json({ message: 'Join type must be open or closed.' });
  }

  await query(
    `UPDATE study_groups
     SET
       name = COALESCE($1, name),
       description = COALESCE($2, description),
       course_name = COALESCE($3, course_name),
       course_code = COALESCE($4, course_code),
       meeting_type = COALESCE($5, meeting_type),
       image_url = COALESCE($6, image_url),
       who_can_join = COALESCE($7, who_can_join),
       join_requirements = COALESCE($8::jsonb, join_requirements),
       group_rules = COALESCE($9::jsonb, group_rules),
       member_benefits = COALESCE($10::jsonb, member_benefits),
       new_member_steps = COALESCE($11::jsonb, new_member_steps),
       communication_channel = COALESCE($12, communication_channel),
       schedule_notes = COALESCE($13, schedule_notes),
       capacity = COALESCE($14, capacity),
       join_type = COALESCE($15, join_type),
       updated_at = NOW()
     WHERE id = $16;`,
    [
      name ? String(name).trim() : null,
      (goal || description) ? String(goal || description).trim() : null,
      courseName ? String(courseName).trim() : null,
      courseCode ? String(courseCode).trim() : null,
      meetingType || null,
      imageUrl ? String(imageUrl).trim() : null,
      whoCanJoin ? String(whoCanJoin).trim() : null,
      joinRequirements ? JSON.stringify(toArray(joinRequirements)) : null,
      groupRules ? JSON.stringify(toArray(groupRules)) : null,
      memberBenefits ? JSON.stringify(toArray(memberBenefits)) : null,
      newMemberSteps ? JSON.stringify(toArray(newMemberSteps)) : null,
      communicationChannel ? String(communicationChannel).trim() : null,
      scheduleNotes ? String(scheduleNotes).trim() : null,
      parsedCapacity,
      joinType || null,
      id,
    ],
  );

  const updated = await loadGroupById(id);
  return res.json({ group: toGroupSummary(updated) });
});

app.delete('/api/groups/:id', requireAuth, async (req, res) => {
  const id = Number(req.params.id);
  const existing = await loadGroupById(id);
  if (!existing) {
    return res.status(404).json({ message: 'Group not found' });
  }

  if (!canManageEntity(req, existing.owner_user_id)) {
    return res.status(403).json({ message: 'You do not have permission to delete this group.' });
  }

  await query('DELETE FROM study_groups WHERE id = $1;', [id]);
  return res.status(204).send();
});

app.post('/api/groups/:id/enroll', requireAuth, async (req, res) => {
  const id = Number(req.params.id);
  const group = await loadGroupById(id);
  if (!group) {
    return res.status(404).json({ message: 'Group not found' });
  }
  if (group.join_type === 'closed') {
    return res.status(403).json({ message: 'This group is closed to new members.' });
  }
  const course = (await listCourses(req.user.id))
    .find((entry) => String(entry.code).toLowerCase() === String(group.course_code || '').toLowerCase());
  if (!course || !course.isEnrolled) {
    return res.status(403).json({ message: 'Enroll in this group’s course before joining the group.' });
  }
  if (toArray(group.join_requirements).length > 0 && req.body?.acceptedRequirements !== true) {
    return res.status(400).json({ message: 'Confirm that you meet the group requirements before joining.' });
  }
  const currentMemberResult = await query(
    'SELECT 1 FROM group_enrollments WHERE group_id = $1 AND user_id = $2 LIMIT 1;',
    [id, req.user.id],
  );
  const alreadyMember = currentMemberResult.rows.length > 0;
  if (!alreadyMember && group.capacity && Number(group.member_count) >= Number(group.capacity)) {
    return res.status(409).json({ message: 'This study group has reached its member capacity.' });
  }

  await query(
    `INSERT INTO group_enrollments (group_id, user_id)
     VALUES ($1, $2)
     ON CONFLICT (group_id, user_id) DO NOTHING;`,
    [id, req.user.id],
  );

  const updated = await loadGroupById(id);
  if (!alreadyMember && Number(group.owner_user_id) !== Number(req.user.id)) {
    await createNotification(Number(group.owner_user_id), 'groups', 'New group member', `${req.user.name} joined ${group.name}.`);
  }
  return res.json({ group: toGroupSummary(updated) });
});

app.delete('/api/groups/:id/enroll', requireAuth, async (req, res) => {
  const id = Number(req.params.id);
  const group = await loadGroupById(id);
  if (!group) return res.status(404).json({ message: 'Group not found.' });
  await query('DELETE FROM group_enrollments WHERE group_id = $1 AND user_id = $2;', [id, req.user.id]);
  const updated = await loadGroupById(id);
  return res.json({ group: toGroupSummary(updated) });
});

app.get('/api/student/direct-messages/:studentId', requireAuth, studentMessageRateLimiter, async (req, res) => {
  const studentId = Number(req.params.studentId);
  if (!Number.isSafeInteger(studentId) || studentId < 1 || studentId === Number(req.user.id)) {
    return res.status(400).json({ message: 'Choose another valid student to message.' });
  }
  const recipient = await findUserById(studentId);
  if (!recipient || recipient.role !== 'student' || recipient.is_suspended || recipient.status === 'deleted') {
    return res.status(404).json({ message: 'Student not found.' });
  }
  const sharedCourse = await query(
    `SELECT EXISTS (
       SELECT 1
       FROM course_enrollments mine
       JOIN course_enrollments theirs ON theirs.course_id = mine.course_id
       WHERE mine.user_id = $1 AND theirs.user_id = $2
     ) AS allowed;`,
    [req.user.id, studentId],
  );
  if (!sharedCourse.rows[0]?.allowed) {
    return res.status(403).json({ message: 'Direct messages are available to classmates who share an enrolled course.' });
  }
  const result = await query(
    `SELECT id, sender_user_id AS "senderId", recipient_user_id AS "recipientId",
       body, created_at AS "createdAt"
     FROM (
       SELECT id, sender_user_id, recipient_user_id, body, created_at
       FROM student_direct_messages
       WHERE (sender_user_id = $1 AND recipient_user_id = $2)
          OR (sender_user_id = $2 AND recipient_user_id = $1)
       ORDER BY created_at DESC, id DESC
       LIMIT 100
     ) recent
     ORDER BY created_at ASC, id ASC;`,
    [req.user.id, studentId],
  );
  return res.json({
    recipient: { id: Number(recipient.id), name: recipient.full_name },
    messages: result.rows,
  });
});

app.post('/api/student/direct-messages/:studentId', requireAuth, studentMessageRateLimiter, async (req, res) => {
  const studentId = Number(req.params.studentId);
  const body = typeof req.body?.body === 'string' ? req.body.body.trim() : '';
  if (!Number.isSafeInteger(studentId) || studentId < 1 || studentId === Number(req.user.id)) {
    return res.status(400).json({ message: 'Choose another valid student to message.' });
  }
  if (!body || body.length > 2000) {
    return res.status(400).json({ message: 'Messages must contain 1 to 2,000 characters.' });
  }
  const recipient = await findUserById(studentId);
  if (!recipient || recipient.role !== 'student' || recipient.is_suspended || recipient.status === 'deleted') {
    return res.status(404).json({ message: 'Student not found.' });
  }
  const sharedCourse = await query(
    `SELECT EXISTS (
       SELECT 1
       FROM course_enrollments mine
       JOIN course_enrollments theirs ON theirs.course_id = mine.course_id
       WHERE mine.user_id = $1 AND theirs.user_id = $2
     ) AS allowed;`,
    [req.user.id, studentId],
  );
  if (!sharedCourse.rows[0]?.allowed) {
    return res.status(403).json({ message: 'Direct messages are available to classmates who share an enrolled course.' });
  }
  const result = await query(
    `INSERT INTO student_direct_messages (sender_user_id, recipient_user_id, body)
     VALUES ($1, $2, $3)
     RETURNING id, sender_user_id AS "senderId", recipient_user_id AS "recipientId",
       body, created_at AS "createdAt";`,
    [req.user.id, studentId, body],
  );
  return res.status(201).json({ message: result.rows[0] });
});

app.get('/api/groups/:id/messages', requireAuth, studentMessageRateLimiter, async (req, res) => {
  const groupId = Number(req.params.id);
  if (!Number.isSafeInteger(groupId) || groupId < 1) {
    return res.status(400).json({ message: 'Choose a valid study group.' });
  }
  const group = await loadGroupById(groupId);
  if (!group) return res.status(404).json({ message: 'Group not found.' });
  const membership = await query(
    'SELECT 1 FROM group_enrollments WHERE group_id = $1 AND user_id = $2 LIMIT 1;',
    [groupId, req.user.id],
  );
  if (Number(group.owner_user_id) !== Number(req.user.id) && membership.rows.length === 0) {
    return res.status(403).json({ message: 'Join this group before viewing its chat.' });
  }
  const result = await query(
    `SELECT m.id, m.group_id AS "groupId", m.sender_user_id AS "senderId",
       u.full_name AS "senderName", m.body, m.created_at AS "createdAt"
     FROM (
       SELECT id, group_id, sender_user_id, body, created_at
       FROM student_messages
       WHERE group_id = $1
       ORDER BY created_at DESC, id DESC
       LIMIT 100
     ) m
     JOIN users u ON u.id = m.sender_user_id
     ORDER BY m.created_at ASC, m.id ASC;`,
    [groupId],
  );
  return res.json({ messages: result.rows });
});

app.post('/api/groups/:id/messages', requireAuth, studentMessageRateLimiter, async (req, res) => {
  const groupId = Number(req.params.id);
  const body = typeof req.body?.body === 'string' ? req.body.body.trim() : '';
  if (!Number.isSafeInteger(groupId) || groupId < 1) {
    return res.status(400).json({ message: 'Choose a valid study group.' });
  }
  if (!body || body.length > 2000) {
    return res.status(400).json({ message: 'Messages must contain 1 to 2,000 characters.' });
  }
  const group = await loadGroupById(groupId);
  if (!group) return res.status(404).json({ message: 'Group not found.' });
  const membership = await query(
    'SELECT 1 FROM group_enrollments WHERE group_id = $1 AND user_id = $2 LIMIT 1;',
    [groupId, req.user.id],
  );
  if (Number(group.owner_user_id) !== Number(req.user.id) && membership.rows.length === 0) {
    return res.status(403).json({ message: 'Join this group before posting in its chat.' });
  }
  const result = await query(
    `INSERT INTO student_messages (group_id, sender_user_id, body)
     VALUES ($1, $2, $3)
     RETURNING id, group_id AS "groupId", sender_user_id AS "senderId",
       $4::text AS "senderName", body, created_at AS "createdAt";`,
    [groupId, req.user.id, body, req.user.name],
  );
  await notifyGroupMembers(groupId, req.user.id, 'New group message', `There is a new message in ${group.name}.`, 'groups');
  return res.status(201).json({ message: result.rows[0] });
});

app.get('/api/group-admin/dashboard', requireAuth, async (req, res) => {
  const result = await query(
    `SELECT g.id, g.name, g.course_code AS "courseCode",
       (SELECT COUNT(*) FROM group_enrollments ge WHERE ge.group_id = g.id) AS "memberCount",
       (SELECT COUNT(*) FROM student_messages gm WHERE gm.group_id = g.id) AS "messageCount",
       (SELECT COUNT(DISTINCT gm.sender_user_id) FROM student_messages gm
        WHERE gm.group_id = g.id AND gm.created_at >= NOW() - INTERVAL '7 days') AS "activeMembers",
       (SELECT COUNT(*) FROM sessions s WHERE s.group_id = g.id AND s.starts_at >= NOW()) AS "upcomingSessions"
     FROM study_groups g
     WHERE g.owner_user_id = $1
     ORDER BY g.name ASC;`,
    [req.user.id],
  );
  const groups = result.rows.map((group) => ({
    id: Number(group.id),
    name: group.name,
    courseCode: group.courseCode || '',
    memberCount: Number(group.memberCount) || 0,
    messageCount: Number(group.messageCount) || 0,
    activeMembers: Number(group.activeMembers) || 0,
    upcomingSessions: Number(group.upcomingSessions) || 0,
  }));
  return res.json({
    groups,
    summary: {
      totalGroups: groups.length,
      totalMembers: groups.reduce((total, group) => total + group.memberCount, 0),
      activeMembers: groups.reduce((total, group) => total + group.activeMembers, 0),
      totalMessages: groups.reduce((total, group) => total + group.messageCount, 0),
      upcomingSessions: groups.reduce((total, group) => total + group.upcomingSessions, 0),
    },
  });
});

// Course context is optional; the authenticated gateway never invents an answer without a provider.
app.post('/api/ai/ask', requireAuth, aiAskRateLimiter, async (req, res) => {
  const startedAt = Date.now();
  const { courseCode, prompt, messages } = req.body || {};
  if ((courseCode !== undefined && courseCode !== null
      && (typeof courseCode !== 'string' || courseCode.trim().length > 20))
      || typeof prompt !== 'string' || !prompt.trim()) {
    return res.status(400).json({ message: 'Enter a study question and choose a valid optional course.' });
  }
  if (prompt.length > 1000) {
    return res.status(400).json({ message: 'Keep your question to 1,000 characters or fewer.' });
  }
  if (messages !== undefined && (!Array.isArray(messages) || messages.length > 8
      || messages.some((message) => !message || !['user', 'assistant'].includes(message.role)
        || typeof message.content !== 'string' || message.content.length > 1000))) {
    return res.status(400).json({ message: 'Conversation history is invalid or too long. Start a new study chat.' });
  }

  const normalizedCourseCode = typeof courseCode === 'string' ? courseCode.trim() : '';
  const selectedCourse = normalizedCourseCode
    ? (await listCourses(req.user.id))
      .find((course) => String(course.code).toLowerCase() === normalizedCourseCode.toLowerCase())
    : null;
  if (normalizedCourseCode && !selectedCourse) {
    return res.status(400).json({ message: 'Choose a course from the StudyLink catalogue or use General question.' });
  }

  const safePrompt = prepareAiPrompt(prompt, req.user);
  const refusal = getAiRequestRefusal(safePrompt);
  const courseDetails = selectedCourse ? await loadCourseDetails(selectedCourse.id, req.user.id) : null;
  const courseResources = Array.isArray(courseDetails?.resources) ? courseDetails.resources.slice(0, 12) : [];
  const courseCodeForLog = selectedCourse?.code || 'GENERAL';
  if (refusal) {
    const replyId = await logAiInteraction(req, courseCodeForLog, prompt, 'safety_refusal', Date.now() - startedAt);
    return res.json({
      courseCode: courseCodeForLog,
      replyId,
      reply: refusal,
      source: 'safety-refusal',
      privacyNotice: 'Your question and conversation history are processed by StudyLink’s server. Detected personal identifiers are removed before any provider request.',
      verificationNotice: 'Verify important information using official course materials or other trusted sources.',
    });
  }
  const providerStatus = getAiGatewayStatus();
  if (!isAiEnabled() || !providerStatus.configured) {
    await logAiInteraction(req, courseCodeForLog, prompt, 'not_configured', Date.now() - startedAt);
    return res.status(503).json({
      message: 'StudyLink AI is not configured. Set AI_ENABLED=true, AI_PROVIDER_URL, and AI_PROVIDER_KEY in .env.local; OpenAI-compatible chat endpoints also require AI_PROVIDER_MODEL. Restart the backend after configuring it. Your question was not sent.',
    });
  }

  try {
    const result = await requestStudyGuidance({
      courseCode: selectedCourse?.code || '',
      courseTitle: selectedCourse?.title || 'General question',
      prompt: safePrompt,
      messages,
      resources: courseResources,
      user: req.user,
    });
    const replyId = await logAiInteraction(req, courseCodeForLog, prompt, 'ok', Date.now() - startedAt);
    return res.json({
      courseCode: courseCodeForLog,
      replyId,
      reply: result.reply,
      source: 'external-provider',
      privacyNotice: 'Your question, recent chat turns, and course-resource summaries (if selected) are sent through StudyLink’s server-side AI gateway after detected personal data is redacted. Do not include sensitive information.',
      verificationNotice: 'AI guidance may be incomplete or incorrect. Verify important information using official course materials or trusted sources.',
    });
  } catch {
    await logAiInteraction(req, courseCodeForLog, prompt, 'provider_error', Date.now() - startedAt);
    return res.status(503).json({
      message: 'StudyLink AI could not reach its provider. Your question was not saved; check the provider configuration or try again later.',
    });
  }
});

app.post('/api/ai/fetch', requireAuth, async (req, res) => {
  const { courseCode, topic } = req.body || {};
  const cacheKey = `${String(courseCode || '').toUpperCase()}:${String(topic || '').trim()}`;
  const TTL = 1000 * 60 * 10; // 10 minutes
  const cached = aiFetchCache.get(cacheKey);
  if (cached && (Date.now() - cached.ts) < TTL) {
    await logAiInteraction(req, courseCode, topic, 'cached');
    return res.json({ results: cached.results, cached: true });
  }

  // In prototype mode we return safe, curated links (replace with real search integration later)
  const results = [];

  if (String(courseCode || '').toUpperCase() === 'APT3060') {
    results.push(
      { label: 'Android Activity lifecycle - official docs', url: 'https://developer.android.com/guide/components/activities/activity-lifecycle', type: 'Note', source: 'developer.android.com' },
      { label: 'Activity lifecycle MCQ examples', url: 'https://www.javatpoint.com/android-activity-lifecycle', type: 'MCQ', source: 'javatpoint.com' },
      { label: 'Mobile UI design checklist (Material Design)', url: 'https://material.io/design', type: 'PDF', source: 'material.io' },
    );
  } else {
    // Generic safe fallback links
    results.push(
      { label: `${topic || 'Topic'} - general PDFs`, url: `https://www.google.com/search?q=${encodeURIComponent((topic || courseCode) + ' filetype:pdf')}`, type: 'PDF', source: 'google.com' },
      { label: `${topic || 'Topic'} - YouTube`, url: `https://www.youtube.com/results?search_query=${encodeURIComponent((topic || courseCode))}`, type: 'Video', source: 'youtube.com' },
    );
  }

  aiFetchCache.set(cacheKey, { ts: Date.now(), results });
  await logAiInteraction(req, courseCode, topic, 'ok');
  return res.json({ results });
});

app.post('/api/ai/report', requireAuth, reportRateLimiter, async (req, res) => {
  const { courseCode, responseHeadline, reason, details = '', replyId } = req.body || {};
  const validReasons = ['inaccurate', 'unsafe', 'privacy', 'other'];
  if (typeof courseCode !== 'string' || !courseCode.trim() || courseCode.length > 20
    || typeof responseHeadline !== 'string' || !responseHeadline.trim() || responseHeadline.length > 160
    || !validReasons.includes(reason)
    || typeof details !== 'string' || details.length > 500
    || (replyId !== undefined && (!Number.isSafeInteger(replyId) || replyId < 1))) {
    return res.status(400).json({ message: 'Provide a course, response heading, report reason, and no more than 500 characters of details.' });
  }

  if (replyId !== undefined) {
    const interaction = await query(
      'SELECT id FROM ai_interactions WHERE id = $1 AND user_id = $2 LIMIT 1;',
      [replyId, req.user.id],
    );
    if (!interaction.rows.length) {
      return res.status(404).json({ message: 'The reported AI reply could not be found.' });
    }
  }

  const result = await query(
    `INSERT INTO audit_logs (actor_user_id, entity_type, entity_id, action, payload, module, description, ip_address)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
     RETURNING id, created_at;`,
    [
      req.user.id,
      'ai_response',
      courseCode.trim().toUpperCase(),
      'ai_response_reported',
      JSON.stringify({
        responseHeadline: responseHeadline.trim(),
        reason,
        details: details.trim(),
        ...(replyId !== undefined ? { replyId } : {}),
      }),
      'ai',
      'User reported an AI response.',
      req.ip || null,
    ],
  );
  return res.status(201).json({ report: result.rows[0] });
});

// Accept curated link and persist to backend/curated_links.json - simple prototype persistence
app.post('/api/ai/accept', requireAuth, async (req, res) => {
  const { courseCode, resource } = req.body || {};
  if (!courseCode || !resource || !resource.url) {
    return res.status(400).json({ message: 'courseCode and resource.url are required' });
  }
  // Try to persist to Postgres if configured, otherwise fall back to file-based persistence
  const course = String(courseCode || '').toUpperCase();
  try {
    const dbResult = await withPgClient(async (client) => {
      if (!client) return null;
      return await saveCuratedLinkToDb(client, course, resource, req.user.email || req.user.id);
    });

    if (dbResult) {
      // still append analytics
      try {
        const analyticsPath = path.join(process.cwd(), 'backend', 'ai_analytics.log');
        const entry = { event: 'accept', courseCode: course, resource: { ...resource }, by: req.user.email || req.user.id, at: new Date().toISOString(), persisted: 'db' };
        fs.appendFileSync(analyticsPath, JSON.stringify(entry) + '\n', 'utf8');
      } catch (err) {
        console.error('Failed writing analytics log', err);
      }

      return res.json({ saved: true, resource: { ...resource, persisted: 'db' } });
    }
  } catch (err) {
    console.error('DB save failed, falling back to file:', err && err.message ? err.message : err);
  }

  // fallback: file-based persistence
  const filePath = path.join(process.cwd(), 'backend', 'curated_links.json');
  let current = {};
  try {
    if (fs.existsSync(filePath)) {
      const raw = fs.readFileSync(filePath, 'utf8');
      current = raw ? JSON.parse(raw) : {};
    }
  } catch (err) {
    console.error('Failed reading curated links file', err);
    current = {};
  }

  const list = Array.isArray(current[course]) ? current[course] : [];
  list.push({ ...resource, addedAt: new Date().toISOString(), addedBy: req.user.email || req.user.id });
  current[course] = list;

  try {
    fs.writeFileSync(filePath, JSON.stringify(current, null, 2), 'utf8');
  } catch (err) {
    console.error('Failed writing curated links file', err);
    return res.status(500).json({ message: 'Failed to persist curated link' });
  }

  try {
    const analyticsPath = path.join(process.cwd(), 'backend', 'ai_analytics.log');
    const entry = { event: 'accept', courseCode: course, resource: { ...resource }, by: req.user.email || req.user.id, at: new Date().toISOString(), persisted: 'file' };
    fs.appendFileSync(analyticsPath, JSON.stringify(entry) + '\n', 'utf8');
  } catch (err) {
    console.error('Failed writing analytics log', err);
  }

  return res.json({ saved: true, resource });
});

// Return persisted curated links for a course (prototype)
app.get('/api/ai/links', requireAuth, async (req, res) => {
  const courseCode = String(req.query.courseCode || '').toUpperCase();
  // Try DB first
  try {
    const dbResult = await withPgClient(async (client) => {
      if (!client) return null;
      return await getCuratedLinksFromDb(client, courseCode);
    });

    if (dbResult) {
      return res.json({ links: dbResult });
    }
  } catch (err) {
    console.error('DB fetch failed, falling back to file:', err && err.message ? err.message : err);
  }

  const filePath = path.join(process.cwd(), 'backend', 'curated_links.json');
  try {
    if (!fs.existsSync(filePath)) return res.json({ links: [] });
    const raw = fs.readFileSync(filePath, 'utf8');
    const current = raw ? JSON.parse(raw) : {};
    const links = current[courseCode] || [];
    return res.json({ links });
  } catch (err) {
    console.error('Failed reading curated links file', err);
    return res.status(500).json({ message: 'Failed to read curated links' });
  }
});

// Flag a curated link for review (prototype) - stores a small flag record
app.post('/api/ai/flag', requireAuth, async (req, res) => {
  const { courseCode, resource, reason } = req.body || {};
  if (!courseCode || !resource || !resource.url) {
    return res.status(400).json({ message: 'courseCode and resource.url are required' });
  }
  const course = String(courseCode || '').toUpperCase();
  try {
    const dbResult = await withPgClient(async (client) => {
      if (!client) return null;
      return await saveCurationFlagToDb(client, course, resource, reason || '', req.user.email || req.user.id);
    });

    if (dbResult) {
      try {
        const analyticsPath = path.join(process.cwd(), 'backend', 'ai_analytics.log');
        const logEntry = { event: 'flag', courseCode: course, resource: { ...resource }, reason: reason || '', by: req.user.email || req.user.id, at: new Date().toISOString(), persisted: 'db' };
        fs.appendFileSync(analyticsPath, JSON.stringify(logEntry) + '\n', 'utf8');
      } catch (err) {
        console.error('Failed writing analytics log', err);
      }
      return res.json({ ok: true, persisted: 'db' });
    }
  } catch (err) {
    console.error('DB flag save failed, falling back to file:', err && err.message ? err.message : err);
  }

  const filePath = path.join(process.cwd(), 'backend', 'curation_flags.json');
  let current = [];
  try {
    if (fs.existsSync(filePath)) {
      const raw = fs.readFileSync(filePath, 'utf8');
      current = raw ? JSON.parse(raw) : [];
    }
  } catch (err) {
    console.error('Failed reading curation flags file', err);
    current = [];
  }

  const entry = { courseCode: course, resource: { ...resource }, reason: reason || '', flaggedAt: new Date().toISOString(), flaggedBy: req.user.email || req.user.id };
  current.push(entry);

  try {
    fs.writeFileSync(filePath, JSON.stringify(current, null, 2), 'utf8');
  } catch (err) {
    console.error('Failed writing curation flags file', err);
    return res.status(500).json({ message: 'Failed to persist flag' });
  }

  try {
    const analyticsPath = path.join(process.cwd(), 'backend', 'ai_analytics.log');
    const logEntry = { event: 'flag', courseCode: course, resource: { ...resource }, reason: reason || '', by: req.user.email || req.user.id, at: new Date().toISOString(), persisted: 'file' };
    fs.appendFileSync(analyticsPath, JSON.stringify(logEntry) + '\n', 'utf8');
  } catch (err) {
    console.error('Failed writing analytics log', err);
  }

  return res.json({ ok: true });
});

app.post('/api/reports', requireAuth, reportRateLimiter, async (req, res) => {
  const { contentType, contentId, reason, details = '' } = req.body || {};
  const parsedContentId = Number(contentId);
  if (!['group', 'resource'].includes(contentType) || !Number.isSafeInteger(parsedContentId) || parsedContentId < 1) {
    return res.status(400).json({ message: 'A valid group or resource must be selected.' });
  }
  if (!reportReasons.includes(reason)) {
    return res.status(400).json({ message: 'Choose a valid reason for the report.' });
  }
  if (typeof details !== 'string' || details.length > 1000) {
    return res.status(400).json({ message: 'Additional details must be 1,000 characters or fewer.' });
  }

  const content = contentType === 'group'
    ? await loadGroupById(parsedContentId)
    : await loadResourceById(parsedContentId);
  if (!content) {
    return res.status(404).json({ message: 'The item you are reporting could not be found.' });
  }

  const result = await query(
    `INSERT INTO content_reports (content_type, content_id, reason, details, reporter_id)
     VALUES ($1, $2, $3, $4, $5)
     RETURNING id, content_type, content_id, reason, details, status, created_at;`,
    [contentType, String(parsedContentId), reason, details.trim(), req.user.id],
  );
  await query(
    `INSERT INTO audit_logs (actor_user_id, entity_type, entity_id, action, payload, module, description, ip_address)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8);`,
    [req.user.id, 'content_report', String(result.rows[0].id), 'report_created', JSON.stringify({ contentType, contentId: parsedContentId }), 'moderation', 'User submitted a content report.', req.ip || null],
  );

  return res.status(201).json({ report: result.rows[0] });
});

app.get('/api/admin/reports', requireAuth, requireRole('admin', 'moderator'), async (_req, res) => {
  const result = await query(
    `SELECT cr.id, cr.content_type, cr.content_id, cr.reason, cr.details, cr.status,
            cr.decision, cr.created_at, cr.reviewed_at,
            u.full_name AS reporter_name, u.email AS reporter_email,
            CASE WHEN cr.content_type = 'group' THEN g.name ELSE r.title END AS content_title
     FROM content_reports cr
     JOIN users u ON u.id = cr.reporter_id
     LEFT JOIN study_groups g ON cr.content_type = 'group' AND g.id::text = cr.content_id
     LEFT JOIN resources r ON cr.content_type = 'resource' AND r.id::text = cr.content_id
     ORDER BY cr.created_at DESC;`,
  );
  return res.json({ reports: result.rows });
});

app.patch('/api/admin/reports/:id', requireAuth, requireRole('admin', 'moderator'), async (req, res) => {
  const reportId = Number(req.params.id);
  const action = req.body?.action;
  if (!Number.isSafeInteger(reportId) || reportId < 1 || !['dismiss', 'remove', 'escalate'].includes(action)) {
    return res.status(400).json({ message: 'Choose whether to dismiss, remove, or escalate the report.' });
  }

  const reportsResult = await query(
    `SELECT id, content_type, content_id, status, reporter_id
     FROM content_reports
     WHERE id = $1
     LIMIT 1;`,
    [reportId],
  );
  const report = reportsResult.rows[0];
  if (!report) {
    return res.status(404).json({ message: 'Report not found.' });
  }
  if (report.status !== 'pending') {
    return res.status(409).json({ message: 'This report has already been reviewed.' });
  }

  if (action === 'remove') {
    const table = report.content_type === 'group' ? 'study_groups' : 'resources';
    const removed = await query(`DELETE FROM ${table} WHERE id = $1 RETURNING id;`, [Number(report.content_id)]);
    if (removed.rows.length === 0) {
      return res.status(404).json({ message: 'The reported item no longer exists.' });
    }
  }

  const status = action === 'remove' ? 'removed' : action === 'escalate' ? 'escalated' : 'dismissed';
  const decision = action === 'remove'
    ? 'Content removed after review.'
    : action === 'escalate'
      ? 'Escalated for further review.'
      : 'Report reviewed and dismissed.';
  await query(
    `UPDATE content_reports
     SET status = $1, decision = $2, reviewed_by = $3, reviewed_at = NOW()
     WHERE id = $4;`,
    [status, decision, req.user.id, reportId],
  );
  await query(
    `INSERT INTO audit_logs (actor_user_id, entity_type, entity_id, action, payload, module, description, ip_address)
     VALUES ($1, $2, $3, $4, $5, 'moderation', $6, $7);`,
    [
      req.user.id,
      'content_report',
      String(reportId),
      `report_${action}`,
      JSON.stringify({ contentType: report.content_type, contentId: report.content_id }),
      decision,
      req.ip || null,
    ],
  );
  await createNotification(
    Number(report.reporter_id),
    'moderation',
    'Report reviewed',
    `Your report about this ${report.content_type} was ${
      action === 'remove' ? 'resolved by removing the content' : action === 'escalate' ? 'escalated for further review' : 'dismissed'
    }.`,
  );

  return res.json({ ok: true, status, decision });
});

app.get('/api/sessions', requireAuth, async (req, res) => {
  const result = await query(
    `SELECT
      s.*,
      g.name AS group_name,
      g.course_code AS course_code,
      g.owner_user_id AS group_owner_user_id,
      (SELECT COUNT(*) FROM session_enrollments se WHERE se.session_id = s.id) AS enrollment_count,
      EXISTS(SELECT 1 FROM session_enrollments mine WHERE mine.session_id = s.id AND mine.user_id = $1) AS is_enrolled,
      (SELECT rsvp.status FROM session_rsvps rsvp WHERE rsvp.session_id = s.id AND rsvp.user_id = $1) AS my_rsvp,
      (g.owner_user_id = $1 OR EXISTS(
        SELECT 1 FROM group_enrollments member WHERE member.group_id = g.id AND member.user_id = $1
      )) AS can_rsvp
     FROM sessions s
     JOIN study_groups g ON g.id = s.group_id
     ORDER BY s.starts_at ASC NULLS LAST, s.id ASC;`,
    [req.user.id],
  );

  return res.json({ sessions: result.rows.map(toSessionSummary) });
});

app.get('/api/sessions/:id', requireAuth, async (req, res) => {
  const id = Number(req.params.id);
  const sessionRow = await loadSessionById(id);
  if (!sessionRow) {
    return res.status(404).json({ message: 'Session not found' });
  }

  const attendeesResult = await query(
    `SELECT
      u.id,
      u.email,
      u.full_name AS name,
      se.enrolled_at AS enrolled_at
     FROM session_enrollments se
     JOIN users u ON u.id = se.user_id
     WHERE se.session_id = $1
     ORDER BY se.enrolled_at ASC;`,
    [id],
  );
  const [rsvpResult, membershipResult] = await Promise.all([
    query(
      'SELECT status, updated_at AS "updatedAt" FROM session_rsvps WHERE session_id = $1 AND user_id = $2 LIMIT 1;',
      [id, req.user.id],
    ),
    query(
      'SELECT 1 FROM group_enrollments WHERE group_id = $1 AND user_id = $2 LIMIT 1;',
      [sessionRow.group_id, req.user.id],
    ),
  ]);

  return res.json({
    session: {
      ...toSessionSummary(sessionRow),
      isEnrolled: attendeesResult.rows.some((attendee) => Number(attendee.id) === Number(req.user.id)),
      myRsvp: rsvpResult.rows[0]?.status || null,
      canRsvp: Number(sessionRow.group_owner_user_id) === Number(req.user.id) || membershipResult.rows.length > 0,
      attendees: attendeesResult.rows.map((row) => ({
        id: row.id,
        email: row.email,
        name: row.name,
        enrolledAt: row.enrolled_at,
      })),
    },
  });
});

app.post('/api/sessions', requireAuth, async (req, res) => {
  const {
    groupId,
    title,
    startsAt,
    location,
    status,
    agenda,
    prepNotes,
    attendanceRules,
  } = req.body;

  if (!groupId || !title || !startsAt) {
    return res.status(400).json({ message: 'Group, title, and start time are required.' });
  }
  if (String(title).trim().length > 160 || Number.isNaN(new Date(startsAt).getTime())) {
    return res.status(400).json({ message: 'Enter a valid session title and date/time.' });
  }
  const group = await loadGroupById(Number(groupId));
  if (!group) return res.status(404).json({ message: 'Group not found.' });
  const membershipResult = await query(
    'SELECT 1 FROM group_enrollments WHERE group_id = $1 AND user_id = $2 LIMIT 1;',
    [Number(groupId), req.user.id],
  );
  if (Number(group.owner_user_id) !== Number(req.user.id) && !membershipResult.rows.length) {
    return res.status(403).json({ message: 'Join this study group before scheduling a session.' });
  }

  const result = await query(
    `INSERT INTO sessions (
      group_id,
      title,
      starts_at,
      location,
      status,
      agenda,
      prep_notes,
      attendance_rules,
      created_by_user_id
    ) VALUES ($1, $2, $3, $4, $5, $6::jsonb, $7::jsonb, $8::jsonb, $9)
    RETURNING id;`,
    [
      Number(groupId),
      String(title).trim(),
      startsAt,
      location ? String(location).trim() : null,
      status || 'Upcoming',
      JSON.stringify(toArray(agenda)),
      JSON.stringify(toArray(prepNotes)),
      JSON.stringify(toArray(attendanceRules)),
      req.user.id,
    ],
  );

  const created = await loadSessionById(result.rows[0].id);
  await notifyGroupMembers(Number(groupId), req.user.id, 'New study session', `${created.title} was scheduled for ${group.name}.`);
  return res.status(201).json({ session: toSessionSummary(created) });
});

app.patch('/api/sessions/:id', requireAuth, async (req, res) => {
  const id = Number(req.params.id);
  const existing = await loadSessionById(id);
  if (!existing) {
    return res.status(404).json({ message: 'Session not found' });
  }

  const groupOwnerResult = await query('SELECT owner_user_id FROM study_groups WHERE id = $1 LIMIT 1;', [existing.group_id]);
  const groupOwnerUserId = groupOwnerResult.rows[0]?.owner_user_id;
  if (!canManageEntity(req, existing.created_by_user_id) && !canManageEntity(req, groupOwnerUserId)) {
    return res.status(403).json({ message: 'You do not have permission to update this session.' });
  }

  const {
    groupId,
    title,
    startsAt,
    location,
    status,
    agenda,
    prepNotes,
    attendanceRules,
  } = req.body;
  if (status !== undefined && !['Upcoming', 'Open', 'Completed', 'Cancelled'].includes(status)) {
    return res.status(400).json({ message: 'Choose a valid session status.' });
  }
  if (title !== undefined && (!String(title).trim() || String(title).trim().length > 160)) {
    return res.status(400).json({ message: 'Session title must contain 1 to 160 characters.' });
  }
  if (startsAt !== undefined && Number.isNaN(new Date(startsAt).getTime())) {
    return res.status(400).json({ message: 'Enter a valid session date and time.' });
  }

  await query(
    `UPDATE sessions
     SET
       group_id = COALESCE($1, group_id),
       title = COALESCE($2, title),
       starts_at = COALESCE($3, starts_at),
       location = COALESCE($4, location),
       status = COALESCE($5, status),
       agenda = COALESCE($6::jsonb, agenda),
       prep_notes = COALESCE($7::jsonb, prep_notes),
       attendance_rules = COALESCE($8::jsonb, attendance_rules),
       updated_at = NOW()
     WHERE id = $9;`,
    [
      groupId ? Number(groupId) : null,
      title ? String(title).trim() : null,
      startsAt || null,
      location ? String(location).trim() : null,
      status || null,
      agenda ? JSON.stringify(toArray(agenda)) : null,
      prepNotes ? JSON.stringify(toArray(prepNotes)) : null,
      attendanceRules ? JSON.stringify(toArray(attendanceRules)) : null,
      id,
    ],
  );

  const updated = await loadSessionById(id);
  if (status === 'Cancelled') {
    await notifyGroupMembers(Number(updated.group_id), req.user.id, 'Study session cancelled', `${updated.title} was cancelled.`);
  } else {
    await notifyGroupMembers(Number(updated.group_id), req.user.id, 'Study session updated', `${updated.title} has been updated.`);
  }
  return res.json({ session: toSessionSummary(updated) });
});

app.delete('/api/sessions/:id', requireAuth, async (req, res) => {
  const id = Number(req.params.id);
  const existing = await loadSessionById(id);
  if (!existing) {
    return res.status(404).json({ message: 'Session not found' });
  }

  const groupOwnerResult = await query('SELECT owner_user_id FROM study_groups WHERE id = $1 LIMIT 1;', [existing.group_id]);
  const groupOwnerUserId = groupOwnerResult.rows[0]?.owner_user_id;
  if (!canManageEntity(req, existing.created_by_user_id) && !canManageEntity(req, groupOwnerUserId)) {
    return res.status(403).json({ message: 'You do not have permission to delete this session.' });
  }

  await query('DELETE FROM sessions WHERE id = $1;', [id]);
  return res.status(204).send();
});

app.post('/api/sessions/:id/enroll', requireAuth, async (req, res) => {
  const id = Number(req.params.id);
  const session = await loadSessionById(id);
  if (!session) {
    return res.status(404).json({ message: 'Session not found' });
  }
  if (session.status === 'Cancelled') {
    return res.status(409).json({ message: 'This session has been cancelled.' });
  }
  const membershipResult = await query(
    'SELECT owner_user_id FROM study_groups WHERE id = $1 LIMIT 1;',
    [session.group_id],
  );
  const membership = await query(
    'SELECT 1 FROM group_enrollments WHERE group_id = $1 AND user_id = $2 LIMIT 1;',
    [session.group_id, req.user.id],
  );
  if (Number(membershipResult.rows[0]?.owner_user_id) !== Number(req.user.id) && !membership.rows.length) {
    return res.status(403).json({ message: 'Join this study group before responding to its session.' });
  }

  await query(
    `INSERT INTO session_enrollments (session_id, user_id)
     VALUES ($1, $2)
     ON CONFLICT (session_id, user_id) DO NOTHING;`,
    [id, req.user.id],
  );

  const updated = await loadSessionById(id);
  return res.json({ session: { ...toSessionSummary(updated), isEnrolled: true } });
});

app.delete('/api/sessions/:id/enroll', requireAuth, async (req, res) => {
  const id = Number(req.params.id);
  const session = await loadSessionById(id);
  if (!session) return res.status(404).json({ message: 'Session not found.' });
  await query('DELETE FROM session_enrollments WHERE session_id = $1 AND user_id = $2;', [id, req.user.id]);
  return res.json({ session: { ...toSessionSummary(await loadSessionById(id)), isEnrolled: false } });
});

app.put('/api/sessions/:id/rsvp', requireAuth, async (req, res) => {
  const id = Number(req.params.id);
  const status = req.body?.status;
  if (!Number.isSafeInteger(id) || id < 1) {
    return res.status(400).json({ message: 'Choose a valid study session.' });
  }
  if (!['attending', 'maybe', 'not_attending'].includes(status)) {
    return res.status(400).json({ message: 'Choose attending, maybe, or not_attending.' });
  }
  const session = await loadSessionById(id);
  if (!session) return res.status(404).json({ message: 'Session not found.' });
  if (session.status === 'Cancelled') {
    return res.status(409).json({ message: 'This session has been cancelled.' });
  }
  const membership = await query(
    'SELECT 1 FROM group_enrollments WHERE group_id = $1 AND user_id = $2 LIMIT 1;',
    [session.group_id, req.user.id],
  );
  if (Number(session.group_owner_user_id) !== Number(req.user.id) && membership.rows.length === 0) {
    return res.status(403).json({ message: 'Join the session group before responding.' });
  }
  const result = await query(
    `INSERT INTO session_rsvps (session_id, user_id, status)
     VALUES ($1, $2, $3)
     ON CONFLICT (session_id, user_id) DO UPDATE
     SET status = EXCLUDED.status, updated_at = NOW()
     RETURNING status, updated_at AS "updatedAt";`,
    [id, req.user.id, status],
  );
  return res.json({ rsvp: result.rows[0] });
});

app.get('/api/resources', requireAuth, async (req, res) => {
  const courseCode = typeof req.query.courseCode === 'string' ? req.query.courseCode.trim() : '';
  const result = await query(
    `SELECT
      r.*,
      u.full_name AS uploader_name,
      (SELECT COUNT(*) FROM resource_enrollments re WHERE re.resource_id = r.id) AS download_count
     FROM resources r
     LEFT JOIN users u ON u.id = r.created_by_user_id
     WHERE ($1 = '' OR lower(r.course_code) = lower($1))
     ORDER BY r.created_at DESC, r.id DESC;`,
    [courseCode],
  );

  return res.json({ resources: result.rows.map(toResourceSummary) });
});

app.get('/api/resources/:id', requireAuth, async (req, res) => {
  const id = Number(req.params.id);
  const resourceRow = await loadResourceById(id);
  if (!resourceRow) {
    return res.status(404).json({ message: 'Resource not found' });
  }

  return res.json({
    resource: {
      ...toResourceSummary(resourceRow),
    },
  });
});

// Get current user's saved resources (personal library)
app.get('/api/my/resources', requireAuth, async (req, res) => {
  const result = await query(
    `SELECT
       r.*,
       u.full_name AS uploader_name,
       (SELECT COUNT(*) FROM resource_enrollments all_accesses WHERE all_accesses.resource_id = r.id) AS download_count
     FROM resources r
     JOIN resource_enrollments re ON re.resource_id = r.id
     LEFT JOIN users u ON u.id = r.created_by_user_id
     WHERE re.user_id = $1
     ORDER BY re.accessed_at DESC NULLS LAST, r.id DESC;`,
    [req.user.id],
  );

  return res.json({ resources: result.rows.map(toResourceSummary) });
});

// Remove a resource from current user's library
app.delete('/api/my/resources/:id', requireAuth, async (req, res) => {
  const resourceId = Number(req.params.id);
  await query('DELETE FROM resource_enrollments WHERE resource_id = $1 AND user_id = $2;', [resourceId, req.user.id]);
  return res.status(204).send();
});

app.post('/api/resources', requireAuth, async (req, res) => {
  const { title, resourceType, url, description, usageNotes, audience, sourceNote, courseCode } = req.body;

  if (!title || !resourceType || !url || !sourceNote || !courseCode) {
    return res.status(400).json({ message: 'Title, type, URL, course code, and source note are required.' });
  }
  if (String(title).length > 160 || String(resourceType).length > 40 || String(url).length > 2048
      || String(description || '').length > 2000 || String(sourceNote || '').length > 1000) {
    return res.status(400).json({ message: 'Resource fields exceed the allowed length.' });
  }
  let validatedUrl;
  try {
    validatedUrl = new URL(String(url).trim());
  } catch {
    return res.status(400).json({ message: 'Resource URL must be a valid HTTPS link.' });
  }
  if (validatedUrl.protocol !== 'https:') {
    return res.status(400).json({ message: 'Resource URL must use HTTPS.' });
  }
  const course = (await listCourses(req.user.id))
    .find((entry) => String(entry.code).toLowerCase() === String(courseCode).trim().toLowerCase());
  if (!course) {
    return res.status(400).json({ message: 'Choose a course from the StudyLink catalogue.' });
  }

  const result = await query(
    `INSERT INTO resources (
      title,
      resource_type,
      url,
      description,
      usage_notes,
      audience,
      source_note,
      course_code,
      created_by_user_id
    ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
    RETURNING id;`,
    [
      String(title).trim(),
      String(resourceType).trim(),
      String(url).trim(),
      description ? String(description).trim() : null,
      usageNotes ? String(usageNotes).trim() : null,
      audience ? String(audience).trim() : null,
      String(sourceNote).trim(),
      String(course.code).trim(),
      req.user.id,
    ],
  );

  const created = await loadResourceById(result.rows[0].id);
  return res.status(201).json({ resource: toResourceSummary(created) });
});

app.patch('/api/resources/:id', requireAuth, async (req, res) => {
  const id = Number(req.params.id);
  const existing = await loadResourceById(id);
  if (!existing) {
    return res.status(404).json({ message: 'Resource not found' });
  }

  const creatorResult = await query('SELECT created_by_user_id FROM resources WHERE id = $1 LIMIT 1;', [id]);
  const creatorUserId = creatorResult.rows[0]?.created_by_user_id;
  if (!canManageEntity(req, creatorUserId)) {
    return res.status(403).json({ message: 'You do not have permission to update this resource.' });
  }

  const { title, resourceType, url, description, usageNotes, audience, sourceNote, courseCode } = req.body;
  if (title !== undefined && String(title).length > 160
      || resourceType !== undefined && String(resourceType).length > 40
      || url !== undefined && String(url).length > 2048
      || description !== undefined && String(description).length > 2000
      || sourceNote !== undefined && String(sourceNote).length > 1000) {
    return res.status(400).json({ message: 'Resource fields exceed the allowed length.' });
  }
  if (url !== undefined) {
    let validatedUrl;
    try {
      validatedUrl = new URL(String(url).trim());
    } catch {
      return res.status(400).json({ message: 'Resource URL must be a valid HTTPS link.' });
    }
    if (validatedUrl.protocol !== 'https:') {
      return res.status(400).json({ message: 'Resource URL must use HTTPS.' });
    }
  }
  await query(
    `UPDATE resources
     SET
       title = COALESCE($1, title),
       resource_type = COALESCE($2, resource_type),
       url = COALESCE($3, url),
       description = COALESCE($4, description),
       usage_notes = COALESCE($5, usage_notes),
       audience = COALESCE($6, audience),
       source_note = COALESCE($7, source_note),
       course_code = COALESCE($8, course_code),
       updated_at = NOW()
     WHERE id = $9;`,
    [
      title ? String(title).trim() : null,
      resourceType ? String(resourceType).trim() : null,
      url ? String(url).trim() : null,
      description ? String(description).trim() : null,
      usageNotes ? String(usageNotes).trim() : null,
      audience ? String(audience).trim() : null,
      sourceNote ? String(sourceNote).trim() : null,
      courseCode ? String(courseCode).trim() : null,
      id,
    ],
  );

  const updated = await loadResourceById(id);
  return res.json({ resource: toResourceSummary(updated) });
});

app.delete('/api/resources/:id', requireAuth, async (req, res) => {
  const id = Number(req.params.id);
  const existing = await loadResourceById(id);
  if (!existing) {
    return res.status(404).json({ message: 'Resource not found' });
  }

  const creatorResult = await query('SELECT created_by_user_id FROM resources WHERE id = $1 LIMIT 1;', [id]);
  const creatorUserId = creatorResult.rows[0]?.created_by_user_id;
  if (!canManageEntity(req, creatorUserId)) {
    return res.status(403).json({ message: 'You do not have permission to delete this resource.' });
  }

  await query('DELETE FROM resources WHERE id = $1;', [id]);
  return res.status(204).send();
});

app.post('/api/resources/:id/enroll', requireAuth, async (req, res) => {
  const id = Number(req.params.id);
  const resource = await loadResourceById(id);
  if (!resource) {
    return res.status(404).json({ message: 'Resource not found' });
  }

  await query(
    `INSERT INTO resource_enrollments (resource_id, user_id)
     VALUES ($1, $2)
     ON CONFLICT (resource_id, user_id) DO NOTHING;`,
    [id, req.user.id],
  );

  const updated = await loadResourceById(id);
  return res.json({ resource: toResourceSummary(updated) });
});

app.post('/api/resources/:id/view', requireAuth, async (req, res) => {
  const id = Number(req.params.id);
  const resource = await loadResourceById(id);
  if (!resource) {
    return res.status(404).json({ message: 'Resource not found' });
  }

  await query(
    `INSERT INTO resource_enrollments (resource_id, user_id)
     VALUES ($1, $2)
     ON CONFLICT (resource_id, user_id) DO NOTHING;`,
    [id, req.user.id],
  );
  await query(
    `INSERT INTO learning_activity (user_id, resource_id, resource_title)
     VALUES ($1, $2, $3);`,
    [req.user.id, id, resource.title],
  );
  return res.status(201).json({ recorded: true });
});

app.get('/api/analytics/learning', requireAuth, async (req, res) => {
  const start = new Date();
  start.setUTCHours(0, 0, 0, 0);
  start.setUTCDate(start.getUTCDate() - 29);
  const isAdmin = req.user.role === 'admin';
  const result = await query(
    `SELECT la.created_at, la.user_id, la.resource_title, la.resource_id
     FROM learning_activity la
     JOIN users u ON u.id = la.user_id
     WHERE la.created_at >= $1::timestamptz
       AND (($2::bigint IS NULL AND u.role = 'student') OR la.user_id = $2::bigint)
     ORDER BY la.created_at ASC;`,
    [start.toISOString(), isAdmin ? null : Number(req.user.id)],
  );

  const dailyCounts = new Map();
  for (let day = 0; day < 30; day += 1) {
    const date = new Date(start);
    date.setUTCDate(start.getUTCDate() + day);
    dailyCounts.set(date.toISOString().slice(0, 10), 0);
  }

  const groupEnrollments = isAdmin
    ? { rows: [] }
    : await query(
      'SELECT ge.joined_at FROM group_enrollments ge WHERE ge.user_id = $1 ORDER BY ge.joined_at ASC;',
      [Number(req.user.id)],
    );
  const groupDailyCounts = new Map([...dailyCounts.keys()].map((date) => [date, 0]));
  for (const enrollment of groupEnrollments.rows) {
    const date = new Date(enrollment.joined_at).toISOString().slice(0, 10);
    if (groupDailyCounts.has(date)) {
      groupDailyCounts.set(date, (groupDailyCounts.get(date) || 0) + 1);
    }
  }

  const materialCounts = new Map();
  const courseDailyCounts = new Map([...dailyCounts.keys()].map((date) => [date, 0]));
  const courseCounts = new Map();
  const learnerIds = new Set();
  for (const event of result.rows) {
    if (isAdmin && (event.resource_id === null || event.resource_id === undefined)) continue;
    const date = new Date(event.created_at).toISOString().slice(0, 10);
    if (event.resource_id === null || event.resource_id === undefined) {
      courseDailyCounts.set(date, (courseDailyCounts.get(date) || 0) + 1);
      courseCounts.set(event.resource_title, (courseCounts.get(event.resource_title) || 0) + 1);
    } else {
      dailyCounts.set(date, (dailyCounts.get(date) || 0) + 1);
      materialCounts.set(event.resource_title, (materialCounts.get(event.resource_title) || 0) + 1);
    }
    learnerIds.add(Number(event.user_id));
  }

  const totalViews = [...materialCounts.values()].reduce((total, count) => total + count, 0);
  return res.json({
    periodDays: 30,
    totalViews,
    activeDays: [...dailyCounts.values()].filter((count) => count > 0).length,
    uniqueMaterials: materialCounts.size,
    ...(isAdmin ? { activeLearners: learnerIds.size } : {}),
    daily: [...dailyCounts].map(([date, views]) => ({ date, views })),
    topMaterials: [...materialCounts]
      .map(([title, views]) => ({ title, views }))
      .sort((left, right) => right.views - left.views || left.title.localeCompare(right.title))
      .slice(0, 5),
    ...(!isAdmin ? {
      courseOpens: [...courseCounts.values()].reduce((total, count) => total + count, 0),
      courseActiveDays: [...courseDailyCounts.values()].filter((count) => count > 0).length,
      uniqueCourses: courseCounts.size,
      courseDaily: [...courseDailyCounts].map(([date, views]) => ({ date, views })),
      topCourses: [...courseCounts]
        .map(([title, views]) => ({ title, views }))
        .sort((left, right) => right.views - left.views || left.title.localeCompare(right.title))
        .slice(0, 5),
      groupsJoined: groupEnrollments.rows.length,
      groupDaily: [...groupDailyCounts].map(([date, joins]) => ({ date, joins })),
    } : {}),
  });
});

// Academic management endpoints (schools / programs / courses)
app.get('/api/academic/schools', requireAuth, async (_req, res) => {
  const result = await query('SELECT id, name, short_code FROM schools ORDER BY name ASC;');
  return res.json({ schools: result.rows });
});

app.post('/api/academic/schools', requireAuth, requireRole('admin'), async (req, res) => {
  const { name, shortCode } = req.body || {};
  if (!name) return res.status(400).json({ message: 'School name is required.' });

  const result = await query(
    'INSERT INTO schools (name, short_code) VALUES ($1, $2) RETURNING id, name, short_code;',
    [String(name).trim(), shortCode ? String(shortCode).trim() : null],
  );

  return res.status(201).json({ school: result.rows[0] });
});

app.get('/api/academic/programs', requireAuth, async (req, res) => {
  const schoolId = req.query.schoolId ? Number(req.query.schoolId) : null;
  let result;
  if (schoolId) {
    result = await query('SELECT id, school_id, name, code FROM programs WHERE school_id = $1 ORDER BY name ASC;', [schoolId]);
  } else {
    result = await query('SELECT id, school_id, name, code FROM programs ORDER BY name ASC;');
  }

  return res.json({ programs: result.rows });
});

app.post('/api/academic/programs', requireAuth, requireRole('admin'), async (req, res) => {
  const { schoolId, name, code } = req.body || {};
  if (!schoolId || !name) return res.status(400).json({ message: 'School and program name are required.' });

  const result = await query(
    'INSERT INTO programs (school_id, name, code) VALUES ($1, $2, $3) RETURNING id, school_id, name, code;'
    , [Number(schoolId), String(name).trim(), code ? String(code).trim() : null],
  );

  return res.status(201).json({ program: result.rows[0] });
});

app.get('/api/academic/courses', requireAuth, async (req, res) => {
  const programId = req.query.programId ? Number(req.query.programId) : null;
  let result;
  if (programId) {
    result = await query(
      'SELECT id, program_id, semester_id, code, title, description, image_url FROM courses WHERE program_id = $1 ORDER BY code ASC;'
      , [programId],
    );
  } else {
    result = await query('SELECT id, program_id, semester_id, code, title, description, image_url FROM courses ORDER BY code ASC;');
  }

  return res.json({ courses: result.rows });
});

app.get('/api/academic/courses/:id', requireAuth, async (req, res) => {
  const id = Number(req.params.id);
  const result = await query(
    `SELECT
      c.id,
      c.program_id,
      c.semester_id,
      c.code,
      c.title,
      c.description,
      c.image_url,
      p.name AS program_name,
      p.code AS program_code,
      y.year_number AS year_number,
      s.name AS semester_name
     FROM courses c
     LEFT JOIN programs p ON p.id = c.program_id
     LEFT JOIN semesters s ON s.id = c.semester_id
     LEFT JOIN years y ON y.id = s.year_id
     WHERE c.id = $1
     LIMIT 1;`,
    [id],
  );

  if (!result.rows[0]) {
    return res.status(404).json({ message: 'Course not found.' });
  }

  return res.json({ course: result.rows[0] });
});

app.post('/api/academic/courses', requireAuth, requireRole('admin'), async (req, res) => {
  const { programId, semesterId, code, title, description } = req.body || {};
  if (!code || !title) return res.status(400).json({ message: 'Course code and title are required.' });

  const result = await query(
    `INSERT INTO courses (program_id, semester_id, code, title, description, created_by_user_id)
     VALUES ($1, $2, $3, $4, $5, $6)
     RETURNING id, program_id, semester_id, code, title, description;`,
    [programId ? Number(programId) : null, semesterId ? Number(semesterId) : null, String(code).trim(), String(title).trim(), description ? String(description).trim() : null, req.user.id],
  );

  return res.status(201).json({ course: result.rows[0] });
});

app.get('/api/academic/courses/:id/resources', requireAuth, async (req, res) => {
  const id = Number(req.params.id);
  const course = await loadCourseDetails(id, req.user.id);
  if (!course) return res.status(404).json({ message: 'Course not found.' });
  return res.json({ resources: course.resources || [] });
});

app.post('/api/academic/courses/:id/resources', requireAuth, requireRole('admin'), async (req, res) => {
  const id = Number(req.params.id);
  const { title, url, resourceType, sourceNote } = req.body || {};
  if (!title || !url || !resourceType || !sourceNote) {
    return res.status(400).json({ message: 'Title, URL, type, and source note are required.' });
  }
  const course = await loadCourseDetails(id, req.user.id);
  if (!course) return res.status(404).json({ message: 'Course not found.' });
  let validatedUrl;
  try {
    validatedUrl = new URL(String(url).trim());
  } catch {
    return res.status(400).json({ message: 'Resource URL must be a valid HTTPS link.' });
  }
  if (validatedUrl.protocol !== 'https:') {
    return res.status(400).json({ message: 'Resource URL must use HTTPS.' });
  }

  const result = await query(
    `INSERT INTO resources
       (title, resource_type, url, description, usage_notes, audience, source_note, course_code, created_by_user_id)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
     RETURNING id;`,
    [String(title).trim(), String(resourceType).trim(), String(url).trim(), null, null, null, String(sourceNote).trim(), course.code, req.user.id],
  );

  return res.status(201).json({ resource: toResourceSummary(await loadResourceById(result.rows[0].id)) });
});

app.get('/api/health', async (_req, res) => {
  try {
    await healthcheck();
    if (isLocalStore()) {
      return res.json({ status: 'degraded', database: 'local-fallback' });
    }

    return res.json({ status: 'ok', database: 'connected' });
  } catch {
    return res.status(503).json({ status: 'degraded', database: 'unavailable' });
  }
});

app.get('/', (_req, res) => {
  if (hasClientBuild) {
    return res.sendFile(clientIndexPath);
  }

  res.json({
    message: 'StudyLink backend is running.',
    health: '/api/health',
    frontend: 'Use the Vite frontend to access the app UI.',
  });
});

const uploadsPath = process.env.STUDYLINK_UPLOADS_PATH
  || (process.env.VERCEL ? path.join(os.tmpdir(), 'studylink-uploads') : path.join(process.cwd(), 'public', 'uploads'));
if (!fs.existsSync(uploadsPath)) {
  fs.mkdirSync(uploadsPath, { recursive: true });
}

app.post('/api/uploads', requireAuth, uploadRateLimiter, async (req, res) => {
  const { filename, data, title, resourceType, courseCode, sourceNote, description = '' } = req.body || {};
  if (typeof filename !== 'string' || typeof data !== 'string' || !filename.trim() || !data) {
    return res.status(400).json({ message: 'Filename and base64 data are required.' });
  }

  const hasResourceMetadata = [title, resourceType, courseCode, sourceNote].some((value) => value !== undefined);
  let resourceCourse = null;
  if (hasResourceMetadata) {
    if (typeof title !== 'string' || !title.trim() || title.length > 160
        || typeof resourceType !== 'string' || !uploadResourceTypes.has(resourceType.trim().toLowerCase())
        || typeof courseCode !== 'string' || !courseCode.trim()
        || typeof sourceNote !== 'string' || !sourceNote.trim() || sourceNote.length > 1000
        || typeof description !== 'string' || description.length > 2000) {
      return res.status(400).json({ message: 'A title, supported resource type, course code, source note, and valid description are required to share an upload.' });
    }
    resourceCourse = (await listCourses(req.user.id))
      .find((entry) => String(entry.code).toLowerCase() === courseCode.trim().toLowerCase());
    if (!resourceCourse) {
      return res.status(400).json({ message: 'Choose a course from the StudyLink catalogue before uploading.' });
    }
  }

  const name = path.basename(filename.trim());
  const extension = path.extname(name).toLowerCase();
  if (!allowedUploadExtensions.has(extension)) {
    return res.status(400).json({ message: 'This file type is not allowed.' });
  }
  if (data.length > Math.ceil(maxUploadBytes / 3) * 4 || data.length % 4 !== 0 || /[^A-Za-z0-9+/=]/.test(data)) {
    return res.status(400).json({ message: 'The uploaded file data is invalid or exceeds the 5 MB limit.' });
  }
  const buffer = Buffer.from(data, 'base64');
  if (buffer.length === 0 || buffer.length > maxUploadBytes || buffer.toString('base64') !== data) {
    return res.status(400).json({ message: 'The uploaded file data is invalid or exceeds the 5 MB limit.' });
  }
  if (!hasExpectedFileSignature(extension, buffer)) {
    return res.status(400).json({ message: 'The file contents do not match an allowed file type.' });
  }
  if (hasResourceMetadata && resourceType.trim().toLowerCase() === 'pdf' && extension !== '.pdf') {
    return res.status(400).json({ message: 'Choose a PDF file for a PDF resource.' });
  }
  const safeName = `${Date.now()}_${path.basename(name).replace(/[^a-zA-Z0-9_.-]/g, '_')}`;
  const outPath = path.join(uploadsPath, safeName);
  fs.writeFileSync(outPath, buffer, { flag: 'wx' });
  const url = `/api/uploads/${safeName}`;
  if (!hasResourceMetadata) {
    return res.status(201).json({ url });
  }

  try {
    const result = await query(
      `INSERT INTO resources
         (title, resource_type, url, description, usage_notes, audience, source_note, course_code, created_by_user_id)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
       RETURNING id;`,
      [title.trim(), resourceType.trim(), url, description.trim() || null, null, null, sourceNote.trim(), resourceCourse.code, req.user.id],
    );
    const resource = await loadResourceById(result.rows[0].id);
    return res.status(201).json({ url, resource: toResourceSummary(resource) });
  } catch (error) {
    fs.unlinkSync(outPath);
    throw error;
  }
});

app.get(['/uploads/:filename', '/api/uploads/:filename'], requireAuth, (req, res) => {
  const { filename } = req.params;
  if (!/^[A-Za-z0-9][A-Za-z0-9_.-]*$/.test(filename)) {
    return res.status(400).json({ message: 'Invalid upload filename.' });
  }

  const filePath = path.resolve(uploadsPath, filename);
  if (path.dirname(filePath) !== path.resolve(uploadsPath) || !fs.existsSync(filePath) || !fs.statSync(filePath).isFile()) {
    return res.status(404).json({ message: 'Uploaded file not found.' });
  }

  res.set({
    'Cache-Control': 'private, no-store',
    'X-Content-Type-Options': 'nosniff',
  });
  return res.sendFile(filePath);
});

if (hasClientBuild) {
  app.use(express.static(clientDistPath));
  app.get(/^(?!\/api).*/, (_req, res) => {
    res.sendFile(clientIndexPath);
  });
}

app.use((_req, res) => {
  res.status(404).json({ message: 'Route not found. Use /api/health or the frontend app.' });
});

app.use((error, _req, res, next) => {
  if (res.headersSent) {
    return next(error);
  }

  console.error('Request failed:', error);
  if (error?.type === 'entity.too.large') {
    return res.status(413).json({ message: 'Request body exceeds the 7 MB limit.' });
  }
  return res.status(500).json({ message: 'The request could not be completed.' });
});

async function start() {
  if (process.env.NODE_ENV === 'production' && !process.env.DATABASE_URL) {
    throw new Error('DATABASE_URL must be configured in production.');
  }

  if (process.env.NODE_ENV === 'production' && !String(process.env.AUTH_SECRET || '').trim()) {
    throw new Error('AUTH_SECRET must be configured in production.');
  }

  await healthcheck();
  app.listen(PORT, '0.0.0.0', () => {
    // eslint-disable-next-line no-console
    console.log(`Backend server listening at http://localhost:${PORT}`);
  });
}

export default app;

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  start().catch((error) => {
    // eslint-disable-next-line no-console
    console.error('Failed to start backend server:', error);
    process.exit(1);
  });
}
