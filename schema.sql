PRAGMA foreign_keys = ON;

CREATE TABLE IF NOT EXISTS users (
  id TEXT PRIMARY KEY,
  discord_id TEXT UNIQUE,
  username TEXT NOT NULL,
  password_hash TEXT,
  role TEXT NOT NULL DEFAULT 'subscriber'
    CHECK(role IN ('owner', 'admin', 'subscriber')),
  status TEXT NOT NULL DEFAULT 'active',
  created_at TEXT DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS subscriptions (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL UNIQUE,
  plan TEXT NOT NULL,
  status TEXT DEFAULT 'active',
  starts_at TEXT,
  expires_at TEXT,
  lifetime INTEGER DEFAULT 0,
  FOREIGN KEY(user_id) REFERENCES users(id)
);

CREATE TABLE IF NOT EXISTS licenses (
  id TEXT PRIMARY KEY,
  key_hash TEXT NOT NULL UNIQUE,
  plan TEXT NOT NULL,
  duration INTEGER,
  duration_unit TEXT,
  lifetime INTEGER DEFAULT 0,
  status TEXT DEFAULT 'available',
  created_by TEXT NOT NULL,
  redeemed_by TEXT,
  redeemed_at TEXT,
  created_at TEXT DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY(created_by) REFERENCES users(id),
  FOREIGN KEY(redeemed_by) REFERENCES users(id)
);

CREATE TABLE IF NOT EXISTS stores (
  id TEXT PRIMARY KEY,
  owner_id TEXT NOT NULL,
  name TEXT NOT NULL,
  guild_id TEXT NOT NULL UNIQUE,
  wallet_enabled INTEGER NOT NULL DEFAULT 0 CHECK(wallet_enabled IN (0,1)),
  created_at TEXT DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY(owner_id) REFERENCES users(id)
);

CREATE TABLE IF NOT EXISTS products (
  id TEXT PRIMARY KEY,
  store_id TEXT NOT NULL,
  name TEXT NOT NULL,
  description TEXT,
  image_url TEXT,
  color TEXT DEFAULT '#7135FF',
  button_text TEXT DEFAULT 'Comprar',
  has_variations INTEGER DEFAULT 0,
  channel_id TEXT,
  message_id TEXT,
  status TEXT DEFAULT 'active',
  created_at TEXT DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY(store_id) REFERENCES stores(id)
);

CREATE TABLE IF NOT EXISTS variants (
  id TEXT PRIMARY KEY,
  product_id TEXT NOT NULL,
  name TEXT NOT NULL,
  price_cents INTEGER NOT NULL
    CHECK(price_cents >= 0),
  infinite_stock INTEGER DEFAULT 0,
  FOREIGN KEY(product_id) REFERENCES products(id)
);

CREATE TABLE IF NOT EXISTS stock (
  id TEXT PRIMARY KEY,
  variant_id TEXT NOT NULL,
  key_encrypted TEXT NOT NULL,
  key_fingerprint TEXT NOT NULL,
  status TEXT DEFAULT 'available',
  reserved_until TEXT,
  created_at TEXT DEFAULT CURRENT_TIMESTAMP,
  UNIQUE(variant_id, key_fingerprint),
  FOREIGN KEY(variant_id) REFERENCES variants(id)
);

CREATE TABLE IF NOT EXISTS customers (
  id TEXT PRIMARY KEY,
  store_id TEXT NOT NULL,
  discord_id TEXT NOT NULL,
  username TEXT,
  created_at TEXT DEFAULT CURRENT_TIMESTAMP,
  UNIQUE(store_id, discord_id),
  FOREIGN KEY(store_id) REFERENCES stores(id)
);

CREATE TABLE IF NOT EXISTS orders (
  id TEXT PRIMARY KEY,
  store_id TEXT NOT NULL,
  customer_id TEXT NOT NULL,
  variant_id TEXT NOT NULL,
  quantity INTEGER DEFAULT 1
    CHECK(quantity > 0),
  total_cents INTEGER NOT NULL
    CHECK(total_cents >= 0),
  status TEXT DEFAULT 'pending',
  created_at TEXT DEFAULT CURRENT_TIMESTAMP,
  paid_at TEXT,
  delivered_at TEXT,
  FOREIGN KEY(store_id) REFERENCES stores(id),
  FOREIGN KEY(customer_id) REFERENCES customers(id),
  FOREIGN KEY(variant_id) REFERENCES variants(id)
);

CREATE TABLE IF NOT EXISTS order_stock (
  order_id TEXT NOT NULL,
  stock_id TEXT NOT NULL,
  PRIMARY KEY(order_id, stock_id),
  FOREIGN KEY(order_id) REFERENCES orders(id),
  FOREIGN KEY(stock_id) REFERENCES stock(id)
);

CREATE TABLE IF NOT EXISTS gateways (
  id TEXT PRIMARY KEY,
  store_id TEXT NOT NULL,
  provider TEXT NOT NULL,
  credentials_encrypted TEXT,
  is_primary INTEGER DEFAULT 0,
  status TEXT DEFAULT 'disconnected',
  created_at TEXT DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY(store_id) REFERENCES stores(id)
);

CREATE TABLE IF NOT EXISTS payments (
  id TEXT PRIMARY KEY,
  order_id TEXT NOT NULL,
  gateway_id TEXT NOT NULL,
  external_id TEXT NOT NULL,
  amount_cents INTEGER NOT NULL,
  pix_code TEXT,
  qr_code TEXT,
  status TEXT DEFAULT 'pending',
  expires_at TEXT,
  paid_at TEXT,
  created_at TEXT DEFAULT CURRENT_TIMESTAMP,
  UNIQUE(gateway_id, external_id),
  FOREIGN KEY(order_id) REFERENCES orders(id),
  FOREIGN KEY(gateway_id) REFERENCES gateways(id)
);

CREATE TABLE IF NOT EXISTS coupons (
  id TEXT PRIMARY KEY,
  store_id TEXT NOT NULL,
  product_id TEXT REFERENCES products(id),
  code TEXT NOT NULL,
  discount INTEGER NOT NULL
    CHECK(discount BETWEEN 1 AND 100),
  fixed_cents INTEGER CHECK(fixed_cents IS NULL OR fixed_cents BETWEEN 1 AND 100000000),
  per_customer_limit INTEGER CHECK(per_customer_limit IS NULL OR per_customer_limit BETWEEN 1 AND 1000000),
  all_products INTEGER NOT NULL DEFAULT 0 CHECK(all_products IN (0,1)),
  max_uses INTEGER,
  uses INTEGER DEFAULT 0,
  active INTEGER DEFAULT 1,
  expires_at TEXT,
  UNIQUE(store_id, code),
  FOREIGN KEY(store_id) REFERENCES stores(id)
);

CREATE TABLE IF NOT EXISTS wallet_transactions (
  id TEXT PRIMARY KEY,
  store_id TEXT NOT NULL,
  type TEXT NOT NULL,
  amount_cents INTEGER NOT NULL,
  external_reference TEXT,
  status TEXT DEFAULT 'pending',
  description TEXT,
  created_at TEXT DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY(store_id) REFERENCES stores(id)
);

CREATE TABLE IF NOT EXISTS tickets (
  id TEXT PRIMARY KEY,
  store_id TEXT NOT NULL,
  customer_id TEXT,
  subject TEXT,
  channel_id TEXT,
  status TEXT DEFAULT 'open',
  created_at TEXT DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY(store_id) REFERENCES stores(id),
  FOREIGN KEY(customer_id) REFERENCES customers(id)
);

CREATE TABLE IF NOT EXISTS notifications (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  title TEXT NOT NULL,
  message TEXT,
  is_read INTEGER DEFAULT 0,
  created_at TEXT DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY(user_id) REFERENCES users(id)
);

CREATE TABLE IF NOT EXISTS audit_logs (
  id TEXT PRIMARY KEY,
  user_id TEXT,
  action TEXT NOT NULL,
  details TEXT,
  created_at TEXT DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY(user_id) REFERENCES users(id)
);

CREATE INDEX IF NOT EXISTS idx_products_store
ON products(store_id);

CREATE INDEX IF NOT EXISTS idx_stock_variant
ON stock(variant_id, status);

CREATE INDEX IF NOT EXISTS idx_orders_store
ON orders(store_id, status);

CREATE INDEX IF NOT EXISTS idx_payments_order
ON payments(order_id);

CREATE UNIQUE INDEX IF NOT EXISTS idx_primary_gateway
ON gateways(store_id)
WHERE is_primary = 1;

CREATE UNIQUE INDEX IF NOT EXISTS idx_wallet_external_reference
ON wallet_transactions(store_id, external_reference)
WHERE external_reference IS NOT NULL;

CREATE TABLE IF NOT EXISTS support_requests (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id),
  subject TEXT NOT NULL,
  message TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'open' CHECK(status IN ('open','closed')),
  created_at TEXT DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS idx_support_user ON support_requests(user_id,status);

CREATE TABLE IF NOT EXISTS manual_pix_settings (
 store_id TEXT PRIMARY KEY REFERENCES stores(id),
 bank TEXT NOT NULL CHECK(bank IN ('nubank','mercadopago','picpay','itau','inter','bradesco','caixa','bb','santander','other')),
 key_type TEXT NOT NULL CHECK(key_type IN ('CPF','CNPJ','EMAIL','PHONE','EVP')),
 pix_key TEXT NOT NULL,
 recipient TEXT NOT NULL,
 enabled INTEGER NOT NULL DEFAULT 1 CHECK(enabled IN (0,1)),
 merchant_city TEXT NOT NULL DEFAULT ''
);
CREATE TABLE IF NOT EXISTS manual_pix_orders (
 order_id TEXT PRIMARY KEY REFERENCES orders(id),
 store_id TEXT NOT NULL REFERENCES stores(id),
 amount_cents INTEGER NOT NULL,
 status TEXT NOT NULL DEFAULT 'pending' CHECK(status IN ('pending','confirmed','cancelled')),
 confirmed_by TEXT REFERENCES users(id),
 bank_reference TEXT UNIQUE,
 confirmed_at TEXT
);

CREATE TABLE IF NOT EXISTS server_controls (
 store_id TEXT PRIMARY KEY REFERENCES stores(id),
 enabled INTEGER NOT NULL DEFAULT 1 CHECK(enabled IN (0,1)),
 enabled_since TEXT DEFAULT CURRENT_TIMESTAMP,
 removed_at TEXT
);

CREATE TABLE IF NOT EXISTS sale_notifications (
 store_id TEXT PRIMARY KEY REFERENCES stores(id),
 channel_id TEXT NOT NULL,
 template TEXT NOT NULL DEFAULT 'classic' CHECK(template IN ('classic','compact','premium')),
 enabled INTEGER NOT NULL DEFAULT 1 CHECK(enabled IN (0,1))
);

CREATE INDEX IF NOT EXISTS idx_coupons_product ON coupons(store_id,product_id);

CREATE TABLE IF NOT EXISTS ticket_panels (id TEXT PRIMARY KEY,store_id TEXT NOT NULL REFERENCES stores(id),channel_id TEXT NOT NULL,message_id TEXT,title TEXT NOT NULL,description TEXT NOT NULL,mode TEXT NOT NULL CHECK(mode IN ('buttons','select')),options_json TEXT NOT NULL,created_at TEXT DEFAULT CURRENT_TIMESTAMP);
CREATE INDEX IF NOT EXISTS idx_ticket_panels_store ON ticket_panels(store_id);

-- Coupon redemption and atomic order-price enforcement.
CREATE TABLE IF NOT EXISTS coupon_redemptions (
 order_id TEXT PRIMARY KEY REFERENCES orders(id),
 coupon_id TEXT NOT NULL REFERENCES coupons(id),
 original_cents INTEGER NOT NULL,
 discount_cents INTEGER NOT NULL,
 released_at TEXT,
 created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS idx_coupon_redemptions_coupon ON coupon_redemptions(coupon_id);
CREATE TRIGGER IF NOT EXISTS coupon_redemption_guard BEFORE INSERT ON coupon_redemptions
BEGIN
 SELECT CASE WHEN NOT EXISTS(
 SELECT 1 FROM orders o JOIN variants v ON v.id=o.variant_id
 JOIN coupons c ON c.id=NEW.coupon_id AND c.store_id=o.store_id AND (c.product_id=v.product_id OR c.all_products=1)
 WHERE o.id=NEW.order_id AND o.status='pending' AND o.quantity=1
 AND o.total_cents=v.price_cents AND NEW.original_cents=v.price_cents
 AND c.active=1 AND (c.fixed_cents IS NOT NULL OR c.discount BETWEEN 1 AND 99)
 AND (c.expires_at IS NULL OR datetime(c.expires_at)>datetime('now'))
 AND (c.max_uses IS NULL OR coalesce(c.uses,0)<c.max_uses)
 AND (c.per_customer_limit IS NULL OR (SELECT count(*) FROM coupon_redemptions r JOIN orders prior ON prior.id=r.order_id WHERE r.released_at IS NULL AND r.coupon_id=c.id AND prior.customer_id=o.customer_id AND prior.store_id=o.store_id)<c.per_customer_limit)
 AND NEW.discount_cents=min(v.price_cents-1,coalesce(c.fixed_cents,CAST(v.price_cents*c.discount/100 AS INTEGER)))
 AND NEW.discount_cents>0
 ) THEN RAISE(ABORT,'coupon_unavailable') END;
END;
CREATE TRIGGER IF NOT EXISTS coupon_redemption_apply AFTER INSERT ON coupon_redemptions
BEGIN
 UPDATE coupons SET uses=coalesce(uses,0)+1 WHERE id=NEW.coupon_id;
 UPDATE orders SET total_cents=NEW.original_cents-NEW.discount_cents WHERE id=NEW.order_id;
END;

CREATE TRIGGER IF NOT EXISTS coupon_release_guard BEFORE UPDATE OF released_at ON coupon_redemptions
WHEN NEW.released_at IS NOT OLD.released_at
BEGIN
 SELECT CASE WHEN OLD.released_at IS NOT NULL OR NEW.released_at IS NULL OR NOT EXISTS(
 SELECT 1 FROM orders o WHERE o.id=OLD.order_id AND o.status='expired'
 AND NOT EXISTS(SELECT 1 FROM payments p WHERE p.order_id=o.id)
 AND NOT EXISTS(SELECT 1 FROM manual_pix_orders m WHERE m.order_id=o.id)
 ) THEN RAISE(ABORT,'coupon_release_unsafe') END;
END;
CREATE TRIGGER IF NOT EXISTS coupon_release_apply AFTER UPDATE OF released_at ON coupon_redemptions
WHEN OLD.released_at IS NULL AND NEW.released_at IS NOT NULL
BEGIN
 UPDATE coupons SET uses=max(0,coalesce(uses,0)-1) WHERE id=OLD.coupon_id;
END;

CREATE TABLE IF NOT EXISTS reward_settings(store_id TEXT PRIMARY KEY REFERENCES stores(id),enabled INTEGER NOT NULL DEFAULT 0 CHECK(enabled IN(0,1)),points_per_real INTEGER NOT NULL DEFAULT 1 CHECK(points_per_real BETWEEN 1 AND 100),vip_threshold INTEGER NOT NULL DEFAULT 1000 CHECK(vip_threshold>0),started_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP);
CREATE TABLE IF NOT EXISTS reward_catalog(id TEXT PRIMARY KEY,store_id TEXT NOT NULL REFERENCES stores(id),name TEXT NOT NULL,cost INTEGER NOT NULL CHECK(cost>0),active INTEGER NOT NULL DEFAULT 1 CHECK(active IN(0,1)));
CREATE TABLE IF NOT EXISTS reward_redemptions(id TEXT PRIMARY KEY,store_id TEXT NOT NULL REFERENCES stores(id),customer_id TEXT NOT NULL REFERENCES customers(id),reward_id TEXT NOT NULL REFERENCES reward_catalog(id),reward_name TEXT NOT NULL,cost INTEGER NOT NULL CHECK(cost>0),status TEXT NOT NULL DEFAULT 'pending' CHECK(status IN('pending','fulfilled')),created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP);
CREATE TABLE IF NOT EXISTS reward_ledger(id TEXT PRIMARY KEY,store_id TEXT NOT NULL REFERENCES stores(id),customer_id TEXT NOT NULL REFERENCES customers(id),points INTEGER NOT NULL CHECK(points<>0),kind TEXT NOT NULL CHECK(kind IN('purchase','redeem')),created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP);
CREATE INDEX IF NOT EXISTS reward_ledger_customer ON reward_ledger(store_id,customer_id);
CREATE INDEX IF NOT EXISTS reward_redemptions_store ON reward_redemptions(store_id,created_at);
CREATE TRIGGER IF NOT EXISTS reward_purchase_guard BEFORE INSERT ON reward_ledger WHEN NEW.kind='purchase'
BEGIN
 SELECT CASE WHEN NOT EXISTS(SELECT 1 FROM orders o JOIN reward_settings s ON s.store_id=o.store_id JOIN customers c ON c.id=o.customer_id AND c.store_id=o.store_id WHERE NEW.id='purchase:'||o.id AND o.store_id=NEW.store_id AND o.customer_id=NEW.customer_id AND o.status IN('paid','delivering','delivered') AND s.enabled=1 AND datetime(o.paid_at)>=datetime(s.started_at) AND NEW.points=CAST(o.total_cents*s.points_per_real/100 AS INTEGER)) THEN RAISE(ABORT,'invalid_reward_purchase') END;
END;
CREATE TRIGGER IF NOT EXISTS reward_redeem_guard BEFORE INSERT ON reward_redemptions
BEGIN
 SELECT CASE WHEN NOT EXISTS(SELECT 1 FROM reward_catalog r JOIN reward_settings s ON s.store_id=r.store_id JOIN customers c ON c.id=NEW.customer_id AND c.store_id=r.store_id WHERE r.id=NEW.reward_id AND r.store_id=NEW.store_id AND r.active=1 AND s.enabled=1 AND r.cost=NEW.cost AND r.name=NEW.reward_name AND coalesce((SELECT sum(points) FROM reward_ledger l WHERE l.store_id=NEW.store_id AND l.customer_id=NEW.customer_id),0)>=NEW.cost) THEN RAISE(ABORT,'reward_unavailable') END;
END;
CREATE TRIGGER IF NOT EXISTS reward_redeem_debit AFTER INSERT ON reward_redemptions
BEGIN
 INSERT INTO reward_ledger(id,store_id,customer_id,points,kind) VALUES('redeem:'||NEW.id,NEW.store_id,NEW.customer_id,-NEW.cost,'redeem');
END;

ALTER TABLE reward_settings ADD COLUMN vip_role_id TEXT;
CREATE TABLE IF NOT EXISTS reward_vip_grants(store_id TEXT NOT NULL REFERENCES stores(id),customer_id TEXT NOT NULL REFERENCES customers(id),role_id TEXT NOT NULL,PRIMARY KEY(store_id,customer_id,role_id));

ALTER TABLE reward_catalog ADD COLUMN variant_id TEXT REFERENCES variants(id);
ALTER TABLE reward_redemptions ADD COLUMN delivery_state TEXT NOT NULL DEFAULT 'manual' CHECK(delivery_state IN('manual','queued','sending','review','sent'));
ALTER TABLE reward_redemptions ADD COLUMN stock_id TEXT REFERENCES stock(id);
CREATE UNIQUE INDEX IF NOT EXISTS reward_stock_unique ON reward_redemptions(stock_id) WHERE stock_id IS NOT NULL;
CREATE TRIGGER IF NOT EXISTS reward_allocate_stock AFTER INSERT ON reward_redemptions
WHEN (SELECT variant_id FROM reward_catalog WHERE id=NEW.reward_id) IS NOT NULL
BEGIN
 UPDATE reward_redemptions SET stock_id=(SELECT st.id FROM stock st JOIN variants v ON v.id=st.variant_id JOIN products p ON p.id=v.product_id JOIN reward_catalog rc ON rc.variant_id=v.id WHERE rc.id=NEW.reward_id AND p.store_id=NEW.store_id AND p.status='active' AND v.infinite_stock=0 AND st.status='available' ORDER BY st.created_at,st.id LIMIT 1),delivery_state='queued' WHERE id=NEW.id;
 SELECT CASE WHEN (SELECT stock_id FROM reward_redemptions WHERE id=NEW.id) IS NULL THEN RAISE(ABORT,'reward_stock_unavailable') END;
 UPDATE stock SET status='reserved',reserved_until=NULL WHERE id=(SELECT stock_id FROM reward_redemptions WHERE id=NEW.id);
END;
CREATE TRIGGER IF NOT EXISTS reward_stock_protect BEFORE UPDATE OF status ON stock
WHEN OLD.status='reserved' AND NEW.status NOT IN ('reserved','sold') AND EXISTS(SELECT 1 FROM reward_redemptions WHERE stock_id=OLD.id AND status='pending')
BEGIN SELECT RAISE(ABORT,'reward_stock_reserved'); END;

CREATE TABLE IF NOT EXISTS crm_profiles (
 store_id TEXT NOT NULL REFERENCES stores(id),
 customer_id TEXT NOT NULL REFERENCES customers(id),
 tags_json TEXT NOT NULL DEFAULT '[]',
 notes TEXT NOT NULL DEFAULT '',
 updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
 PRIMARY KEY(store_id,customer_id)
);
CREATE INDEX IF NOT EXISTS crm_orders_customer ON orders(store_id,customer_id,status,paid_at);
CREATE TRIGGER IF NOT EXISTS crm_profile_store_guard BEFORE INSERT ON crm_profiles
WHEN NOT EXISTS(SELECT 1 FROM customers WHERE id=NEW.customer_id AND store_id=NEW.store_id)
BEGIN SELECT RAISE(ABORT,'crm_customer_scope'); END;

CREATE TABLE IF NOT EXISTS product_licenses(
 id TEXT PRIMARY KEY,store_id TEXT NOT NULL REFERENCES stores(id),label TEXT NOT NULL,key_hash TEXT NOT NULL UNIQUE,key_hint TEXT NOT NULL,account_hash TEXT,
 status TEXT NOT NULL DEFAULT 'active' CHECK(status IN('active','suspended','revoked')),expires_at TEXT,device_limit INTEGER NOT NULL CHECK(device_limit BETWEEN 1 AND 20),created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS product_license_store ON product_licenses(store_id,created_at);
CREATE TABLE IF NOT EXISTS product_license_devices(
 license_id TEXT NOT NULL REFERENCES product_licenses(id),device_hash TEXT NOT NULL,activated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,last_seen TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,PRIMARY KEY(license_id,device_hash)
);
CREATE TABLE IF NOT EXISTS product_license_events(
 id TEXT PRIMARY KEY,license_id TEXT NOT NULL REFERENCES product_licenses(id),action TEXT NOT NULL,created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE TRIGGER IF NOT EXISTS product_license_device_guard BEFORE INSERT ON product_license_devices
WHEN NOT EXISTS(SELECT 1 FROM product_license_devices WHERE license_id=NEW.license_id AND device_hash=NEW.device_hash)
BEGIN
 SELECT CASE WHEN NOT EXISTS(SELECT 1 FROM product_licenses l WHERE l.id=NEW.license_id AND l.status='active' AND (l.expires_at IS NULL OR datetime(l.expires_at)>datetime('now')) AND (SELECT count(*) FROM product_license_devices WHERE license_id=l.id)<l.device_limit) THEN RAISE(ABORT,'license_device_denied') END;
END;
CREATE TRIGGER IF NOT EXISTS product_license_device_log AFTER INSERT ON product_license_devices
BEGIN INSERT INTO product_license_events(id,license_id,action) VALUES(lower(hex(randomblob(16))),NEW.license_id,'activated'); END;

CREATE TABLE IF NOT EXISTS product_license_api_credentials(
 store_id TEXT PRIMARY KEY REFERENCES stores(id),token_hash TEXT NOT NULL UNIQUE,created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE TRIGGER IF NOT EXISTS product_license_account_immutable BEFORE UPDATE OF account_hash ON product_licenses
WHEN OLD.account_hash IS NOT NULL AND NEW.account_hash IS NOT OLD.account_hash
BEGIN SELECT RAISE(ABORT,'license_account_immutable'); END;
CREATE TRIGGER IF NOT EXISTS product_license_account_log AFTER UPDATE OF account_hash ON product_licenses
WHEN OLD.account_hash IS NULL AND NEW.account_hash IS NOT NULL
BEGIN INSERT INTO product_license_events(id,license_id,action) VALUES(lower(hex(randomblob(16))),NEW.id,'account_bound'); END;

CREATE TABLE IF NOT EXISTS product_license_stock(
 license_id TEXT PRIMARY KEY REFERENCES product_licenses(id),stock_id TEXT NOT NULL UNIQUE REFERENCES stock(id)
);
CREATE TRIGGER IF NOT EXISTS license_stock_scope BEFORE INSERT ON product_license_stock
WHEN NOT EXISTS(SELECT 1 FROM product_licenses l JOIN stock st ON st.id=NEW.stock_id JOIN variants v ON v.id=st.variant_id JOIN products p ON p.id=v.product_id WHERE l.id=NEW.license_id AND l.store_id=p.store_id AND v.infinite_stock=0 AND st.status='available' AND l.account_hash IS NULL)
BEGIN SELECT RAISE(ABORT,'license_stock_scope'); END;
CREATE TRIGGER IF NOT EXISTS license_stock_key_guard BEFORE UPDATE OF key_encrypted,key_fingerprint,variant_id ON stock
WHEN EXISTS(SELECT 1 FROM product_license_stock WHERE stock_id=OLD.id)
BEGIN SELECT RAISE(ABORT,'managed_license_stock'); END;
CREATE TRIGGER IF NOT EXISTS license_stock_delete_guard BEFORE DELETE ON stock
WHEN EXISTS(SELECT 1 FROM product_license_stock WHERE stock_id=OLD.id)
BEGIN SELECT RAISE(ABORT,'managed_license_stock'); END;
CREATE TRIGGER IF NOT EXISTS license_stock_activation_guard BEFORE UPDATE OF account_hash ON product_licenses
WHEN OLD.account_hash IS NULL AND NEW.account_hash IS NOT NULL AND EXISTS(SELECT 1 FROM product_license_stock ls JOIN stock st ON st.id=ls.stock_id WHERE ls.license_id=OLD.id AND st.status<>'sold')
BEGIN SELECT RAISE(ABORT,'license_not_delivered'); END;
CREATE TRIGGER IF NOT EXISTS license_stock_sale_guard BEFORE UPDATE OF status ON stock
WHEN OLD.status='available' AND NEW.status IN('reserved','sold') AND EXISTS(SELECT 1 FROM product_license_stock ls JOIN product_licenses l ON l.id=ls.license_id WHERE ls.stock_id=OLD.id AND (l.status<>'active' OR (l.expires_at IS NOT NULL AND datetime(l.expires_at)<=datetime('now'))))
BEGIN SELECT RAISE(ABORT,'license_unavailable'); END;

CREATE TABLE IF NOT EXISTS license_validation_minutes(
 store_id TEXT NOT NULL REFERENCES stores(id),minute INTEGER NOT NULL,attempts INTEGER NOT NULL DEFAULT 0,denied INTEGER NOT NULL DEFAULT 0,
 PRIMARY KEY(store_id,minute)
);
CREATE INDEX IF NOT EXISTS license_validation_minutes_age ON license_validation_minutes(minute);
CREATE TABLE IF NOT EXISTS license_validation_denials(
 store_id TEXT NOT NULL REFERENCES stores(id),minute INTEGER NOT NULL,reason TEXT NOT NULL,total INTEGER NOT NULL DEFAULT 1,PRIMARY KEY(store_id,minute,reason)
);
CREATE INDEX IF NOT EXISTS license_validation_denials_age ON license_validation_denials(minute);
CREATE INDEX IF NOT EXISTS product_licenses_expiry ON product_licenses(status,expires_at);

CREATE TABLE IF NOT EXISTS store_branding(store_id TEXT PRIMARY KEY REFERENCES stores(id),display_name TEXT NOT NULL DEFAULT '',accent TEXT NOT NULL DEFAULT '#C084FC',footer TEXT NOT NULL DEFAULT '',banner_url TEXT NOT NULL DEFAULT '',delivery_message TEXT NOT NULL DEFAULT '',sale_title TEXT NOT NULL DEFAULT '',updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP);

CREATE TABLE IF NOT EXISTS store_staff(
 store_id TEXT NOT NULL REFERENCES stores(id),discord_id TEXT NOT NULL,user_id TEXT REFERENCES users(id),role_name TEXT NOT NULL,department TEXT NOT NULL,permissions_json TEXT NOT NULL,status TEXT NOT NULL CHECK(status IN('invited','active','suspended','removed')),invited_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,invite_expires_at TEXT,updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,PRIMARY KEY(store_id,discord_id)
);
CREATE INDEX IF NOT EXISTS staff_user ON store_staff(user_id,status);
CREATE INDEX IF NOT EXISTS staff_discord ON store_staff(discord_id,status);
CREATE TABLE IF NOT EXISTS staff_audit(
 id TEXT PRIMARY KEY,store_id TEXT NOT NULL REFERENCES stores(id),actor_id TEXT NOT NULL REFERENCES users(id),action TEXT NOT NULL,target TEXT,created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS staff_audit_store ON staff_audit(store_id,created_at);

CREATE TABLE IF NOT EXISTS studio_usage(
 id TEXT PRIMARY KEY,user_id TEXT NOT NULL REFERENCES users(id),day TEXT NOT NULL,mode TEXT NOT NULL CHECK(mode IN('image','ideas')),created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS studio_usage_global ON studio_usage(day,mode);
CREATE INDEX IF NOT EXISTS studio_usage_user ON studio_usage(user_id,day,mode);
CREATE TRIGGER IF NOT EXISTS studio_usage_limit BEFORE INSERT ON studio_usage
BEGIN
 SELECT CASE WHEN (SELECT count(*) FROM studio_usage WHERE day=NEW.day AND mode=NEW.mode)>=CASE NEW.mode WHEN 'image' THEN 10 ELSE 50 END OR (SELECT count(*) FROM studio_usage WHERE user_id=NEW.user_id AND day=NEW.day AND mode=NEW.mode)>=CASE NEW.mode WHEN 'image' THEN 3 ELSE 10 END THEN RAISE(ABORT,'studio_daily_limit') END;
END;

CREATE TABLE IF NOT EXISTS studio_plan_limits(
 plan TEXT PRIMARY KEY CHECK(plan IN('starter','pro','premium','staff','global')),
 images INTEGER NOT NULL CHECK(images BETWEEN 0 AND 1000),
 ideas INTEGER NOT NULL CHECK(ideas BETWEEN 0 AND 5000),
 unlimited INTEGER NOT NULL DEFAULT 0 CHECK(unlimited IN(0,1))
);
INSERT OR IGNORE INTO studio_plan_limits VALUES('starter',2,5,0),('pro',4,15,0),('premium',3,10,1),('staff',3,10,1),('global',10,50,1);
DROP TRIGGER IF EXISTS studio_usage_limit;
CREATE TRIGGER studio_usage_limit BEFORE INSERT ON studio_usage
BEGIN
 SELECT CASE WHEN NOT EXISTS(SELECT 1 FROM users u WHERE u.id=NEW.user_id AND u.status='active' AND (u.role IN('owner','admin') OR EXISTS(SELECT 1 FROM subscriptions s WHERE s.user_id=u.id AND s.status='active' AND (s.lifetime=1 OR datetime(s.expires_at)>datetime('now'))))) THEN RAISE(ABORT,'studio_access_denied') END;
 SELECT CASE WHEN (SELECT count(*) FROM studio_usage WHERE day=NEW.day AND mode=NEW.mode)>=COALESCE((SELECT CASE WHEN unlimited=1 THEN NULL ELSE CASE NEW.mode WHEN 'image' THEN images ELSE ideas END END FROM studio_plan_limits WHERE plan='global'),9223372036854775807)
 OR (SELECT count(*) FROM studio_usage WHERE user_id=NEW.user_id AND day=NEW.day AND mode=NEW.mode)>=COALESCE((SELECT CASE WHEN unlimited=1 THEN 9223372036854775807 ELSE CASE NEW.mode WHEN 'image' THEN images ELSE ideas END END FROM studio_plan_limits WHERE plan=(SELECT CASE WHEN u.role IN('owner','admin') THEN 'staff' ELSE (SELECT s.plan FROM subscriptions s WHERE s.user_id=u.id AND s.status='active' AND (s.lifetime=1 OR datetime(s.expires_at)>datetime('now'))) END FROM users u WHERE u.id=NEW.user_id)),0)
 THEN RAISE(ABORT,'studio_daily_limit') END;
END;

CREATE TABLE IF NOT EXISTS flow_rules(
 id TEXT PRIMARY KEY,store_id TEXT NOT NULL REFERENCES stores(id),name TEXT NOT NULL,trigger_type TEXT NOT NULL CHECK(trigger_type IN('sale_paid','delivery_completed','low_stock')),threshold INTEGER NOT NULL DEFAULT 0 CHECK(threshold BETWEEN 0 AND 1000000),action_type TEXT NOT NULL CHECK(action_type IN('notification','discord')),channel_id TEXT,template TEXT NOT NULL,enabled INTEGER NOT NULL DEFAULT 1 CHECK(enabled IN(0,1)),created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,enabled_since TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,last_scan TEXT
);
CREATE INDEX IF NOT EXISTS flow_rules_scan ON flow_rules(enabled,last_scan);
CREATE TRIGGER IF NOT EXISTS flow_rule_limit BEFORE INSERT ON flow_rules WHEN (SELECT count(*) FROM flow_rules WHERE store_id=NEW.store_id)>=20
BEGIN SELECT RAISE(ABORT,'flow_rule_limit'); END;
CREATE TABLE IF NOT EXISTS flow_runs(
 id TEXT PRIMARY KEY,rule_id TEXT NOT NULL REFERENCES flow_rules(id),event_key TEXT NOT NULL,status TEXT NOT NULL CHECK(status IN('running','success','failed','uncertain')),created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,finished_at TEXT,UNIQUE(rule_id,event_key)
);
CREATE INDEX IF NOT EXISTS flow_runs_rule ON flow_runs(rule_id,created_at);

CREATE TABLE IF NOT EXISTS shield_settings(
 store_id TEXT PRIMARY KEY REFERENCES stores(id),attempt_limit INTEGER NOT NULL DEFAULT 8 CHECK(attempt_limit BETWEEN 1 AND 30),pending_limit INTEGER NOT NULL DEFAULT 3 CHECK(pending_limit BETWEEN 1 AND 20),updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE IF NOT EXISTS shield_blacklist(
 store_id TEXT NOT NULL REFERENCES stores(id),discord_id TEXT NOT NULL,reason TEXT NOT NULL,created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,PRIMARY KEY(store_id,discord_id)
);
CREATE TABLE IF NOT EXISTS shield_attempts(
 store_id TEXT NOT NULL REFERENCES stores(id),discord_id TEXT NOT NULL,window INTEGER NOT NULL,total INTEGER NOT NULL DEFAULT 1,PRIMARY KEY(store_id,discord_id,window)
);
CREATE INDEX IF NOT EXISTS shield_attempts_age ON shield_attempts(window);
CREATE TABLE IF NOT EXISTS shield_events(
 id TEXT PRIMARY KEY,store_id TEXT NOT NULL REFERENCES stores(id),discord_id TEXT NOT NULL,reason TEXT NOT NULL,created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS shield_events_store ON shield_events(store_id,created_at);
CREATE INDEX IF NOT EXISTS shield_events_age ON shield_events(created_at);
CREATE TRIGGER IF NOT EXISTS shield_order_guard BEFORE INSERT ON orders
WHEN NEW.status='pending'
BEGIN
 SELECT CASE WHEN EXISTS(SELECT 1 FROM customers c JOIN shield_blacklist b ON b.store_id=c.store_id AND b.discord_id=c.discord_id WHERE c.id=NEW.customer_id AND c.store_id=NEW.store_id) THEN RAISE(ABORT,'shield_blocked') END;
 SELECT CASE WHEN (SELECT count(*) FROM orders o WHERE o.store_id=NEW.store_id AND o.customer_id=NEW.customer_id AND o.status='pending' AND (datetime(o.created_at)>datetime('now','-10 minutes') OR EXISTS(SELECT 1 FROM manual_pix_orders m WHERE m.order_id=o.id AND m.status='pending') OR EXISTS(SELECT 1 FROM payments p WHERE p.order_id=o.id AND p.status='pending')))>=COALESCE((SELECT pending_limit FROM shield_settings WHERE store_id=NEW.store_id),3) AND NOT EXISTS(SELECT 1 FROM orders WHERE id=NEW.id) THEN RAISE(ABORT,'shield_pending_limit') END;
END;

CREATE INDEX IF NOT EXISTS analytics_orders_paid ON orders(store_id,paid_at);
CREATE INDEX IF NOT EXISTS analytics_orders_created ON orders(store_id,created_at);

CREATE TABLE IF NOT EXISTS marketing_campaigns(
 id TEXT PRIMARY KEY,store_id TEXT NOT NULL REFERENCES stores(id),name TEXT NOT NULL,kind TEXT NOT NULL CHECK(kind IN('promotion','launch','restock','vip','seasonal')),channel_id TEXT NOT NULL,title TEXT NOT NULL,message TEXT NOT NULL,image_url TEXT NOT NULL DEFAULT '',coupon_id TEXT REFERENCES coupons(id),scheduled_at TEXT NOT NULL,status TEXT NOT NULL CHECK(status IN('draft','scheduled','sending','sent','failed','uncertain','cancelled')),created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,claimed_at TEXT,sent_at TEXT,discord_message_id TEXT,error_code TEXT
);
CREATE INDEX IF NOT EXISTS marketing_due ON marketing_campaigns(status,scheduled_at);
CREATE INDEX IF NOT EXISTS marketing_store ON marketing_campaigns(store_id,created_at);
CREATE TRIGGER IF NOT EXISTS marketing_pending_cap BEFORE INSERT ON marketing_campaigns
WHEN (SELECT count(*) FROM marketing_campaigns WHERE store_id=NEW.store_id AND status IN('draft','scheduled','sending'))>=30
BEGIN SELECT RAISE(ABORT,'marketing_limit'); END;

CREATE TABLE IF NOT EXISTS marketplace_profiles(
 store_id TEXT PRIMARY KEY REFERENCES stores(id),visible INTEGER NOT NULL DEFAULT 0 CHECK(visible IN(0,1)),status TEXT NOT NULL DEFAULT 'pending' CHECK(status IN('pending','approved','rejected')),featured INTEGER NOT NULL DEFAULT 0 CHECK(featured IN(0,1)),category TEXT NOT NULL,description TEXT NOT NULL,updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS marketplace_visibility ON marketplace_profiles(visible,status,featured);
CREATE TABLE IF NOT EXISTS marketplace_reports(
 id TEXT PRIMARY KEY,store_id TEXT NOT NULL REFERENCES stores(id),user_id TEXT NOT NULL REFERENCES users(id),reason TEXT NOT NULL,status TEXT NOT NULL DEFAULT 'open' CHECK(status IN('open','resolved')),created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE UNIQUE INDEX IF NOT EXISTS marketplace_report_open ON marketplace_reports(store_id,user_id) WHERE status='open';
CREATE TABLE IF NOT EXISTS marketplace_reviews(
 store_id TEXT NOT NULL REFERENCES stores(id),user_id TEXT NOT NULL REFERENCES users(id),rating INTEGER NOT NULL CHECK(rating BETWEEN 1 AND 5),comment TEXT NOT NULL,status TEXT NOT NULL DEFAULT 'pending' CHECK(status IN('pending','approved','rejected')),updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,PRIMARY KEY(store_id,user_id)
);

CREATE TABLE IF NOT EXISTS api_credentials(
 id TEXT PRIMARY KEY,store_id TEXT NOT NULL REFERENCES stores(id),name TEXT NOT NULL,token_hash TEXT NOT NULL UNIQUE,token_hint TEXT NOT NULL,scopes TEXT NOT NULL,created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,revoked_at TEXT,last_used_at TEXT
);
CREATE INDEX IF NOT EXISTS api_credentials_store ON api_credentials(store_id,created_at);
CREATE TRIGGER IF NOT EXISTS api_credential_cap BEFORE INSERT ON api_credentials WHEN (SELECT count(*) FROM api_credentials WHERE store_id=NEW.store_id AND revoked_at IS NULL)>=10 BEGIN SELECT RAISE(ABORT,'api_credential_cap'); END;
CREATE TABLE IF NOT EXISTS api_rate(
 store_id TEXT NOT NULL REFERENCES stores(id),minute INTEGER NOT NULL,count INTEGER NOT NULL,PRIMARY KEY(store_id,minute)
);
CREATE INDEX IF NOT EXISTS api_rate_age ON api_rate(minute);
CREATE TABLE IF NOT EXISTS api_webhooks(
 id TEXT PRIMARY KEY,store_id TEXT NOT NULL REFERENCES stores(id),url TEXT NOT NULL,enabled INTEGER NOT NULL DEFAULT 1 CHECK(enabled IN(0,1)),created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,last_scan_at TEXT
);
CREATE INDEX IF NOT EXISTS api_webhooks_scan ON api_webhooks(enabled,last_scan_at);
CREATE TRIGGER IF NOT EXISTS api_webhook_cap BEFORE INSERT ON api_webhooks WHEN (SELECT count(*) FROM api_webhooks WHERE store_id=NEW.store_id AND enabled=1)>=3 BEGIN SELECT RAISE(ABORT,'api_webhook_cap'); END;
CREATE TABLE IF NOT EXISTS api_webhook_deliveries(
 id TEXT PRIMARY KEY,webhook_id TEXT NOT NULL REFERENCES api_webhooks(id),order_id TEXT NOT NULL REFERENCES orders(id),event TEXT NOT NULL CHECK(event IN('sale.paid','sale.delivered')),status TEXT NOT NULL CHECK(status IN('sending','sent','failed','uncertain')),attempts INTEGER NOT NULL DEFAULT 1,created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,UNIQUE(webhook_id,order_id,event)
);
CREATE INDEX IF NOT EXISTS api_webhook_deliveries_endpoint ON api_webhook_deliveries(webhook_id,created_at);

CREATE TABLE IF NOT EXISTS store_backup_settings(
 store_id TEXT PRIMARY KEY REFERENCES stores(id),enabled INTEGER NOT NULL DEFAULT 0 CHECK(enabled IN(0,1)),last_auto_at TEXT
);
CREATE TABLE IF NOT EXISTS store_backups(
 id TEXT PRIMARY KEY,store_id TEXT NOT NULL REFERENCES stores(id),kind TEXT NOT NULL CHECK(kind IN('manual','automatic','pre_restore')),ciphertext TEXT NOT NULL,size_bytes INTEGER NOT NULL,created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS store_backups_age ON store_backups(store_id,created_at);
CREATE INDEX IF NOT EXISTS store_backups_auto ON store_backup_settings(enabled,last_auto_at);
CREATE TRIGGER IF NOT EXISTS store_backup_cap BEFORE INSERT ON store_backups WHEN (SELECT count(*) FROM store_backups WHERE store_id=NEW.store_id)>=30
BEGIN SELECT RAISE(ABORT,'backup_limit'); END;

CREATE TABLE IF NOT EXISTS giveaways(
 id TEXT PRIMARY KEY,store_id TEXT NOT NULL REFERENCES stores(id),title TEXT NOT NULL,prize TEXT NOT NULL,channel_id TEXT NOT NULL,message_id TEXT,role_id TEXT,winner_count INTEGER NOT NULL CHECK(winner_count BETWEEN 1 AND 10),ends_at TEXT NOT NULL,status TEXT NOT NULL CHECK(status IN('publishing','open','closed','cancelled','uncertain')),created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,draw_id TEXT,result_status TEXT NOT NULL DEFAULT 'pending' CHECK(result_status IN('pending','sending','sent','failed','uncertain'))
);
CREATE INDEX IF NOT EXISTS giveaways_due ON giveaways(status,ends_at);
CREATE TRIGGER IF NOT EXISTS giveaways_cap BEFORE INSERT ON giveaways WHEN (SELECT count(*) FROM giveaways WHERE store_id=NEW.store_id AND status IN('publishing','open'))>=5 BEGIN SELECT RAISE(ABORT,'giveaway_cap'); END;
CREATE TABLE IF NOT EXISTS giveaway_entries(
 giveaway_id TEXT NOT NULL REFERENCES giveaways(id),discord_id TEXT NOT NULL,created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,PRIMARY KEY(giveaway_id,discord_id)
);
CREATE TRIGGER IF NOT EXISTS giveaway_entry_cap BEFORE INSERT ON giveaway_entries WHEN (SELECT count(*) FROM giveaway_entries WHERE giveaway_id=NEW.giveaway_id)>=5000 BEGIN SELECT RAISE(ABORT,'giveaway_entry_cap'); END;
CREATE TABLE IF NOT EXISTS giveaway_winners(
 giveaway_id TEXT NOT NULL REFERENCES giveaways(id),discord_id TEXT NOT NULL,position INTEGER NOT NULL,PRIMARY KEY(giveaway_id,discord_id),UNIQUE(giveaway_id,position)
);

CREATE TABLE IF NOT EXISTS invite_settings(store_id TEXT PRIMARY KEY REFERENCES stores(id),enabled INTEGER NOT NULL DEFAULT 0 CHECK(enabled IN(0,1)),goal INTEGER NOT NULL DEFAULT 10 CHECK(goal BETWEEN 1 AND 1000),points INTEGER NOT NULL DEFAULT 0 CHECK(points BETWEEN 0 AND 1000),role_id TEXT);
CREATE TABLE IF NOT EXISTS invite_codes(store_id TEXT NOT NULL REFERENCES stores(id),discord_id TEXT NOT NULL,code TEXT NOT NULL UNIQUE,PRIMARY KEY(store_id,discord_id));
CREATE TABLE IF NOT EXISTS invite_referrals(store_id TEXT NOT NULL REFERENCES stores(id),invitee_id TEXT NOT NULL,inviter_id TEXT NOT NULL,status TEXT NOT NULL DEFAULT 'pending' CHECK(status IN('pending','approved','rejected')),points INTEGER NOT NULL DEFAULT 0 CHECK(points BETWEEN 0 AND 1000),created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,decided_at TEXT,PRIMARY KEY(store_id,invitee_id),CHECK(invitee_id<>inviter_id));
CREATE INDEX IF NOT EXISTS invite_rank ON invite_referrals(store_id,inviter_id,status);
CREATE TABLE IF NOT EXISTS invite_vip_grants(store_id TEXT NOT NULL REFERENCES stores(id),discord_id TEXT NOT NULL,role_id TEXT NOT NULL,PRIMARY KEY(store_id,discord_id,role_id));
CREATE VIEW IF NOT EXISTS reward_invite_points AS SELECT r.store_id,c.id customer_id,r.points,r.created_at FROM invite_referrals r JOIN customers c ON c.store_id=r.store_id AND c.discord_id=r.inviter_id WHERE r.status='approved' AND r.points>0;
DROP TRIGGER IF EXISTS reward_redeem_guard;
CREATE TRIGGER reward_redeem_guard BEFORE INSERT ON reward_redemptions
BEGIN
 SELECT CASE WHEN NOT EXISTS(SELECT 1 FROM reward_catalog r JOIN reward_settings s ON s.store_id=r.store_id JOIN customers c ON c.id=NEW.customer_id AND c.store_id=r.store_id WHERE r.id=NEW.reward_id AND r.store_id=NEW.store_id AND r.active=1 AND s.enabled=1 AND r.cost=NEW.cost AND r.name=NEW.reward_name AND coalesce((SELECT sum(points) FROM reward_ledger l WHERE l.store_id=NEW.store_id AND l.customer_id=NEW.customer_id),0)+coalesce((SELECT sum(points) FROM reward_invite_points i WHERE i.store_id=NEW.store_id AND i.customer_id=NEW.customer_id),0)>=NEW.cost) THEN RAISE(ABORT,'reward_unavailable') END;
END;

CREATE TABLE IF NOT EXISTS plan_catalog(
 plan TEXT PRIMARY KEY CHECK(plan IN('starter','pro','premium')),name TEXT NOT NULL,description TEXT NOT NULL,benefits TEXT NOT NULL,prices_cents TEXT NOT NULL,store_limit INTEGER CHECK(store_limit IS NULL OR store_limit BETWEEN 1 AND 10000),product_limit INTEGER CHECK(product_limit IS NULL OR product_limit BETWEEN 1 AND 100000),management_modules TEXT NOT NULL DEFAULT '{}',updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
INSERT OR IGNORE INTO plan_catalog(plan,name,description,benefits,prices_cents) VALUES
('starter','Starter','Para começar a vender produtos digitais.','["Bot de vendas","Produtos e estoque","Pix manual"]','[490,890,1490,3990,12990,19990]'),
('pro','Pro','Ferramentas adicionais de gestão.','["Tudo do Starter","Cupons e ofertas","Ferramentas de gestão"]','[790,1490,2490,6490,21990,34990]'),
('premium','Premium','Plano superior.','["Tudo do Pro","Imagens e ideias ilimitadas no Studio","Assistente comercial ilimitado"]','[1290,2490,3990,9990,34990,54990]');
CREATE TRIGGER IF NOT EXISTS plan_store_quota BEFORE INSERT ON stores
WHEN NOT EXISTS(SELECT 1 FROM stores WHERE guild_id=NEW.guild_id) AND EXISTS(SELECT 1 FROM users u JOIN subscriptions s ON s.user_id=u.id JOIN plan_catalog p ON p.plan=s.plan WHERE u.id=NEW.owner_id AND u.role='subscriber' AND s.status='active' AND (s.lifetime=1 OR datetime(s.expires_at)>datetime('now')) AND p.store_limit IS NOT NULL AND (SELECT count(*) FROM stores WHERE owner_id=NEW.owner_id)>=p.store_limit)
BEGIN SELECT RAISE(ABORT,'plan_store_quota'); END;
CREATE TRIGGER IF NOT EXISTS plan_product_quota BEFORE INSERT ON products
WHEN NEW.status<>'archived' AND EXISTS(SELECT 1 FROM stores st JOIN users u ON u.id=st.owner_id JOIN subscriptions s ON s.user_id=u.id JOIN plan_catalog p ON p.plan=s.plan WHERE st.id=NEW.store_id AND u.role='subscriber' AND s.status='active' AND (s.lifetime=1 OR datetime(s.expires_at)>datetime('now')) AND p.product_limit IS NOT NULL AND (SELECT count(*) FROM products WHERE store_id=NEW.store_id AND status<>'archived')>=p.product_limit)
BEGIN SELECT RAISE(ABORT,'plan_product_quota'); END;

DROP TRIGGER IF EXISTS studio_usage_limit;
CREATE TRIGGER studio_usage_limit BEFORE INSERT ON studio_usage
BEGIN
 SELECT CASE WHEN NOT EXISTS(SELECT 1 FROM users u WHERE u.id=NEW.user_id AND u.status='active' AND (u.role IN('owner','admin') OR EXISTS(SELECT 1 FROM subscriptions s WHERE s.user_id=u.id AND s.status='active' AND (s.lifetime=1 OR datetime(s.expires_at)>datetime('now'))))) THEN RAISE(ABORT,'studio_access_denied') END;
 SELECT CASE WHEN (SELECT count(*) FROM studio_usage WHERE day=NEW.day AND mode=NEW.mode)>=COALESCE((SELECT CASE WHEN unlimited=1 THEN 9223372036854775807 ELSE CASE NEW.mode WHEN 'image' THEN images ELSE ideas END END FROM studio_plan_limits WHERE plan='global'),0)
 OR (SELECT count(*) FROM studio_usage WHERE user_id=NEW.user_id AND day=NEW.day AND mode=NEW.mode)>=COALESCE((SELECT CASE WHEN unlimited=1 THEN 9223372036854775807 ELSE CASE NEW.mode WHEN 'image' THEN images ELSE ideas END END FROM studio_plan_limits WHERE plan=(SELECT CASE WHEN u.role IN('owner','admin') THEN 'staff' ELSE (SELECT s.plan FROM subscriptions s WHERE s.user_id=u.id AND s.status='active' AND (s.lifetime=1 OR datetime(s.expires_at)>datetime('now'))) END FROM users u WHERE u.id=NEW.user_id)),0)
 THEN RAISE(ABORT,'studio_daily_limit') END;
END;

CREATE TRIGGER IF NOT EXISTS order_store_active_guard BEFORE INSERT ON orders
WHEN NEW.status='pending' AND NOT EXISTS(
 SELECT 1 FROM stores s JOIN users u ON u.id=s.owner_id WHERE s.id=NEW.store_id AND u.status='active'
 AND (u.role IN('owner','admin') OR EXISTS(SELECT 1 FROM subscriptions sub WHERE sub.user_id=u.id AND sub.status='active' AND (sub.lifetime=1 OR datetime(sub.expires_at)>datetime('now'))))
 AND NOT EXISTS(SELECT 1 FROM server_controls c WHERE c.store_id=s.id AND (c.enabled=0 OR c.removed_at IS NOT NULL))
)
BEGIN SELECT RAISE(ABORT,'order_store_unavailable'); END;

