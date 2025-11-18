USE seller_portal;

UPDATE webhook_subscriptions 
SET custom_payload_schema = '["products.update"]' 
WHERE webhook_slug = 'wh_incoming_1763464948956_d680b4bab83065b2e78813613d1c1732';

SELECT id, webhook_slug, custom_payload_schema FROM webhook_subscriptions 
WHERE webhook_slug = 'wh_incoming_1763464948956_d680b4bab83065b2e78813613d1c1732';
