import { REST, Routes } from "discord.js";
import { testiCommand } from "./commands.js";

const { DISCORD_TOKEN, DISCORD_CLIENT_ID, DISCORD_GUILD_ID } = process.env;
if (!DISCORD_TOKEN || !DISCORD_CLIENT_ID) {
  console.error("Aseta .env-tiedostoon DISCORD_TOKEN ja DISCORD_CLIENT_ID.");
  process.exit(1);
}

const rest = new REST().setToken(DISCORD_TOKEN);
const body = [testiCommand.toJSON()];

if (DISCORD_GUILD_ID) {
  // Vain yhdelle palvelimelle (näkyy heti).
  await rest.put(Routes.applicationGuildCommands(DISCORD_CLIENT_ID, DISCORD_GUILD_ID), { body });
  console.log(`Komento /testi rekisteröity palvelimelle ${DISCORD_GUILD_ID}.`);
} else {
  // Kaikille palvelimille, joille botti on kutsuttu.
  await rest.put(Routes.applicationCommands(DISCORD_CLIENT_ID), { body });
  console.log("Komento /testi rekisteröity kaikille palvelimille.");
}
