-- 012: seed the seven schools named in the report (section 5.2)
insert into public.schools (name, short_code)
select v.name, v.code from (values
  ('School of Science and Technology', 'SST'),
  ('School of Business', 'BUS'),
  ('School of Pharmacy', 'PHA'),
  ('School of Humanities and Social Sciences', 'HSS'),
  ('School of Nursing', 'NUR'),
  ('School of Law', 'LAW'),
  ('School of Psychology', 'PSY')
) as v(name, code)
where not exists (select 1 from public.schools s where lower(s.name) = lower(v.name));