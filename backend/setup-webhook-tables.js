const mysql = require('mysql2');
const fs = require('fs');
const path = require('path');

const dbConfig = {
  host: 'localhost',
  user: 'root',
  password: '',
  database: 'seller_portal',
  multipleStatements: true
};

console.log('🔄 Setting up webhook tables...\n');

const db = mysql.createConnection(dbConfig);

db.connect((err) => {
  if (err) {
    console.error('❌ Database connection failed:', err);
    process.exit(1);
  }

  console.log('✅ Connected to database\n');

  // Read the webhook system SQL file
  const webhookSystemPath = path.join(__dirname, 'db', 'create_webhook_system.sql');
  const webhookSecurityPath = path.join(__dirname, 'db', 'add_webhook_security.sql');

  try {
    // Execute webhook system SQL
    if (fs.existsSync(webhookSystemPath)) {
      console.log('📝 Creating webhook system tables...');
      const webhookSystemSQL = fs.readFileSync(webhookSystemPath, 'utf8');
      
      db.query(webhookSystemSQL, (error, results) => {
        if (error) {
          console.error('❌ Error creating webhook system tables:', error);
          db.end();
          process.exit(1);
        }

        console.log('✅ Webhook system tables created');

        // Execute webhook security SQL
        if (fs.existsSync(webhookSecurityPath)) {
          console.log('📝 Adding webhook security features...');
          const webhookSecuritySQL = fs.readFileSync(webhookSecurityPath, 'utf8');

          db.query(webhookSecuritySQL, (secError, secResults) => {
            if (secError) {
              console.error('❌ Error adding webhook security:', secError);
              db.end();
              process.exit(1);
            }

            console.log('✅ Webhook security features added');
            
            // Verify tables were created
            db.query(`
              SELECT TABLE_NAME 
              FROM information_schema.TABLES 
              WHERE TABLE_SCHEMA = 'seller_portal' 
              AND TABLE_NAME LIKE '%webhook%'
              ORDER BY TABLE_NAME
            `, (verifyError, tables) => {
              db.end();

              if (verifyError) {
                console.error('❌ Error verifying tables:', verifyError);
                process.exit(1);
              }

              console.log('\n📊 Webhook tables created:');
              tables.forEach(table => {
                console.log(`   ✓ ${table.TABLE_NAME}`);
              });

              console.log('\n✅ Webhook system setup complete!');
              console.log('\n📋 You can now:');
              console.log('   1. Create webhook subscriptions via API');
              console.log('   2. Generate secure webhook URLs');
              console.log('   3. Receive and log webhook events from Shopify');
              console.log('   4. Monitor webhook performance and statistics');
              
              process.exit(0);
            });
          });
        } else {
          db.end();
          console.log('⚠️  Webhook security SQL file not found, skipping...');
          console.log('✅ Basic webhook system setup complete!');
          process.exit(0);
        }
      });
    } else {
      db.end();
      console.error('❌ Webhook system SQL file not found at:', webhookSystemPath);
      process.exit(1);
    }
  } catch (error) {
    db.end();
    console.error('❌ Error reading SQL files:', error);
    process.exit(1);
  }
});
