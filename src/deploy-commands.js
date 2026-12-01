import { REST, Routes } from "discord.js";
import { testiCommand } from "./commands.js";

const { DISCORD_TOKEN, DISCORD_CLIENT_ID, DISCORD_GUILD_ID } = process.env;
if (!DISCORD_TOKEN || !DISCORD_CLIENT_ID || !DISCORD_GUILD_ID) {
  console.error("Aseta .env-tiedostoon DISCORD_TOKEN, DISCORD_CLIENT_ID ja DISCORD_GUILD_ID.");
  process.exit(1);
}

const rest = new REST().setToken(DISCORD_TOKEN);
await rest.put(Routes.applicationGuildCommands(DISCORD_CLIENT_ID, DISCORD_GUILD_ID), { body: [testiCommand.toJSON()] });
console.log(`Komento /testi rekisteröity palvelimelle ${DISCORD_GUILD_ID}.`);
