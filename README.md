# MCP Carbone

Service HTTP de calcul carbone pour Hermes Carbone, branché sur la Base Carbone ADEME.

## Rôle

Ce repo expose un backend simple pour :

- estimer une matière
- estimer un transport
- estimer une énergie
- estimer un produit complet

Il n'embarque ni logique front, ni logique Agent Builder.

## Endpoints

| Méthode | Route |
|---|---|
| `GET` | `/health` |
| `GET` | `/debug` |
| `POST` | `/estimate_material_emission` |
| `POST` | `/estimate_transport_emission` |
| `POST` | `/estimate_energy_emission` |
| `POST` | `/estimate_full_product_emission` |

## Variables d'environnement

Voir `.env.example`.

Variables principales :

- `PORT`
- `LOG_LEVEL`
- `MCP_CARBONE_API_KEY`
- `ADEME_DATASET`
- `ADEME_BASE_URL`

## Démarrage local

```bash
npm install
npm run dev
```

## Build

```bash
npm run build
npm run start
```

## Exemple de requête

```bash
curl -X POST http://localhost:3000/estimate_full_product_emission \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer change_me" \
  -d '{
    "article_name": "Bouteille 75 cl",
    "materials": [{ "label": "verre", "mass_kg": 0.48 }],
    "transport": [{ "mode": "route", "distance_km": 220, "mass_kg": 0.48 }],
    "energy": [{ "label": "electricite France", "kwh": 0.12 }]
  }'
```

## Déploiement Railway

- Build command : `npm install && npm run build`
- Start command : `npm run start`
- Healthcheck path : `/health`
