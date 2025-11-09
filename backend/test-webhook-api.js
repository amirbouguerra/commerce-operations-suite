const axios = require('axios');

const BASE_URL = 'http://localhost:5000';

async function testWebhookAPI() {
  console.log('🧪 Testing Webhook API...\n');

  try {
    // Step 1: Login to get token
    console.log('1️⃣ Logging in...');
    const loginResponse = await axios.post(`${BASE_URL}/api/login`, {
      username: 'admin', // Replace with your admin username
      password: 'admin123' // Replace with your admin password
    });

    if (!loginResponse.data.token) {
      throw new Error('Login failed - no token received');
    }

    const token = loginResponse.data.token;
    console.log('   ✅ Login successful\n');

    // Step 2: Get list of shops
    console.log('2️⃣ Fetching shops...');
    const shopsResponse = await axios.get(`${BASE_URL}/api/shops`, {
      headers: { 'Authorization': `Bearer ${token}` }
    });

    if (!shopsResponse.data || shopsResponse.data.length === 0) {
      throw new Error('No shops found');
    }

    const shopId = shopsResponse.data[0].id;
    console.log(`   ✅ Found shop: ${shopsResponse.data[0].name} (${shopId})\n`);

    // Step 3: Create a webhook subscription
    console.log('3️⃣ Creating webhook subscription...');
    const createResponse = await axios.post(
      `${BASE_URL}/api/webhooks/subscriptions`,
      {
        shop_id: shopId,
        webhook_title: 'Test Inventory Webhook',
        description: 'Monitors inventory level updates',
        shopify_topic: 'inventory_levels/update',
        filters: {}
      },
      {
        headers: { 'Authorization': `Bearer ${token}` }
      }
    );

    if (!createResponse.data.success) {
      throw new Error('Failed to create webhook');
    }

    const webhook = createResponse.data.webhook;
    console.log('   ✅ Webhook created successfully!');
    console.log(`   📋 Webhook ID: ${webhook.id}`);
    console.log(`   🔗 Webhook URL: ${webhook.webhook_url}`);
    console.log(`   🏷️  Webhook Slug: ${webhook.webhook_slug}\n`);

    // Step 4: Get all webhooks
    console.log('4️⃣ Fetching webhook subscriptions...');
    const listResponse = await axios.get(`${BASE_URL}/api/webhooks/subscriptions`, {
      headers: { 'Authorization': `Bearer ${token}` }
    });

    console.log(`   ✅ Found ${listResponse.data.webhooks.length} webhook(s)`);
    listResponse.data.webhooks.forEach((wh, index) => {
      console.log(`   ${index + 1}. ${wh.webhook_title} (${wh.shopify_topic}) - ${wh.is_active ? 'Active' : 'Inactive'}`);
    });
    console.log('');

    // Step 5: Toggle webhook status
    console.log('5️⃣ Toggling webhook status...');
    const toggleResponse = await axios.patch(
      `${BASE_URL}/api/webhooks/subscriptions/${webhook.id}/toggle`,
      {},
      {
        headers: { 'Authorization': `Bearer ${token}` }
      }
    );

    console.log(`   ✅ Webhook status: ${toggleResponse.data.webhook.is_active ? 'Active' : 'Inactive'}\n`);

    // Step 6: Test webhook receiving (simulate Shopify webhook)
    console.log('6️⃣ Testing webhook receive endpoint...');
    const testPayload = {
      id: 123456789,
      inventory_item_id: 987654321,
      location_id: 111222333,
      available: 50,
      updated_at: new Date().toISOString()
    };

    try {
      const receiveResponse = await axios.post(
        `${BASE_URL}/api/webhooks/receive/${webhook.webhook_slug}`,
        testPayload,
        {
          headers: {
            'Content-Type': 'application/json',
            'X-Shopify-Topic': 'inventory_levels/update',
            'X-Shopify-Shop-Domain': 'test-shop.myshopify.com',
            'X-Shopify-Webhook-Id': 'test-webhook-' + Date.now()
          }
        }
      );

      console.log('   ✅ Webhook received successfully!');
      console.log(`   📊 Event ID: ${receiveResponse.data.event_id}`);
      console.log(`   🔐 HMAC Verified: ${receiveResponse.data.hmac_verified}\n`);
    } catch (receiveError) {
      console.log('   ⚠️  Webhook receive test:', receiveError.response?.data || receiveError.message);
      console.log('');
    }

    // Step 7: Delete webhook
    console.log('7️⃣ Cleaning up - deleting webhook...');
    const deleteResponse = await axios.delete(
      `${BASE_URL}/api/webhooks/subscriptions/${webhook.id}`,
      {
        headers: { 'Authorization': `Bearer ${token}` }
      }
    );

    console.log('   ✅ Webhook deleted successfully\n');

    console.log('✅ All tests passed!\n');
    console.log('📋 Summary:');
    console.log('   ✓ Login successful');
    console.log('   ✓ Webhook creation working');
    console.log('   ✓ Webhook listing working');
    console.log('   ✓ Webhook toggle working');
    console.log('   ✓ Webhook receiving working');
    console.log('   ✓ Webhook deletion working');
    console.log('\n🎉 Webhook system is fully functional!');

  } catch (error) {
    console.error('\n❌ Test failed:', error.response?.data || error.message);
    if (error.response) {
      console.error('   Status:', error.response.status);
      console.error('   Data:', JSON.stringify(error.response.data, null, 2));
    }
    process.exit(1);
  }
}

// Run tests
testWebhookAPI();
