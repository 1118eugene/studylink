import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { Client } from 'pg';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const curatedLinksPath = path.resolve(__dirname, '..', 'backend', 'curated_links.json');

if (!process.env.DATABASE_URL) {
  throw new Error('DATABASE_URL must be configured to seed the StudyLink database.');
}

const client = new Client({
  connectionString: process.env.DATABASE_URL,
  ssl: process.env.PGSSLMODE === 'require' || process.env.NODE_ENV === 'production'
    ? { rejectUnauthorized: false }
    : undefined,
});

// SAMPLE DATA: these institutions, programmes, courses, and learning resources are examples only.
const schools = [
  { code: 'SST', name: 'School of Science and Technology' },
  { code: 'BUS', name: 'School of Business' },
  { code: 'PHA', name: 'School of Pharmacy' },
  { code: 'HSS', name: 'School of Humanities and Social Sciences' },
  { code: 'NUR', name: 'School of Nursing' },
  { code: 'LAW', name: 'School of Law' },
  { code: 'PSY', name: 'School of Psychology' },
];

const programmes = [
  { schoolCode: 'SST', code: 'BSC-CS', name: 'BSc Computer Science' },
  { schoolCode: 'SST', code: 'BSC-IT', name: 'BSc Information Technology' },
  { schoolCode: 'BUS', code: 'BCOM', name: 'Bachelor of Commerce' },
  { schoolCode: 'PHA', code: 'BPHARM', name: 'Bachelor of Pharmacy' },
  { schoolCode: 'HSS', code: 'BA-COMM', name: 'BA Communication' },
  { schoolCode: 'NUR', code: 'BSC-NURS', name: 'BSc Nursing' },
  { schoolCode: 'LAW', code: 'LLB', name: 'Bachelor of Laws' },
  { schoolCode: 'PSY', code: 'BSC-PSY', name: 'BSc Psychology' },
];

const courses = [
  { code: 'APT3060', title: 'Mobile Programming', category: 'Science', programCode: 'BSC-CS', level: 'Year 3' },
  { code: 'APT3061', title: 'Web Application Development', category: 'Science', programCode: 'BSC-IT', level: 'Year 3' },
  { code: 'CS101', title: 'Introduction to Computer Science', category: 'Science', programCode: 'BSC-CS', level: 'Year 1' },
  { code: 'CS201', title: 'Data Structures and Algorithms', category: 'Science', programCode: 'BSC-CS', level: 'Year 2' },
  { code: 'CS301', title: 'Database Systems', category: 'Science', programCode: 'BSC-CS', level: 'Year 3' },
  { code: 'BUS102', title: 'Principles of Management', category: 'Business', programCode: 'BCOM', level: 'Year 1' },
  { code: 'PHA201', title: 'Pharmaceutical Chemistry', category: 'Pharmacy', programCode: 'BPHARM', level: 'Year 2' },
  { code: 'HUM201', title: 'Academic Communication', category: 'Humanities', programCode: 'BA-COMM', level: 'Year 2' },
  { code: 'NUR201', title: 'Foundations of Nursing Practice', category: 'Nursing', programCode: 'BSC-NURS', level: 'Year 2' },
  { code: 'LAW201', title: 'Introduction to Constitutional Law', category: 'Law', programCode: 'LLB', level: 'Year 2' },
  { code: 'PSY201', title: 'Research Methods in Psychology', category: 'Psychology', programCode: 'BSC-PSY', level: 'Year 2' },
];

const sampleResources = [
  {
    title: 'Recursion in Computer Science',
    type: 'article',
    url: 'https://en.wikipedia.org/wiki/Recursion_(computer_science)',
  },
  {
    title: 'Binary Search Tree Visualization',
    type: 'interactive guide',
    url: 'https://www.cs.usfca.edu/~galles/visualization/BST.html',
  },
  {
    title: 'Sprint Planning Guide',
    type: 'guide',
    url: 'https://www.atlassian.com/agile/scrum/sprint-planning',
  },
  {
    title: 'Sprint Retrospective Guide',
    type: 'guide',
    url: 'https://www.atlassian.com/agile/scrum/retrospectives',
  },
  {
    title: 'Business Case Analysis Template',
    type: 'template',
    url: 'https://www.projectmanager.com/templates/business-case-template',
  },
];

const demoAccounts = [
  { email: 'student@studylink.local', full_name: 'StudyLink Student', university: 'USIU-Africa', role: 'student' },
  { email: 'moderator@studylink.local', full_name: 'StudyLink Moderator', university: 'USIU-Africa', role: 'moderator' },
  { email: 'admin@studylink.local', full_name: 'StudyLink Admin', university: 'USIU-Africa', role: 'admin' },
];

let curatedLinks = {};
try {
  if (fs.existsSync(curatedLinksPath)) {
    curatedLinks = JSON.parse(fs.readFileSync(curatedLinksPath, 'utf8'));
  }
} catch {
  curatedLinks = {};
}

const sourceNote = 'SAMPLE DATA for demonstration only; verify relevance to the course before assigning.';

async function findId(sql, values) {
  const result = await client.query(sql, values);
  return result.rows[0]?.id ?? null;
}

async function seed() {
  await client.connect();
  await client.query('BEGIN');
  try {
    for (const account of demoAccounts) {
      await client.query(
        `INSERT INTO users (email, full_name, password_hash, university, role, status, failed_login_count, is_suspended)
         VALUES ($1, $2, $3, $4, $5, 'active', 0, false)
         ON CONFLICT (email) DO UPDATE SET
           full_name = EXCLUDED.full_name,
           university = EXCLUDED.university,
           role = EXCLUDED.role,
           status = 'active',
           failed_login_count = 0,
           is_suspended = false;`,
        [account.email, account.full_name, null, account.university, account.role],
      );
    }

    const schoolIds = new Map();
    for (const school of schools) {
      let id = await findId('SELECT id FROM schools WHERE short_code = $1 LIMIT 1;', [school.code]);
      if (!id) {
        id = await findId('SELECT id FROM schools WHERE lower(name) = lower($1) LIMIT 1;', [school.name]);
      }
      if (!id) {
        const inserted = await client.query(
          'INSERT INTO schools (name, short_code) VALUES ($1, $2) RETURNING id;',
          [school.name, school.code],
        );
        id = inserted.rows[0].id;
      }
      schoolIds.set(school.code, id);
    }

    const programIds = new Map();
    for (const program of programmes) {
      const schoolId = schoolIds.get(program.schoolCode);
      let id = await findId(
        'SELECT id FROM programs WHERE school_id = $1 AND lower(name) = lower($2) LIMIT 1;',
        [schoolId, program.name],
      );
      if (!id) {
        const inserted = await client.query(
          'INSERT INTO programs (school_id, name, code) VALUES ($1, $2, $3) RETURNING id;',
          [schoolId, program.name, program.code],
        );
        id = inserted.rows[0].id;
      }
      programIds.set(program.code, id);

      for (let yearNumber = 1; yearNumber <= 4; yearNumber += 1) {
        let yearId = await findId(
          'SELECT id FROM years WHERE program_id = $1 AND year_number = $2 LIMIT 1;',
          [id, yearNumber],
        );
        if (!yearId) {
          const inserted = await client.query(
            'INSERT INTO years (program_id, year_number) VALUES ($1, $2) RETURNING id;',
            [id, yearNumber],
          );
          yearId = inserted.rows[0].id;
        }
        for (const semesterName of ['Semester 1', 'Semester 2']) {
          const semesterId = await findId(
            'SELECT id FROM semesters WHERE year_id = $1 AND lower(name) = lower($2) LIMIT 1;',
            [yearId, semesterName],
          );
          if (!semesterId) {
            await client.query(
              'INSERT INTO semesters (year_id, name) VALUES ($1, $2);',
              [yearId, semesterName],
            );
          }
        }
      }
    }

    const courseIds = new Map();
    for (const course of courses) {
      let courseId = await findId('SELECT id FROM courses WHERE lower(code) = lower($1) LIMIT 1;', [course.code]);
      if (!courseId) {
        const programId = programIds.get(course.programCode);
        const semesterId = await findId(
          `SELECT s.id
           FROM semesters s
           JOIN years y ON y.id = s.year_id
           WHERE y.program_id = $1 AND y.year_number = $2 AND s.name = 'Semester 1'
           ORDER BY s.id
           LIMIT 1;`,
          [programId, Number(course.level.replace('Year ', ''))],
        );
        const inserted = await client.query(
          `INSERT INTO courses
             (code, category, title, description, level, delivery_mode, program_id, semester_id)
           VALUES ($1, $2, $3, $4, $5, 'Blended', $6, $7)
           RETURNING id;`,
          [
            course.code,
            course.category,
            course.title,
            'SAMPLE course catalogue entry for demonstration.',
            course.level,
            programId,
            semesterId,
          ],
        );
        courseId = inserted.rows[0].id;
      }
      if (courseId && !await findId('SELECT id FROM courses WHERE id = $1 AND program_id IS NOT NULL LIMIT 1;', [courseId])) {
        await client.query('UPDATE courses SET program_id = COALESCE(program_id, $1) WHERE id = $2;', [programIds.get(course.programCode) ?? programIds.get('CS') ?? null, courseId]);
      }
      courseIds.set(course.code, courseId);
    }

    const sampleCourseId = courseIds.get('APT3060');
    for (const resource of sampleResources) {
      const existingCourseResource = await findId(
        'SELECT id FROM course_resources WHERE course_id = $1 AND lower(title) = lower($2) LIMIT 1;',
        [sampleCourseId, resource.title],
      );
      if (!existingCourseResource) {
        await client.query(
          `INSERT INTO course_resources
             (course_id, title, url, resource_type, created_by_user_id, source_note)
           VALUES ($1, $2, $3, $4, NULL, $5);`,
          [sampleCourseId, resource.title, resource.url, resource.type, sourceNote],
        );
      }

      const existingResource = await findId(
        `SELECT id FROM resources
         WHERE course_code = $1 AND lower(title) = lower($2) AND source_note = $3
         LIMIT 1;`,
        ['APT3060', resource.title, sourceNote],
      );
      if (!existingResource) {
        await client.query(
          `INSERT INTO resources
             (title, resource_type, url, description, source_note, course_code, created_by_user_id)
           VALUES ($1, $2, $3, $4, $5, $6, NULL);`,
          [resource.title, resource.type, resource.url, 'SAMPLE Learning Hub resource.', sourceNote, 'APT3060'],
        );
      }
    }

    for (const [courseCode, entries] of Object.entries(curatedLinks)) {
      if (!Array.isArray(entries)) continue;
      for (const item of entries) {
        await client.query(
          `INSERT INTO curated_links (course_code, label, url, type, source, added_at, added_by, metadata)
           VALUES ($1, $2, $3, $4, $5, COALESCE($6::timestamptz, NOW()), $7, $8)
           ON CONFLICT DO NOTHING;`,
          [
            courseCode,
            item.label || item.title || null,
            item.url || null,
            item.type || null,
            item.source || null,
            item.addedAt || null,
            item.addedBy || null,
            { ...item, label: undefined, title: undefined, url: undefined, type: undefined, source: undefined, addedAt: undefined, addedBy: undefined },
          ],
        );
      }
    }

    await client.query('COMMIT');
    console.log(`Seed complete: ${schools.length} schools, ${programmes.length} programmes, ${courses.length} sample courses, and ${sampleResources.length} sample resources.`);
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    await client.end();
  }
}

seed().catch(() => {
  console.error('StudyLink seed failed. Check database connectivity and apply all migrations first.');
  process.exitCode = 1;
});
