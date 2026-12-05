/**
 * Terrified Tester: testibotti She Sells Seashellsin äänipelille.
 *
 * /testi soita       liittyy käyttäjän äänikanavalle, aloittaa pelin pääbotissa viestillä "!kauppa soita <ostaja>"
 *                    (botit eivät voi käyttää toisten bottien slash-komentoja), odottaa ostajan avausrepliikin
 *                    ja soittaa äänitiedoston myyntipuheena. Pääbotti kuuntelee testibottia kuin pelaajaa.
 * /testi keskustele  kuten soita, mutta tekoälymyyjä (Claude) käy koko kaupan: se lukee ostajan repliikit
 *                    peliketjusta, odottaa että ostaja on puhunut, ja vastaa ääneen (puhesynteesi).
 * /testi puhu        soittaa uuden äänitiedoston käynnissä olevassa pelissä.
 * /testi lopeta      lopettaa pelin ja poistuu äänikanavalta.
 *
 * Pääbotin .env-tiedostossa pitää olla TESTER_BOT_IDS=<tämän botin ID>.
 */
import { createWriteStream } from "node:fs";
import { mkdtemp, rm, stat, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { Readable } from "node:stream";
import { pipeline } from "node:stream/promises";
import { fileURLToPath } from "node:url";
import {
  AudioPlayerStatus,
  createAudioPlayer,
  createAudioResource,
  entersState,
  getVoiceConnection,
  joinVoiceChannel,
  VoiceConnectionStatus,
} from "@discordjs/voice";
import { ChannelType, Client, Events, GatewayIntentBits, MessageFlags } from "discord.js";
import { nextSellerTurn } from "./seller.js";

const { DISCORD_TOKEN, GAME_BOT_ID } = process.env;
const SPEECH_URL = process.env.SPEECH_URL || "http://127.0.0.1:5005";
if (!DISCORD_TOKEN || !GAME_BOT_ID) {
  console.error("Aseta .env-tiedostoon DISCORD_TOKEN ja GAME_BOT_ID (She Sells Seashellsin käyttäjä-ID).");
  process.exit(1);
}

const ROOT = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const DEFAULT_AUDIO = path.join(ROOT, "audio", "oletus.ogg");
const MAX_ATTACHMENT_BYTES = 25 * 1024 * 1024;
/** Kauanko odotetaan, että pääbotti alkaa puhua (äänikanavalle liittyminen + puhesynteesi). */
const BUYER_START_TIMEOUT_MS = 45_000;
/** Näin pitkä hiljaisuus tulkitaan ostajan repliikin lopuksi. */
const BUYER_QUIET_MS = 1200;
/** Keskustelussa: kauanko odotetaan ostajan ääntä tekstirepliikin jälkeen. */
const BUYER_VOICE_TIMEOUT_MS = 20_000;
/** Turvaraja: näin monen myyjän vuoron jälkeen keskustelu lopetetaan. */
const MAX_SELLER_TURNS = 30;
const SELLER_VOICE = { length_scale: 1.0, pitch: 1.0 };

const players = new Map(); // guildId -> AudioPlayer
/** Käynnissä olevat tekoälykeskustelut: peliketjun ID -> keskustelu. */
const conversations = new Map();

const client = new Client({
  // Message Content: tekoälymyyjä lukee ostajan repliikit ja pelin tilan peliketjusta.
  // Botti käsittelee vain She Sells Seashellsin ja ihmispelaajien viestejä omissa testipeliketjuissaan.
  intents: [GatewayIntentBits.Guilds, GatewayIntentBits.GuildMessages, GatewayIntentBits.GuildVoiceStates, GatewayIntentBits.MessageContent],
});

client.once(Events.ClientReady, (c) => console.log(`✅ Kirjautunut: ${c.user.tag} · pääbotti: ${GAME_BOT_ID}`));
client.on(Events.Error, (err) => console.error("Discord-virhe:", err));

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/** Odottaa, että käyttäjä (pääbotti) puhuu ja vaikenee. Palauttaa false, jos puhetta ei kuulu ajoissa. */
function waitForSpeech(connection, userId, startTimeoutMs, quietMs = BUYER_QUIET_MS) {
  return new Promise((resolve) => {
    const speaking = connection.receiver.speaking;
    let quietTimer = null;
    let started = speaking.users.has(userId); // puhe voi olla jo alkanut
    const done = (result) => {
      clearTimeout(startTimer);
      clearTimeout(quietTimer);
      speaking.off("start", onStart);
      speaking.off("end", onEnd);
      resolve(result);
    };
    const startTimer = started ? null : setTimeout(() => done(false), startTimeoutMs);
    const onStart = (id) => {
      if (id !== userId) return;
      started = true;
      clearTimeout(startTimer);
      clearTimeout(quietTimer);
    };
    const onEnd = (id) => {
      if (id !== userId || !started) return;
      clearTimeout(quietTimer);
      quietTimer = setTimeout(() => done(true), quietMs);
    };
    speaking.on("start", onStart);
    speaking.on("end", onEnd);
  });
}

/** Lataa liitteen väliaikaiseen kansioon. Palauttaa { file, cleanup }. */
async function resolveAudio(attachment) {
  if (!attachment) {
    await stat(DEFAULT_AUDIO).catch(() => {
      throw new Error("Oletustiedostoa audio/oletus.ogg ei löydy. Liitä äänitiedosto komentoon.");
    });
    return { file: DEFAULT_AUDIO, name: "oletus.ogg", cleanup: async () => {} };
  }
  if (attachment.size > MAX_ATTACHMENT_BYTES) throw new Error("Tiedosto on liian suuri (enintään 25 Mt).");
  if (attachment.contentType && !/^(audio|video)\//.test(attachment.contentType)) {
    throw new Error(`Tiedosto ei ole äänitiedosto (${attachment.contentType}).`);
  }
  const dir = await mkdtemp(path.join(tmpdir(), "terrified-tester-"));
  const file = path.join(dir, path.basename(attachment.name).replace(/[^\w.-]/g, "_") || "aani");
  const res = await fetch(attachment.url);
  if (!res.ok || !res.body) throw new Error(`Tiedoston lataus epäonnistui (HTTP ${res.status}).`);
  await pipeline(Readable.fromWeb(res.body), createWriteStream(file));
  return { file, name: attachment.name, cleanup: () => rm(dir, { recursive: true, force: true }) };
}

/** Puhesynteesi paikallisella puhepalvelulla (sama kuin pääbotilla). Palauttaa { file, cleanup }. */
async function synthesize(text) {
  const res = await fetch(`${SPEECH_URL}/tts`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ text, ...SELLER_VOICE }),
  });
  if (!res.ok) throw new Error(`Puhesynteesi epäonnistui (HTTP ${res.status}).`);
  const dir = await mkdtemp(path.join(tmpdir(), "terrified-tester-"));
  const file = path.join(dir, "myyja.ogg");
  await writeFile(file, Buffer.from(await res.arrayBuffer()));
  return { file, cleanup: () => rm(dir, { recursive: true, force: true }) };
}

/** Soittaa tiedoston äänikanavalle ja odottaa, että se on soitettu. */
async function play(guildId, file) {
  const player = players.get(guildId);
  if (!player) throw new Error("En ole äänikanavalla.");
  const started = Date.now();
  player.play(createAudioResource(file));
  await entersState(player, AudioPlayerStatus.Playing, 10_000);
  await entersState(player, AudioPlayerStatus.Idle, 5 * 60_000);
  return (Date.now() - started) / 1000;
}

async function join(voiceChannel) {
  const connection = joinVoiceChannel({
    channelId: voiceChannel.id,
    guildId: voiceChannel.guild.id,
    adapterCreator: voiceChannel.guild.voiceAdapterCreator,
    selfDeaf: false, // pitää kuulla, milloin ostaja puhuu
    selfMute: false,
  });
  await entersState(connection, VoiceConnectionStatus.Ready, 20_000);
  const player = createAudioPlayer();
  player.on("error", (err) => console.error("Toistovirhe:", err.message));
  connection.subscribe(player);
  players.set(voiceChannel.guild.id, player);
  connection.on(VoiceConnectionStatus.Destroyed, () => {
    players.delete(voiceChannel.guild.id);
    for (const [id, convo] of conversations) if (convo.guildId === voiceChannel.guild.id) conversations.delete(id);
  });
  return connection;
}

/**
 * Yhteinen alku: tarkistukset, äänikanavalle liittyminen ja pelin aloitus pääbotissa.
 * Palauttaa { connection, answer } tai null, jos komentoa ei voi käyttää (käyttäjälle on jo vastattu).
 */
async function startGame(interaction) {
  const { guild, channel } = interaction;
  const voiceChannel = guild.voiceStates.cache.get(interaction.user.id)?.channel;
  if (!voiceChannel) {
    await interaction.reply({ content: "Liity ensin äänikanavalle.", flags: MessageFlags.Ephemeral });
    return null;
  }
  if (channel?.type !== ChannelType.GuildText) {
    await interaction.reply({ content: "Käytä komentoa tavallisella tekstikanavalla (pääbotti aloittaa pelin siellä).", flags: MessageFlags.Ephemeral });
    return null;
  }
  if (getVoiceConnection(guild.id)) {
    await interaction.reply({ content: "Testi on jo käynnissä. Lopeta ensin: `/testi lopeta`.", flags: MessageFlags.Ephemeral });
    return null;
  }
  await interaction.deferReply();
  const buyer = interaction.options.getString("ostaja");
  const connection = await join(voiceChannel);
  await interaction.editReply(`🧪 Liityin kanavalle <#${voiceChannel.id}>. Aloitan pelin...`);

  const trigger = await channel.send(`!kauppa soita${buyer ? ` ${buyer}` : ""}`);
  const answer = await channel
    .awaitMessages({ filter: (m) => m.author.id === GAME_BOT_ID && m.reference?.messageId === trigger.id, max: 1, time: 20_000 })
    .then((c) => c.first());
  if (!answer) throw new Error("Pääbotti ei vastannut 20 sekunnissa. Onko se käynnissä ja onko TESTER_BOT_IDS asetettu?");
  if (!answer.content.startsWith("🛒")) throw new Error(`Pääbotti ei aloittanut peliä: ${answer.content}`);
  return { connection, answer };
}

async function onSoita(interaction) {
  const audio = await resolveAudio(interaction.options.getAttachment("tiedosto"));
  try {
    const started = await startGame(interaction);
    if (!started) return;
    await interaction.editReply(`🧪 Peli alkoi. Odotan ostajan avausrepliikkiä...`);
    const heard = await waitForSpeech(started.connection, GAME_BOT_ID, BUYER_START_TIMEOUT_MS);
    if (!heard) throw new Error("Ostaja ei puhunut 45 sekunnissa. Onko pääbotti äänikanavalla?");

    const seconds = await play(interaction.guildId, audio.file);
    await interaction.editReply(
      `🧪 Soitin tiedoston **${audio.name}** (${seconds.toFixed(1)} s) myyntipuheena. Seuraa peliketjua.\n-# Seuraava vuoro: \`/testi puhu\` · lopetus: \`/testi lopeta\``,
    );
  } catch (err) {
    console.error("Testi epäonnistui:", err);
    getVoiceConnection(interaction.guildId)?.destroy();
    await interaction.editReply(`⚠️ ${err instanceof Error ? err.message : err}`);
  } finally {
    await audio.cleanup();
  }
}

// ---------- Tekoälykeskustelu ----------

/** Euromäärä pääbotin muodossa "1 234,5 €". */
function parseEur(text) {
  const m = /([\d\s .,]+)\s*€/.exec(text);
  return m ? Number(m[1].replace(/[\s .]/g, "").replace(",", ".")) : null;
}

/** Peliketju luodaan aloitusviestistä, joten sen ID on aloitusviestin ID. */
async function findThread(answer) {
  for (let i = 0; i < 20; i++) {
    const thread = answer.thread ?? (await answer.channel.threads.fetch(answer.id).catch(() => null));
    if (thread) return thread;
    await sleep(500);
  }
  throw new Error("Peliketjua ei löytynyt.");
}

/** Lukee pelin tiedot pääbotin tilaviestistä (upotus, jossa on kenttä "🎁 Myytävä tuote"). */
function readStatusEmbed(convo, message) {
  const embed = message.embeds.find((e) => e.fields.some((f) => f.name.includes("Myytävä tuote")));
  if (!embed) return;
  const product = embed.fields.find((f) => f.name.includes("Myytävä tuote"));
  const [, description] = product.value.split("\n");
  if (description) convo.game.productDescription = description.trim();
  const lines = (embed.description ?? "").split("\n");
  if (lines[0] && !lines[0].includes("Vihje:")) convo.game.buyerIntro = lines[0].trim();
  const hintMatch = /Vihje:\s*(.+?)\*?$/.exec(lines.find((l) => l.includes("Vihje:")) ?? "");
  if (hintMatch) convo.game.weaknessHint = hintMatch[1].trim();
}

/** Käsittelee yhden peliketjun viestin. Palauttaa true, jos ostaja sanoi jotain (myyjän vuoro). */
function readThreadMessage(convo, message) {
  if (message.author.id === client.user.id) return false;
  if (message.author.id !== GAME_BOT_ID) {
    if (message.author.bot || !message.content.trim()) return false;
    convo.transcript.push({ who: "toinen myyjä", text: message.content.trim() });
    return false;
  }
  readStatusEmbed(convo, message);
  const text = message.content;
  if (text.includes("Ketju arkistoidaan")) {
    void endConversation(convo, "Kauppa päättyi.");
    return false;
  }
  if (text.startsWith("💰")) convo.offer = { eur: parseEur(text), final: false };
  if (text.startsWith("⌛")) convo.offer = { eur: parseEur(text), final: true };
  const line = /^\S+ \*\*(.+?):\*\* ([\s\S]+)$/.exec(text);
  if (line && line[1] === convo.game.buyer) {
    convo.transcript.push({ who: "ostaja", text: line[2].trim() });
    return true;
  }
  return false;
}

/** Myyjän vuoro: Claude miettii (rinnakkain ostajan puheen kanssa), sitten puhutaan tai päätetään tarjouksesta. */
async function sellerTurn(convo) {
  if (convo.busy) {
    convo.again = true;
    return;
  }
  convo.busy = true;
  try {
    do {
      convo.again = false;
      if (convo.ended) return;
      if (convo.turns >= MAX_SELLER_TURNS) {
        await endConversation(convo, `Turvaraja ${MAX_SELLER_TURNS} vuoroa täyttyi.`);
        return;
      }
      await sleep(800); // tarjousilmoitus tulee heti ostajan repliikin perään
      const thinking = nextSellerTurn(convo.game, convo.transcript, convo.offer);
      // Pääbotti ohittaa puheen, joka alkaa ostajan puhuessa, joten odotetaan ostajan repliikki loppuun.
      await waitForSpeech(convo.connection, GAME_BOT_ID, BUYER_VOICE_TIMEOUT_MS);
      const turn = await thinking;
      if (convo.ended) return;
      convo.turns++;

      if (turn.toiminto === "hyväksy" || turn.toiminto === "hylkää") {
        console.log(`🧪 Myyjä: ${turn.toiminto} (vuoro ${convo.turns})`);
        convo.transcript.push({ who: "minä", text: `(${turn.toiminto} tarjouksen)` });
        await convo.thread.send(`!kauppa ${turn.toiminto}`);
        return;
      }
      const speech = await synthesize(turn.puhe);
      try {
        convo.transcript.push({ who: "minä", text: turn.puhe });
        const seconds = await play(convo.guildId, speech.file);
        console.log(`🧪 Myyjä puhui ${seconds.toFixed(1)} s (vuoro ${convo.turns})`);
      } finally {
        await speech.cleanup();
      }
    } while (convo.again);
  } catch (err) {
    console.error("Myyjän vuoro epäonnistui:", err);
    await convo.thread.send(`⚠️ Testimyyjä: ${err instanceof Error ? err.message : err}`).catch(() => {});
  } finally {
    convo.busy = false;
  }
}

async function endConversation(convo, reason) {
  if (convo.ended) return;
  convo.ended = true;
  conversations.delete(convo.thread.id);
  console.log(`🧪 Keskustelu päättyi: ${reason} (${convo.turns} vuoroa)`);
  // Annetaan ostajan viimeisen repliikin soida loppuun ennen poistumista.
  await sleep(5000);
  getVoiceConnection(convo.guildId)?.destroy();
  await convo.interaction.editReply(`🧪 ${reason} Myyjä puhui ${convo.turns} kertaa: <#${convo.thread.id}>`).catch(() => {});
}

async function onKeskustele(interaction) {
  try {
    const started = await startGame(interaction);
    if (!started) return;
    const { connection, answer } = started;
    const announced = /tuotteen \*(.+?)\* ostajalle \S+ \*\*(.+?)\*\*/.exec(answer.content);
    if (!announced) throw new Error("Pääbotin aloitusviestistä ei löytynyt tuotetta ja ostajaa.");
    const thread = await findThread(answer);
    const convo = {
      interaction,
      guildId: interaction.guildId,
      connection,
      thread,
      game: { product: announced[1], buyer: announced[2] },
      transcript: [],
      offer: null,
      turns: 0,
      busy: false,
      again: false,
      ended: false,
    };
    conversations.set(thread.id, convo);
    console.log(`🧪 Keskustelu alkaa: ostaja ${convo.game.buyer}`);
    await interaction.editReply(`🧪 Keskustelu käynnissä: <#${thread.id}>. Tekoälymyyjä vastaa ostajalle ääneen.\n-# Lopetus: \`/testi lopeta\` tai Luovuta-nappi`);

    // Avausrepliikki ja tilaviesti voivat olla ketjussa jo ennen kuin keskustelu rekisteröitiin.
    const earlier = [...(await thread.messages.fetch({ limit: 20 })).values()].reverse();
    if (earlier.map((m) => readThreadMessage(convo, m)).some(Boolean)) void sellerTurn(convo);
  } catch (err) {
    console.error("Keskustelu epäonnistui:", err);
    getVoiceConnection(interaction.guildId)?.destroy();
    await interaction.editReply(`⚠️ ${err instanceof Error ? err.message : err}`);
  }
}

client.on(Events.MessageCreate, (message) => {
  const convo = conversations.get(message.channelId);
  if (convo && !convo.ended && readThreadMessage(convo, message)) void sellerTurn(convo);
});

// Tilaviesti päivittyy muokkaamalla: luetaan tuotteen kuvaus ja vihje myös sieltä.
client.on(Events.MessageUpdate, (_old, message) => {
  const convo = conversations.get(message.channelId);
  if (convo && message.author?.id === GAME_BOT_ID) readStatusEmbed(convo, message);
});

async function onPuhu(interaction) {
  const connection = getVoiceConnection(interaction.guildId);
  if (!connection) return interaction.reply({ content: "En ole äänikanavalla. Aloita: `/testi soita`.", flags: MessageFlags.Ephemeral });
  await interaction.deferReply();
  const audio = await resolveAudio(interaction.options.getAttachment("tiedosto"));
  try {
    // Pääbotti ohittaa puheen, joka alkaa ostajan puhuessa: odotetaan hetki, jos ostaja on äänessä.
    if (connection.receiver.speaking.users.has(GAME_BOT_ID)) await waitForSpeech(connection, GAME_BOT_ID, 1000);
    const seconds = await play(interaction.guildId, audio.file);
    await interaction.editReply(`🧪 Soitin tiedoston **${audio.name}** (${seconds.toFixed(1)} s).`);
  } catch (err) {
    await interaction.editReply(`⚠️ ${err instanceof Error ? err.message : err}`);
  } finally {
    await audio.cleanup();
  }
}

client.on(Events.InteractionCreate, async (interaction) => {
  if (!interaction.isChatInputCommand() || interaction.commandName !== "testi") return;
  try {
    const sub = interaction.options.getSubcommand();
    if (sub === "soita") await onSoita(interaction);
    else if (sub === "keskustele") await onKeskustele(interaction);
    else if (sub === "puhu") await onPuhu(interaction);
    else if (sub === "lopeta") {
      for (const [id, convo] of conversations) {
        if (convo.guildId !== interaction.guildId) continue;
        convo.ended = true;
        conversations.delete(id);
      }
      // Pääbotti lopettaa testibotin pelin (luovutus) ja poistuu itse äänikanavalta.
      await interaction.channel?.send("!kauppa lopeta").catch(() => {});
      getVoiceConnection(interaction.guildId)?.destroy();
      await interaction.reply({ content: "👋 Lopetin testipelin ja poistuin äänikanavalta.", flags: MessageFlags.Ephemeral });
    }
  } catch (err) {
    console.error("Komentovirhe:", err);
    const msg = `⚠️ ${err instanceof Error ? err.message : err}`;
    if (interaction.deferred || interaction.replied) await interaction.editReply(msg).catch(() => {});
    else await interaction.reply({ content: msg, flags: MessageFlags.Ephemeral }).catch(() => {});
  }
});

await client.login(DISCORD_TOKEN);
