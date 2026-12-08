ALTER TABLE city_index RENAME TO city_index_legacy;
DROP INDEX IF EXISTS idx_city_index_state_city;
DROP INDEX IF EXISTS idx_city_index_sample;
DROP INDEX IF EXISTS idx_city_index_status;

CREATE TABLE city_index (
  asset_id TEXT NOT NULL,
  city TEXT NOT NULL,
  state TEXT NOT NULL,
  population INTEGER,
  compliance_date TEXT,
  days_to_compliance_date INTEGER,
  website_measured TEXT,
  main_issue_status TEXT,
  pdf_links_found INTEGER,
  pdfs_analyzed INTEGER,
  pdfs_estimated_total INTEGER,
  tagged_share REAL,
  document_language_share REAL,
  scanned_share REAL,
  modified_2024_or_later_share REAL,
  verapdf_tested INTEGER,
  verapdf_passed INTEGER,
  estimated_pages_failing_basic_checks INTEGER,
  rough_market_size_low_usd INTEGER,
  rough_market_size_high_usd INTEGER,
  measured_on TEXT,
  PRIMARY KEY (asset_id, city, state),
  FOREIGN KEY (asset_id) REFERENCES dataset_assets(asset_id)
);

INSERT INTO city_index (
  asset_id, city, state, population, compliance_date, days_to_compliance_date,
  website_measured, main_issue_status, pdf_links_found, pdfs_analyzed,
  pdfs_estimated_total, tagged_share, document_language_share, scanned_share,
  modified_2024_or_later_share, verapdf_tested, verapdf_passed,
  estimated_pages_failing_basic_checks, rough_market_size_low_usd,
  rough_market_size_high_usd, measured_on
)
SELECT
  'title-ii-pdf-backlog-national', city, state, population, compliance_date,
  days_to_compliance_date, website_measured, main_issue_status, pdf_links_found,
  pdfs_analyzed, pdfs_estimated_total, tagged_share, document_language_share,
  scanned_share, modified_2024_or_later_share, verapdf_tested, verapdf_passed,
  estimated_pages_failing_basic_checks, rough_market_size_low_usd,
  rough_market_size_high_usd, measured_on
FROM city_index_legacy;

DROP TABLE city_index_legacy;
CREATE INDEX idx_city_index_asset_state_city ON city_index(asset_id, state, city);
CREATE INDEX idx_city_index_asset_sample ON city_index(asset_id, pdfs_analyzed);
CREATE INDEX idx_city_index_asset_status ON city_index(asset_id, main_issue_status);
