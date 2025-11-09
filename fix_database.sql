-- SQL Script to fix foreign key constraints and improve database structure
-- This will help resolve issues with rejecting users

-- Using the correct database
USE auth_system;

-- 1. First modify foreign key constraints to enable CASCADE DELETE for role-specific tables
-- Run this for each role-specific table with the correct constraint names

-- For seller_details (already exists as seller_details_user_fk):
ALTER TABLE seller_details
DROP FOREIGN KEY seller_details_user_fk;
ALTER TABLE seller_details
ADD CONSTRAINT seller_details_user_fk
FOREIGN KEY (user_id) REFERENCES users(id)
ON DELETE CASCADE;

-- For admin_details (already exists as admin_details_user_fk):
ALTER TABLE admin_details
DROP FOREIGN KEY admin_details_user_fk;
ALTER TABLE admin_details
ADD CONSTRAINT admin_details_user_fk
FOREIGN KEY (user_id) REFERENCES users(id)
ON DELETE CASCADE;

-- For confirmer_details (two constraints: confirmer_details_ibfk_2 and confirmer_details_user_fk):
ALTER TABLE confirmer_details
DROP FOREIGN KEY confirmer_details_ibfk_2;
ALTER TABLE confirmer_details
DROP FOREIGN KEY confirmer_details_user_fk;
ALTER TABLE confirmer_details
ADD CONSTRAINT confirmer_details_user_fk
FOREIGN KEY (user_id) REFERENCES users(id)
ON DELETE CASCADE;

-- For supervisor_details (already exists as supervisor_details_user_fk):
ALTER TABLE supervisor_details
DROP FOREIGN KEY supervisor_details_user_fk;
ALTER TABLE supervisor_details
ADD CONSTRAINT supervisor_details_user_fk
FOREIGN KEY (user_id) REFERENCES users(id)
ON DELETE CASCADE;

-- For super_admin_details:
ALTER TABLE super_admin_details
DROP FOREIGN KEY super_admin_details_ibfk_1;
ALTER TABLE super_admin_details
ADD CONSTRAINT super_admin_details_user_fk
FOREIGN KEY (user_id) REFERENCES users(id)
ON DELETE CASCADE;

-- 2. Add new status column for rejected users to avoid deletion issues
-- (This is an alternative approach if CASCADE DELETE is not preferred)

ALTER TABLE users
ADD COLUMN rejected_by INT NULL,
ADD COLUMN rejected_at TIMESTAMP NULL,
MODIFY status ENUM('pending', 'active', 'suspended', 'rejected') DEFAULT 'pending';

-- Add foreign key for rejected_by
ALTER TABLE users
ADD CONSTRAINT users_rejected_by_fk
FOREIGN KEY (rejected_by) REFERENCES users(id)
ON DELETE SET NULL;

-- 3. Create a database view for pending users that excludes rejected ones

CREATE OR REPLACE VIEW pending_users_view AS
SELECT u.*, r.name as role_name 
FROM users u 
JOIN roles r ON u.role_id = r.id 
WHERE u.status = 'pending'
ORDER BY u.registration_date DESC;

-- 4. You might also need to check for any other tables referencing users
-- For example, if you have an activity_log table:

-- ALTER TABLE activity_log
-- DROP FOREIGN KEY activity_log_ibfk_1;
-- ALTER TABLE activity_log
-- ADD CONSTRAINT activity_log_user_fk
-- FOREIGN KEY (user_id) REFERENCES users(id)
-- ON DELETE SET NULL;