/**
 * Terrified Tester: testibotti She Sells Seashellsin äänipelille.
 *
 * /testi soita  liittyy käyttäjän äänikanavalle, aloittaa pelin pääbotissa viestillä "!kauppa soita <ostaja>"
 *               (botit eivät voi käyttää toisten bottien slash-komentoja), odottaa ostajan avausrepliikin
 *               ja soittaa äänitiedoston myyntipuheena. Pääbotti kuuntelee testibottia kuin pelaajaa.
 * /testi puhu   soittaa uuden äänitiedoston käynnissä olevassa pelissä.
 * /testi lopeta poistuu äänikanavalta.
 *
 * Pääbotin .env-tiedostossa pitää olla TESTER_BOT_IDS=<tämän botin ID>.
 */
import { createWriteStream } from "node:fs";
import { mkdtemp, rm, stat } from "node:fs/promises";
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

const { DISCORD_TOKEN, GAME_BOT_ID } = process.env;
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

const players = new Map(); // guildId -> AudioPlayer

const client = new Client({
  // Message Content -intenttiä ei tarvita: pääbotin vastaus on reply tämän botin viestiin, joten Discord antaa sen sisällön.
  intents: [GatewayIntentBits.Guilds, GatewayIntentBits.GuildMessages, GatewayIntentBits.GuildVoiceStates],
});

client.once(Events.ClientReady, (c) => console.log(`✅ Kirjautunut: ${c.user.tag} · pääbotti: ${GAME_BOT_ID}`));
client.on(Events.Error, (err) => console.error("Discord-virhe:", err));

/** Odottaa, että käyttäjä (pääbotti) puhuu ja vaikenee. Palauttaa false, jos puhetta ei kuulu ajoissa. */
function waitForSpeech(connection, userId, startTimeoutMs, quietMs = BUYER_QUIET_MS) {
  return new Promise((resolve) => {
    const speaking = connection.receiver.speaking;
    let quietTimer = null;
    let started = false;
    const done = (result) => {
      clearTimeout(startTimer);
      clearTimeout(quietTimer);
      speaking.off("start", onStart);
      speaking.off("end", onEnd);
      resolve(result);
    };
    const startTimer = setTimeout(() => done(false), startTimeoutMs);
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
  connection.on(VoiceConnectionStatus.Destroyed, () => players.delete(voiceChannel.guild.id));
  return connection;
}

async function onSoita(interaction) {
  const { guild, channel } = interaction;
  const voiceChannel = guild.voiceStates.cache.get(interaction.user.id)?.channel;
  if (!voiceChannel) return interaction.reply({ content: "Liity ensin äänikanavalle.", flags: MessageFlags.Ephemeral });
  if (channel?.type !== ChannelType.GuildText) {
    return interaction.reply({ content: "Käytä komentoa tavallisella tekstikanavalla (pääbotti aloittaa pelin siellä).", flags: MessageFlags.Ephemeral });
  }
  if (getVoiceConnection(guild.id)) return interaction.reply({ content: "Testi on jo käynnissä. Lopeta ensin: `/testi lopeta`.", flags: MessageFlags.Ephemeral });

  await interaction.deferReply();
  const buyer = interaction.options.getString("ostaja");
  const audio = await resolveAudio(interaction.options.getAttachment("tiedosto"));
  try {
    const connection = await join(voiceChannel);
    await interaction.editReply(`🧪 Liityin kanavalle <#${voiceChannel.id}>. Aloitan pelin...`);

    const trigger = await channel.send(`!kauppa soita${buyer ? ` ${buyer}` : ""}`);
    const answer = await channel
      .awaitMessages({ filter: (m) => m.author.id === GAME_BOT_ID && m.reference?.messageId === trigger.id, max: 1, time: 20_000 })
      .then((c) => c.first());
    if (!answer) throw new Error("Pääbotti ei vastannut 20 sekunnissa. Onko se käynnissä ja onko TESTER_BOT_IDS asetettu?");
    if (!answer.content.startsWith("🛒")) throw new Error(`Pääbotti ei aloittanut peliä: ${answer.content}`);

    await interaction.editReply(`🧪 Peli alkoi. Odotan ostajan avausrepliikkiä...`);
    const heard = await waitForSpeech(connection, GAME_BOT_ID, BUYER_START_TIMEOUT_MS);
    if (!heard) throw new Error("Ostaja ei puhunut 45 sekunnissa. Onko pääbotti äänikanavalla?");

    const seconds = await play(guild.id, audio.file);
    await interaction.editReply(
      `🧪 Soitin tiedoston **${audio.name}** (${seconds.toFixed(1)} s) myyntipuheena. Seuraa peliketjua.\n-# Seuraava vuoro: \`/testi puhu\` · lopetus: \`/testi lopeta\``,
    );
  } catch (err) {
    console.error("Testi epäonnistui:", err);
    getVoiceConnection(guild.id)?.destroy();
    await interaction.editReply(`⚠️ ${err instanceof Error ? err.message : err}`);
  } finally {
    await audio.cleanup();
  }
}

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
    else if (sub === "puhu") await onPuhu(interaction);
    else if (sub === "lopeta") {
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
