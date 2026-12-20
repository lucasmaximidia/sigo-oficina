#!/usr/bin/env bash
# Exemplos de curl pra cada ação do contrato do testador de baterias VoltLab
# (ver app/api/voltlab/testador/route.ts). Uso:
#
#   TESTADOR_URL="https://sigo.example.com/api/voltlab/testador" \
#   TESTADOR_KEY="o-valor-configurado-na-vercel" \
#   ./scripts/voltlab-testador-curl.sh heartbeat
#
# Rode sem argumento pra ver a lista de ações disponíveis. TESTE_ID é gerado
# na primeira chamada de "iniciar" e reaproveitado pelas ações seguintes
# (leituras, estado, finalizar, bat_res) — troque pelo id real que você usar.

set -euo pipefail

URL="${TESTADOR_URL:?defina TESTADOR_URL}"
KEY="${TESTADOR_KEY:?defina TESTADOR_KEY}"
TESTE_ID="${TESTE_ID:-$(cat /proc/sys/kernel/random/uuid 2>/dev/null || python3 -c 'import uuid; print(uuid.uuid4())')}"

req() {
  curl -sS -X POST "$URL" \
    -H "Content-Type: application/json" \
    -H "x-testador-key: $KEY" \
    --data-binary @- \
    -w '\n%{http_code}\n'
}

acao="${1:-}"
case "$acao" in
  heartbeat)
    req <<JSON
{"acao":"heartbeat","testador":"bancada-1","firmware":"3.0.0","rssi":-61,
 "estado":"livre","teste_id":null,"v":19.55,"i":0.8}
JSON
    ;;

  comando_ok)
    comando_id="${2:?passe o id do comando como segundo argumento}"
    req <<JSON
{"acao":"comando_ok","testador":"bancada-1","comando_id":"$comando_id","resultado":"executado","detalhe":""}
JSON
    ;;

  listar_os)
    req <<JSON
{"acao":"listar_os","testador":"bancada-1"}
JSON
    ;;

  iniciar)
    os_id="${2:-null}"
    [ "$os_id" != "null" ] && os_id="\"$os_id\""
    req <<JSON
{"acao":"iniciar","testador":"bancada-1","teste_id":"$TESTE_ID","os_id":$os_id,
 "tipo_bateria":"ferramenta","quimica":"li-ion","serie":5,"paralelo":2,"cap_nominal_ah":4.0,
 "tipo_teste":"capacidade","corrente_a":0.8,"corte_v":15.0,"limite_min":420,"tensao_inicial_v":20.05}
JSON
    echo "TESTE_ID usado: $TESTE_ID" >&2
    ;;

  iniciar_dinamico)
    os_id="${2:-null}"
    [ "$os_id" != "null" ] && os_id="\"$os_id\""
    req <<JSON
{"acao":"iniciar","testador":"bancada-1","teste_id":"$TESTE_ID","os_id":$os_id,
 "tipo_bateria":"ferramenta","quimica":"li-ion","serie":5,"paralelo":2,"cap_nominal_ah":4.0,
 "tipo_teste":"dinamico","corrente_min_a":0.8,"corrente_max_a":4.0,"tensao_inicial_v":20.05}
JSON
    echo "TESTE_ID usado: $TESTE_ID" >&2
    ;;

  leituras)
    req <<JSON
{"acao":"leituras","testador":"bancada-1","teste_id":"$TESTE_ID",
 "leituras":[[120,19.85,0.8,26.7,0.53,41],[125,19.85,0.8,27.8,0.55,41]]}
JSON
    ;;

  estado)
    status="${2:-pausado}"
    req <<JSON
{"acao":"estado","testador":"bancada-1","teste_id":"$TESTE_ID","status":"$status","origem":"bancada","t_s":3640,"mah":812,"wh":16.1}
JSON
    ;;

  finalizar)
    req <<JSON
{"acao":"finalizar","testador":"bancada-1","teste_id":"$TESTE_ID","motivo_fim":"corte",
 "cap_mah":3640,"energia_wh":66.5,"duracao_s":16380,"temp_max_c":48,
 "tensao_inicial_v":20.05,"tensao_final_v":15.0,"corrente_media_a":0.8,
 "saude_pct":91.0,"resultado":"aprovada"}
JSON
    ;;

  finalizar_dinamico)
    bms="${2:-false}"
    req <<JSON
{"acao":"finalizar","testador":"bancada-1","teste_id":"$TESTE_ID","motivo_fim":"completo",
 "cap_mah":410,"energia_wh":8.1,"duracao_s":540,"temp_max_c":47,
 "tensao_inicial_v":20.15,"tensao_final_v":19.4,"corrente_media_a":2.3,
 "saude_pct":null,"resultado":"informativo","tensao_repouso_v":20.15,"tensao_recuperacao_v":19.95,
 "ir_mohm":118,"queda_max_v":0.85,"corrente_min_a":0.8,"corrente_max_a":4.0,"bms_cortou":$bms,
 "bms_corrente_a":$([ "$bms" = "true" ] && echo 3.2 || echo null),
 "degraus":[[0.8,19.95],[1.6,19.85],[2.4,19.75],[3.2,19.65],[4.0,19.55]],
 "pulsos":[[19.45,19.8],[19.45,19.75]]}
JSON
    ;;

  bat_res)
    mohm="${2:-392}"
    req <<JSON
{"acao":"bat_res","testador":"bancada-1","teste_id":"$TESTE_ID","mohm":$mohm}
JSON
    ;;

  *)
    echo "Uso: $0 <acao> [argumento]" >&2
    echo "Ações: heartbeat | comando_ok <comando_id> | listar_os | iniciar [os_id] | iniciar_dinamico [os_id] | leituras | estado [em_andamento|pausado] | finalizar | finalizar_dinamico [true|false] | bat_res [mohm]" >&2
    exit 1
    ;;
esac
