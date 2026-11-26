-- Local development only: mock rows for the gold tables until Cargill's data lands.
-- Values are made up (some borrowed from the Figma screens). Never run this against a shared database.

-- Users: one admin, two app users.
INSERT INTO gold.tbl_app_user (col_user_name, col_email, col_phone_no, col_role, col_created_by)
VALUES
  ('Local Admin', 'admin@cargill.local', '+910000000001', 'sysadmin', 'seed'),
  ('Guido Paladino', 'guido_paladino@cargill.local', '+910000000002', 'user', 'seed'),
  ('Veronica Cavalleri', 'veronica_cavalleri@cargill.local', '+910000000003', 'user', 'seed');

-- Freight Processing (FP): 12 invoices, plus 1 soft-deleted one.
INSERT INTO gold.tbl_frp_invoice (
  col_id, col_ownerid, col_isdeleted, col_name, col_createddate, col_lastmodifieddate,
  col_bmcrf_1_invoice_number__c, col_bmcrf_2_invoice_number__c, col_bmcrf_cuit__c, col_bmcrf_cuit_formula__c,
  col_bmcrf_vendor_name__c, col_bmcrf_invoice_date__c, col_bmcrf_expiry_days__c, col_bmcrf_invoice_expiry_date__c,
  col_bmcrf_support_team__c, col_bmcrf_pre_settlement_number__c, col_bmcrf_credit_note__c,
  col_bmcrf_invoice_subtotal__c, col_bmcrf_invoice_subtotal_with_tax__c, col_bmcrf_code__c,
  col_bmcrf_invoice_number_of_lines__c, col_bmcrf_stage__c, col_bmcrf_status__c, col_bmcrf_high_priority__c,
  col_bmcrf_ccpp_total__c, col_bmcrf_observation__c, col_bmcrf_vip_date__c, col_bmcrf_cs_erp_approval_date__c,
  col_bmcrf_validate_date__c, col_bmcrf_logistica__c, col_bmcrf_country_stations__c,
  col_bmcrf_reception_date_time__c, col_bmcrf_email_reception_date__c,
  col_bmcrf_emailsubject__c, col_bmcrf_emaildescription__c, col_bmcrf_clientemail__c
)
SELECT
  'a0FRP' || lpad(i::text, 13, '0'),
  '0055000000OWNER' || lpad(i::text, 3, '0'),
  i = 13,
  'IN-' || lpad((407180 + i)::text, 10, '0'),
  TIMESTAMP '2026-07-01 09:00' + (i || ' days')::interval,
  TIMESTAMP '2026-07-15 09:00' + (i || ' days')::interval,
  1,
  (500 + i)::text,
  '290318024',
  290318024,
  (ARRAY['FERREYRA PAULO HECTOR', 'TRANS JUBECAR 20 DE NOVIEMBRE S.R.L.', 'BIANCHI POLY ASOCIADOS S.R.L.'])[1 + i % 3],
  DATE '2026-07-01' + i,
  '15 Days',
  TIMESTAMP '2026-07-16 14:08' + (i || ' days')::interval,
  i % 2 = 0,
  4172039 + i,
  i % 5 = 0,
  3601840.00 + i * 1000,
  4562873.40 + i * 1210,
  1,
  2 + i % 3,
  (ARRAY['Approved', 'Pending with VIP', 'Pending for Match'])[1 + i % 3],
  (ARRAY['Settled', 'Received', 'In Progress'])[1 + i % 3],
  i % 4 = 0,
  3658226.40 + i * 1000,
  CASE WHEN i % 3 = 0 THEN 'REINGRESO' END,
  TIMESTAMP '2026-07-20 10:00' + (i || ' days')::interval,
  TIMESTAMP '2026-07-25 10:00' + (i || ' days')::interval,
  TIMESTAMP '2026-07-22 10:00' + (i || ' days')::interval,
  i % 2 = 1,
  (ARRAY['Rio Primero', 'CASC Bolivia', 'Villa Maria'])[1 + i % 3],
  TIMESTAMP '2026-07-02 08:30' + (i || ' days')::interval,
  TIMESTAMP '2026-07-02 08:00' + (i || ' days')::interval,
  'Factura ' || (500 + i),
  'Adjunto factura de flete ' || (500 + i) || '.',
  'proveedor' || i || '@example.com'
FROM generate_series(1, 13) AS i;

-- FP CCPP lines: 40 on the first invoice (tests pagination), 3 on the second.
INSERT INTO gold.tbl_frp_ccpp (
  col_id, col_isdeleted, col_name, col_bmcrf_link_invoice__c,
  col_bmcrf_cuit__c, col_bmcrf_doc_legal__c, col_bmcrf_load_ficha__c, col_bmcrf_fecha__c,
  col_bmcrf_country_station__c, col_bmcrf_bp__c, col_bmcrf_tipo_oper_flete__c, col_bmcrf_producto__c,
  col_bmcrf_emit_doc_legal__c, col_bmcrf_status__c, col_bmcrf_valor__c, col_bmcrf_km_soe__c,
  col_bmcrf_tn_soe__c, col_bmcrf_unitprice_soe__c, col_bmcrf_km_fc__c, col_bmcrf_tn_fc__c,
  col_bmcrf_km_difference__c, col_bmcrf_tn_difference__c, col_bmcrf_unitprice_fc__c,
  col_bmcrf_price_difference__c, col_bmcrf_cbs_observation__c, col_bmcrf_cbs_question_answers__c,
  col_bmcrf_subtotal_line__c, col_bmcrf_ab_transporte__c
)
SELECT
  'a0CCP' || lpad(inv::text, 3, '0') || lpad(n::text, 10, '0'),
  FALSE,
  'CCPP-' || lpad(inv::text, 3, '0') || '-' || lpad(n::text, 4, '0'),
  'a0FRP' || lpad(inv::text, 13, '0'),
  '290318024',
  '6362000' || lpad((187 + n)::text, 3, '0'),
  'LF-' || (9000 + n),
  DATE '2026-06-20' + n,
  'CARGILL S.A.C.I. (BOLIVIA)',
  20321746,
  'Corto',
  (ARRAY['Soja', 'Maiz', 'Trigo'])[1 + n % 3],
  'ADVINV Bolivia',
  'Linked',
  26.86 * n,
  750 + n,
  36.23,
  26.31,
  750 + n,
  36.8,
  0,
  0.57,
  26.86,
  0.55,
  CASE WHEN n % 7 = 0 THEN 'Revisar tarifa' END,
  NULL,
  567.94 + n,
  'Av. Circunvalacion ' || n
FROM (VALUES (1, 40), (2, 3)) AS cfg(inv, cnt), generate_series(1, cnt) AS n;

-- Rosario GO (RSO) and LATAM (LFP): a few invoices and CCPP lines each, for the modules still to come.
INSERT INTO gold.tbl_ros_invoice (
  col_id, col_isdeleted, col_name, col_bmcrf_1_invoice_number__c, col_bmcrf_2_invoice_number__c,
  col_bmcrf_cuit__c, col_bmcrf_vendor_name__c, col_bmcrf_invoice_date__c, col_bmcrf_stage__c,
  col_bmcrf_status__c, col_bmcrf_country_stations__c, col_bmcrf_analysed_date__c,
  col_bmcrf_settlement_number__c, col_bmcrf_settlement_date__c, col_bmcrf_reception_date_time__c
)
SELECT
  'a0ROS' || lpad(i::text, 13, '0'), FALSE, 'IN-' || lpad((407190 + i)::text, 10, '0'), '1', (320 + i)::text,
  '290318024', 'TRANS JUBECAR 20 DE NOVIEMBRE S.R.L.', DATE '2020-08-20' + i, 'Pending with VIP',
  'Settled', 'CASC Bolivia', TIMESTAMP '2020-09-01 19:09' + (i || ' days')::interval,
  20366830 + i, TIMESTAMP '2021-03-04 02:04' + (i || ' days')::interval,
  TIMESTAMP '2020-08-22 09:00' + (i || ' days')::interval
FROM generate_series(1, 5) AS i;

INSERT INTO gold.tbl_ros_ccpp (col_id, col_isdeleted, col_name, col_bmcrf_link_invoice__c, col_bmcrf_cuit__c,
  col_bmcrf_ccpp__c, col_bmcrf_country_station__c, col_bmcrf_tp_doc__c, col_bmcrf_nro_doc__c)
SELECT 'a0RCP' || lpad(n::text, 13, '0'), FALSE, 'RCCPP-' || n, 'a0ROS0000000000001', '290318024',
  '6362000' || (186 + n), 'CARGILL S.A.C.I. (BOLIVIA)', 'ADVINV Bolivia', '20321746'
FROM generate_series(1, 8) AS n;

INSERT INTO gold.tbl_lfp_invoice (
  col_id, col_isdeleted, col_name, col_bmcrf_1_invoice_number__c, col_bmcrf_2_invoice_number__c,
  col_bmcrf_tax_id__c, col_bmcrf_vendor_name__c, col_bmcrf_vendor_ab_number__c, col_bmcrf_document_type__c,
  col_bmcrf_invoice_date__c, col_bmcrf_amount__c, col_bmcrf_tax__c, col_bmcrf_country_business__c,
  col_bmcrf_stage__c, col_bmcrf_status__c, col_bmcrf_reception_date_time__c
)
SELECT
  'a0LFP' || lpad(i::text, 13, '0'), FALSE, 'IN-' || lpad((295360 + i)::text, 10, '0'), 1, (2040 + i)::text,
  '40144530014', 'BIANCHI POLY ASOCIADOS S.R.L.', '35290801', 'Invoice', DATE '2026-05-20' + i,
  2090.91 + i, 0, 'URUGUAY CASC', 'Pending for Match', 'Received',
  TIMESTAMP '2026-05-21 09:00' + (i || ' days')::interval
FROM generate_series(1, 5) AS i;

INSERT INTO gold.tbl_lfp_ccpp (col_id, col_isdeleted, col_name, col_bmcrf_link_invoice__c, col_bmcrf_cuit__c,
  col_bmcrf_km_soe__c, col_bmcrf_tn_soe__c, col_bmcrf_unitprice_soe__c)
SELECT 'a0LCP' || lpad(n::text, 13, '0'), FALSE, 'LCCPP-' || n, 'a0LFP0000000000001', '40144530014',
  28.77, 28.49, 31.8
FROM generate_series(1, 4) AS n;

-- Attachments on the first FP invoice (files are at storage/attachments/<col_s3relativepath>) and two preview logs.
INSERT INTO gold.tbl_attachment (
  col_id, col_parentid, col_isdeleted, col_name, col_contenttype, col_bodylength,
  col_createddate, col_lastmodifieddate, col_s3relativepath, col_s3absolutepath, col_created_by, col_created_by_user
)
VALUES
  ('00PFRP000000000001', 'a0FRP0000000000001', FALSE, 'freight-processing-invoice.pdf', 'application/pdf', 120345,
   '2026-07-02 08:05', '2026-07-02 08:05', 'frp/a0FRP0000000000001/freight-processing-invoice.pdf',
   's3://local-bucket/frp/a0FRP0000000000001/freight-processing-invoice.pdf', 'seed', 'Reception Team'),
  ('00PFRP000000000002', 'a0FRP0000000000001', FALSE, 'gp-tool-invoice.pdf', 'application/pdf', 98211,
   '2026-07-02 08:06', '2026-07-02 08:06', 'frp/a0FRP0000000000001/gp-tool-invoice.pdf',
   's3://local-bucket/frp/a0FRP0000000000001/gp-tool-invoice.pdf', 'seed', 'Reception Team'),
  ('00PFRP000000000003', 'a0FRP0000000000001', TRUE, 'deleted-draft.pdf', 'application/pdf', 1024,
   '2026-07-02 08:07', '2026-07-02 08:07', 'frp/a0FRP0000000000001/deleted-draft.pdf',
   's3://local-bucket/frp/a0FRP0000000000001/deleted-draft.pdf', 'seed', 'Reception Team');

INSERT INTO gold.tbl_attachment_view_logs (col_attachment_id, col_user_id, col_user_name, col_viewed_at)
VALUES
  ('00PFRP000000000001', '2', 'Guido Paladino', '2026-11-20 10:15+05:30'),
  ('00PFRP000000000001', '3', 'Veronica Cavalleri', '2026-11-21 16:40+05:30');
