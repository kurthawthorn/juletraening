# Mors-Thy · Juletræning 2026 · Rasmus Henriksen

Statisk side (GitHub Pages) med juleprogrammerne 19. december – 3. januar.

**Programmerne** hentes fra Rasmus' fire Google Sheets og vises direkte på siden. Retter han i regnearkene, kør:

    pip install openpyxl
    python tools/importer.py

og commit `assets/programs.js`.

**Øvrigt indhold rettes ét sted:** `assets/config.js` — links til programmerne pr. position, kontaktlink, datoer og fridage.

Funktioner: valg af position (huskes), hele programmet pr. position med video, sæt/reps/tempo/pause, afkrydsning af sæt, kg-log med »sidst«, automatisk pauseur, pulszoner ud fra makspuls, kalender, flytbare fridage, de seks programmer, RIR- og tempoforklaring, pause- og intervaltimer.
Alt gemmes kun lokalt i spillerens browser.

Test en anden dato: `?dato=2026-12-27`.
