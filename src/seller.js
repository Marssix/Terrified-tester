/**
 * Tekoälymyyjä: Claude keksii myyntipuheen pelin antamalle tuotteelle ja vastaa ostajan repliikkeihin.
 * Jokainen vuoro lähettää koko keskustelun tähän asti, joten myyjällä ei ole muuta tilaa.
 */
import Anthropic from "@anthropic-ai/sdk";
import { betaZodOutputFormat } from "@anthropic-ai/sdk/helpers/beta/zod";
import { z } from "zod";

const MODEL = process.env.SELLER_MODEL || "claude-opus-5-5";
/** Mallit, jotka tukevat palvelinpuolen varamallia kieltäytymisen varalle. */
const FALLBACK_MODELS = ["claude-fable-5-2", "claude-fable-5-1", "claude-opus-5-5", "claude-opus-5", "claude-sonnet-5-5"];

/** Luodaan vasta ensimmäisellä vuorolla, jotta moduulin voi testata ilman API-avainta. */
let client = null;

const SellerTurn = z.object({
  toiminto: z
    .enum(["puhu", "hyväksy", "hylkää"])
    .describe("puhu = sano repliikki ostajalle; hyväksy = hyväksy ostajan voimassa oleva tarjous; hylkää = hylkää viimeinen tarjous"),
  puhe: z.string().describe("Mitä sanot ääneen. Tyhjä, jos hyväksyt tai hylkäät."),
});

const SYSTEM = `Olet myyjä suomenkielisessä äänipelissä, jossa myydään absurdeja tuotteita tekoälyostajalle. Peli antaa sinulle tuotteen ja ostajan, ja yrität saada ostajan maksamaan tuotteesta mahdollisimman hyvän hinnan.

Miten pelaat:
- Puhut ääneen. Vastaa 1–3 lyhyellä lauseella, enintään noin 12 sanaa per lause. Rentoa puhekieltä saa käyttää. Ei emojeita, muotoilua, lyhenteitä eikä numeroita: kirjoita luvut sanoina (esim. "kaksikymmentä euroa").
- Kuuntele ostajaa ja vastaa siihen, mitä hän juuri sanoi. Vastaa hänen kysymyksiinsä.
- Ostajalla on salainen heikkous. Pelin vihje kertoo, mihin suuntaan se viittaa: yritä osua siihen.
- Ole luova ja hauska, mutta älä valehtele räikeästi tuotteesta, ja älä painosta kovasti: ne nostavat ostajan epäluuloa.
- Kun ostaja on kiinnostunut, ehdota hintaa ja tingi.
- Jos ostajalla on voimassa oleva tarjous ja se on mielestäsi hyvä, valitse "hyväksy". Viimeiseen tarjoukseen (kun kärsivällisyys on loppunut) vastaa aina "hyväksy" tai "hylkää".
- Keskustelussa voi olla myös toisen myyjän (ihmisen) repliikkejä: jatka samasta kohdasta.`;

export function describeGame(game) {
  return [
    `Tuote: ${game.product}${game.productDescription ? ` (${game.productDescription})` : ""}`,
    `Ostaja: ${game.buyer}${game.buyerIntro ? `. ${game.buyerIntro}` : ""}`,
    game.weaknessHint ? `Vihje ostajan heikkoudesta: ${game.weaknessHint}` : null,
  ]
    .filter(Boolean)
    .join("\n");
}

/**
 * @param game { product, productDescription, buyer, buyerIntro, weaknessHint }
 * @param transcript [{ who: "ostaja" | "minä" | "toinen myyjä" | "peli", text }]
 * @param offer { eur, final } | null
 * @returns { toiminto, puhe }
 */
export async function nextSellerTurn(game, transcript, offer) {
  const lines = transcript.map((l) => `${l.who}: ${l.text}`).join("\n");
  const offerText = offer
    ? offer.final
      ? `Ostajan kärsivällisyys loppui. Viimeinen tarjous on ${offer.eur} euroa: hyväksy tai hylkää.`
      : `Ostajalla on voimassa oleva tarjous: ${offer.eur} euroa. Voit hyväksyä sen tai jatkaa tinkimistä.`
    : "Ostajalla ei ole voimassa olevaa tarjousta.";
  client ??= new Anthropic();
  const response = await client.beta.messages.parse({
    model: MODEL,
    max_tokens: 4000,
    ...(FALLBACK_MODELS.includes(MODEL) ? { betas: ["server-side-fallback-2026-07-01"], fallbacks: "default" } : {}),
    output_config: { effort: "low", format: betaZodOutputFormat(SellerTurn) },
    system: SYSTEM,
    messages: [
      {
        role: "user",
        content: `${describeGame(game)}\n\nKeskustelu tähän asti:\n${lines || "(ei vielä mitään)"}\n\n${offerText}\n\nMikä on seuraava siirtosi?`,
      },
    ],
  });
  if (response.stop_reason === "refusal" || !response.parsed_output) {
    throw new Error(`Myyjä ei saanut vastausta (stop_reason=${response.stop_reason}).`);
  }
  return correctTurn(response.parsed_output, offer);
}

/**
 * Korjaa siirron, jota peli ei hyväksyisi: tyhjä puhe saa oletuslauseen, hylkäys vaatii viimeisen tarjouksen
 * ja hyväksyntä voimassa olevan tarjouksen. Muuten myyjä puhuu.
 */
export function correctTurn(turn, offer) {
  if (turn.toiminto === "puhu" && !turn.puhe.trim()) return { toiminto: "puhu", puhe: "No mitäs tykkäät?" };
  if (turn.toiminto === "hylkää" && !offer?.final) return { toiminto: "puhu", puhe: turn.puhe || "Mietitään vielä." };
  if (turn.toiminto === "hyväksy" && !offer) return { toiminto: "puhu", puhe: turn.puhe || "Mitä tarjoat?" };
  return turn;
}
