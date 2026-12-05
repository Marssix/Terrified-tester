import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { parseEur, parseGameBotText, parseStatusEmbed } from "../src/thread.js";

describe("parseEur", () => {
  it("lukee pääbotin euromuodon", () => {
    assert.equal(parseEur("💰 *Tarjous: 25 €. Hyväksy napista.*"), 25);
    assert.equal(parseEur("Viimeinen tarjous on 12,5 €: hyväksy tai hylkää."), 12.5);
    assert.equal(parseEur("Tarjous: 1 234,5 €"), 1234.5);
  });

  it("palauttaa null, jos summaa ei ole", () => {
    assert.equal(parseEur("Ei tarjousta"), null);
  });
});

describe("parseGameBotText", () => {
  it("tunnistaa ostajan repliikin vain oikealta ostajalta", () => {
    assert.deepEqual(parseGameBotText("🤔 **Pirkko:** Mitä se maksaa?", "Pirkko"), { buyerLine: "Mitä se maksaa?" });
    assert.deepEqual(parseGameBotText("🎙️ **Myyjä:** Ostakaa!", "Pirkko"), {});
  });

  it("tunnistaa tarjouksen ja viimeisen tarjouksen", () => {
    assert.deepEqual(parseGameBotText("💰 *Tarjous: 25 €. Hyväksy napista tai jatka tinkimistä.*", "Pirkko"), { offer: { eur: 25, final: false } });
    assert.deepEqual(parseGameBotText("⌛ *Kärsivällisyys loppui. Viimeinen tarjous on 30 €: hyväksy tai hylkää.*", "Pirkko"), {
      offer: { eur: 30, final: true },
    });
  });

  it("tunnistaa pelin päättymisen", () => {
    assert.deepEqual(parseGameBotText("-# Ketju arkistoidaan minuutin kuluttua.", "Pirkko"), { ended: true });
  });
});

describe("parseStatusEmbed", () => {
  const embed = {
    description: "Eläkeläinen Kuopiosta.\n*Vihje: Rakastaa lapsenlapsiaan*",
    fields: [{ name: "🎁 Myytävä tuote", value: "**Kultainen purkki**\nPurkki, joka on kultaa." }],
  };

  it("lukee tuotteen kuvauksen, ostajan esittelyn ja vihjeen", () => {
    assert.deepEqual(parseStatusEmbed([embed]), {
      productDescription: "Purkki, joka on kultaa.",
      buyerIntro: "Eläkeläinen Kuopiosta.",
      weaknessHint: "Rakastaa lapsenlapsiaan",
    });
  });

  it("palauttaa null, jos tilaviestiä ei ole", () => {
    assert.equal(parseStatusEmbed([{ description: "Tulos", fields: [{ name: "Myyntihinta", value: "5 €" }] }]), null);
  });
});
