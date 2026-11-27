-- Indexes the FRP API relies on. Runs on the local Docker database only; the data team owns the
-- gold schema, so hand this file to them for the shared environments (see docs/mapping-gaps.md).
-- Each landing index matches the default ORDER BY (date DESC NULLS LAST, col_id) and skips
-- soft-deleted rows, like the API's WHERE clause.

-- CCPP tab: lines of one invoice (the FK has no index of its own).
CREATE INDEX IF NOT EXISTS idx_ros_ccpp_link_invoice ON gold.tbl_ros_ccpp (col_bmcrf_link_invoice__c, col_name, col_id);
CREATE INDEX IF NOT EXISTS idx_frp_ccpp_link_invoice ON gold.tbl_frp_ccpp (col_bmcrf_link_invoice__c, col_name, col_id);
CREATE INDEX IF NOT EXISTS idx_lfp_ccpp_link_invoice ON gold.tbl_lfp_ccpp (col_bmcrf_link_invoice__c, col_name, col_id);

-- Landing lists: default sort (Rosario GO and LATAM by email reception date, FP by reception date).
CREATE INDEX IF NOT EXISTS idx_ros_invoice_landing ON gold.tbl_ros_invoice
  (col_bmcrf_email_reception_date__c DESC NULLS LAST, col_id) WHERE col_isdeleted IS NOT TRUE;
CREATE INDEX IF NOT EXISTS idx_frp_invoice_landing ON gold.tbl_frp_invoice
  (col_bmcrf_reception_date_time__c DESC NULLS LAST, col_id) WHERE col_isdeleted IS NOT TRUE;
CREATE INDEX IF NOT EXISTS idx_lfp_invoice_landing ON gold.tbl_lfp_invoice
  (col_bmcrf_email_reception_date__c DESC NULLS LAST, col_id) WHERE col_isdeleted IS NOT TRUE;

-- Download history of one attachment, newest first (also the per-attachment download count).
CREATE INDEX IF NOT EXISTS idx_attachment_view_logs_attachment ON gold.tbl_attachment_view_logs
  (col_attachment_id, col_viewed_at DESC);

-- Attachment lookup by id (tbl_attachment has no primary key).
CREATE INDEX IF NOT EXISTS idx_attachment_id ON gold.tbl_attachment (col_id);

-- Later, if global search gets slow on real volumes: a trigram index on the same expression the API
-- searches (see searchExpression in src/modules/invoice-common/invoice-common.app.ts), e.g.
--   CREATE EXTENSION IF NOT EXISTS pg_trgm;
--   CREATE INDEX idx_frp_invoice_search ON gold.tbl_frp_invoice USING gin (
--     concat_ws(' ', col_name, col_bmcrf_1_invoice_number__c, col_bmcrf_2_invoice_number__c,
--               col_bmcrf_country_stations__c, col_bmcrf_vendor_name__c, col_bmcrf_cuit__c,
--               col_bmcrf_status__c) gin_trgm_ops);
-- concat_ws isn't IMMUTABLE for non-text arguments, so this needs an immutable wrapper function.
