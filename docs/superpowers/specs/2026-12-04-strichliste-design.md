# Strichliste – Spezifikation (PWA, V1)

Stand: 2026-12-04. Grundlage: Gespräch mit dem Nutzer + Mockup
https://claude.ai/artifact/6y2CuPt8LnhsvjjdvTLh8D (4 Screens: Heute, Anderes Getränk, Jahr, Verlauf).

## Zweck
Getränke (Alkohol) in einer Sekunde erfassen und übers Jahr auswerten.
Nutzer: der Auftraggeber und ein paar Freunde. Jede Person hat ihre eigenen Daten auf ihrem Handy.

## Entscheidungen
- Name: **Strichliste**.
- Umsetzung als installierbare Web-App (PWA) unter einer öffentlichen HTTPS-Adresse. Mehrere Personen öffnen denselben Link, egal ob **Android (Chrome)** oder **iPhone (Safari)**. Eine native App kommt evtl. später.
- iPhone: Installation über Teilen → „Zum Home-Bildschirm“. Die App muss dort genauso funktionieren (Notch/Home-Leiste beachten, Backup-Export auch auf iOS).
- Keine Limits, keine Ziele, keine Gesundheitsbewertung. Die App zählt nur.
- Hauptanzeige = Anzahl Getränke; Liter und Gramm Alkohol klein daneben.
- Kein Konto, kein Server, keine geteilten Daten zwischen Freunden.
- Oberfläche auf Deutsch.
- Look wie im Mockup: Hintergrund #F3F3EF, Flächen #FFFFFF, Text #17181A, Nebentext #5C5F66,
  Linien #E3E3DC, Akzent #F2B01E (nur als Fläche mit dunklem Text), Akzent-Text #8A5A00.
  Heatmap-Stufen: #E6E6DF, #F9DC8C, #F2B01E, #C47A00, #6B3F00.
  Schriften: Space Grotesk (Überschriften/Zahlen), Inter (Text).

## Getränke (Vorgaben)
| id | Name | ml | Vol-% |
|---|---|---|---|
| bier05 | Bier | 500 | 5 |
| bier03 | Bier klein | 300 | 5 |
| radler | Radler | 500 | 2.5 |
| wein | Wein | 200 | 12 |
| sekt | Sekt | 100 | 11 |
| schnaps | Schnaps | 20 | 40 |
| longdrink | Longdrink | 300 | 8 |
| alkoholfrei | Alkoholfrei | 500 | 0 |

- Standard-Knopf: Bier 0,5 l, zweiter Knopf: Bier 0,3 l.
- Eigene Getränke anlegen, bearbeiten, ausblenden.
- Gramm Alkohol = ml × Vol-% / 100 × 0,789.
- Jeder Eintrag speichert Name, ml und Vol-% als Kopie: Spätere Änderungen an einer Vorgabe ändern alte Einträge nicht.

## Funktionen
1. **Heute:** Großer Knopf „+ Bier 0,5 l“, Knopf „+ Bier 0,3 l“, „Anderes…“. Zähler, Liter und Gramm für den laufenden Trinktag, Liste der heutigen Einträge, Snackbar „… eingetragen · Rückgängig“.
2. **Anderes Getränk:** Auswahl aus allen sichtbaren Getränken. Zeit: Jetzt / Gestern Abend (Vortag 21:00) / frei wählbar. „Eigenes Getränk anlegen“.
3. **Verlauf:** Wochenleiste (Mo–So) mit Anzahl pro Tag, Einträge nach Trinktag gruppiert, Tage ohne Getränk als „alkoholfreier Tag“. Eintrag antippen → bearbeiten/löschen. Knopf „Nachtragen“.
4. **Jahr:** Jahr wechseln. Gesamtzahl + Veränderung zum Vorjahr in %, Liter, Gramm Alkohol (kg), Tage mit/ohne Getränk, längste Pause, stärkster Wochentag, Ø pro Woche, Kalender-Heatmap (12 Zeilen × Tage), Balken pro Monat, Balken pro Wochentag, Aufteilung nach Getränk.
5. **Getränke & Einstellungen:** Getränke verwalten; Trinktag-Grenze (Standard 05:00); Backup exportieren/importieren (JSON), CSV-Export.

## Regeln
- **Trinktag:** Ein Eintrag gehört zu dem Kalendertag, der um die Trinktag-Grenze (Standard 05:00 Ortszeit) beginnt. 01:30 am 1. Jan zählt also zum 31. Dez des Vorjahres.
- **Tage ohne:** Im laufenden Jahr zählen nur Tage bis einschließlich heute, in vergangenen Jahren alle Tage.
- **Heatmap-Stufen:** 0 Getränke → 0, 1 → 1, 2 → 2, 3–4 → 3, ab 5 → 4.
- Die Daten bleiben nur auf dem Gerät (Browser-Speicher). Deshalb gibt es Backup-Export/-Import, und die App bittet um dauerhaften Speicher.
- Funktioniert offline, sobald einmal geladen.
