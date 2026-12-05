# test-game Specification

## Purpose
`/testi`-komennot käynnistävät She Sells Seashellsin äänipelin testibotin nimissä ja soittavat äänitiedoston myyntipuheena, jotta pääbotin äänipeliä voi testata ilman ihmispelaajaa.

## Requirements
### Requirement: Komennot
Botin MUST tarjota komennon `/testi` alikomennoilla `soita [ostaja] [tiedosto]`, `keskustele [ostaja]`, `puhu [tiedosto]` ja `lopeta`. Ostajavaihtoehdot ovat pirkko, jarmo, niko, veeti ja raimo. Komennot rekisteröidään kaikille palvelimille, tai vain palvelimelle `DISCORD_GUILD_ID`, jos se on asetettu.

#### Scenario: Globaali rekisteröinti
- **WHEN** `DISCORD_GUILD_ID` on tyhjä ja ajetaan `npm run deploy-commands`
- **THEN** `/testi` rekisteröidään kaikille palvelimille

### Requirement: Testin aloitus
Testin aloituksen MUST vaatia, että käyttäjä on äänikanavalla, komentoa käytetään tavallisella tekstikanavalla eikä palvelimella ole jo testiä käynnissä. Sitten botti liittyy käyttäjän äänikanavalle ja lähettää kanavalle `!kauppa soita [ostaja]`. Jos pääbotti ei vastaa 20 sekunnissa tai vastaus ei ala `🛒`, testi epäonnistuu ja botti poistuu kanavalta.

#### Scenario: Ei äänikanavalla
- **WHEN** käyttäjä käyttää `/testi soita` olematta äänikanavalla
- **THEN** botti pyytää vain käyttäjälle liittymään ensin äänikanavalle

#### Scenario: Pääbotti ei vastaa
- **WHEN** pääbotti ei vastaa aloitusviestiin 20 sekunnissa
- **THEN** botti kertoo, että pääbotti ei vastannut, ja muistuttaa asetuksesta `TESTER_BOT_IDS`

### Requirement: Äänitiedoston soitto
`/testi soita` MUST odottaa ostajan avausrepliikin (enintään 45 s) ja soittaa sitten liitetyn äänitiedoston tai oletustiedoston `audio/oletus.ogg`. `/testi puhu` soittaa uuden tiedoston käynnissä olevassa pelissä. Liite saa olla enintään 25 Mt ja ääni- tai videotiedosto.

#### Scenario: Liian suuri liite
- **WHEN** liite on 30 Mt
- **THEN** botti kertoo, että tiedosto on liian suuri (enintään 25 Mt)

### Requirement: Ääntä ei tallenneta
Botin MUST NOT nauhoittaa, purkaa tai tallentaa kenenkään ääntä. Ostajan puheen odottamiseen käytetään vain Discordin "puhuu"-signaalia. Liitetyt ja syntetisoidut äänitiedostot ladataan väliaikaiseen kansioon ja poistetaan heti soiton jälkeen.

#### Scenario: Soiton jälkeen
- **WHEN** liitetty tiedosto on soitettu
- **THEN** väliaikainen kansio on poistettu

### Requirement: Lopetus
`/testi lopeta` MUST lopettaa käynnissä olevat tekoälykeskustelut, lähettää pääbotille `!kauppa lopeta` ja poistua äänikanavalta.

#### Scenario: Lopeta testi
- **WHEN** testi on käynnissä ja käyttäjä käyttää `/testi lopeta`
- **THEN** pääbotin peli päättyy luovutukseen ja testibotti poistuu äänikanavalta
