const axios = require('axios');
const crypto = require('crypto');

class ShopifyAPI {
  constructor(shop, accessToken) {
    this.shop = shop; // e.g., 'your-store.myshopify.com'
    this.accessToken = accessToken;
    this.apiVersion = '2024-01';
    this.baseUrl = `https://${shop}/admin/api/${this.apiVersion}`;
    
    // Check if accessToken is base64 encoded (API key:password)
    this.isBasicAuth = !accessToken.startsWith('shpat_');
  }

  /**
   * Make authenticated request to Shopify API
   */
  async request(endpoint, method = 'GET', data = null) {
    try {
      const config = {
        method,
        url: `${this.baseUrl}${endpoint}`,
        headers: {
          'Content-Type': 'application/json',
        },
      };

      // Use appropriate auth method
      if (this.isBasicAuth) {
        // Basic Auth (API Key:Password)
        config.headers['Authorization'] = `Basic ${this.accessToken}`;
      } else {
        // Access Token
        config.headers['X-Shopify-Access-Token'] = this.accessToken;
      }

      if (data) {
        config.data = data;
      }

      const response = await axios(config);
      return response.data;
    } catch (error) {
      console.error('Shopify API Error:', error.response?.data || error.message);
      throw new Error(error.response?.data?.errors || error.message);
    }
  }

  /**
   * Verify Shopify webhook signature
   */
  static verifyWebhook(body, hmacHeader, secret) {
    const hash = crypto
      .createHmac('sha256', secret)
      .update(body, 'utf8')
      .digest('base64');
    
    return hash === hmacHeader;
  }

  // ==================== PRODUCTS ====================

  /**
   * Get all products
   */
  async getProducts(params = {}) {
    const queryParams = new URLSearchParams(params).toString();
    const endpoint = `/products.json${queryParams ? '?' + queryParams : ''}`;
    return await this.request(endpoint);
  }

  /**
   * Get single product
   */
  async getProduct(productId) {
    return await this.request(`/products/${productId}.json`);
  }

  /**
   * Create product
   */
  async createProduct(productData) {
    return await this.request('/products.json', 'POST', { product: productData });
  }

  /**
   * Update product
   */
  async updateProduct(productId, productData) {
    return await this.request(`/products/${productId}.json`, 'PUT', { product: productData });
  }

  /**
   * Delete product
   */
  async deleteProduct(productId) {
    return await this.request(`/products/${productId}.json`, 'DELETE');
  }

  // ==================== VARIANTS ====================

  /**
   * Get product variants
   */
  async getVariants(productId) {
    return await this.request(`/products/${productId}/variants.json`);
  }

  /**
   * Update variant
   */
  async updateVariant(variantId, variantData) {
    return await this.request(`/variants/${variantId}.json`, 'PUT', { variant: variantData });
  }

  // ==================== INVENTORY ====================

  /**
   * Get inventory levels
   */
  async getInventoryLevels(inventoryItemIds) {
    const ids = Array.isArray(inventoryItemIds) ? inventoryItemIds.join(',') : inventoryItemIds;
    return await this.request(`/inventory_levels.json?inventory_item_ids=${ids}`);
  }

  /**
   * Update inventory level
   */
  async updateInventoryLevel(inventoryItemId, locationId, available) {
    return await this.request('/inventory_levels/set.json', 'POST', {
      inventory_item_id: inventoryItemId,
      location_id: locationId,
      available: available
    });
  }

  // ==================== ORDERS ====================

  /**
   * Get all orders
   */
  async getOrders(params = {}) {
    const queryParams = new URLSearchParams(params).toString();
    const endpoint = `/orders.json${queryParams ? '?' + queryParams : ''}`;
    return await this.request(endpoint);
  }

  /**
   * Get single order
   */
  async getOrder(orderId) {
    return await this.request(`/orders/${orderId}.json`);
  }

  /**
   * Create order
   */
  async createOrder(orderData) {
    return await this.request('/orders.json', 'POST', { order: orderData });
  }

  /**
   * Update order
   */
  async updateOrder(orderId, orderData) {
    return await this.request(`/orders/${orderId}.json`, 'PUT', { order: orderData });
  }

  // ==================== WEBHOOKS ====================

  /**
   * Get all webhooks
   */
  async getWebhooks() {
    return await this.request('/webhooks.json');
  }

  /**
   * Create webhook
   */
  async createWebhook(topic, address) {
    return await this.request('/webhooks.json', 'POST', {
      webhook: {
        topic,
        address,
        format: 'json'
      }
    });
  }

  /**
   * Delete webhook
   */
  async deleteWebhook(webhookId) {
    return await this.request(`/webhooks/${webhookId}.json`, 'DELETE');
  }

  /**
   * Register all necessary webhooks
   */
  async registerWebhooks(callbackUrl) {
    const topics = [
      'products/create',
      'products/update',
      'products/delete',
      'orders/create',
      'orders/updated',
      'inventory_levels/update',
    ];

    const webhooks = [];
    for (const topic of topics) {
      try {
        const webhook = await this.createWebhook(topic, `${callbackUrl}/${topic.replace('/', '-')}`);
        webhooks.push(webhook.webhook);
      } catch (error) {
        console.error(`Failed to create webhook for ${topic}:`, error.message);
      }
    }

    return webhooks;
  }

  // ==================== SHOP INFO ====================

  /**
   * Get shop information
   */
  async getShop() {
    return await this.request('/shop.json');
  }

  /**
   * Get locations
   */
  async getLocations() {
    return await this.request('/locations.json');
  }

  // ==================== CUSTOMERS ====================

  /**
   * Get all customers
   */
  async getCustomers(params = {}) {
    const queryParams = new URLSearchParams(params).toString();
    const endpoint = `/customers.json${queryParams ? '?' + queryParams : ''}`;
    return await this.request(endpoint);
  }

  /**
   * Create customer
   */
  async createCustomer(customerData) {
    return await this.request('/customers.json', 'POST', { customer: customerData });
  }

  /**
   * Update customer
   */
  async updateCustomer(customerId, customerData) {
    return await this.request(`/customers/${customerId}.json`, 'PUT', { customer: customerData });
  }
}

module.exports = ShopifyAPI;
