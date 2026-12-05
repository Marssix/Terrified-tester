# Terrified Tester

Discord-testibotti [She Sells Seashells](https://github.com/Marssix/She-sells-seashells) -pelille. Botti soittaa äänitiedoston myyntipuheena (`/testi soita`) tai käy koko kaupan tekoälymyyjänä (`/testi keskustele`). Kommunikoi ylläpitäjän kanssa suomeksi.

- Käytös vaatimuksina: [openspec/specs/](openspec/specs/) (OpenSpec)
- Käyttöönotto ja komennot: [README.md](README.md)

## Rakenne
- `src/index.js`: Discord, äänikanava, keskustelun kulku
- `src/seller.js`: tekoälymyyjä (Claude)
- `src/thread.js`: pääbotin peliketjun viestien tulkinta (puhtaat funktiot)
- `src/commands.js`, `src/deploy-commands.js`: `/testi`-komento ja sen rekisteröinti
- `test/`: yksikkötestit (`node:test`)

## Ehdottomat säännöt
- **Salaisuudet:** `.env`, Discord-token ja API-avain eivät koskaan päädy gitiin, lokeihin eikä keskusteluun. Älä tulosta niitä. Ylläpitäjän omia Discord-tunnuksia ei kirjoiteta repoon. Tarkista ennen jokaista committia, ettei mitään salaista mene GitHubiin.
- **Ääni:** kenenkään ääntä ei nauhoiteta, pureta eikä tallenneta. Botti käyttää vain pääbotin "puhuu"-signaalia. Liitetyt ja syntetisoidut äänitiedostot poistetaan heti soiton jälkeen.
- **Lokit:** lokeihin ei kirjoiteta puhuttua eikä kirjoitettua tekstiä.
- **Message Content -oikeus:** sitä käytetään vain omien testipeliketjujen lukemiseen.
- **Tietosuoja:** jos muutos vaikuttaa käsiteltävään dataan, päivitä [PRIVACY.md](PRIVACY.md).
- **Git:** committaa ja pushaa vain, kun ylläpitäjä pyytää.

## Riippuvuus pääbotista
- **Ohjaus viesteillä:** botit eivät voi käyttää toisten bottien slash-komentoja eikä nappeja, joten testibotti ohjaa peliä viesteillä `!kauppa soita|aloita|lopeta|hyväksy|hylkää`. Pääbotin `.env`:ssä pitää olla `TESTER_BOT_IDS=<tämän botin ID>`.
- **Viestimuodot tulevat pääbotin tiedostosta `src/bot/ui.ts`:** ostajan repliikki, 💰/⌛-tarjous, tilaviestin upotus ja "Ketju arkistoidaan". Jos ne muuttuvat, päivitä `src/thread.js` ja sen testit.
- **Puhesynteesi** käyttää pääbotin paikallista puhepalvelua (`SPEECH_URL`, oletus `http://127.0.0.1:5005`).

## Muutosten tekeminen
1. **Isompi muutos:** suunnittele ensin OpenSpec-muutoksena (`/openspec-propose`). **Pieni korjaus:** päivitä speksi samassa muutoksessa, jos se muuttaa kuvattua käytöstä.
2. **Testit:** uudelle tulkinta- tai päätöslogiikalle kirjoitetaan yksikkötesti kansioon `test/`. Pidä logiikka puhtaissa funktioissa, jotta testit eivät tarvitse Discordia eikä API-avainta.
3. **Ennen committia:** aja `npm test` ja `npm run spec:validate`. GitHub Actions ajaa samat jokaisesta pushista.
4. **Käyttöönotto:** käynnistä botti uudelleen koodimuutosten jälkeen (`npm start`). Komentojen muutosten jälkeen aja `npm run deploy-commands`.
