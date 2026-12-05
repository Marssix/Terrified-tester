# Terrified Tester

Testibotti Discord-pelille [She Sells Seashells](https://github.com/Marssix/She-sells-seashells). Terrified Tester liittyy äänikanavalle, aloittaa äänipelin ja soittaa äänitiedoston myyjän myyntipuheena, joten pääbotin puheentunnistusta ja ostajan vastauksia voi testata ilman, että kukaan puhuu.

- [Terms of Service](TERMS.md)
- [Privacy Policy](PRIVACY.md)

## Komennot

| Komento | Toiminto |
|---|---|
| `/testi soita [ostaja] [tiedosto]` | Liittyy äänikanavallesi, aloittaa pelin pääbotissa (`!kauppa soita <ostaja>`), odottaa ostajan avausrepliikin ja soittaa tiedoston. |
| `/testi keskustele [ostaja]` | Kuten `soita`, mutta tekoälymyyjä (Claude) käy koko kaupan: lukee ostajan repliikit peliketjusta ja vastaa ääneen. Ketjuun voi myös itse kirjoittaa. |
| `/testi puhu [tiedosto]` | Soittaa uuden tiedoston käynnissä olevassa pelissä. |
| `/testi lopeta` | Lopettaa testipelin ja poistuu äänikanavalta. |

Ilman liitettä soitetaan `audio/oletus.ogg` (synteettinen Piper-ääni).

## Miksi viesti eikä `/kauppa soita`?
Discord ei anna bottien käyttää toisten bottien slash-komentoja. Siksi pääbotti hyväksyy sallitulta testibotilta tekstiviestin `!kauppa soita [ostaja]`. Testibotista tulee pelin myyjä, ja pääbotti kuuntelee sen ääntä kuin pelaajan.

## Käyttöönotto
1. Pääbotin `.env`: `TESTER_BOT_IDS=<Terrified Testerin käyttäjä-ID>`, ja pääbotti uudelleenkäynnistettynä.
2. Tämän kansion `.env`:
   ```
   DISCORD_TOKEN=...
   DISCORD_CLIENT_ID=...
   DISCORD_GUILD_ID=
   GAME_BOT_ID=<She Sells Seashellsin käyttäjä-ID>
   ANTHROPIC_API_KEY=...          # /testi keskustele
   SELLER_MODEL=claude-opus-5-5   # valinnainen
   SPEECH_URL=http://127.0.0.1:5005  # pääbotin puhepalvelu
   ```
   Kun `DISCORD_GUILD_ID` on tyhjä, `/testi` rekisteröidään kaikille palvelimille, joille botti on kutsuttu. Palvelimen ID rajaa komennon vain sille palvelimelle.
3. Developer Portal → Bot: laita **Message Content Intent** päälle (tekoälymyyjä lukee peliketjua).
4. `npm install`, `npm run deploy-commands` ja `npm start`.

Bugiraportit: [Issues](https://github.com/Marssix/Terrified-tester/issues)

## Testit ja speksit
- `npm test`: yksikkötestit (Noden sisäänrakennettu `node:test`, kansio `test/`). Ne kattavat peliketjun viestien tulkinnan (`src/thread.js`) ja tekoälymyyjän siirtojen korjauksen (`src/seller.js`), eivätkä tarvitse Discordia eikä API-avainta.
- [`openspec/specs/`](openspec/specs/): botin käytös vaatimuksina ja skenaarioina ([OpenSpec](https://github.com/Fission-AI/OpenSpec)). Säännöt: [`openspec/config.yaml`](openspec/config.yaml).
- `npm run spec:validate`: tarkistaa speksit. OpenSpec kerää nimettömiä käyttötilastoja; ne saa pois ympäristömuuttujalla `OPENSPEC_TELEMETRY=0`.

Pääbotin viestimuodot tulevat She Sells Seashellsin tiedostosta `src/bot/ui.ts`. Jos ne muuttuvat, päivitä `src/thread.js` ja sen testit.
