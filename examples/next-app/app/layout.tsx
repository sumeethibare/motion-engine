import { Suspense } from "react";
import { MotionProvider, NavDrawer } from "motion-engine/next";
import "./globals.css";

const links = [
  { href: "/", label: "Home" },
  { href: "#skills", label: "Skills" },
] as const;

const labels: Record<string, string> = {
  "/": "Home",
};

const themeInit = `(function(){try{var s=localStorage.getItem("theme");var d=s?s==="dark":matchMedia("(prefers-color-scheme: dark)").matches;document.documentElement.dataset.theme=d?"dark":"light"}catch(e){document.documentElement.dataset.theme="light"}})()`;

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" data-scroll-behavior="smooth" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeInit }} />
      </head>
      <body>
        <MotionProvider labels={labels} monogram="ME">
          <Suspense
            fallback={
              <div
                className="fixed top-6 right-8 z-[200] size-[88px] max-[1100px]:right-6 max-[700px]:top-3.5 max-[700px]:right-[18px]"
                aria-hidden="true"
              />
            }
          >
            <NavDrawer links={links} email="hello@example.com" status="motion-engine v1.0.0" />
          </Suspense>
          <main>{children}</main>
        </MotionProvider>
      </body>
    </html>
  );
}
