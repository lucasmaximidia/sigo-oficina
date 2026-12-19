import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import type { Database } from "@/types/database";
import { AREA_COOKIE, areaValida, homeDaArea } from "@/lib/area";

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL || "https://placeholder.supabase.co";
const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || "placeholder-anon-key";

// Rotas acessíveis sem login: a tela de login, o site institucional público
// (raiz + assets estáticos em /site), a consulta de garantia por telefone, a
// verificação pública de garantia, o contrato de locação completo (acessados
// pelo cliente via QR code), a renovação de aluguel por link (mandado pelo
// WhatsApp) e o PDF do contrato (baixado da própria página pública, depois
// de assinado) — nenhuma exige conta no sistema. A rota do PDF (/api/locacao)
// também é usada pela equipe logada; a função da rota decide o que cada um
// pode baixar, aqui só liberamos o acesso sem redirecionar pro login.
// /api/webhooks é chamada por serviços externos (ex.: Notaas) sem cookie de
// sessão — cada rota ali dentro faz sua própria verificação (assinatura,
// segredo compartilhado etc.), não a sessão do usuário. /api/cron é chamada
// pelo Cron da Vercel, também sem cookie — valida sozinha o CRON_SECRET (ver
// app/api/cron/notificacoes/route.ts) e sem essa liberação aqui o Cron
// sempre caía no redirect pro login em vez de rodar. /api/kids/pix/webhook é
// a mesma situação, mas pro Mercado Pago (confirmação de pagamento Pix).
// /api/voltlab/testador é o testador de baterias (placa ESP32 na bancada),
// que não tem login — autentica com uma chave fixa própria (TESTADOR_KEY),
// verificada dentro da própria rota. /laudo é a página pública do laudo
// técnico (QR code na etiqueta impressa), igual à verificação de garantia.
const ROTAS_PUBLICAS = [
  "/login",
  "/",
  "/site",
  "/garantias/verificar",
  "/garantias/consultar",
  "/locacao/contrato",
  "/locacao/renovar",
  "/laudo",
  "/api/locacao",
  "/api/webhooks",
  "/api/cron",
  "/api/kids/pix/webhook",
  "/api/voltlab/testador",
];

function isRotaPublica(pathname: string) {
  return ROTAS_PUBLICAS.some((rota) => pathname === rota || pathname.startsWith(`${rota}/`));
}

export async function updateSession(request: NextRequest) {
  let response = NextResponse.next({ request });

  const supabase = createServerClient<Database>(supabaseUrl, supabaseAnonKey, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet) {
        cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value));
        response = NextResponse.next({ request });
        cookiesToSet.forEach(({ name, value, options }) => response.cookies.set(name, value, options));
      },
    },
  });

  // getUser() revalida o token direto com o Supabase Auth (ao contrário de
  // getSession(), que só lê o cookie local) — é a forma segura de checar
  // login dentro do middleware.
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user && !isRotaPublica(request.nextUrl.pathname)) {
    const loginUrl = request.nextUrl.clone();
    loginUrl.pathname = "/login";
    loginUrl.searchParams.set("redirect", request.nextUrl.pathname);
    return NextResponse.redirect(loginUrl);
  }

  // operador_kids só enxerga a tela de pagamento da VoltCity KIDS — qualquer
  // outra rota (inclusive o resto do app) manda de volta pra lá. É só a
  // navegação; o acesso de verdade é negado pelo RLS, não por este redirect.
  // /api/kids/pix também é liberado: é a própria tela de pagamento chamando
  // a rota que gera a cobrança, via fetch — um redirect aqui quebraria essa
  // chamada.
  if (user) {
    const { data: perfil } = await supabase.from("profiles").select("role").eq("id", user.id).single();
    const rotaLiberadaParaOperador =
      request.nextUrl.pathname.startsWith("/kids/pagamento") || request.nextUrl.pathname.startsWith("/api/kids/pix");
    if (perfil?.role === "operador_kids" && !rotaLiberadaParaOperador) {
      const kidsUrl = request.nextUrl.clone();
      kidsUrl.pathname = "/kids/pagamento";
      kidsUrl.search = "";
      return NextResponse.redirect(kidsUrl);
    }
  }

  // Depois do login, manda pra última área escolhida (cookie sigo_area);
  // sem cookie ainda (primeiro login, ou navegador novo), manda pra tela de
  // escolha de área em vez de supor "oficina" direto.
  if (user && (request.nextUrl.pathname === "/login" || request.nextUrl.pathname === "/")) {
    const cookieArea = request.cookies.get(AREA_COOKIE)?.value;
    const destino = request.nextUrl.clone();
    destino.pathname = areaValida(cookieArea) ? homeDaArea(cookieArea) : "/areas";
    destino.search = "";
    return NextResponse.redirect(destino);
  }

  return response;
}
