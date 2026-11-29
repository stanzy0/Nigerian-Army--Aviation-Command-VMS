-- Insert position titles into positions table
-- These positions are used for employee records

INSERT INTO public.positions (title) VALUES
  ('D Log'),
  ('D Engr'),
  ('D Trg'),
  ('COS'),
  ('D safety'),
  ('D R & D'),
  ('D Ops SP'),
  ('D Admin'),
  ('DD Log'),
  ('Cat offr'),
  ('D ops')
ON CONFLICT (title) DO NOTHING;
