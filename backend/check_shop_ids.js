const mysql = require('mysql2');
const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '..', '.env') });

const sellerDb = mysql.createConnection({
  host: process.env.SELLER_DB_HOST,
  user: process.env.SELLER_DB_USER,
  password: process.env.SELLER_DB_PASSWORD,
  database: process.env.SELLER_DB_NAME
});

sellerDb.connect((err) => {
  if (err) {
    console.error('Database connection error:', err);
    process.exit(1);
  }

  console.log('Connected to seller_portal database\n');

  // Check shops table
  sellerDb.query('SELECT id, name FROM shops', (error, shops) => {
    if (error) {
      console.error('Error fetching shops:', error);
      sellerDb.end();
      return;
    }

    console.log('===== SHOPS TABLE =====');
    console.log(shops);
    console.log('');

    // Check products table
    sellerDb.query('SELECT id, name, shop_id FROM products', (error, products) => {
      if (error) {
        console.error('Error fetching products:', error);
        sellerDb.end();
        return;
      }

      console.log('===== PRODUCTS TABLE =====');
      console.log(products);
      console.log('');

      console.log('===== ID TYPE ANALYSIS =====');
      if (shops.length > 0) {
        console.log('Shop ID type:', typeof shops[0].id);
        console.log('Shop ID value:', shops[0].id);
      }
      if (products.length > 0) {
        console.log('Product shop_id type:', typeof products[0].shop_id);
        console.log('Product shop_id value:', products[0].shop_id);
      }

      sellerDb.end();
    });
  });
});
