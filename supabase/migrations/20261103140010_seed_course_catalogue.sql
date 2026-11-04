INSERT INTO public.courses (code, category, title, description, image_url, level, delivery_mode)
VALUES
  ('APT3065', 'Applied Technology', 'Mid-Term Project', 'Collaborative project planning, research methods, and presentation preparation.', 'https://images.unsplash.com/photo-1522202176988-66273c2fd55f?auto=format&fit=crop&w=900&q=80', 'Year 3', 'Project Studio'),
  ('BUS101', 'Business', 'Introduction to Business', 'Understand entrepreneurship, operations, and strategic decision-making.', 'https://images.unsplash.com/photo-1517048676738-66273c2fd55f?auto=format&fit=crop&w=900&q=80', 'Year 1', 'Blended'),
  ('CS101', 'Computer Science', 'Introduction to Computer Science', 'Build a strong foundation in programming logic, problem solving, and algorithms.', 'https://images.unsplash.com/photo-1516321497487-e288fb19713f?auto=format&fit=crop&w=900&q=80', 'Year 1', 'Hybrid'),
  ('CS201', 'Computer Science', 'Data Structures & Algorithms', 'Explore efficient data handling, sorting, and optimization techniques.', 'https://images.unsplash.com/photo-1515879218367-8466d910aaa4?auto=format&fit=crop&w=900&q=80', 'Year 2', 'In-Person'),
  ('CS301', 'Computer Science', 'Database Systems', 'Learn data modeling, SQL, and database design for modern applications.', 'https://images.unsplash.com/photo-1461749280684-dccba630e2f6?auto=format&fit=crop&w=900&q=80', 'Year 3', 'Lab + Lecture'),
  ('CS401', 'Computer Science', 'Software Engineering', 'Practice team-based development, software architecture, and quality assurance.', 'https://images.unsplash.com/photo-1516321318423-f06f85e504b3?auto=format&fit=crop&w=900&q=80', 'Year 4', 'Studio'),
  ('ENG201', 'Communication', 'Academic Writing', 'Strengthen essay drafting, research, editing, and formal communication skills.', 'https://images.unsplash.com/photo-1455390582262-044cdead277a?auto=format&fit=crop&w=900&q=80', 'Year 2', 'Workshop'),
  ('MATH101', 'Mathematics', 'Calculus I', 'Review limits, derivatives, and real-world applications in science.', 'https://images.unsplash.com/photo-1635070041078-e363dbe005cb?auto=format&fit=crop&w=900&q=80', 'Year 1', 'Lecture')
ON CONFLICT (code) DO NOTHING;
