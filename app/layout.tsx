import type { Metadata } from "next";
import { Inter, Manrope } from "next/font/google";
import "./globals.css";
import { LocationProvider } from "@/contexts/LocationContext";
import { TemperatureUnitProvider } from "@/contexts/TemperatureUnitContext";
import { ThemeProvider } from "@/contexts/ThemeContext";
import Navbar from "@/components/Navbar";
import ConditionalFooter from "@/components/ConditionalFooter";
import PageTransition from "@/components/PageTransition";
import ServiceWorkerRegistrar from "@/components/ServiceWorkerRegistrar";

const inter = Inter({
  variable: "--font-inter",
  subsets: ["latin"],
  weight: ["400", "500", "600"],
});

const manrope = Manrope({
  variable: "--font-manrope",
  subsets: ["latin"],
  weight: ["600", "700"],
});

export const metadata: Metadata = {
  title: "Zonda - Weather Dashboard",
  description: "Zonda - A fluid observer of meteorological data",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="es"
      suppressHydrationWarning
      className={`${inter.variable} ${manrope.variable} h-full antialiased`}
    >
      <head>
        <script
          dangerouslySetInnerHTML={{
            __html: `(function(){try{var t=localStorage.getItem("zonda-theme");if(t!=="light"&&t!=="dark"&&t!=="system"){t="system";}var r=t;if(t==="system"){r=window.matchMedia("(prefers-color-scheme: dark)").matches?"dark":"light";}document.documentElement.setAttribute("data-theme",r);}catch(e){var r="light";try{r=window.matchMedia("(prefers-color-scheme: dark)").matches?"dark":"light";}catch(e2){}document.documentElement.setAttribute("data-theme",r);}})();`,
          }}
        />
        <link
          rel="stylesheet"
          href="https://fonts.googleapis.com/css2?family=Material+Symbols+Outlined:opsz,wght,FILL,GRAD@20..48,100..700,0..1,-50..200&display=swap"
        />
      </head>
      <body className="min-h-full flex flex-col">
        <ThemeProvider>
          <LocationProvider>
            <TemperatureUnitProvider>
              <Navbar />
              <PageTransition>{children}</PageTransition>
              <ConditionalFooter />
              <ServiceWorkerRegistrar />
            </TemperatureUnitProvider>
          </LocationProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}
