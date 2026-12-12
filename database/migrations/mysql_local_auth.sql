USE secure_management_offline;

CREATE TABLE IF NOT EXISTS app_roles (
  role_id CHAR(36) NOT NULL PRIMARY KEY,
  role_name VARCHAR(32) NOT NULL UNIQUE,
  description VARCHAR(255) NOT NULL
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS app_permissions (
  permission_id CHAR(36) NOT NULL PRIMARY KEY,
  permission_key VARCHAR(64) NOT NULL UNIQUE
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS app_role_permissions (
  role_id CHAR(36) NOT NULL,
  permission_id CHAR(36) NOT NULL,
  PRIMARY KEY (role_id, permission_id),
  CONSTRAINT fk_app_role_permissions_role FOREIGN KEY (role_id)
    REFERENCES app_roles(role_id) ON DELETE CASCADE,
  CONSTRAINT fk_app_role_permissions_permission FOREIGN KEY (permission_id)
    REFERENCES app_permissions(permission_id) ON DELETE CASCADE
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS auth_users (
  user_id CHAR(36) NOT NULL PRIMARY KEY,
  email VARCHAR(255) NOT NULL UNIQUE,
  full_name VARCHAR(255) NOT NULL,
  password_hash VARCHAR(255) NULL,
  password_pepper_version VARCHAR(32) NULL,
  account_status ENUM('pending_activation', 'active', 'deactivated') NOT NULL DEFAULT 'pending_activation',
  totp_secret_enc TEXT NULL,
  totp_pending_secret_enc TEXT NULL,
  totp_enabled BOOLEAN NOT NULL DEFAULT FALSE,
  last_totp_counter BIGINT NOT NULL DEFAULT -1,
  failed_login_attempts SMALLINT UNSIGNED NOT NULL DEFAULT 0,
  locked_until DATETIME(6) NULL,
  last_login_at DATETIME(6) NULL,
  created_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
  updated_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6) ON UPDATE CURRENT_TIMESTAMP(6),
  KEY idx_auth_users_status (account_status),
  KEY idx_auth_users_locked_until (locked_until)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS app_user_roles (
  user_id CHAR(36) NOT NULL,
  role_id CHAR(36) NOT NULL,
  assigned_by CHAR(36) NULL,
  assigned_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
  PRIMARY KEY (user_id, role_id),
  KEY idx_app_user_roles_role (role_id),
  CONSTRAINT fk_app_user_roles_user FOREIGN KEY (user_id)
    REFERENCES auth_users(user_id) ON DELETE CASCADE,
  CONSTRAINT fk_app_user_roles_role FOREIGN KEY (role_id)
    REFERENCES app_roles(role_id) ON DELETE RESTRICT,
  CONSTRAINT fk_app_user_roles_assigned_by FOREIGN KEY (assigned_by)
    REFERENCES auth_users(user_id) ON DELETE SET NULL
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS auth_activation_tokens (
  activation_id CHAR(36) NOT NULL PRIMARY KEY,
  user_id CHAR(36) NOT NULL,
  token_hash BINARY(32) NOT NULL,
  expires_at DATETIME(6) NOT NULL,
  used_at DATETIME(6) NULL,
  created_by CHAR(36) NULL,
  created_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
  UNIQUE KEY uq_auth_activation_token_hash (token_hash),
  KEY idx_auth_activation_user_expiry (user_id, expires_at),
  CONSTRAINT fk_auth_activation_user FOREIGN KEY (user_id)
    REFERENCES auth_users(user_id) ON DELETE CASCADE,
  CONSTRAINT fk_auth_activation_creator FOREIGN KEY (created_by)
    REFERENCES auth_users(user_id) ON DELETE SET NULL
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS auth_sessions (
  session_id CHAR(36) NOT NULL PRIMARY KEY,
  user_id CHAR(36) NOT NULL,
  refresh_token_hash BINARY(32) NOT NULL,
  csrf_token_hash BINARY(32) NOT NULL,
  expires_at DATETIME(6) NOT NULL,
  revoked_at DATETIME(6) NULL,
  last_seen_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
  ip_address VARCHAR(45) NULL,
  user_agent VARCHAR(512) NULL,
  created_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
  UNIQUE KEY uq_auth_session_refresh_hash (refresh_token_hash),
  KEY idx_auth_sessions_user_active (user_id, revoked_at, expires_at),
  CONSTRAINT fk_auth_session_user FOREIGN KEY (user_id)
    REFERENCES auth_users(user_id) ON DELETE CASCADE
) ENGINE=InnoDB;

INSERT INTO app_roles (role_id, role_name, description) VALUES
  ('1a7b0b17-95da-4a56-a001-000000000001', 'Inputer', 'Create and manage permitted operational records'),
  ('1a7b0b17-95da-4a56-a001-000000000002', 'Manager', 'Create and view Inputer accounts'),
  ('1a7b0b17-95da-4a56-a001-000000000003', 'Admin', 'View, audit, and deactivate Inputer accounts'),
  ('1a7b0b17-95da-4a56-a001-000000000004', 'Administrator', 'Full user, role, security, and system administration')
ON DUPLICATE KEY UPDATE description = VALUES(description);

INSERT INTO app_permissions (permission_id, permission_key) VALUES
  ('2b8c0c28-95da-4a56-a002-000000000001', 'dashboard.view'),
  ('2b8c0c28-95da-4a56-a002-000000000002', 'profile.read'),
  ('2b8c0c28-95da-4a56-a002-000000000003', 'inputers.read'),
  ('2b8c0c28-95da-4a56-a002-000000000004', 'inputers.create'),
  ('2b8c0c28-95da-4a56-a002-000000000005', 'inputers.deactivate'),
  ('2b8c0c28-95da-4a56-a002-000000000006', 'inputers.reset'),
  ('2b8c0c28-95da-4a56-a002-000000000007', 'audit.read'),
  ('2b8c0c28-95da-4a56-a002-000000000008', 'roles.manage'),
  ('2b8c0c28-95da-4a56-a002-000000000009', 'system.manage'),
  ('2b8c0c28-95da-4a56-a002-000000000010', 'backup.manage'),
  ('2b8c0c28-95da-4a56-a002-000000000011', 'records.create'),
  ('2b8c0c28-95da-4a56-a002-000000000012', 'records.read_own'),
  ('2b8c0c28-95da-4a56-a002-000000000013', 'records.update_own')
ON DUPLICATE KEY UPDATE permission_id = VALUES(permission_id);

INSERT INTO app_role_permissions (role_id, permission_id)
SELECT r.role_id, p.permission_id
FROM app_roles r
JOIN app_permissions p ON p.permission_key IN ('dashboard.view', 'profile.read', 'records.create', 'records.read_own', 'records.update_own')
WHERE r.role_name = 'Inputer'
ON DUPLICATE KEY UPDATE permission_id = VALUES(permission_id);

INSERT INTO app_role_permissions (role_id, permission_id)
SELECT r.role_id, p.permission_id
FROM app_roles r
JOIN app_permissions p ON p.permission_key IN ('dashboard.view', 'profile.read', 'inputers.read', 'inputers.create')
WHERE r.role_name = 'Manager'
ON DUPLICATE KEY UPDATE permission_id = VALUES(permission_id);

INSERT INTO app_role_permissions (role_id, permission_id)
SELECT r.role_id, p.permission_id
FROM app_roles r
JOIN app_permissions p ON p.permission_key IN ('dashboard.view', 'profile.read', 'inputers.read', 'inputers.deactivate', 'inputers.reset', 'audit.read')
WHERE r.role_name = 'Admin'
ON DUPLICATE KEY UPDATE permission_id = VALUES(permission_id);

INSERT INTO app_role_permissions (role_id, permission_id)
SELECT r.role_id, p.permission_id
FROM app_roles r
CROSS JOIN app_permissions p
WHERE r.role_name = 'Administrator'
ON DUPLICATE KEY UPDATE permission_id = VALUES(permission_id);
