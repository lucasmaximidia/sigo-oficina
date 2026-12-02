-- VoltLab Etapa 2 (parte 2): configurações próprias por unidade.
--
-- `configuracoes` era uma linha única (`id = 1`) com tudo dentro: dados da
-- empresa, garantia, etiquetas, dashboard, NFSe e push. Pedido do usuário:
-- a VoltLab precisa ter SEU PRÓPRIO nome/logo (documentos), regras de
-- garantia e modelo de etiquetas — o resto (quais cards aparecem no
-- Dashboard, configuração de NFSe, horário dos avisos push) continua
-- compartilhado entre as duas unidades, sem motivo pra duplicar.
--
-- Por isso os campos saem de `configuracoes` (que continua como linha única
-- global, só com o que sobrou) e viram uma tabela nova `configuracoes_unidade`,
-- com uma linha por unidade. A linha da VoltLab nasce como cópia exata da
-- Oficina (nunca em branco) — o usuário troca o que quiser depois pela
-- tela de Configurações, já dentro da área da VoltLab.
create table public.configuracoes_unidade (
  unidade text primary key check (unidade in ('oficina', 'voltlab')),
  nome_empresa text not null default 'Minha Oficina',
  cnpj text,
  telefone text,
  endereco text,
  logo_url text,
  garantia_prazo_dias integer not null default 90,
  garantia_tipo_cobertura text not null default 'Garantia Total (Peças e Mão de Obra)',
  garantia_texto_padrao text,
  garantia_alerta_dias integer not null default 7,
  garantia_logo_certificado_url text,
  garantia_assinatura_digital boolean not null default true,
  garantia_qrcode boolean not null default false,
  etiqueta_logo_url text,
  etiqueta_peca_config jsonb not null default '{
    "campos": [
      { "id": "nome", "visivel": true, "alinhamento": "left", "tamanhoFonte": "grande" },
      { "id": "codigo", "visivel": true, "alinhamento": "left", "tamanhoFonte": "pequena" },
      { "id": "preco_venda", "visivel": true, "alinhamento": "center", "tamanhoFonte": "grande" }
    ],
    "alturaMm": 30,
    "mostrarLogo": true
  }'::jsonb,
  etiqueta_os_config jsonb not null default '{
    "campos": [
      { "id": "cliente_nome", "visivel": true, "alinhamento": "center", "tamanhoFonte": "grande" },
      { "id": "cliente_telefone", "visivel": true, "alinhamento": "center", "tamanhoFonte": "media" },
      { "id": "equipamento", "visivel": true, "alinhamento": "center", "tamanhoFonte": "media" },
      { "id": "defeito", "visivel": true, "alinhamento": "center", "tamanhoFonte": "media" },
      { "id": "data_entrada", "visivel": true, "alinhamento": "left", "tamanhoFonte": "pequena" },
      { "id": "numero_os", "visivel": true, "alinhamento": "left", "tamanhoFonte": "pequena" }
    ],
    "alturaMm": 80,
    "mostrarLogo": true
  }'::jsonb,
  etiqueta_autorizada_config jsonb not null default '{
    "campos": [
      { "id": "cliente_nome", "visivel": true, "alinhamento": "center", "tamanhoFonte": "media" },
      { "id": "cliente_telefone", "visivel": true, "alinhamento": "center", "tamanhoFonte": "pequena" },
      { "id": "produto", "visivel": true, "alinhamento": "center", "tamanhoFonte": "media" },
      { "id": "numero_serie", "visivel": true, "alinhamento": "left", "tamanhoFonte": "media" },
      { "id": "referencia", "visivel": true, "alinhamento": "left", "tamanhoFonte": "media" },
      { "id": "numero_os_autorizada", "visivel": true, "alinhamento": "left", "tamanhoFonte": "pequena" },
      { "id": "data_entrada", "visivel": true, "alinhamento": "left", "tamanhoFonte": "pequena" }
    ],
    "alturaMm": 80,
    "mostrarLogo": true
  }'::jsonb,
  updated_at timestamptz not null default now()
);

alter table public.configuracoes_unidade enable row level security;

create policy "Acesso total para usuarios autenticados" on public.configuracoes_unidade
  for all to authenticated using (true) with check (true);

create trigger set_updated_at before update on public.configuracoes_unidade
  for each row execute function set_updated_at();

insert into public.configuracoes_unidade (
  unidade, nome_empresa, cnpj, telefone, endereco, logo_url,
  garantia_prazo_dias, garantia_tipo_cobertura, garantia_texto_padrao, garantia_alerta_dias,
  garantia_logo_certificado_url, garantia_assinatura_digital, garantia_qrcode,
  etiqueta_logo_url, etiqueta_peca_config, etiqueta_os_config, etiqueta_autorizada_config, updated_at
)
select
  'oficina', nome_empresa, cnpj, telefone, endereco, logo_url,
  garantia_prazo_dias, garantia_tipo_cobertura, garantia_texto_padrao, garantia_alerta_dias,
  garantia_logo_certificado_url, garantia_assinatura_digital, garantia_qrcode,
  etiqueta_logo_url, etiqueta_peca_config, etiqueta_os_config, etiqueta_autorizada_config, updated_at
from public.configuracoes where id = 1;

insert into public.configuracoes_unidade (
  unidade, nome_empresa, cnpj, telefone, endereco, logo_url,
  garantia_prazo_dias, garantia_tipo_cobertura, garantia_texto_padrao, garantia_alerta_dias,
  garantia_logo_certificado_url, garantia_assinatura_digital, garantia_qrcode,
  etiqueta_logo_url, etiqueta_peca_config, etiqueta_os_config, etiqueta_autorizada_config, updated_at
)
select
  'voltlab', nome_empresa, cnpj, telefone, endereco, logo_url,
  garantia_prazo_dias, garantia_tipo_cobertura, garantia_texto_padrao, garantia_alerta_dias,
  garantia_logo_certificado_url, garantia_assinatura_digital, garantia_qrcode,
  etiqueta_logo_url, etiqueta_peca_config, etiqueta_os_config, etiqueta_autorizada_config, updated_at
from public.configuracoes where id = 1;

alter table public.configuracoes
  drop column nome_empresa,
  drop column cnpj,
  drop column telefone,
  drop column endereco,
  drop column logo_url,
  drop column garantia_prazo_dias,
  drop column garantia_tipo_cobertura,
  drop column garantia_texto_padrao,
  drop column garantia_alerta_dias,
  drop column garantia_logo_certificado_url,
  drop column garantia_assinatura_digital,
  drop column garantia_qrcode,
  drop column etiqueta_logo_url,
  drop column etiqueta_peca_config,
  drop column etiqueta_os_config,
  drop column etiqueta_autorizada_config;
