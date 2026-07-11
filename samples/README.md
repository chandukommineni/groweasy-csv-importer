# Sample CSVs

Test fixtures for the AI importer. Each file uses **different column names and layouts** — none match the GrowEasy CRM schema directly. Upload any of them at the hosted app to see the AI mapping in action.

## `demo.csv` — quick demo (start here)

One small file that shows off every extraction behavior at once:

| Row | What it demonstrates |
|-----|---------------------|
| Anita Desai | "Hot lead - wants site visit" → `GOOD_LEAD_FOLLOW_UP`; "Eden Park FB Campaign" → `data_source: eden_park`; `DD/MM/YYYY` date normalized |
| Rohan Mehta | **Two phones + two emails** → first wins, rest appended to `crm_note` as `Alt phone:` / `Alt email:`; embedded newline in comments escaped |
| Kavya Reddy | No email (phone only, still imported); "switched off" → `DID_NOT_CONNECT` |
| Imran Khan | "BOOKED!" → `SALE_DONE`; lowercase "eden park" still maps to the enum |
| Website Test | **No email and no phone → skipped** with reason shown in the UI |
| Lakshmi Narayan | "not interested - budget issue" → `BAD_LEAD`; "Varah Swamy Enclave" → `varah_swamy`; budget → `description`/`crm_note` |

## Other fixtures

| File | Shape it simulates | Key challenges |
|------|--------------------|----------------|
| `facebook-leads.csv` | Facebook Lead Ads export | `created_time` ISO timestamps, `full_name`/`email_address` headers, campaign name → `data_source`, `+91XXXXXXXXXX` phone splitting |
| `google-ads.csv` | Google Ads / agency sheet | Split First/Last name columns, `DD/MM/YYYY HH:mm` dates, combined `"City, State"` column, free-text statuses, one contact-less row (skipped) |
| `messy.csv` | Hand-maintained sales sheet | Multiple phones/emails in single cells, three different date formats, embedded newlines, ALL-CAPS names, fuzzy project names ("varah swamy temple project"), junk test row (skipped) |
| `crm-standard.csv` | GrowEasy's own CRM export | Round-trip sanity check — already in target format, should import 4/4 unchanged |
