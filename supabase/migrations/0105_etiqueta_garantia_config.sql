-- Novo tipo de etiqueta: garantia (identificação do cliente + validade da
-- garantia), impressa a partir de uma OS finalizada. Segue o mesmo padrão
-- configurável das etiquetas de peça/OS/autorizada.
alter table public.configuracoes_unidade
  add column if not exists etiqueta_garantia_config jsonb not null default '{
    "alturaMm": 60,
    "mostrarLogo": true,
    "logoAlturaPx": 150,
    "mostrarDivisorCabecalho": false,
    "campos": [
      { "id": "cliente_nome", "visivel": true, "alinhamento": "center", "tamanhoFonte": "grande", "compartilharLinha": false, "mostrarDivisorDepois": false, "espacamentoDepoisPx": 14 },
      { "id": "equipamento", "visivel": true, "alinhamento": "center", "tamanhoFonte": "media", "compartilharLinha": false, "mostrarDivisorDepois": false, "espacamentoDepoisPx": 14 },
      { "id": "validade_garantia", "visivel": true, "alinhamento": "center", "tamanhoFonte": "grande", "compartilharLinha": false, "mostrarDivisorDepois": false, "espacamentoDepoisPx": 14 },
      { "id": "numero_os", "visivel": true, "alinhamento": "left", "tamanhoFonte": "pequena", "compartilharLinha": true, "mostrarDivisorDepois": false, "espacamentoDepoisPx": 14 },
      { "id": "cliente_telefone", "visivel": true, "alinhamento": "left", "tamanhoFonte": "pequena", "compartilharLinha": false, "mostrarDivisorDepois": false, "espacamentoDepoisPx": 14 }
    ]
  }'::jsonb;
