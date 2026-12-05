#!/usr/bin/env bash
# Crea las etiquetas del equipo de agentes en GitHub. Ejecutar UNA vez, con `gh auth login` hecho:
#   bash scripts/crear-etiquetas.sh
set -euo pipefail
repo="${1:-jonathangneis-sketch/obrapro-chile-erp}"
crear() { gh label create "$1" --repo "$repo" --color "$2" --description "$3" --force; }
crear "tarea"               "0E8A16" "Trabajo pedido al equipo de agentes"
crear "agente:claude"       "5319E7" "Le toca a Claude (backend, seguridad, normativa)"
crear "agente:opencode"     "1D76DB" "Le toca a OpenCode (lotes, pruebas de rutas)"
crear "agente:antigravity"  "FBCA04" "Le toca a Antigravity (pantallas, en el PC)"
crear "riesgo:alto"         "B60205" "Toca personal, dinero o cifras legales: revisión reforzada"
crear "necesita-dueno"      "D93F0B" "Espera una decisión o una llave del dueño"
crear "revision:codex"      "C5DEF5" "Pedir revisión independiente de Codex"
