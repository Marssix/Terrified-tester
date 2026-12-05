# ai-seller Specification

## Purpose
`/testi keskustele` käy koko kaupan tekoälymyyjänä: botti lukee pääbotin peliketjusta tuotteen, ostajan ja repliikit, keksii Claudella vastauksen ja puhuu sen äänikanavalla, kunnes peli päättyy.

## Requirements
### Requirement: Pelin tiedot tilaviestistä
Botin MUST lukea pääbotin tilaviestin upotuksesta tuotteen kuvauksen, ostajan esittelyn ja heikkousvihjeen. Viestit, joissa ei ole kenttää "Myytävä tuote", eivät muuta pelin tietoja.

#### Scenario: Tilaviesti
- **WHEN** upotuksen kuvaus on "Eläkeläinen Kuopiosta." ja "*Vihje: Rakastaa lapsenlapsiaan*"
- **THEN** ostajan esittely on "Eläkeläinen Kuopiosta." ja vihje "Rakastaa lapsenlapsiaan"

### Requirement: Peliketjun viestien tulkinta
Botin MUST tulkita pääbotin viestit näin: `emoji **Ostaja:** teksti` on ostajan repliikki (vain pelin ostajalta), `💰`-viesti on tarjous, `⌛`-viesti on viimeinen tarjous, ja "Ketju arkistoidaan" päättää keskustelun. Summa luetaan muodosta "1 234,5 €". Ihmisten viestit lisätään keskusteluun toisen myyjän repliikkeinä, ja muiden bottien viestit ohitetaan.

#### Scenario: Viimeinen tarjous
- **WHEN** pääbotti lähettää "⌛ *Kärsivällisyys loppui. Viimeinen tarjous on 30 €: hyväksy tai hylkää.*"
- **THEN** voimassa oleva tarjous on 30 € ja se on viimeinen

#### Scenario: Ihminen kirjoittaa ketjuun
- **WHEN** ihminen kirjoittaa testipelin ketjuun
- **THEN** viesti lisätään keskusteluun toisen myyjän repliikkinä

### Requirement: Myyjän siirto
Jokaisen ostajan repliikin jälkeen myyjän MUST valita yksi siirto: puhu, hyväksy tai hylkää. Claudelle lähetetään peli, koko keskustelu ja tarjouksen tila. Peli ei hyväksy virheellisiä siirtoja, joten ne korjataan: tyhjä puhe saa oletuslauseen, hyväksyntä ilman tarjousta ja hylkäys ilman viimeistä tarjousta muuttuvat puheeksi.

#### Scenario: Hylkäys liian aikaisin
- **WHEN** Claude haluaa hylätä, mutta tarjous ei ole viimeinen
- **THEN** myyjä puhuu hylkäämisen sijaan

### Requirement: Puhe ja päätökset
Puhuessaan myyjän MUST odottaa, että ostaja on puhunut loppuun (pääbotti ohittaa päälle puhumisen), ja soittaa vastaus paikallisen puhepalvelun puhesynteesillä. Päätös lähetetään ketjuun viestinä `!kauppa hyväksy` tai `!kauppa hylkää`.

#### Scenario: Hyväksy tarjous
- **WHEN** myyjä päättää hyväksyä voimassa olevan tarjouksen
- **THEN** ketjuun lähetetään `!kauppa hyväksy`

### Requirement: Turvaraja
Keskustelun MUST päättyä viimeistään 30 myyjän vuoron jälkeen, jotta virhe ei kuluta API-krediittejä loputtomiin. Kun peli päättyy, botti odottaa viimeisen repliikin soivan ja poistuu äänikanavalta.

#### Scenario: Liikaa vuoroja
- **WHEN** myyjä on puhunut 30 kertaa eikä peli ole päättynyt
- **THEN** keskustelu päättyy ja botti kertoo turvarajan täyttyneen

### Requirement: Ei puhetta lokeihin
Lokeihin MUST NOT kirjoittaa ostajan, myyjän tai ihmisten repliikkejä, vain siirron tyyppi, vuoron numero ja kesto.

#### Scenario: Myyjä puhui
- **WHEN** myyjä puhuu vuorollaan
- **THEN** lokiin kirjataan kesto ja vuoron numero ilman puhuttua tekstiä
