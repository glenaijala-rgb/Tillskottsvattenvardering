# Versionshistorik

## 0.31 – 2026-12-08

- Eget steg 6 för känslighetsanalys. Sju reglage med synliga ursprungsvärden, faktiska enheter och skillnader. Samma beräkningsmotor och slumpfrö som grundkörningen.
- Jämförelse av total kostnad, total nytta och nettonuvärde (nuvärden, P50) samt sannolikhet för positivt nettonuvärde. Separat PDF och utskrift.
- Sannolikhet för positivt nettonuvärde lyfts fram i resultatkort, jämförelse och rapport.
- Komplett export/import av `.tsvanalys`: revisioner, utkast, underlag, körningar, känslighetstester och aktörsfördelning. Kontrollsumma, formatkontroll och import som egen kopia.
- Skydd vid projektbyte och stängning, lokal återställningskopia av utkast samt uttrycklig status för sparad fil.
- Nya nyttobenämningar, korta beskrivningar, diagram och belopp. Två aktörer: VA-huvudman och Övriga samhället. Fysiska skador har redigerbar 50/50-fördelning. Aktörsdiagram använder additiva medelvärden.
- Fristående Windows-program med kontrollfönster och beständig lokal lagring. Ingen separat Python- eller Node-installation krävs för paketet.
- Beräkningsmotor 1.3.0, databas 2 med automatisk backup före migrering, analysfilformat 1. Gamla körningar bevaras.

Se [versionsanteckningar och verifiering](docs/VERSION_0.31.md).

## 0.3.1 – 2026-12-08

- Listan **Nyttornas fördelning** sorteras fallande efter belopp (P50), med den största nyttan högst upp, även när flera åtgärder jämförs.

## 0.3 – 2026-12-08

- Genomförd ändringslista för Projekt, Nuläge, Åtgärder, Granska och Resultat. Menyer visar var uppgifter saknas; obligatoriska tomma fält får en ljusröd markering.
- Nya projekt: nästa år som startår, slutår 100 år senare och diskonteringsränta 3,5 %. Val mellan årsspecifik ASEK 8.1-värdering och manuell koldioxidvärdering.
- Reningsverksstödets startvärden och gammaosäkerhet följer med till huvudberäkningen. Fyra fria regnrader i översvämningsstödet, varav minst två måste fyllas i.
- Hopfällbara kostnadsposter, tydligare information och dragreglage för de tre effektminskningarna. Övrigt ligger sist och valbara poster är normalt inte aktuella.
- PDF-rapport med omslag, diagram, osäkerhet, antaganden och källor. Excel-export av alla lagrade data för vald resultatkörning.
- Beräkningsmotor 1.2.0. Databasschema 1 är oförändrat. Äldre resultatkörningar bevaras.

Se [fullständig ändringslista och verifiering](docs/VERSION_0.3.md).

## 0.2 – 2026-09-18

Guidad arbetsgång Projekt → Nuläge → Åtgärder → Granska → Resultat. Se [versionsanteckningar](docs/VERSION_0.2.md).

## 0.1

Första lokala versionen med projektlagring och samhällsekonomiska beräkningar.
