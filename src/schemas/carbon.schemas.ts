import { z } from "zod";

export const materialSchema = z.object({
  label: z.string().min(1),
  mass_kg: z.number().positive()
});

export const transportSchema = z.object({
  mode: z.string().min(1),
  distance_km: z.number().positive(),
  mass_kg: z.number().positive()
});

export const energySchema = z.object({
  label: z.string().min(1),
  kwh: z.number().positive()
});

export const fullProductSchema = z.object({
  article_name: z.string().min(1),
  materials: z.array(materialSchema).default([]),
  transport: z.array(transportSchema).default([]),
  energy: z.array(energySchema).default([])
});

export type MaterialInput = z.infer<typeof materialSchema>;
export type TransportInput = z.infer<typeof transportSchema>;
export type EnergyInput = z.infer<typeof energySchema>;
export type FullProductInput = z.infer<typeof fullProductSchema>;
