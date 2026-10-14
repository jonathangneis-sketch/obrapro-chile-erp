(globalThis.TURBOPACK || (globalThis.TURBOPACK = [])).push([
  "object" == typeof document ? document.currentScript : void 0,
  563491,
  (r) => {
    "use strict";
    var e = r.i(843476),
      o = r.i(662537),
      i = r.i(271645);
    r.s([
      "default",
      0,
      function ({ error: r }) {
        return (
          (0, i.useEffect)(() => {
            o.captureException(r);
          }, [r]),
          (0, e.jsx)("html", {
            lang: "es",
            children: (0, e.jsx)("body", {
              children: (0, e.jsxs)("div", {
                style: {
                  padding: "2rem",
                  textAlign: "center",
                  fontFamily: "sans-serif",
                },
                children: [
                  (0, e.jsx)("h2", {
                    style: { color: "#DC2626" },
                    children: "Error Fatal Inesperado",
                  }),
                  (0, e.jsx)("p", {
                    children:
                      "Ocurrió un error crítico. Soporte técnico ha sido notificado.",
                  }),
                  (0, e.jsx)("button", {
                    onClick: () => window.location.reload(),
                    style: {
                      marginTop: "1rem",
                      padding: "0.5rem 1rem",
                      background: "#2D6BE4",
                      color: "white",
                      border: "none",
                      borderRadius: "4px",
                      cursor: "pointer",
                    },
                    children: "Recargar la aplicación",
                  }),
                ],
              }),
            }),
          })
        );
      },
    ]);
  },
]);
