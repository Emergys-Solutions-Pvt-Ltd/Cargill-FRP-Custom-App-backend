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
  '1',
  (500 + i)::text,
  '290318024',
  '290318024',
  (ARRAY['FERREYRA PAULO HECTOR', 'TRANS JUBECAR 20 DE NOVIEMBRE S.R.L.', 'BIANCHI POLY ASOCIADOS S.R.L.'])[1 + i % 3],
  DATE '2026-07-01' + i,
  '15 Days',
  TIMESTAMP '2026-07-16 14:08' + (i || ' days')::interval,
  i % 2 = 0,
  4172039 + i,
  i % 5 = 0,
  3601840.00 + i * 1000,
  4562873.40 + i * 1210,
  '1',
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
  '20321746',
  'Corto',
  (ARRAY['Soja', 'Maiz', 'Trigo'])[1 + n % 3],
  'ADVINV Bolivia',
  'Linked',
  (26.86 * n)::text,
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

-- Rosario GO (RSO): 6 invoices (the 6th soft-deleted), every Details/landing field filled.
INSERT INTO gold.tbl_ros_invoice (
  col_id, col_ownerid, col_isdeleted, col_name, col_bmcrf_1_invoice_number__c, col_bmcrf_2_invoice_number__c,
  col_bmcrf_cuit__c, col_bmcrf_cuit_formula__c, col_bmcrf_vendor_name__c, col_bmcrf_invoice_date__c,
  col_bmcrf_invoice_expiry_date__c, col_bmcrf_credit_note__c, col_bmcrf_invoice_number_of_lines__c,
  col_bmcrf_invoice_subtotal__c, col_bmcrf_invoice_subtotal_with_tax__c, col_bmcrf_stage__c, col_bmcrf_status__c,
  col_bmcrf_high_priority__c, col_bmcrf_ccpp_total__c, col_bmcrf_observation__c, col_bmcrf_country_stations__c,
  col_bmcrf_analysed_date__c, col_bmcrf_settlement_number__c, col_bmcrf_settlement_date__c, col_bmcrf_vip_date__c,
  col_bmcrf_is_commercial_approval_required__c, col_bmcrf_reception_date_time__c, col_bmcrf_email_reception_date__c,
  col_bmcrf_emailsubject__c, col_bmcrf_emaildescription__c, col_bmcrf_clientemail__c
)
SELECT
  'a0ROS' || lpad(i::text, 13, '0'),
  '0055000000ROSOW' || lpad(i::text, 3, '0'),
  i = 6,
  'IN-' || lpad((407190 + i)::text, 10, '0'),
  '1',
  (320 + i)::text,
  '290318024',
  '290318024',
  (ARRAY['TRANS JUBECAR 20 DE NOVIEMBRE S.R.L.', 'FERREYRA PAULO HECTOR'])[1 + i % 2],
  DATE '2020-08-20' + i,
  CASE WHEN i % 2 = 0 THEN TIMESTAMP '2020-09-05 10:00' + (i || ' days')::interval END,
  i % 4 = 0,
  2,
  37746.44 + i,
  45673.19 + i,
  (ARRAY['Pending with VIP', 'Approved', 'Pending for Match'])[1 + i % 3],
  (ARRAY['Settled', 'Received', 'Pending'])[1 + i % 3],
  i % 2 = 1,
  37746.66 + i,
  CASE WHEN i % 3 = 0 THEN 'Revisar CCPP' END,
  (ARRAY['CASC Bolivia', 'Rosario'])[1 + i % 2],
  TIMESTAMP '2020-09-01 19:09' + (i || ' days')::interval,
  20366830 + i,
  TIMESTAMP '2021-03-04 02:04' + (i || ' days')::interval,
  CASE WHEN i % 2 = 1 THEN TIMESTAMP '2020-09-10 12:00' + (i || ' days')::interval END,
  FALSE,
  TIMESTAMP '2020-08-22 09:00' + (i || ' days')::interval,
  TIMESTAMP '2020-08-22 07:14' + (i || ' days')::interval,
  'Factura flete ' || (320 + i),
  'Buenos dias, adjuntamos la factura ' || (320 + i) || '. Saludos.',
  'facturacion' || i || '@transportes.example.com'
FROM generate_series(1, 6) AS i;

-- RSO CCPP lines: 10 on the first invoice (the columns of the Figma CCPP tab).
INSERT INTO gold.tbl_ros_ccpp (
  col_id, col_isdeleted, col_name, col_bmcrf_link_invoice__c, col_bmcrf_cuit__c, col_bmcrf_ccpp__c,
  col_bmcrf_country_station__c, col_bmcrf_tp_doc__c, col_bmcrf_nro_doc__c, col_bmcrf_dt_departure__c,
  col_bmcrf_dt_recep__c, col_bmcrf_no_origin__c, col_bmcrf_no_destination__c, col_bmcrf_no_prod__c,
  col_bmcrf_no_carrier__c, col_bmcrf_truck_license_plate__c, col_bmcrf_trailer_license_plate__c,
  col_bmcrf_km_soe__c, col_bmcrf_tn_soe__c, col_bmcrf_unitprice_soe__c, col_bmcrf_km_fc__c, col_bmcrf_tn_fc__c,
  col_bmcrf_unitprice_fc__c, col_bmcrf_observation__c, col_bmcrf_cbs_observation__c,
  col_bmcrf_ccpp_cbs_observation__c, col_bmcrf_transfer__c, col_bmcrf_subtotal_line__c,
  col_bmcrf_km_difference__c, col_bmcrf_tn_difference__c, col_bmcrf_price_difference__c,
  col_bmcrf_cbs_question_answers__c, col_bmcrf_admin_observation__c, col_bmcrf_commercial_observation__c
)
SELECT
  'a0RCP' || lpad(n::text, 13, '0'), FALSE, 'RCCPP-' || lpad(n::text, 4, '0'), 'a0ROS0000000000001', '290318024',
  '6362000' || (186 + n), 'CARGILL S.A.C.I. (BOLIVIA)', 'ADVINV Bolivia', '20321746', NULL,
  '7/' || (10 + n) || '/20', 'PROLEGA', 'LURIN', (ARRAY['BLSBM', 'SOJA'])[1 + n % 2],
  CASE WHEN n % 3 = 0 THEN 'TRANS JUBECAR' END, 'AB' || (100 + n) || 'CD', 'TR' || (200 + n),
  1, 26.86, 567.94, 1, 26.31, 567.94, 'USD - 102',
  CASE WHEN n % 4 = 0 THEN 'Diferencia de toneladas' ELSE 'None' END, NULL, 'No', 15254.87 + n,
  0, -0.55, 0, NULL, CASE WHEN n = 1 THEN 'Revisado' END, NULL
FROM generate_series(1, 10) AS n;

-- LATAM (LFP): 6 invoices (the 6th soft-deleted), with To/Cc on the email.
INSERT INTO gold.tbl_lfp_invoice (
  col_id, col_ownerid, col_isdeleted, col_name, col_bmcrf_1_invoice_number__c, col_bmcrf_2_invoice_number__c,
  col_bmcrf_tax_id__c, col_bmcrf_vendor_name__c, col_bmcrf_vendor_ab_number__c, col_bmcrf_document_type__c,
  col_bmcrf_invoice_date__c, col_bmcrf_settlement_date__c, col_bmcrf_credit_note__c, col_bmcrf_amount__c,
  col_bmcrf_tax__c, col_bmcrf_country_business__c, col_bmcrf_invoice_number_of_lines__c, col_bmcrf_high_priority__c,
  col_bmcrf_ccpp_total__c, col_bmcrf_observation__c, col_bmcrf_stage__c, col_bmcrf_status__c,
  col_bmcrf_additional_information__c, col_bmcrf_reception_date_time__c, col_bmcrf_email_reception_date__c,
  col_bmcrf_emailsubject__c, col_bmcrf_emaildescription__c, col_bmcrf_clientemail__c,
  col_bmcrf_toemailaddress__c, col_bmcrf_ccaddress__c
)
SELECT
  'a0LFP' || lpad(i::text, 13, '0'),
  '0055000000LFPOW' || lpad(i::text, 3, '0'),
  i = 6,
  'IN-' || lpad((295360 + i)::text, 10, '0'),
  '1',
  (2040 + i)::text,
  '40144530014',
  (ARRAY['BIANCHI POLY ASOCIADOS S.R.L.', 'TRANSPORTES DEL SUR S.A.'])[1 + i % 2],
  '35290801',
  (ARRAY['Invoice', 'Credit Note'])[1 + (i % 4 = 0)::int],
  DATE '2026-05-20' + i,
  NULL,
  i % 4 = 0,
  2090.91 + i,
  0,
  (ARRAY['URUGUAY CASC', 'PARAGUAY CASC'])[1 + i % 2],
  1,
  i % 2 = 0,
  2090.91 + i,
  'INTER',
  (ARRAY['Pending for Match', 'Approved'])[1 + i % 2],
  (ARRAY['Received', 'Settled'])[1 + i % 2],
  CASE WHEN i = 1 THEN 'Factura recibida por correo' END,
  TIMESTAMP '2026-05-21 09:00' + (i || ' days')::interval,
  TIMESTAMP '2026-05-21 08:40' + (i || ' days')::interval,
  'Invoice ' || (2040 + i),
  '<p>Please find attached invoice <b>' || (2040 + i) || '</b>.</p>',
  'billing' || i || '@vendor.example.com',
  'lfp.reception@cargill.example.com; lfp.match@cargill.example.com',
  'ap.latam@cargill.example.com'
FROM generate_series(1, 6) AS i;

-- LFP CCPP lines: 4 on the first invoice (the columns of the Figma CCPP tab).
INSERT INTO gold.tbl_lfp_ccpp (
  col_id, col_isdeleted, col_name, col_bmcrf_link_invoice__c, col_bmcrf_cuit__c, col_bmcrf_doc_legal__c,
  col_bmcrf_id_viaje__c, col_bmcrf_fecha_viaje__c, col_bmcrf_country_station__c, col_bmcrf_address_book__c,
  col_bmcrf_transportista__c, col_bmcrf_origen__c, col_bmcrf_producto__c, col_bmcrf_destination__c,
  col_bmcrf_status__c, col_bmcrf_cod_producto__c, col_bmcrf_km_soe__c, col_bmcrf_tn_soe__c,
  col_bmcrf_unitprice_soe__c, col_bmcrf_km_fc__c, col_bmcrf_tn_fc__c, col_bmcrf_unitprice_fc__c,
  col_bmcrf_km_difference__c, col_bmcrf_tn_difference__c, col_bmcrf_price_difference__c,
  col_bmcrf_cbs_observation__c, col_bmcrf_ccpp_cbs_observation__c, col_bmcrf_subtotal_line__c,
  col_bmcrf_admin_observation__c, col_bmcrf_commercial_observation__c, col_bmcrf_cbs_question_answers__c,
  col_bmcrf_observation__c
)
SELECT
  'a0LCP' || lpad(n::text, 13, '0'), FALSE, 'LCCPP-' || lpad(n::text, 4, '0'), 'a0LFP0000000000001', '40144530014',
  (836465 + n)::text, (836465 + n)::text, DATE '2026-04-30' + n, 'URUGUAY CASC', '35290801',
  'BIANCHI POL Y ASOCIAD', (ARRAY['HORACIO BIANCHI', 'COSMOPOLITA'])[1 + n % 2], 'SOJA', 'NUEVA PALMIRA 1',
  'Linea Citrix', 'SOJA', 36, 28.77, 31.8, 36, 28.49, 31.8,
  0, -0.28, 0, 'None', NULL, 522.73 + n,
  NULL, NULL, NULL, (ARRAY['VOLCADORA/ALEPO', 'CEPA'])[1 + n % 2]
FROM generate_series(1, 4) AS n;

-- Attachments (files are at storage/attachments/<col_s3relativepath>).
-- 00PFRP…003 is soft-deleted; 00POTH…001 belongs to a record outside FRP and must never be served.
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
   's3://local-bucket/frp/a0FRP0000000000001/deleted-draft.pdf', 'seed', 'Reception Team'),
  ('00PROS000000000001', 'a0ROS0000000000001', FALSE, 'rosario-go-freight-invoice.pdf', 'application/pdf', 80211,
   '2020-08-22 07:20', '2020-08-22 07:20', 'rso/a0ROS0000000000001/rosario-go-freight-invoice.pdf',
   's3://local-bucket/rso/a0ROS0000000000001/rosario-go-freight-invoice.pdf', 'seed', 'VIP Team'),
  ('00PLFP000000000001', 'a0LFP0000000000001', FALSE, 'latam-freight-process-invoice.pdf', 'application/pdf', 81002,
   '2026-05-22 08:45', '2026-05-22 08:45', 'lfp/a0LFP0000000000001/latam-freight-process-invoice.pdf',
   's3://local-bucket/lfp/a0LFP0000000000001/latam-freight-process-invoice.pdf', 'seed', 'LFP Match Team'),
  ('00POTH000000000001', 'a0OTHER00000000001', FALSE, 'not-an-frp-file.pdf', 'application/pdf', 1024,
   '2026-07-02 08:08', '2026-07-02 08:08', 'other/not-an-frp-file.pdf',
   's3://local-bucket/other/not-an-frp-file.pdf', 'seed', 'Other App');

-- Download history (tbl_attachment_view_logs holds one row per download) and the matching counters.
INSERT INTO gold.tbl_attachment_view_logs (col_attachment_id, col_user_id, col_user_name, col_viewed_at)
VALUES
  ('00PFRP000000000001', '2', 'Guido Paladino', '2026-11-20 10:15+05:30'),
  ('00PFRP000000000001', '3', 'Veronica Cavalleri', '2026-11-21 16:40+05:30'),
  ('00PROS000000000001', '3', 'Veronica Cavalleri', '2026-11-22 09:05+05:30');

UPDATE gold.tbl_attachment a
SET    col_download_count = l.n, col_download_timestamp = l.last_at AT TIME ZONE 'UTC'
FROM  (SELECT col_attachment_id, COUNT(*) AS n, MAX(col_viewed_at) AS last_at
       FROM gold.tbl_attachment_view_logs GROUP BY col_attachment_id) l
WHERE  a.col_id = l.col_attachment_id;

-- Global search vectors for the mock invoices. 01_frp_ddl.sql fills them before any row exists;
-- these are the data team's UPDATEs from that file, unchanged.
UPDATE gold.tbl_frp_invoice
SET search_vector = to_tsvector(
    'simple',
    concat_ws(
        ' ',
        col_bmcrf_reception_date_time__c::text,
        col_bmcrf_email_reception_date__c::text,
        col_bmcrf_1_invoice_number__c,
        col_bmcrf_2_invoice_number__c,
        col_bmcrf_country_stations__c,
        col_bmcrf_vendor_name__c,
        col_name,
        col_bmcrf_cuit__c
    )
);

UPDATE gold.tbl_ros_invoice
SET search_vector = to_tsvector(
    'simple',
    concat_ws(
        ' ',
        col_bmcrf_reception_date_time__c::text,
        col_bmcrf_email_reception_date__c::text,
        col_bmcrf_1_invoice_number__c,
        col_bmcrf_2_invoice_number__c,
        col_bmcrf_country_stations__c,
        col_bmcrf_vendor_name__c,
        col_bmcrf_cuit_formula__c,
        col_bmcrf_status__c,col_name
    )
);

UPDATE gold.tbl_lfp_invoice
SET search_vector = to_tsvector(
    'simple',
    concat_ws(
        ' ',
        col_bmcrf_email_reception_date__c::text,
        col_bmcrf_status__c,
        col_name,
        col_bmcrf_reception_date_time__c::text,
        col_bmcrf_1_invoice_number__c,
        col_bmcrf_2_invoice_number__c,
        col_bmcrf_tax_id__c,
        col_bmcrf_vendor_name__c,
        col_bmcrf_country_business__c
    )
);
