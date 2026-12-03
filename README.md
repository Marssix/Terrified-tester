# Terrified Tester

Testibotti Discord-pelille [She Sells Seashells](https://github.com/Marssix/She-sells-seashells). Terrified Tester liittyy äänikanavalle, aloittaa äänipelin ja soittaa äänitiedoston myyjän myyntipuheena, joten pääbotin puheentunnistusta ja ostajan vastauksia voi testata ilman, että kukaan puhuu.

- [Terms of Service](TERMS.md)
- [Privacy Policy](PRIVACY.md)

## Komennot

| Komento | Toiminto |
|---|---|
| `/testi soita [ostaja] [tiedosto]` | Liittyy äänikanavallesi, aloittaa pelin pääbotissa (`!kauppa soita <ostaja>`), odottaa ostajan avausrepliikin ja soittaa tiedoston. |
| `/testi puhu [tiedosto]` | Soittaa uuden tiedoston käynnissä olevassa pelissä. |
| `/testi lopeta` | Poistuu äänikanavalta. |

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
   ```
   Kun `DISCORD_GUILD_ID` on tyhjä, `/testi` rekisteröidään kaikille palvelimille, joille botti on kutsuttu. Palvelimen ID rajaa komennon vain sille palvelimelle.
3. `npm install`, `npm run deploy-commands` ja `npm start`.

Bugiraportit: [Issues](https://github.com/Marssix/Terrified-tester/issues)
