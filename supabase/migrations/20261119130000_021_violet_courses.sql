DO $migration$
DECLARE
  item RECORD;
  target_school_id INTEGER;
  target_program_id INTEGER;
  target_year_id INTEGER;
  v_year_number INTEGER;
  v_semester_name TEXT;
BEGIN
  FOR item IN
    SELECT *
    FROM (VALUES
      ('SST', 'School of Science and Technology', 'BSC-CS', 'BSc Computer Science'),
      ('SST', 'School of Science and Technology', 'BSC-IT', 'BSc Information Technology'),
      ('BUS', 'School of Business', 'BCOM', 'Bachelor of Commerce'),
      ('PHA', 'School of Pharmacy', 'BPHARM', 'Bachelor of Pharmacy'),
      ('HSS', 'School of Humanities and Social Sciences', 'BA-COMM', 'BA Communication'),
      ('NUR', 'School of Nursing', 'BSC-NURS', 'BSc Nursing'),
      ('LAW', 'School of Law', 'LLB', 'Bachelor of Laws'),
      ('PSY', 'School of Psychology', 'BSC-PSY', 'BSc Psychology')
    ) AS programs(school_code, school_name, program_code, program_name)
  LOOP
    SELECT id INTO target_school_id
    FROM schools
    WHERE short_code = item.school_code OR lower(name) = lower(item.school_name)
    ORDER BY CASE WHEN short_code = item.school_code THEN 0 ELSE 1 END, id
    LIMIT 1;

    IF target_school_id IS NULL THEN
      INSERT INTO schools (name, short_code)
      VALUES (item.school_name, item.school_code)
      RETURNING id INTO target_school_id;
    END IF;

    SELECT id INTO target_program_id
    FROM programs
    WHERE school_id = target_school_id
      AND (code = item.program_code OR lower(name) = lower(item.program_name))
    ORDER BY CASE WHEN code = item.program_code THEN 0 ELSE 1 END, id
    LIMIT 1;

    IF target_program_id IS NULL THEN
      INSERT INTO programs (school_id, name, code)
      VALUES (target_school_id, item.program_name, item.program_code)
      RETURNING id INTO target_program_id;
    END IF;

    FOR v_year_number IN 1..4 LOOP
      SELECT id INTO target_year_id
      FROM years
      WHERE program_id = target_program_id AND years.year_number = v_year_number
      ORDER BY id
      LIMIT 1;

      IF target_year_id IS NULL THEN
        INSERT INTO years (program_id, year_number)
        VALUES (target_program_id, v_year_number)
        RETURNING id INTO target_year_id;
      END IF;

      FOREACH v_semester_name IN ARRAY ARRAY['Semester 1', 'Semester 2'] LOOP
        IF NOT EXISTS (
          SELECT 1 FROM semesters
          WHERE year_id = target_year_id AND lower(name) = lower(v_semester_name)
        ) THEN
          INSERT INTO semesters (year_id, name) VALUES (target_year_id, v_semester_name);
        END IF;
      END LOOP;
    END LOOP;
  END LOOP;
END
$migration$;

INSERT INTO courses
  (code, category, title, description, level, delivery_mode, program_id, semester_id)
SELECT
  course.code,
  course.category,
  course.title,
  'SAMPLE course catalogue entry for demonstration.',
  course.level,
  'Blended',
  program.id,
  semester.id
FROM (VALUES
  ('APT3060', 'Science', 'Mobile Programming', 'Year 3', 'SST', 'BSC-CS'),
  ('APT3061', 'Science', 'Web Application Development', 'Year 3', 'SST', 'BSC-IT'),
  ('BUS102', 'Business', 'Principles of Management', 'Year 1', 'BUS', 'BCOM'),
  ('PHA201', 'Pharmacy', 'Pharmaceutical Chemistry', 'Year 2', 'PHA', 'BPHARM'),
  ('HUM201', 'Humanities', 'Academic Communication', 'Year 2', 'HSS', 'BA-COMM'),
  ('NUR201', 'Nursing', 'Foundations of Nursing Practice', 'Year 2', 'NUR', 'BSC-NURS'),
  ('LAW201', 'Law', 'Introduction to Constitutional Law', 'Year 2', 'LAW', 'LLB'),
  ('PSY201', 'Psychology', 'Research Methods in Psychology', 'Year 2', 'PSY', 'BSC-PSY')
) AS course(code, category, title, level, school_code, program_code)
JOIN schools ON schools.short_code = course.school_code
JOIN programs program ON program.school_id = schools.id AND program.code = course.program_code
JOIN years ON years.program_id = program.id AND years.year_number = split_part(course.level, ' ', 2)::INTEGER
JOIN semesters semester ON semester.year_id = years.id AND semester.name = 'Semester 1'
ON CONFLICT (code) DO NOTHING;
