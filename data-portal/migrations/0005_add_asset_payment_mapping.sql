ALTER TABLE dataset_assets ADD COLUMN stripe_payment_link_id TEXT;
ALTER TABLE dataset_assets ADD COLUMN stripe_product_id TEXT;
ALTER TABLE dataset_assets ADD COLUMN stripe_price_id TEXT;
ALTER TABLE dataset_assets ADD COLUMN price_cents INTEGER;

UPDATE dataset_assets
SET stripe_payment_link_id = 'plink_1UkMICFBxz2CHWOCROwsVAP3',
    stripe_product_id = 'prod_Vlu5uC5dUeXP4M',
    stripe_price_id = 'price_1UkMHnFBxz2CHWOCFHWLQ3Kw',
    price_cents = 19900
WHERE asset_id = 'title-ii-pdf-backlog-national';

CREATE UNIQUE INDEX idx_dataset_assets_payment_link ON dataset_assets(stripe_payment_link_id)
WHERE stripe_payment_link_id IS NOT NULL;
