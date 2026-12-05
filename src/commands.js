import { SlashCommandBuilder } from "discord.js";

export const BUYERS = ["pirkko", "jarmo", "niko", "veeti", "raimo"];

export const testiCommand = new SlashCommandBuilder()
  .setName("testi")
  .setDescription("Testaa She Sells Seashellsin äänipeliä.")
  .addSubcommand((sub) =>
    sub
      .setName("soita")
      .setDescription("Liity äänikanavallesi, aloita /kauppa soita -peli ja soita äänitiedosto myyntipuheena.")
      .addStringOption((o) =>
        o
          .setName("ostaja")
          .setDescription("Ostaja (oletus: satunnainen)")
          .addChoices(...BUYERS.map((b) => ({ name: b[0].toUpperCase() + b.slice(1), value: b }))),
      )
      .addAttachmentOption((o) => o.setName("tiedosto").setDescription("Soitettava äänitiedosto (oletus: audio/oletus.ogg)")),
  )
  .addSubcommand((sub) =>
    sub
      .setName("keskustele")
      .setDescription("Käy kokonainen kauppa: tekoälymyyjä kuuntelee ostajaa ja vastaa ääneen.")
      .addStringOption((o) =>
        o
          .setName("ostaja")
          .setDescription("Ostaja (oletus: satunnainen)")
          .addChoices(...BUYERS.map((b) => ({ name: b[0].toUpperCase() + b.slice(1), value: b }))),
      ),
  )
  .addSubcommand((sub) =>
    sub
      .setName("puhu")
      .setDescription("Soita uusi äänitiedosto käynnissä olevassa pelissä.")
      .addAttachmentOption((o) => o.setName("tiedosto").setDescription("Soitettava äänitiedosto (oletus: audio/oletus.ogg)")),
  )
  .addSubcommand((sub) => sub.setName("lopeta").setDescription("Lopeta testipeli ja poistu äänikanavalta."));
