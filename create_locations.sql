-- Create locations tables for countries, states, and cities
USE seller_portal;

-- Countries table
CREATE TABLE IF NOT EXISTS countries (
  id INT AUTO_INCREMENT PRIMARY KEY,
  name VARCHAR(100) NOT NULL UNIQUE,
  code VARCHAR(3) NOT NULL UNIQUE COMMENT 'ISO 3166-1 alpha-3 code',
  phone_code VARCHAR(10) NULL COMMENT 'International dialing code',
  status ENUM('active', 'inactive') DEFAULT 'active',
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  INDEX idx_code (code),
  INDEX idx_status (status)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- States/Provinces table
CREATE TABLE IF NOT EXISTS states (
  id INT AUTO_INCREMENT PRIMARY KEY,
  country_id INT NOT NULL,
  name VARCHAR(100) NOT NULL,
  code VARCHAR(10) NULL COMMENT 'State/Province code',
  status ENUM('active', 'inactive') DEFAULT 'active',
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  FOREIGN KEY (country_id) REFERENCES countries(id) ON DELETE CASCADE,
  UNIQUE KEY unique_state_per_country (country_id, name),
  INDEX idx_country (country_id),
  INDEX idx_status (status)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Cities table
CREATE TABLE IF NOT EXISTS cities (
  id INT AUTO_INCREMENT PRIMARY KEY,
  state_id INT NOT NULL,
  name VARCHAR(100) NOT NULL,
  status ENUM('active', 'inactive') DEFAULT 'active',
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  FOREIGN KEY (state_id) REFERENCES states(id) ON DELETE CASCADE,
  UNIQUE KEY unique_city_per_state (state_id, name),
  INDEX idx_state (state_id),
  INDEX idx_status (status)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Insert Algeria
INSERT INTO countries (name, code, phone_code) VALUES ('Algeria', 'DZA', '+213');

-- Get Algeria's ID
SET @algeria_id = LAST_INSERT_ID();

-- Insert all 58 Algerian states (wilayas)
INSERT INTO states (country_id, name, code) VALUES
(@algeria_id, 'Adrar', '01'),
(@algeria_id, 'Chlef', '02'),
(@algeria_id, 'Laghouat', '03'),
(@algeria_id, 'Oum El Bouaghi', '04'),
(@algeria_id, 'Batna', '05'),
(@algeria_id, 'Béjaïa', '06'),
(@algeria_id, 'Biskra', '07'),
(@algeria_id, 'Béchar', '08'),
(@algeria_id, 'Blida', '09'),
(@algeria_id, 'Bouira', '10'),
(@algeria_id, 'Tamanrasset', '11'),
(@algeria_id, 'Tébessa', '12'),
(@algeria_id, 'Tlemcen', '13'),
(@algeria_id, 'Tiaret', '14'),
(@algeria_id, 'Tizi Ouzou', '15'),
(@algeria_id, 'Algiers', '16'),
(@algeria_id, 'Djelfa', '17'),
(@algeria_id, 'Jijel', '18'),
(@algeria_id, 'Sétif', '19'),
(@algeria_id, 'Saïda', '20'),
(@algeria_id, 'Skikda', '21'),
(@algeria_id, 'Sidi Bel Abbès', '22'),
(@algeria_id, 'Annaba', '23'),
(@algeria_id, 'Guelma', '24'),
(@algeria_id, 'Constantine', '25'),
(@algeria_id, 'Médéa', '26'),
(@algeria_id, 'Mostaganem', '27'),
(@algeria_id, 'M\'Sila', '28'),
(@algeria_id, 'Mascara', '29'),
(@algeria_id, 'Ouargla', '30'),
(@algeria_id, 'Oran', '31'),
(@algeria_id, 'El Bayadh', '32'),
(@algeria_id, 'Illizi', '33'),
(@algeria_id, 'Bordj Bou Arréridj', '34'),
(@algeria_id, 'Boumerdès', '35'),
(@algeria_id, 'El Tarf', '36'),
(@algeria_id, 'Tindouf', '37'),
(@algeria_id, 'Tissemsilt', '38'),
(@algeria_id, 'El Oued', '39'),
(@algeria_id, 'Khenchela', '40'),
(@algeria_id, 'Souk Ahras', '41'),
(@algeria_id, 'Tipaza', '42'),
(@algeria_id, 'Mila', '43'),
(@algeria_id, 'Aïn Defla', '44'),
(@algeria_id, 'Naâma', '45'),
(@algeria_id, 'Aïn Témouchent', '46'),
(@algeria_id, 'Ghardaïa', '47'),
(@algeria_id, 'Relizane', '48'),
(@algeria_id, 'Timimoun', '49'),
(@algeria_id, 'Bordj Badji Mokhtar', '50'),
(@algeria_id, 'Ouled Djellal', '51'),
(@algeria_id, 'Béni Abbès', '52'),
(@algeria_id, 'In Salah', '53'),
(@algeria_id, 'In Guezzam', '54'),
(@algeria_id, 'Touggourt', '55'),
(@algeria_id, 'Djanet', '56'),
(@algeria_id, 'El M\'Ghair', '57'),
(@algeria_id, 'El Meniaa', '58');

-- Insert major cities for key states
-- Algiers
INSERT INTO cities (state_id, name) VALUES
((SELECT id FROM states WHERE name = 'Algiers'), 'Algiers Center'),
((SELECT id FROM states WHERE name = 'Algiers'), 'Bab El Oued'),
((SELECT id FROM states WHERE name = 'Algiers'), 'El Harrach'),
((SELECT id FROM states WHERE name = 'Algiers'), 'Dar El Beida'),
((SELECT id FROM states WHERE name = 'Algiers'), 'Birtouta'),
((SELECT id FROM states WHERE name = 'Algiers'), 'Cheraga'),
((SELECT id FROM states WHERE name = 'Algiers'), 'Draria'),
((SELECT id FROM states WHERE name = 'Algiers'), 'Baraki'),
((SELECT id FROM states WHERE name = 'Algiers'), 'Bouzareah'),
((SELECT id FROM states WHERE name = 'Algiers'), 'Hussein Dey');

-- Oran
INSERT INTO cities (state_id, name) VALUES
((SELECT id FROM states WHERE name = 'Oran'), 'Oran Center'),
((SELECT id FROM states WHERE name = 'Oran'), 'Bir El Djir'),
((SELECT id FROM states WHERE name = 'Oran'), 'Es Sénia'),
((SELECT id FROM states WHERE name = 'Oran'), 'Aïn El Turck'),
((SELECT id FROM states WHERE name = 'Oran'), 'Gdyel'),
((SELECT id FROM states WHERE name = 'Oran'), 'Arzew'),
((SELECT id FROM states WHERE name = 'Oran'), 'Bethioua'),
((SELECT id FROM states WHERE name = 'Oran'), 'Marsat El Hadjadj');

-- Constantine
INSERT INTO cities (state_id, name) VALUES
((SELECT id FROM states WHERE name = 'Constantine'), 'Constantine Center'),
((SELECT id FROM states WHERE name = 'Constantine'), 'El Khroub'),
((SELECT id FROM states WHERE name = 'Constantine'), 'Ain Smara'),
((SELECT id FROM states WHERE name = 'Constantine'), 'Zighoud Youcef'),
((SELECT id FROM states WHERE name = 'Constantine'), 'Didouche Mourad'),
((SELECT id FROM states WHERE name = 'Constantine'), 'Hamma Bouziane'),
((SELECT id FROM states WHERE name = 'Constantine'), 'Ibn Ziad');

-- Blida
INSERT INTO cities (state_id, name) VALUES
((SELECT id FROM states WHERE name = 'Blida'), 'Blida Center'),
((SELECT id FROM states WHERE name = 'Blida'), 'Boufarik'),
((SELECT id FROM states WHERE name = 'Blida'), 'Larbaâ'),
((SELECT id FROM states WHERE name = 'Blida'), 'Bouinan'),
((SELECT id FROM states WHERE name = 'Blida'), 'Soumaa'),
((SELECT id FROM states WHERE name = 'Blida'), 'Mouzaia'),
((SELECT id FROM states WHERE name = 'Blida'), 'Bougara');

-- Annaba
INSERT INTO cities (state_id, name) VALUES
((SELECT id FROM states WHERE name = 'Annaba'), 'Annaba Center'),
((SELECT id FROM states WHERE name = 'Annaba'), 'El Bouni'),
((SELECT id FROM states WHERE name = 'Annaba'), 'Sidi Amar'),
((SELECT id FROM states WHERE name = 'Annaba'), 'El Hadjar'),
((SELECT id FROM states WHERE name = 'Annaba'), 'Berrahal'),
((SELECT id FROM states WHERE name = 'Annaba'), 'Seraidi');

-- Sétif
INSERT INTO cities (state_id, name) VALUES
((SELECT id FROM states WHERE name = 'Sétif'), 'Sétif Center'),
((SELECT id FROM states WHERE name = 'Sétif'), 'El Eulma'),
((SELECT id FROM states WHERE name = 'Sétif'), 'Aïn Oulmene'),
((SELECT id FROM states WHERE name = 'Sétif'), 'Bougaa'),
((SELECT id FROM states WHERE name = 'Sétif'), 'Aïn Arnat');

-- Tizi Ouzou
INSERT INTO cities (state_id, name) VALUES
((SELECT id FROM states WHERE name = 'Tizi Ouzou'), 'Tizi Ouzou Center'),
((SELECT id FROM states WHERE name = 'Tizi Ouzou'), 'Azazga'),
((SELECT id FROM states WHERE name = 'Tizi Ouzou'), 'Draa El Mizan'),
((SELECT id FROM states WHERE name = 'Tizi Ouzou'), 'Tigzirt'),
((SELECT id FROM states WHERE name = 'Tizi Ouzou'), 'Larbaa Nath Irathen');

-- Béjaïa
INSERT INTO cities (state_id, name) VALUES
((SELECT id FROM states WHERE name = 'Béjaïa'), 'Béjaïa Center'),
((SELECT id FROM states WHERE name = 'Béjaïa'), 'Akbou'),
((SELECT id FROM states WHERE name = 'Béjaïa'), 'El Kseur'),
((SELECT id FROM states WHERE name = 'Béjaïa'), 'Amizour'),
((SELECT id FROM states WHERE name = 'Béjaïa'), 'Seddouk');

SELECT '✅ Location tables created and populated with Algeria data!' as status;
