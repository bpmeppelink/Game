# PLAN — Resident Left 1 (first person horror survival)

> Sinds 27 december 2026 is dit een los spel dat eindigt met "Einde". Het vroegere level 2 is een eigen spel: Family Life: Happy Home, in de repository bpmeppelink/family-life. De Pages-workflow hier bouwt dat spel mee en zet het op /Game/family-life/.

Een mobiele webgame voor vrienden en familie. Draait in de browser van een Android-telefoon (landscape), zonder server, accounts of betaalde onderdelen. Online via GitHub Pages.

## Keuze van de engine: Three.js

- **Gratis en open source (MIT)**, draait in elke moderne mobiele browser via WebGL.
- **Licht en snel**: je laadt alleen wat je gebruikt. Dat is belangrijk op een middenklasse telefoon.
- **Alles wat we nodig hebben zit erin**: realistische (PBR) materialen, mist, schaduwen van een spotlight (het zaklampje), ruimtelijk geluid (PositionalAudio) en nabewerking (filmkorrel, vignet).
- **Geen editor of build-server nodig**: gewone JavaScript-bestanden, dus makkelijk uit te breiden naar level 2.
- Alternatieven: Babylon.js is ook goed maar zwaarder; PlayCanvas en Unity/Godot-webexports zijn groter om te laden en minder flexibel voor een klein project.

Bouwtool: **Vite** (snel, levert één kleine bundel). GitHub Actions bouwt bij elke push en zet het resultaat op GitHub Pages.

## Mappenstructuur (met level 2 in gedachten)

```
game/
  index.html            startscherm en HUD
  src/
    main.js             start de game, kiest het level
    engine/             gedeeld door alle levels
      renderer.js       WebGL, kwaliteitsinstellingen, nabewerking (korrel, vignet)
      input.js          joystick links, vegen rechts, tikken op objecten
      player.js         first person camera, lopen, botsingen, voetstappen
      audio.js          ruimtelijk geluid, synthetische geluiden
      textures.js       laden van Poly Haven-materialen
      ui.js             tekst op het scherm, trillen
      settings.js       opties van de speler, bewaard op het toestel
    menu/
      menu.js           startmenu: titel, Nieuw spel, Opties
      backdrop.js       decor van het menu (kinderwagen, kraai, natte sneeuw)
    levels/
      level1/           de flat (horror)
  public/textures/      CC0-texturen van Poly Haven
```

De engine weet niets van horror. Een level levert alleen een scène, botsvormen, interactieve objecten en een script. Zo kan level 2 dezelfde besturing, geluid en camera gebruiken.

## Uitgangspunten

- Referentiefoto's en plattegrond zijn alleen voorbeeld. Ze worden niet in de game of in de repo gebruikt.
- Geen echte adressen, straatnamen of huisnummers.
- Texturen: Poly Haven (CC0). Geluid: zelf gesynthetiseerd in de browser (Web Audio) of CC0-opnames die Bas aanlevert.
- Snelheid boven detail: lage resolutie-schaal, één schaduw (het zaklampje), simpele vormen met goede texturen, mist verbergt de verte.
- Alle tekst in het Nederlands en groot genoeg voor een telefoon.

## Fases

### Fase 1 — Straat en gevel (nu)
- Startscherm "Tik om te beginnen" (nodig voor geluid, schermvullend en trillen)
- Nachtelijke straat met klinkers, stoep, lantaarnpaal en fietsen tegen de gevel
- Portiekflat uit de jaren 30: rode baksteen, donkere plint, drie woonlagen, erkers, portiek met trap in het midden, donker pannendak met dakramen
- Alle ramen donker, behalve de erker op de eerste verdieping links: zwak, warm, onregelmatig flikkerend licht met zoemgeluid
- Zaklampje: smalle gelige bundel met schaduwen
- Geluid: wind, kraaien, voetstappen, zoemende lamp
- Mist, filmkorrel, vignet
- Besturing: joystick links, vegen rechts
- Lopen naar de trap: speler stopt automatisch en de tekst "Loop de trap op" verschijnt
- Online via GitHub Pages

### Fase 2 — Trap en voordeur
- Trap op naar de portiek op de eerste verdieping
- Voordeur op een kier, tikken om te openen, luid piepen en kraken (met trilling)
- Blik naar binnen: donker, ergens verderop flikkert licht

### Fase 3 — Het appartement
- Indeling volgens de plattegrond: entree met toilet en kast, woonkamer en eetkamer met suitedeuren, schouw en inbouwkasten, balkon, keuken met gasfornuis, twee slaapkamers, badkamer via de kleine slaapkamer
- Flikkerende lamp bij het voorraam in de woonkamer
- Verlaten en rommelig: omgevallen stoelen, stof, lakens over meubels
- Deuren openen, vrij rondlopen
- Batterij van het zaklampje loopt langzaam leeg en gaat flikkeren als die bijna op is

### Fase 4 — Schrikmomenten (bespreken)
- Deur die dichtslaat, voetstappen boven, schaduw in een deuropening (met trillen)

### Fase 5 — Einde van level 1: het babymandje
- Vanaf binnenkomst hoor je zacht een baby huilen, steeds luider naarmate je dichterbij komt (ruimtelijk geluid)
- In de woonkamer staat een babymandje, daar komt het gehuil uit
- Bij de mand verschijnt "Schuif het dekentje opzij"; vegen/tikken schuift het dekentje weg
- Onthulling: een zombiebaby onder een jutelap, die zijn hoofd naar je toe draait en duivels lacht (sterke trilling); je hand ligt op de rand
- Het beeld knippert als oogleden die dichtvallen, tot alles zwart is: je valt flauw
- Daarna "Einde"; tikken begint het spel opnieuw
- Let op: de repo en de site zijn openbaar, dus de afbeelding is voor iedereen te zien

## Testen
Na elke fase: commit, automatische deploy, en uitleg in gewone taal hoe je het op je telefoon test.
