Tillskottsvattenvärdering 0.3.2 för Windows

1. Högerklicka på ZIP-filen och välj Extrahera alla.
2. Öppna den uppackade mappen.
3. Dubbelklicka på Tillskottsvattenvardering.exe.
4. Låt det lilla kontrollfönstret vara öppet medan du arbetar i webbläsaren.

Ingen separat installation av Python eller Node behövs. Behåll hela mappen,
inklusive _internal. Programmet körs på denna dator, normalt på
http://127.0.0.1:8774. Om porten redan används av en annan kopia: avsluta
den kopian med dess kontrollfönster först.

Börja med Nytt projekt eller Öppna analys från fil. Under Mina projekt finns
även ett syntetiskt typfall för provning. Typfallet är inga verkliga projektdata.

SPARA DITT ARBETE

- Spara projekt sparar lokalt i data/projects.sqlite3 intill exe-filen.
- Spara analys som fil skapar en flyttbar .tsvanalys-fil med hela analysen,
  utkast, tidigare beräkningar och sparade känslighetstester.
- Öppna analys från fil återställer analysen som ett eget projekt.
- PDF och Excel är rapporter. Använd .tsvanalys för att fortsätta redigera.
- Spara regelbundet och före stängning. Välj Avsluta i kontrollfönstret.

Flyttar du programmet: flytta hela mappen, inklusive data och backups.
Radera inte data-mappen. En ZIP för distribution innehåller inga användarprojekt.
Den uppackade mappen behöver vara skrivbar, exempelvis i Dokument eller på D:.

NYTT I 0.3.2

Menyn och Nästa följer samma ordning. Stödfält blir bara röda när deras egna
obligatoriska uppgifter saknas. Översvämningsstödet kräver två kompletta rader.
Mest troligt årsantal och minskad tillskottsvattenvolym visas med en decimal.
Vattnets fördelning anges under Effekter, direkt efter minskningen.
Ansvarig person kan anges vid projektnamnet och kommer med i PDF-rapporten.
Vid projektbyte kan du välja Fortsätt utan att spara. Ett orört nytt projekt
kan lämnas direkt utan sparfråga.

Microsoft Excel-jämförelsen och ARV-metodens slutliga granskning återstår sedan
tidigare versioner. De automatiska programtesterna ersätter inte dessa kontroller.
