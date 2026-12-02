import { ImageResponse } from "next/og";
import { createClient } from "@/lib/supabase/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  const supabase = await createClient();
  const { data: config } = await supabase.from("configuracoes_unidade").select("logo_url").eq("unidade", "oficina").single();

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          background: "#ffffff",
          borderRadius: 106,
        }}
      >
        {config?.logo_url ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={config.logo_url} width={370} height={370} style={{ objectFit: "contain" }} alt="" />
        ) : (
          <span style={{ color: "#2542b8", fontSize: 290, fontWeight: 700 }}>S</span>
        )}
      </div>
    ),
    { width: 512, height: 512 }
  );
}
