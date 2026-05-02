import type { EnergyInput, FullProductInput, MaterialInput, TransportInput } from "../schemas/carbon.schemas.js";
import { findBestFactor, buildMaterialQueries, buildTransportQueries, simplifyMaterial, simplifyTransportMode } from "./ademe-service.js";
import { ServiceError } from "./error-service.js";

function buildConfidence(scores: string[]) {
  if (scores.some((score) => score === "D" || score === "E")) return "Faible";
  if (scores.every((score) => score === "A" || score === "B")) return "Élevé";
  return "Moyen";
}

export async function estimateMaterialEmission(input: MaterialInput) {
  const simplified = simplifyMaterial(input.label);
  const result = await findBestFactor(buildMaterialQueries(input.label), "kg");

  if (!result.selected) {
    throw new ServiceError(
      "FACTOR_NOT_FOUND",
      `Aucun facteur carbone valide n'a ete trouve pour le materiau ${input.label}.`,
      422
    );
  }

  const emission = input.mass_kg * result.selected.factor;

  return {
    total_kgco2e: emission,
    breakdown: [
      {
        poste: "material",
        activity_data: input.mass_kg,
        activity_unit: "kg",
        factor_value: result.selected.factor,
        factor_unit: result.selected.unit,
        emission_kgco2e: emission,
        query_used: result.query_used,
        quality_score: result.selected.quality.grade
      }
    ],
    factors: [
      {
        poste: "material",
        factor_name: result.selected.name,
        factor_source: result.selected.source,
        factor_value: result.selected.factor,
        factor_unit: result.selected.unit,
        quality_score: result.selected.quality.grade
      }
    ],
    meta: {
      simplified_label: simplified,
      queries_tested: result.queries_tested,
      confidence: buildConfidence([result.selected.quality.grade])
    }
  };
}

export async function estimateTransportEmission(input: TransportInput) {
  const simplified = simplifyTransportMode(input.mode);
  const tonneKm = (input.mass_kg / 1000) * input.distance_km;
  const result = await findBestFactor(buildTransportQueries(input.mode), "t.km");

  if (!result.selected) {
    throw new ServiceError(
      "FACTOR_NOT_FOUND",
      `Aucun facteur carbone valide n'a ete trouve pour le transport ${input.mode}.`,
      422
    );
  }

  const emission = tonneKm * result.selected.factor;

  return {
    total_kgco2e: emission,
    breakdown: [
      {
        poste: "transport",
        activity_data: tonneKm,
        activity_unit: "t.km",
        factor_value: result.selected.factor,
        factor_unit: result.selected.unit,
        emission_kgco2e: emission,
        query_used: result.query_used,
        quality_score: result.selected.quality.grade
      }
    ],
    factors: [
      {
        poste: "transport",
        factor_name: result.selected.name,
        factor_source: result.selected.source,
        factor_value: result.selected.factor,
        factor_unit: result.selected.unit,
        quality_score: result.selected.quality.grade
      }
    ],
    meta: {
      simplified_mode: simplified,
      tonne_km: tonneKm,
      queries_tested: result.queries_tested,
      confidence: buildConfidence([result.selected.quality.grade])
    }
  };
}

export async function estimateEnergyEmission(input: EnergyInput) {
  const result = await findBestFactor([input.label, `${input.label} kWh`, "électricité France"], "kwh");

  if (!result.selected) {
    throw new ServiceError(
      "FACTOR_NOT_FOUND",
      `Aucun facteur carbone valide n'a ete trouve pour l'energie ${input.label}.`,
      422
    );
  }

  const emission = input.kwh * result.selected.factor;

  return {
    total_kgco2e: emission,
    breakdown: [
      {
        poste: "energy",
        activity_data: input.kwh,
        activity_unit: "kWh",
        factor_value: result.selected.factor,
        factor_unit: result.selected.unit,
        emission_kgco2e: emission,
        query_used: result.query_used,
        quality_score: result.selected.quality.grade
      }
    ],
    factors: [
      {
        poste: "energy",
        factor_name: result.selected.name,
        factor_source: result.selected.source,
        factor_value: result.selected.factor,
        factor_unit: result.selected.unit,
        quality_score: result.selected.quality.grade
      }
    ],
    meta: {
      queries_tested: result.queries_tested,
      confidence: buildConfidence([result.selected.quality.grade])
    }
  };
}

export async function estimateFullProductEmission(input: FullProductInput) {
  const materialResults = await Promise.all(input.materials.map((item) => estimateMaterialEmission(item)));
  const transportResults = await Promise.all(input.transport.map((item) => estimateTransportEmission(item)));
  const energyResults = await Promise.all(input.energy.map((item) => estimateEnergyEmission(item)));

  const allResults = [...materialResults, ...transportResults, ...energyResults];
  const breakdown = allResults.flatMap((item) => item.breakdown);
  const factors = allResults.flatMap((item) => item.factors);
  const total = breakdown.reduce((sum, item) => sum + item.emission_kgco2e, 0);
  const scores = factors.map((item) => item.quality_score);

  return {
    article_name: input.article_name,
    total_kgco2e: total,
    breakdown,
    factors,
    meta: {
      confidence: scores.length > 0 ? buildConfidence(scores) : "Faible"
    }
  };
}
