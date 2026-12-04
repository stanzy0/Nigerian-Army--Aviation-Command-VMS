ALTER TABLE public.employees
  ADD COLUMN IF NOT EXISTS office_extension text,
  ADD COLUMN IF NOT EXISTS availability text;

COMMENT ON COLUMN public.employees.office_extension IS 'Office telephone extension for the employee';
COMMENT ON COLUMN public.employees.availability IS 'Host availability information displayed in the employee profile';
