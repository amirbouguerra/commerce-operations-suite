-- Using the correct database
USE auth_system;

-- Update confirmer_details supervisor_id constraint to have ON DELETE SET NULL
ALTER TABLE confirmer_details
DROP FOREIGN KEY confirmer_details_ibfk_2;
ALTER TABLE confirmer_details
ADD CONSTRAINT confirmer_details_supervisor_fk
FOREIGN KEY (supervisor_id) REFERENCES users(id)
ON DELETE SET NULL;

-- Check and update super_admin_details if needed
-- First check if the table exists
SELECT COUNT(*) AS table_exists 
FROM information_schema.tables 
WHERE table_schema = 'auth_system' 
AND table_name = 'super_admin_details';

-- If the table exists, update its constraint
-- If it doesn't exist, this will be ignored
ALTER TABLE super_admin_details
DROP FOREIGN KEY super_admin_details_ibfk_1;
ALTER TABLE super_admin_details
ADD CONSTRAINT super_admin_details_user_fk
FOREIGN KEY (user_id) REFERENCES users(id)
ON DELETE CASCADE;

-- Create a database view for pending users
CREATE OR REPLACE VIEW pending_users_view AS
SELECT u.*, r.name as role_name 
FROM users u 
JOIN roles r ON u.role_id = r.id 
WHERE u.status = 'pending'
ORDER BY u.registration_date DESC;