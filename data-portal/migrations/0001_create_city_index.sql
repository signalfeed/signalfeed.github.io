CREATE TABLE IF NOT EXISTS city_index (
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
  PRIMARY KEY (city, state)
);

CREATE INDEX IF NOT EXISTS idx_city_index_state_city ON city_index(state, city);
CREATE INDEX IF NOT EXISTS idx_city_index_sample ON city_index(pdfs_analyzed);
CREATE INDEX IF NOT EXISTS idx_city_index_status ON city_index(main_issue_status);
