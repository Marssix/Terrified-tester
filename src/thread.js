/**
 * Pääbotin (She Sells Seashells) peliketjun viestien tulkinta. Puhtaita funktioita ilman Discordia,
 * jotta ne voidaan testata (test/thread.test.js).
 */

/** Euromäärä pääbotin muodossa "1 234,5 €". */
export function parseEur(text) {
  const m = /([\d\s .,]+)\s*€/.exec(text);
  return m ? Number(m[1].replace(/[\s .]/g, "").replace(",", ".")) : null;
}

/**
 * Pelin tiedot pääbotin tilaviestin upotuksesta (kenttä "🎁 Myytävä tuote").
 * Palauttaa löydetyt kentät { productDescription, buyerIntro, weaknessHint } tai null, jos upotusta ei ole.
 */
export function parseStatusEmbed(embeds) {
  const embed = embeds.find((e) => e.fields.some((f) => f.name.includes("Myytävä tuote")));
  if (!embed) return null;
  const found = {};
  const product = embed.fields.find((f) => f.name.includes("Myytävä tuote"));
  const [, description] = product.value.split("\n");
  if (description) found.productDescription = description.trim();
  const lines = (embed.description ?? "").split("\n");
  if (lines[0] && !lines[0].includes("Vihje:")) found.buyerIntro = lines[0].trim();
  const hintMatch = /Vihje:\s*(.+?)\*?$/.exec(lines.find((l) => l.includes("Vihje:")) ?? "");
  if (hintMatch) found.weaknessHint = hintMatch[1].trim();
  return found;
}

/**
 * Pääbotin tekstiviesti peliketjussa:
 * { ended } kun peli päättyi, { offer } kun ostaja tarjosi (💰) tai teki viimeisen tarjouksen (⌛),
 * { buyerLine } kun ostaja sanoi jotain. Muut kentät puuttuvat.
 */
export function parseGameBotText(text, buyerName) {
  if (text.includes("Ketju arkistoidaan")) return { ended: true };
  const result = {};
  if (text.startsWith("💰")) result.offer = { eur: parseEur(text), final: false };
  if (text.startsWith("⌛")) result.offer = { eur: parseEur(text), final: true };
  const line = /^\S+ \*\*(.+?):\*\* ([\s\S]+)$/.exec(text);
  if (line && line[1] === buyerName) result.buyerLine = line[2].trim();
  return result;
}
