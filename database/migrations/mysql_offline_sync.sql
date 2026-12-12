USE secure_management_offline;

CREATE TABLE IF NOT EXISTS sync_state (
  state_key VARCHAR(64) NOT NULL PRIMARY KEY,
  last_success_at TIMESTAMP NULL,
  cursor_timestamp TIMESTAMP(6) NULL,
  last_error TEXT NULL
) ENGINE=InnoDB;

DROP PROCEDURE IF EXISTS add_column_if_missing;
DROP PROCEDURE IF EXISTS drop_foreign_key_if_present;
DROP PROCEDURE IF EXISTS add_index_if_missing;

DELIMITER //
CREATE PROCEDURE add_column_if_missing(
  IN table_name_value VARCHAR(64),
  IN column_name_value VARCHAR(64),
  IN column_definition_value VARCHAR(255)
)
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM information_schema.columns
    WHERE table_schema = DATABASE()
      AND table_name = table_name_value
      AND column_name = column_name_value
  ) THEN
    SET @migration_sql = CONCAT(
      'ALTER TABLE `', REPLACE(table_name_value, '`', '``'),
      '` ADD COLUMN `', REPLACE(column_name_value, '`', '``'), '` ',
      column_definition_value
    );
    PREPARE migration_statement FROM @migration_sql;
    EXECUTE migration_statement;
    DEALLOCATE PREPARE migration_statement;
  END IF;
END//

CREATE PROCEDURE drop_foreign_key_if_present(
  IN table_name_value VARCHAR(64),
  IN constraint_name_value VARCHAR(64)
)
BEGIN
  IF EXISTS (
    SELECT 1
    FROM information_schema.table_constraints
    WHERE table_schema = DATABASE()
      AND table_name = table_name_value
      AND constraint_name = constraint_name_value
      AND constraint_type = 'FOREIGN KEY'
  ) THEN
    SET @migration_sql = CONCAT(
      'ALTER TABLE `', REPLACE(table_name_value, '`', '``'),
      '` DROP FOREIGN KEY `', REPLACE(constraint_name_value, '`', '``'), '`'
    );
    PREPARE migration_statement FROM @migration_sql;
    EXECUTE migration_statement;
    DEALLOCATE PREPARE migration_statement;
  END IF;
END//

CREATE PROCEDURE add_index_if_missing(
  IN table_name_value VARCHAR(64),
  IN index_name_value VARCHAR(64),
  IN column_expression_value VARCHAR(255)
)
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM information_schema.statistics
    WHERE table_schema = DATABASE()
      AND table_name = table_name_value
      AND index_name = index_name_value
  ) THEN
    SET @migration_sql = CONCAT(
      'CREATE INDEX `', REPLACE(index_name_value, '`', '``'),
      '` ON `', REPLACE(table_name_value, '`', '``'),
      '` (', column_expression_value, ')'
    );
    PREPARE migration_statement FROM @migration_sql;
    EXECUTE migration_statement;
    DEALLOCATE PREPARE migration_statement;
  END IF;
END//
DELIMITER ;

CALL add_column_if_missing(
  'security_events',
  'updated_at',
  'TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6) ON UPDATE CURRENT_TIMESTAMP(6)'
);
CALL add_column_if_missing(
  'backup_records',
  'updated_at',
  'TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6) ON UPDATE CURRENT_TIMESTAMP(6)'
);
CALL add_column_if_missing('sync_state', 'cursor_timestamp', 'TIMESTAMP(6) NULL');
CALL drop_foreign_key_if_present('audit_logs', 'fk_audit_logs_user');
CALL drop_foreign_key_if_present('security_events', 'fk_security_events_user');
CALL drop_foreign_key_if_present('backup_records', 'fk_backup_records_user');
CALL drop_foreign_key_if_present('backup_settings', 'fk_backup_settings_user');
CALL drop_foreign_key_if_present('system_settings', 'fk_system_settings_user');
CALL add_index_if_missing('audit_logs', 'idx_audit_logs_timestamp', '`timestamp`');
CALL add_index_if_missing('security_events', 'idx_security_events_updated_at', '`updated_at`');
CALL add_index_if_missing('backup_records', 'idx_backup_records_updated_at', '`updated_at`');
CALL add_index_if_missing('backup_settings', 'idx_backup_settings_updated_at', '`updated_at`');
CALL add_index_if_missing('system_settings', 'idx_system_settings_updated_at', '`updated_at`');
DROP PROCEDURE add_column_if_missing;
DROP PROCEDURE drop_foreign_key_if_present;
DROP PROCEDURE add_index_if_missing;

ALTER TABLE audit_logs MODIFY `timestamp` TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6);
ALTER TABLE security_events
  MODIFY created_at TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
  MODIFY updated_at TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6) ON UPDATE CURRENT_TIMESTAMP(6);
ALTER TABLE backup_records
  MODIFY created_at TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
  MODIFY updated_at TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6) ON UPDATE CURRENT_TIMESTAMP(6),
  MODIFY retention_date TIMESTAMP(6) NULL;
ALTER TABLE backup_settings
  MODIFY updated_at TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6) ON UPDATE CURRENT_TIMESTAMP(6);
ALTER TABLE system_settings
  MODIFY updated_at TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6) ON UPDATE CURRENT_TIMESTAMP(6);

UPDATE backup_settings
SET setting_id = UUID()
WHERE setting_id = 'setting-default-backup';

CREATE TABLE IF NOT EXISTS sync_outbox (
  outbox_id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  table_name VARCHAR(64) NOT NULL,
  record_id VARCHAR(128) NOT NULL,
  payload JSON NOT NULL,
  base_payload JSON NULL,
  queued_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  UNIQUE KEY uq_sync_outbox_record (table_name, record_id),
  KEY idx_sync_outbox_queued_at (queued_at)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS auth_role_cache (
  role_id CHAR(36) PRIMARY KEY,
  role_name VARCHAR(100) NOT NULL UNIQUE,
  description TEXT,
  is_system_role BOOLEAN NOT NULL DEFAULT FALSE
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS auth_permission_cache (
  permission_id CHAR(36) PRIMARY KEY,
  permission_key VARCHAR(100) NOT NULL UNIQUE
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS auth_role_permission_cache (
  role_id CHAR(36) NOT NULL,
  permission_id CHAR(36) NOT NULL,
  PRIMARY KEY (role_id, permission_id),
  KEY idx_auth_role_permission_permission (permission_id)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS auth_user_role_cache (
  user_id CHAR(36) NOT NULL,
  role_id CHAR(36) NOT NULL,
  PRIMARY KEY (user_id, role_id),
  KEY idx_auth_user_role_role (role_id)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS sync_state (
  state_key VARCHAR(64) NOT NULL PRIMARY KEY,
  last_success_at TIMESTAMP NULL,
  cursor_timestamp TIMESTAMP(6) NULL,
  last_error TEXT NULL
) ENGINE=InnoDB;
