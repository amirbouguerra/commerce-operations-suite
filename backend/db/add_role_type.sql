-- Add role_type column
ALTER TABLE users ADD COLUMN role_type VARCHAR(50);

-- Update existing records
UPDATE users u 
JOIN roles r ON u.role_id = r.id 
SET u.role_type = r.name;

-- Create trigger to keep role_type in sync
DELIMITER //

CREATE TRIGGER update_role_type 
BEFORE INSERT ON users
FOR EACH ROW
BEGIN
    SET NEW.role_type = (SELECT name FROM roles WHERE id = NEW.role_id);
END//

CREATE TRIGGER update_role_type_on_update
BEFORE UPDATE ON users
FOR EACH ROW
BEGIN
    IF NEW.role_id != OLD.role_id THEN
        SET NEW.role_type = (SELECT name FROM roles WHERE id = NEW.role_id);
    END IF;
END//

DELIMITER ;