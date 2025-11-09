const mysql = require('mysql2');
require('dotenv').config();

const sellerDb = mysql.createConnection({
  host: process.env.SELLER_DB_HOST,
  user: process.env.SELLER_DB_USER,
  password: process.env.SELLER_DB_PASSWORD,
  database: process.env.SELLER_DB_NAME
});

console.log('Connecting to database...');

sellerDb.connect(err => {
  if (err) {
    console.error('Connection error:', err);
    process.exit(1);
  }

  console.log('Connected! Checking product_images table...\n');

  // Check if table exists
  sellerDb.query('SHOW TABLES LIKE "product_images"', (err, tables) => {
    if (err) {
      console.error('Error checking table:', err);
      sellerDb.end();
      return;
    }

    if (tables.length === 0) {
      console.log('❌ product_images table does NOT exist!');
      console.log('\nYou need to create it with:');
      console.log(`
CREATE TABLE product_images (
  id INT PRIMARY KEY AUTO_INCREMENT,
  product_id VARCHAR(50) NOT NULL,
  image_url VARCHAR(500) NOT NULL,
  is_primary TINYINT(1) DEFAULT 0,
  display_order INT DEFAULT 0,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (product_id) REFERENCES products(id) ON DELETE CASCADE
);
      `);
      sellerDb.end();
      return;
    }

    console.log('✅ product_images table exists!\n');

    // Get all images
    sellerDb.query('SELECT * FROM product_images ORDER BY created_at DESC', (err, images) => {
      if (err) {
        console.error('Error fetching images:', err);
        sellerDb.end();
        return;
      }

      console.log(`Found ${images.length} image(s) in database:\n`);
      
      if (images.length > 0) {
        images.forEach((img, index) => {
          console.log(`Image ${index + 1}:`);
          console.log(`  ID: ${img.id}`);
          console.log(`  Product ID: ${img.product_id}`);
          console.log(`  Image URL: ${img.image_url}`);
          console.log(`  Is Primary: ${img.is_primary ? 'Yes' : 'No'}`);
          console.log(`  Display Order: ${img.display_order}`);
          console.log(`  Created: ${img.created_at}`);
          console.log('---');
        });

        // Check which products have images
        sellerDb.query(`
          SELECT p.id, p.name, COUNT(pi.id) as image_count
          FROM products p
          LEFT JOIN product_images pi ON p.id = pi.product_id
          GROUP BY p.id, p.name
          ORDER BY p.created_at DESC
          LIMIT 10
        `, (err, products) => {
          if (err) {
            console.error('Error fetching products:', err);
          } else {
            console.log('\nRecent products with image counts:');
            products.forEach(p => {
              console.log(`  ${p.id} - ${p.name}: ${p.image_count} image(s)`);
            });
          }
          sellerDb.end();
        });
      } else {
        console.log('No images found in database.');
        console.log('\nThis could mean:');
        console.log('1. Images were uploaded but not saved to database');
        console.log('2. The image upload in product creation is not working');
        console.log('3. The product was created without images');
        sellerDb.end();
      }
    });
  });
});
