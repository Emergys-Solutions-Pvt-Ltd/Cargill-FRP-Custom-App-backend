# FRP field mapping: open items

For Rohan / Santosh / Anurag (data) and Tanaya (frontend). Last updated Dec 18, 2026.

The first `FRP_Custom_APP_Screen_and_field_mapping.xlsx` (Nov 25) mapped **Freight Processing only**,
so Rosario GO (RSO) and LATAM (LFP) use a **provisional** mapping: each label on the Figma screens
matched to a `frp_ddl.sql` column. A field is provisional when no column is named after its label.
Those fields are marked `TODO(mapping)` in code, and Swagger shows a note on them.

The updated sheet of Dec 8 maps RSO and LFP too. The code hasn't been updated to it yet; that is the
next change. The RSO and LFP sections below still describe what the API does today, and
[Dec 8 sheet vs the API](#dec-8-sheet-vs-the-api) lists where the sheet differs.

Fixing a field means editing one line in `src/modules/<app>/<app>.fields.ts`. SQL, validation, Swagger
and types all follow. `npm test` fails if a column doesn't exist in `frp_ddl.sql` or its type doesn't
match.

## Needed from the data team

The rows marked **?** in [Dec 8 sheet vs the API](#dec-8-sheet-vs-the-api), where the sheet
contradicts itself or looks like a typo, and Change Owner (below).

**New column for the saved language** (standup decision, Dec 2026): run
[`db/init/04_user_preferences.sql`](../db/init/04_user_preferences.sql) on `gold.tbl_app_user` in the
shared environments. It adds `col_preferred_language varchar(2)`, NULL or `en`/`es`. The API reads it
at sign-in and writes it from `POST /auth/update-language`.

**New column for sign-out** (Blueinfy security report, Dec 2026, finding 03): run
[`db/init/05_revoked_tokens.sql`](../db/init/05_revoked_tokens.sql) on `gold.tbl_app_user` in the
shared environments. It adds `col_revoked_tokens jsonb`, empty by default. `POST /auth/logout` writes
to it, and every request checks it.

**Status values:** the API lists each app's statuses from the data, so new values appear without a
code change. Invoices with no status are offered as `None`. Please confirm that `None` in the
Dec 18 status list (`STATUS_FP.xlsx`) means an empty status rather than the text "None"; the API
handles both. Confirmed by Anurag on Dec 18: `Analysed` is a Rosario GO status, and the stored
values have no trailing spaces.

## Dec 8 sheet vs the API

Where the Dec 8 sheet differs from what the API returns today. The remap will follow the sheet; the
rows marked **?** need an answer first.

| App, tab    | Field                                    | API today                                      | Dec 8 sheet                                                                                                      |
| ----------- | ---------------------------------------- | ---------------------------------------------- | ---------------------------------------------------------------------------------------------------------------- |
| RSO landing | Reception Date                           | Not returned                                   | `col_bmcrf_reception_date_time__c`                                                                               |
| RSO landing | CUIT **?**                               | `col_bmcrf_cuit__c`                            | API name `BMCRF_CUIT__c`, but the column given is `col_bmcrf_cuit_formula__c` (the one in the RSO search vector) |
| RSO Details | Commercial                               | `col_bmcrf_is_commercial_approval_required__c` | `col_bmcrf_logistica__c`                                                                                         |
| RSO Details | Settlement Number                        | `col_bmcrf_settlement_number__c`               | Not in the sheet                                                                                                 |
| RSO CCPP    | CBS Observation / CBS OBS Question **?** | `cbs_observation` / `ccpp_cbs_observation`     | The "ROS CCPP" sheet has the reverse; the "Mapping Sheet by Nikita" agrees with the API                          |
| LFP landing | Reception Date                           | Not returned                                   | `col_bmcrf_reception_date_time__c`                                                                               |
| LFP Details | Tax Id **?**                             | `col_bmcrf_tax_id__c`                          | API name `BMCRF_Tax_ID__c`, but the column given is `BMCRF_CUIT_Formula__c`                                      |
| LFP Details | Application - Settlement                 | `col_bmcrf_settlement_date__c` (guess)         | `col_bmcrf_pre_settlement_number__c`                                                                             |
| LFP Details | High Priority, Total Price               | Returned                                       | Listed, marked "missing on page"                                                                                 |
| LFP CCPP    | Transportista                            | `col_bmcrf_transportista__c`                   | `col_bmcrf_vendor_name__c`                                                                                       |
| LFP CCPP    | CBS Observation / CBS Obs Questions      | `cbs_observation` / `ccpp_cbs_observation`     | The reverse (both sheets agree)                                                                                  |
| LFP CCPP    | Toneladas **?**                          | `col_bmcrf_tn_soe__c`                          | API name `BMCRF_TN_SOE__c`, column written as `col_bmcrf_km_soe__c` (typo?)                                      |

The sheet confirms these guesses: RSO Details CUIT (`col_bmcrf_cuit_formula__c`) and Total Price
(`col_bmcrf_ccpp_total__c`); LFP AB (`col_bmcrf_vendor_ab_number__c`); LFP CCPP TAX ID
(`col_bmcrf_cuit__c`), COUNTRY BUSINESS (`col_bmcrf_country_station__c`), DESTINO
(`col_bmcrf_destination__c`) and TARIFA DIFFERENCE (`col_bmcrf_price_difference__c`). It maps Change
Owner to `OwnerId`, which holds a Salesforce id, so the question below about showing a name is still
open. Freight Processing's sheets are unchanged.

## Rosario GO: `tbl_ros_invoice`, `tbl_ros_ccpp`

**Landing columns:** Invoice ID `col_name`, Email Reception Date, Status, 1° / 2° invoice, Country
Station `col_bmcrf_country_stations__c`, Vendor Name, CUIT `col_bmcrf_cuit__c`.

**Details tab.** Every label maps to a same-named column except these:

| Figma label                       | Column used                                    | Question                                                                                                                                                         |
| --------------------------------- | ---------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| CUIT                              | `col_bmcrf_cuit_formula__c`                    | FP's sheet uses the formula column on Details and `col_bmcrf_cuit__c` on the landing page. Same here?                                                            |
| Total Price                       | `col_bmcrf_ccpp_total__c`                      | Same as FP. Confirm.                                                                                                                                             |
| Change Owner                      | `col_ownerid`                                  | Figma shows a team name ("VIP Team"); the column holds a Salesforce id. Is there a name column, or a table to look it up in? FP and LATAM have the same gap.     |
| Commercial                        | `col_bmcrf_is_commercial_approval_required__c` | **Weakest guess.** Figma shows Yes/No; no column is named "commercial".                                                                                          |
| Invoice Subtotal with Tax (twice) | `col_bmcrf_invoice_subtotal_with_tax__c`, once | The label appears a second time after High Priority, on FP's screen too. FP's sheet maps it once, so the second is treated as a design duplicate. Is that right? |

**CCPP tab.** Figma has 30 columns. Each matches a `tbl_ros_ccpp` column by name (for example NO
DESTINATION → `col_bmcrf_no_destination__c`, NO CARRIER → `col_bmcrf_no_carrier__c`), except one:

| Figma header     | Column used                         | Question                                                                                                                                                                                   |
| ---------------- | ----------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| CBS OBS Question | `col_bmcrf_ccpp_cbs_observation__c` | FP's sheet maps this label to `col_bmcrf_cbs_question_answers__c`, but this table also has a "CBS QUESTION ANS" column, which matches that column by name. Which column feeds each header? |

DT DEPARTURE and DT RECEP are VARCHAR (for example "7/15/20"), so they're returned as stored text.

## LATAM: `tbl_lfp_invoice`, `tbl_lfp_ccpp`

**Landing columns:** Invoice ID, Email Reception Date, Status, 1° / 2° invoice, Country Business
`col_bmcrf_country_business__c`, Vendor Name, TAX ID `col_bmcrf_tax_id__c`.

**Details tab.** The main Details screen matches the API exactly. The full-screen variant also shows
"Invoice Subtotal with Tax" and a second High Priority and Total Price, copied from Rosario GO, so the
API leaves those out. Still open:

| Figma label              | Column used                              | Question                                                |
| ------------------------ | ---------------------------------------- | ------------------------------------------------------- |
| AB                       | `col_bmcrf_vendor_ab_number__c`          | Confirm.                                                |
| Application - Settlement | `col_bmcrf_settlement_date__c` (VARCHAR) | **Guess.** Figma's sample is empty. What is this field? |
| Change Owner             | `col_ownerid`                            | Same as Rosario GO.                                     |

**CCPP tab.** Figma has 28 columns, and they're LATAM's own, not FP's: trip, route and product
columns plus Admin, Commercial and CBS observations. (The previous version of this file assumed FP's
list. It was based on an older 24-column draft.) The headers that no column matches by name:

| Figma header      | Column used                         | Question                                                                                                            |
| ----------------- | ----------------------------------- | ------------------------------------------------------------------------------------------------------------------- |
| TAX ID            | `col_bmcrf_cuit__c`                 | `tbl_lfp_ccpp` has no tax ID column. Is CUIT the right one?                                                         |
| COUNTRY BUSINESS  | `col_bmcrf_country_station__c`      | No country business column. Confirm.                                                                                |
| DESTINO           | `col_bmcrf_destination__c`          | The table also has `col_bmcrf_no_destination__c`. Which one?                                                        |
| TARIFA DIFFERENCE | `col_bmcrf_price_difference__c`     | Rosario's Figma calls this column PRICE DIFFERENCE. FP's sheet maps its equivalent to the Tarifa FC column instead. |
| CBS OBS Question  | `col_bmcrf_ccpp_cbs_observation__c` | Same question as Rosario GO.                                                                                        |

## Freight Processing: issues in the existing sheet

| Item                                                                                           | What the code does                                                                                                                                                  |
| ---------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Landing "Reception Date" gives the API name instead of a column                                | Uses `col_bmcrf_reception_date_time__c`                                                                                                                             |
| CUIT: `BMCRF_CUIT__c` on the landing page, `BMCRF_CUIT_Formula__c` on Details                  | Follows the sheet (different columns)                                                                                                                               |
| CCPP "Tarifa Unitaria Difference" and "Tarifa Unitaria FC" both map to `BMCRF_UnitPrice_FC__c` | Follows the sheet, so both show the same value. Rosario's Figma suggests `col_bmcrf_price_difference__c`, which LATAM now uses. Confirm and FP changes in one line. |
| Details shows "Invoice Subtotal with Tax" twice, with different sample values                  | Maps it once, as the sheet does                                                                                                                                     |
| Status is a Figma landing column but not in the sheet                                          | Added as `status` (`col_bmcrf_status__c`)                                                                                                                           |
| Country Station is on the Figma Details tab but not in the sheet                               | Added as `countryStation`                                                                                                                                           |

The FP CCPP table in Figma has the same 24 columns as the sheet.

## Admin: settled by Figma

- **List:** User Role, User Name, User Email, Mobile Number, Actions, with checkboxes for multi-select
  delete, search, and 8 rows per page. `get-users` now defaults to `pageSize: 8`.
- **Add / Edit forms:** User Role, User Name (required), Email (required), Mobile Number (optional).
  `add-user` no longer requires `phoneNo`. Spaces and hyphens are accepted, so "+91 8986578909" works;
  the number is stored without them.
- **Edit form** shows Role and Email, and both can be changed (Dec 4, matching GOST's edit-user):
  `edit-user` takes `roleCode` and `email`. Guardrails: an admin can't change their own role or
  email (422; sending their current values is fine), demoting or deleting the last admin is refused
  (409), and a caller demoted or deleted while the request ran gets 403. A new role or email applies
  from the user's next request on every instance, because `authorize` no longer caches the role.
  The email must be the user's Entra ID sign-in email, or they can't sign in.

## For the frontend: types and search changed on Dec 10

The data team changed 29 columns to `TEXT` (`alter.sql`, Dec 9), and global search now uses their
search vector.

- **Number → string:** Freight Processing `firstInvoiceNumber` (landing and Details), `code`, `bp`
  and `valor`, and LATAM `firstInvoiceNumber` (landing and Details). FP's Details `cuit` was already a
  string.
- **Sorting** by `firstInvoiceNumber` on FP and LATAM is now text order.
- **`globalSearch`** matches the start of words in the invoice's `search_vector`. The data team builds
  it from the landing columns, Invoice ID included. Every word must match: `jubecar`,
  `IN-0000407181` and `2026-07` all work. A substring in the middle of a word doesn't: `0318` doesn't
  find CUIT 290318024. Text with no letters or digits doesn't filter.

## For the frontend: response keys changed on Nov 27

The CCPP rows of Rosario GO and LATAM now follow the Figma headers, in Figma order. Swagger schemas
`RsoCcppRow` and `LfpCcppRow` list every key.

- **Rosario GO:** `cuit, ccpp, countryStation, tpDoc, nroDoc, dtDeparture, dtRecep, origin, destination,
product, carrier, truckLicensePlate, trailerLicensePlate, kmSoe, tnSoe, unitPriceSoe, kmFc, tnFc,
unitPriceFc, observation, cbsObservation, cbsObsQuestion, transfer, subtotalLine, kmDifference,
tnDifference, priceDifference, cbsQuestionAnswers, adminObservation, commercialObservation`
- **LATAM:** `taxId, docLegal, idViaje, fechaViaje, countryBusiness, addressBook, transportista, origen,
producto, destino, status, codProducto, km, toneladas, tarifa, kmFc, toneladasFc, tarifaFc,
kmDifference, toneladasDifference, tarifaDifference, cbsObservation, cbsObsQuestion, subtotal,
adminObservation, commercialObservation, cbsQuestionAnswers, observation`

Both also carry `id`. `fechaViaje` is `YYYY-MM-DD`.

## Other open items

- **Email view.** The estimate has one per app, but Figma shows no email panel. The endpoint returns
  from, subject, body and received date from the email columns (plus To/Cc on LATAM). The body is
  returned as stored and may be HTML, so the frontend must sanitize it.
- **Filters.** Figma designs only a Status filter. The API also offers Stage, Country Station
  (Country Business on LATAM) and date ranges, and the frontend can use any subset.
- **Indexes** (`db/init/03_indexes.sql`) and a `statement_timeout` for the API's database role are needed
  in the shared environments. The data team / DevOps own those.
- **Search vectors.** The landing endpoints need `search_vector` on all three invoice tables. The
  data team fills it once with an UPDATE, which is enough because the data is read-only. A reload of
  an invoice table must run that UPDATE again. It is in place on the Emergys environment (Supabase);
  please confirm for Cargill's.
- **Download count.** `tbl_attachment` is reloaded by the migration, which could reset
  `col_download_count`. The API derives counts from `tbl_attachment_view_logs` instead. Confirm those
  log rows survive a reload.
