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

  console.log('Connected! Finding earphone product...\n');

  // Find the earphone product
  sellerDb.query('SELECT id, name FROM products WHERE name LIKE "%earphone%" ORDER BY created_at DESC LIMIT 1', (err, products) => {
    if (err) {
      console.error('Error:', err);
      sellerDb.end();
      return;
    }

    if (products.length === 0) {
      console.log('No earphone product found');
      sellerDb.end();
      return;
    }

    const product = products[0];
    console.log('Found product:', product.id, '-', product.name);

    // Insert the uploaded images for this product
    const images = [
      [product.id, '/uploads/products/image-optimisation-scaled-1760479929463-632126218.jpg', 1, 0],
      [product.id, '/uploads/products/sh-unsplash_5qt09yibrok-4096x2731-1760479929457-924768308.jpeg', 0, 1]
    ];

    sellerDb.query(
      'INSERT INTO product_images (product_id, image_url, is_primary, display_order) VALUES ?',
      [images],
      (imgError, result) => {
        if (imgError) {
          console.error('Error inserting images:', imgError);
        } else {
          console.log('\n✅ Successfully inserted', result.affectedRows, 'images for the earphone product!');
          console.log('\nImages:');
          console.log('1. image-optimisation-scaled-1760479929463-632126218.jpg (Primary)');
          console.log('2. sh-unsplash_5qt09yibrok-4096x2731-1760479929457-924768308.jpeg');
        }
        sellerDb.end();
      }
    );
  });
});
