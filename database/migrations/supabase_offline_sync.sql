ALTER TABLE public.security_events
  ADD COLUMN IF NOT EXISTS updated_at timestamptz NOT NULL DEFAULT now();

ALTER TABLE public.backup_records
  ADD COLUMN IF NOT EXISTS updated_at timestamptz NOT NULL DEFAULT now();

ALTER TABLE public.audit_logs DROP CONSTRAINT IF EXISTS audit_logs_user_id_fkey;
ALTER TABLE public.security_events DROP CONSTRAINT IF EXISTS security_events_user_id_fkey;
ALTER TABLE public.backup_records DROP CONSTRAINT IF EXISTS backup_records_created_by_fkey;
ALTER TABLE public.backup_settings DROP CONSTRAINT IF EXISTS backup_settings_updated_by_fkey;
ALTER TABLE public.system_settings DROP CONSTRAINT IF EXISTS system_settings_updated_by_fkey;

CREATE OR REPLACE FUNCTION public.handle_updated_at()
RETURNS trigger
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = public
AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS set_security_events_updated_at ON public.security_events;
CREATE TRIGGER set_security_events_updated_at
BEFORE UPDATE ON public.security_events
FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();

DROP TRIGGER IF EXISTS set_backup_records_updated_at ON public.backup_records;
CREATE TRIGGER set_backup_records_updated_at
BEFORE UPDATE ON public.backup_records
FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();

DROP TRIGGER IF EXISTS set_backup_settings_updated_at ON public.backup_settings;
CREATE TRIGGER set_backup_settings_updated_at
BEFORE UPDATE ON public.backup_settings
FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();

DROP TRIGGER IF EXISTS set_system_settings_updated_at ON public.system_settings;
CREATE TRIGGER set_system_settings_updated_at
BEFORE UPDATE ON public.system_settings
FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();

CREATE INDEX IF NOT EXISTS idx_security_events_updated_at
  ON public.security_events(updated_at);
CREATE INDEX IF NOT EXISTS idx_backup_records_updated_at
  ON public.backup_records(updated_at);
CREATE INDEX IF NOT EXISTS idx_backup_settings_updated_at
  ON public.backup_settings(updated_at);
CREATE INDEX IF NOT EXISTS idx_system_settings_updated_at
  ON public.system_settings(updated_at);
