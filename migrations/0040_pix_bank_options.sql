-- Requires 0039. Preserve existing settings and orders.
CREATE TABLE manual_pix_settings_v2 (
 store_id TEXT PRIMARY KEY REFERENCES stores(id),
 bank TEXT NOT NULL CHECK(bank IN ('nubank','mercadopago','picpay','itau','inter','bradesco','caixa','bb','santander','other')),
 key_type TEXT NOT NULL CHECK(key_type IN ('CPF','CNPJ','EMAIL','PHONE','EVP')),
 pix_key TEXT NOT NULL,
 recipient TEXT NOT NULL,
 enabled INTEGER NOT NULL DEFAULT 1 CHECK(enabled IN (0,1)),
 merchant_city TEXT NOT NULL DEFAULT ''
);
INSERT INTO manual_pix_settings_v2(store_id,bank,key_type,pix_key,recipient,enabled,merchant_city)
 SELECT store_id,bank,key_type,pix_key,recipient,enabled,merchant_city FROM manual_pix_settings;
DROP TABLE manual_pix_settings;
ALTER TABLE manual_pix_settings_v2 RENAME TO manual_pix_settings;
