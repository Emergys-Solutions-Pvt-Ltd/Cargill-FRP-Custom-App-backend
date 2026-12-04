# FRP field mapping: open items

For Rohan / Santosh (data) and Tanaya (frontend). Last updated Nov 27, 2026.

`FRP_Custom_APP_Screen_and_field_mapping.xlsx` maps **Freight Processing only**. Rosario GO (RSO) and
LATAM (LFP) use a **provisional** mapping: each label on the Figma screens matched to a `frp_ddl.sql`
column. As of Nov 27 every Figma screen has been read, so all the labels below come from the design.
A field is still provisional when no column is named after its label. Those fields are marked
`TODO(mapping)` in code, and Swagger shows a note on them.

Fixing a field means editing one line in `src/modules/<app>/<app>.fields.ts`. SQL, validation, Swagger
and types all follow. `npm test` fails if a column doesn't exist in `frp_ddl.sql` or its type doesn't
match.

## Needed from the data team

Answers to the questions in the tables below. Mapping sheets for RSO and LATAM would still be welcome,
but these questions are the only blockers.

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
- **Download count.** `tbl_attachment` is reloaded by the migration, which could reset
  `col_download_count`. The API derives counts from `tbl_attachment_view_logs` instead. Confirm those
  log rows survive a reload.
