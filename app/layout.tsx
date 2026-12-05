import type { Metadata, Viewport } from "next";
import { Inter, Space_Grotesk, Baloo_2, Sora } from "next/font/google";
import { Toaster } from "@/components/ui/sonner";
import { KeyboardInsetWatcher } from "@/components/layout/keyboard-inset-watcher";
import "./globals.css";

const inter = Inter({
  variable: "--font-inter",
  subsets: ["latin"],
});

const spaceGrotesk = Space_Grotesk({
  variable: "--font-space-grotesk",
  subsets: ["latin"],
  weight: ["500", "700"],
});

// Fonte arredondada e bem encorpada, só pra telas da VoltCity KIDS (quiosque
// na praça) — identidade própria, lúdica, separada do resto do app.
const baloo2 = Baloo_2({
  variable: "--font-baloo",
  subsets: ["latin"],
  weight: ["600", "700", "800"],
});

// Identidade visual da VoltLab (manual de marca) — a fonte Sora, única área
// que a usa. Carregada no documento todo (como a Baloo 2 da KIDS) e só
// aplicada de fato dentro de .voltlab-theme em globals.css.
const sora = Sora({
  variable: "--font-sora",
  subsets: ["latin"],
  weight: ["400", "500", "600", "700", "800"],
});

export const metadata: Metadata = {
  title: "SIGO Oficina",
  description: "Gestão de ordens de serviço, estoque, agenda e financeiro para oficinas de eletrodomésticos.",
  appleWebApp: {
    capable: true,
    // "default" pinta a barra de status de branco (opaco) — destoava muito
    // da maioria das telas do app, que são escuras (VoltLab, Locação, tela
    // de escolha de área). "black" mantém a mesma área reservada, só troca
    // a cor da barra.
    statusBarStyle: "black",
    title: "SIGO Oficina",
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#2542b8",
  // Sem isso, o teclado virtual simplesmente sobrepõe a tela (o viewport não
  // encolhe) — qualquer modal ancorado embaixo (como os diálogos no celular)
  // fica escondido atrás do teclado assim que um campo de texto é focado.
  interactiveWidget: "resizes-content",
};

const THEME_INIT_SCRIPT = `
(function () {
  try {
    var stored = localStorage.getItem("sigo-theme");
    var dark = stored ? stored === "dark" : window.matchMedia("(prefers-color-scheme: dark)").matches;
    if (dark) document.documentElement.classList.add("dark");
  } catch (e) {}
})();
`;

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="pt-BR" className={`${inter.variable} ${spaceGrotesk.variable} ${baloo2.variable} ${sora.variable} h-full antialiased`}>
      <body className="min-h-full font-sans">
        <script dangerouslySetInnerHTML={{ __html: THEME_INIT_SCRIPT }} />
        <KeyboardInsetWatcher />
        {children}
        <Toaster richColors position="top-right" />
      </body>
    </html>
  );
}
