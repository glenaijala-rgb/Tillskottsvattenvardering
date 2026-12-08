# Flyttbart analysformat 1

Filändelse: `.tsvanalys`. UTF-8 JSON, högst 30 MB. Programversion och filformatversion är separata. Inga absoluta sökvägar behövs för att återställa en analys.

## Kuvert

| Fält | Innehåll |
|---|---|
| format | `tillskottsvatten-analysis` |
| format_version | `1` |
| application_version | Exporterande programversion |
| exported_at | UTC, ISO 8601 |
| payload | Hela projektets data enligt nedan |
| sha256 | SHA-256 av payload, serialiserad med backend/storage.dumps |

Kontrollsumman upptäcker förändringar/skador, men är ingen digital signatur. Filen ska överföras oförändrad. Klienten skickar den ursprungliga JSON-texten vid import; att läsa och skriva om tal med JavaScript kan ändra exempelvis `2.0` till `2` och då ogiltigförklara kontrollsumman.

## Payload

| Fält | Innehåll och relation |
|---|---|
| project | ID, namn, område, uppdateringstid, arkivering och aktuell revision |
| revisions | Samtliga revisioner med project_id, revision, created, schema_version och payload med kompletta projektindata |
| runs | Samtliga körningar med ID, project_id, revision, tid, status, motorversion, resultat och felinformation |
| sensitivities | ID, base_run_id, tid samt payload med config, exakta transformerade indata, resultat och parameterjämförelse |
| sensitivity_states | base_run_id och senaste reglagevärden, valt test samt aktörsandelar |
| origin | Ursprunglig identitet och tidigare importers ID-kopplingar |

Indata innehåller projektbeskrivning, källor/kommentarer, analysår, ränta, koldioxidläge, slumpfrö, simuleringar, byggnadsandel, nuläge, alla åtgärder och avgränsningar. Varje parameter har low/mode/high, källa, kommentar och eventuell härledning. `helpers` innehåller använda stödens indata och resultat. Resultat innehåller årsserier, percentiler, sannolikhet och indatahash. Alla lagrade värden följer med; enskilda Monte Carlo-dragningar lagras inte av beräkningsmotorn.

## Import och framtida databas

Validera kuvert, kontrollsumma, former, ID-relationer, resultatets indatahash och känslighetstestets koppling till grundens indata före skrivning. Ofullständiga projektutkast är tillåtna. Hela importen skrivs i en transaktion. Fel lämnar databasen oförändrad.

Projekt, körningar och känslighetstester får nya lokala ID:n för att undvika kollisioner. Åtgärdernas ID:n i oförändrade snapshots bevaras, liksom alla historiska indata och resultat. Ursprung och ID-mappningar bevaras. Importerat projekt visas som aktivt; källans arkivstatus finns i importunderlaget. Körningar som var pågående markeras som avbrutna, inte färdiga. Valda känslighetstest-ID:n kopplas om.

`backend/project_files.py` ansvarar för dokumentformat och validering. `backend/storage.py` ansvarar för lokal lagring. Beräkningen i `backend/engine.py` och `backend/sensitivity.py` är oberoende av databasens plats. En framtida databasadapter kan använda samma snapshots och relationer. Okända framtida filformat avvisas tydligt; schema 1 är den första analysfilversionen och har ännu inga äldre filformat att migrera.

Databasschema 2 lägger till sensitivity_runs, sensitivity_states och file_metadata. Uppgradering från schema 1 tar en SQLite-backup före migrering och bevarar äldre körningar.
