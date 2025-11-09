const mysql = require('mysql2/promise');

async function checkProducts() {
  const connection = await mysql.createConnection({
    host: 'localhost',
    user: 'root',
    password: '',
    database: 'seller_portal'
  });

  console.log('\n=== Recent Products Comparison ===\n');
  
  const [products] = await connection.query(`
    SELECT 
      id,
      name,
      sku,
      size,
      weight_grams,
      purchasing_price,
      selling_price,
      shopify_product_id,
      category_id,
      creative_link,
      landing_page_link,
      fulfillment_type,
      confirmation_type,
      created_at
    FROM products 
    ORDER BY created_at DESC 
    LIMIT 10
  `);

  products.forEach((p, i) => {
    console.log(`\n--- Product ${i + 1} ---`);
    console.log(`ID: ${p.id}`);
    console.log(`Name: ${p.name}`);
    console.log(`SKU: ${p.sku || 'NULL'}`);
    console.log(`Size: ${p.size || 'NULL'}`);
    console.log(`Weight: ${p.weight_grams || 'NULL'}`);
    console.log(`Purchasing Price: ${p.purchasing_price}`);
    console.log(`Selling Price: ${p.selling_price}`);
    console.log(`Shopify Product ID: ${p.shopify_product_id || 'NULL (Manual)'}`);
    console.log(`Category: ${p.category_id || 'NULL'}`);
    console.log(`Creative Link: ${p.creative_link || 'NULL'}`);
    console.log(`Landing Page: ${p.landing_page_link || 'NULL'}`);
    console.log(`Fulfillment: ${p.fulfillment_type}`);
    console.log(`Confirmation: ${p.confirmation_type}`);
    console.log(`Created: ${p.created_at}`);
  });

  // Check product images
  console.log('\n\n=== Product Images ===\n');
  const [images] = await connection.query(`
    SELECT product_id, COUNT(*) as image_count
    FROM product_images
    GROUP BY product_id
    ORDER BY product_id DESC
    LIMIT 10
  `);
  
  images.forEach(img => {
    console.log(`Product ${img.product_id}: ${img.image_count} images`);
  });

  await connection.end();
}

checkProducts().catch(console.error);
