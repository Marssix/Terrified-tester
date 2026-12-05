# Privacy Policy – Terrified Tester

**Effective: December 5, 2026**

This Privacy Policy explains what information the Discord bot **Terrified Tester** ("the bot", "we", "us") processes, why, and who it is shared with.

Terrified Tester is a **test tool** for the hobby game bot [She Sells Seashells](https://github.com/Marssix/She-sells-seashells). It joins a voice channel, starts a She Sells Seashells voice game and either plays an audio file as the seller's sales pitch or lets an AI seller hold the whole conversation, so the game can be tested without a person speaking. It is meant for the operator's own test servers and invited testers only. The source code is publicly available at <https://github.com/Marssix/Terrified-tester>.

## 1. Data controller and contact
The data controller is the operator of the bot (GitHub user **Marssix**).
For privacy matters, contact us by opening an issue at <https://github.com/Marssix/Terrified-tester/issues>. Please do not include personal information in the issue. If needed, we will arrange a private way to get in touch.

## 2. Information we process

| Information | Source | Purpose |
|---|---|---|
| Discord user ID of the person using a `/testi` command, and which voice channel they are in | Discord | Joining the right voice channel |
| Server and channel IDs | Discord | Starting the test game in the right channel |
| Audio files you attach to a `/testi` command | You | Playing the file in the voice channel |
| Whether She Sells Seashells is currently speaking in the voice channel | Discord voice channel | Waiting until the AI buyer has finished speaking before playing the next file |
| She Sells Seashells' reply to the bot's own start message | Discord | Checking whether the test game started |
| Messages in the bot's own test game threads (`/testi keskustele`): the buyer's lines, the game status and messages typed by players in that thread | Discord | Letting the AI seller answer the buyer |

- **Attached audio files** are downloaded to a temporary folder, played once and deleted right after playing.
- **Voice:** the bot does **not** record, decode, store or forward anyone's voice. It only uses Discord's "is speaking" signal for the She Sells Seashells bot.
- **Messages:** the bot uses Discord's *Message Content* permission only to read its own test game threads during `/testi keskustele`. It ignores messages everywhere else.
- **AI seller:** in `/testi keskustele` the product, the buyer's description and the conversation in the game thread, including any lines players type there, are sent to Anthropic's Claude API to write the seller's next line. The line is turned into speech locally on the operator's computer.
- The bot does **not** store any information permanently. It has no database.

Everything the bot plays in a test game is processed by She Sells Seashells like a real player's speech. See the [She Sells Seashells Privacy Policy](https://github.com/Marssix/She-sells-seashells/blob/main/docs/PRIVACY.md): the speech is converted to text locally, posted in the game thread and sent to Anthropic as the sales pitch. **Do not attach audio that contains personal information or other people's voices without their permission.**

## 3. Legal basis
Processing is based on **legitimate interest** (EU General Data Protection Regulation, Art. 6(1)(f)): testing the game that you ask the bot to test. We process only what is needed for that.

## 4. Who we share information with
- **Discord:** all commands, messages and audio pass through Discord: <https://discord.com/privacy>.
- **She Sells Seashells:** the audio played in the voice channel is heard and processed by She Sells Seashells, as described above.
- **Anthropic:** in `/testi keskustele`, the conversation in the test game thread is sent to Anthropic's Claude API to write the seller's lines: <https://www.anthropic.com/legal/privacy>.
- **Hosting:** the bot runs on the operator's computer, and technical logs may contain error messages.

We do not sell information or use it for advertising.

## 5. How long information is kept
- **Attached audio files:** deleted right after they are played.
- **Technical logs** may contain error messages and Discord usernames. Logs are kept for no more than 30 days for troubleshooting.
- **Messages on Discord** stay on Discord according to your server's settings.

## 6. Your rights
Under the EU General Data Protection Regulation, you have the right to know what information about you is processed, to request that it be corrected or deleted, to object to the processing, and to lodge a complaint with a supervisory authority. In Finland, this is the Office of the Data Protection Ombudsman: <https://tietosuoja.fi/en>.

## 7. Age requirement
Discord's age requirements apply. The minimum age is 13, and it is higher in some countries.

## 8. Changes
We may update this policy. Changes and their history are visible in this file's version history on GitHub.
