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
