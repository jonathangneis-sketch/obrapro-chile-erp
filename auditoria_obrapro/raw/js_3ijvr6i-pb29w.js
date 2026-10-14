(globalThis.TURBOPACK || (globalThis.TURBOPACK = [])).push([
  "object" == typeof document ? document.currentScript : void 0,
  88653,
  (e) => {
    "use strict";
    var t = e.i(843476),
      r = e.i(271645),
      a = e.i(231178),
      o = e.i(947414),
      i = e.i(674008),
      s = e.i(821476),
      n = e.i(772846),
      l = r,
      c = e.i(737806);
    function u(e, t) {
      if ("function" == typeof e) return e(t);
      null != e && (e.current = t);
    }
    class d extends l.Component {
      getSnapshotBeforeUpdate(e) {
        let t = this.props.childRef.current;
        if (
          (0, n.isHTMLElement)(t) &&
          e.isPresent &&
          !this.props.isPresent &&
          !1 !== this.props.pop
        ) {
          let e = t.offsetParent,
            r = ((0, n.isHTMLElement)(e) && e.offsetWidth) || 0,
            a = ((0, n.isHTMLElement)(e) && e.offsetHeight) || 0,
            o = getComputedStyle(t),
            i = this.props.sizeRef.current;
          ((i.height = parseFloat(o.height)),
            (i.width = parseFloat(o.width)),
            (i.top = t.offsetTop),
            (i.left = t.offsetLeft),
            (i.right = r - i.width - i.left),
            (i.bottom = a - i.height - i.top));
        }
        return null;
      }
      componentDidUpdate() {}
      render() {
        return this.props.children;
      }
    }
    function p({
      children: e,
      isPresent: a,
      anchorX: o,
      anchorY: i,
      root: s,
      pop: n,
    }) {
      let h = (0, l.useId)(),
        m = (0, l.useRef)(null),
        f = (0, l.useRef)({
          width: 0,
          height: 0,
          top: 0,
          left: 0,
          right: 0,
          bottom: 0,
        }),
        { nonce: y } = (0, l.useContext)(c.MotionConfigContext),
        k = (function (...e) {
          return r.useCallback(
            (function (...e) {
              return (t) => {
                let r = !1,
                  a = e.map((e) => {
                    let a = u(e, t);
                    return (r || "function" != typeof a || (r = !0), a);
                  });
                if (r)
                  return () => {
                    for (let t = 0; t < a.length; t++) {
                      let r = a[t];
                      "function" == typeof r ? r() : u(e[t], null);
                    }
                  };
              };
            })(...e),
            e,
          );
        })(m, e.props?.ref ?? e?.ref);
      return (
        (0, l.useInsertionEffect)(() => {
          let {
            width: e,
            height: t,
            top: r,
            left: l,
            right: c,
            bottom: u,
          } = f.current;
          if (a || !1 === n || !m.current || !e || !t) return;
          let d = "left" === o ? `left: ${l}` : `right: ${c}`,
            p = "bottom" === i ? `bottom: ${u}` : `top: ${r}`;
          m.current.dataset.motionPopId = h;
          let k = document.createElement("style");
          y && (k.nonce = y);
          let g = s ?? document.head;
          return (
            g.appendChild(k),
            k.sheet &&
              k.sheet.insertRule(`
          [data-motion-pop-id="${h}"] {
            position: absolute !important;
            width: ${e}px !important;
            height: ${t}px !important;
            ${d}px !important;
            ${p}px !important;
          }
        `),
            () => {
              (m.current?.removeAttribute("data-motion-pop-id"),
                g.contains(k) && g.removeChild(k));
            }
          );
        }, [a]),
        (0, t.jsx)(d, {
          isPresent: a,
          childRef: m,
          sizeRef: f,
          pop: n,
          children: !1 === n ? e : l.cloneElement(e, { ref: k }),
        })
      );
    }
    let h = ({
      children: e,
      initial: a,
      isPresent: i,
      onExitComplete: n,
      custom: l,
      presenceAffectsLayout: c,
      mode: u,
      anchorX: d,
      anchorY: h,
      root: f,
    }) => {
      let y = (0, o.useConstant)(m),
        k = (0, r.useId)(),
        g = !0,
        C = (0, r.useMemo)(
          () => (
            (g = !1),
            {
              id: k,
              initial: a,
              isPresent: i,
              custom: l,
              onExitComplete: (e) => {
                for (let t of (y.set(e, !0), y.values())) if (!t) return;
                n && n();
              },
              register: (e) => (y.set(e, !1), () => y.delete(e)),
            }
          ),
          [i, y, n],
        );
      return (
        c && g && (C = { ...C }),
        (0, r.useMemo)(() => {
          y.forEach((e, t) => y.set(t, !1));
        }, [i]),
        r.useEffect(() => {
          i || y.size || !n || n();
        }, [i]),
        (e = (0, t.jsx)(p, {
          pop: "popLayout" === u,
          isPresent: i,
          anchorX: d,
          anchorY: h,
          root: f,
          children: e,
        })),
        (0, t.jsx)(s.PresenceContext.Provider, { value: C, children: e })
      );
    };
    function m() {
      return new Map();
    }
    var f = e.i(464978);
    let y = (e) => e.key || "";
    function k(e) {
      let t = [];
      return (
        r.Children.forEach(e, (e) => {
          (0, r.isValidElement)(e) && t.push(e);
        }),
        t
      );
    }
    e.s(
      [
        "AnimatePresence",
        0,
        ({
          children: e,
          custom: s,
          initial: n = !0,
          onExitComplete: l,
          presenceAffectsLayout: c = !0,
          mode: u = "sync",
          propagate: d = !1,
          anchorX: p = "left",
          anchorY: m = "top",
          root: g,
        }) => {
          let [C, x] = (0, f.usePresence)(d),
            v = (0, r.useMemo)(() => k(e), [e]),
            b = d && !C ? [] : v.map(y),
            M = (0, r.useRef)(!0),
            P = (0, r.useRef)(v),
            w = (0, o.useConstant)(() => new Map()),
            A = (0, r.useRef)(new Set()),
            [E, L] = (0, r.useState)(v),
            [z, R] = (0, r.useState)(v);
          (0, i.useIsomorphicLayoutEffect)(() => {
            ((M.current = !1), (P.current = v));
            for (let e = 0; e < z.length; e++) {
              let t = y(z[e]);
              b.includes(t)
                ? (w.delete(t), A.current.delete(t))
                : !0 !== w.get(t) && w.set(t, !1);
            }
          }, [z, b.length, b.join("-")]);
          let H = [];
          if (v !== E) {
            let e = [...v];
            for (let t = 0; t < z.length; t++) {
              let r = z[t],
                a = y(r);
              b.includes(a) || (e.splice(t, 0, r), H.push(r));
            }
            return ("wait" === u && H.length && (e = H), R(k(e)), L(v), null);
          }
          let { forceRender: j } = (0, r.useContext)(a.LayoutGroupContext);
          return (0, t.jsx)(t.Fragment, {
            children: z.map((e) => {
              let r = y(e),
                a = (!d || !!C) && (v === z || b.includes(r));
              return (0, t.jsx)(
                h,
                {
                  isPresent: a,
                  initial: (!M.current || !!n) && void 0,
                  custom: s,
                  presenceAffectsLayout: c,
                  mode: u,
                  root: g,
                  onExitComplete: a
                    ? void 0
                    : () => {
                        if (A.current.has(r) || !w.has(r)) return;
                        (A.current.add(r), w.set(r, !0));
                        let e = !0;
                        (w.forEach((t) => {
                          t || (e = !1);
                        }),
                          e && (j?.(), R(P.current), d && x?.(), l && l()));
                      },
                  anchorX: p,
                  anchorY: m,
                  children: e,
                },
                r,
              );
            }),
          });
        },
      ],
      88653,
    );
  },
  505014,
  (e) => {
    "use strict";
    var t = e.i(271645),
      r = e.i(871987),
      a = e.i(388973),
      o = e.i(396661);
    let i = (0, t.createContext)({}),
      s = (0, t.forwardRef)(
        (
          {
            color: e,
            size: s,
            strokeWidth: n,
            absoluteStrokeWidth: l,
            className: c = "",
            children: u,
            iconNode: d,
            ...p
          },
          h,
        ) => {
          let {
              size: m = 24,
              strokeWidth: f = 2,
              absoluteStrokeWidth: y = !1,
              color: k = "currentColor",
              className: g = "",
            } = (0, t.useContext)(i) ?? {},
            C = (l ?? y) ? (24 * Number(n ?? f)) / Number(s ?? m) : (n ?? f);
          return (0, t.createElement)(
            "svg",
            {
              ref: h,
              ...r.default,
              width: s ?? m ?? r.default.width,
              height: s ?? m ?? r.default.height,
              stroke: e ?? k,
              strokeWidth: C,
              className: (0, o.mergeClasses)("lucide", g, c),
              ...(!u && !(0, a.hasA11yProp)(p) && { "aria-hidden": "true" }),
              ...p,
            },
            [
              ...d.map(([e, r]) => (0, t.createElement)(e, r)),
              ...(Array.isArray(u) ? u : [u]),
            ],
          );
        },
      );
    e.s(["default", 0, s], 505014);
  },
  456420,
  (e) => {
    "use strict";
    var t = e.i(271645),
      r = e.i(396661);
    let a = (e) => {
      let t = e.replace(/^([A-Z])|[\s-_]+(\w)/g, (e, t, r) =>
        r ? r.toUpperCase() : t.toLowerCase(),
      );
      return t.charAt(0).toUpperCase() + t.slice(1);
    };
    var o = e.i(505014);
    e.s(
      [
        "default",
        0,
        (e, i) => {
          let s = (0, t.forwardRef)(({ className: s, ...n }, l) =>
            (0, t.createElement)(o.default, {
              ref: l,
              iconNode: i,
              className: (0, r.mergeClasses)(
                `lucide-${a(e)
                  .replace(/([a-z0-9])([A-Z])/g, "$1-$2")
                  .toLowerCase()}`,
                `lucide-${e}`,
                s,
              ),
              ...n,
            }),
          );
          return ((s.displayName = a(e)), s);
        },
      ],
      456420,
    );
  },
  871987,
  388973,
  (e) => {
    "use strict";
    (e.s(
      [
        "default",
        0,
        {
          xmlns: "http://www.w3.org/2000/svg",
          width: 24,
          height: 24,
          viewBox: "0 0 24 24",
          fill: "none",
          stroke: "currentColor",
          strokeWidth: 2,
          strokeLinecap: "round",
          strokeLinejoin: "round",
        },
      ],
      871987,
    ),
      e.s(
        [
          "hasA11yProp",
          0,
          (e) => {
            for (let t in e)
              if (t.startsWith("aria-") || "role" === t || "title" === t)
                return !0;
            return !1;
          },
        ],
        388973,
      ));
  },
  768877,
  (e) => {
    "use strict";
    let t = (0, e.i(456420).default)("arrow-right", [
      ["path", { d: "M5 12h14", key: "1ays0h" }],
      ["path", { d: "m12 5 7 7-7 7", key: "xquz4c" }],
    ]);
    e.s(["ArrowRight", 0, t], 768877);
  },
  749803,
  (e) => {
    "use strict";
    let t = (0, e.i(456420).default)("chart-column", [
      ["path", { d: "M3 3v16a2 2 0 0 0 2 2h16", key: "c24i48" }],
      ["path", { d: "M18 17V9", key: "2bz60n" }],
      ["path", { d: "M13 17V5", key: "1frdt8" }],
      ["path", { d: "M8 17v-3", key: "17ska0" }],
    ]);
    e.s(["BarChart3", 0, t], 749803);
  },
  689664,
  (e) => {
    "use strict";
    let t = (0, e.i(456420).default)("check", [
      ["path", { d: "M20 6 9 17l-5-5", key: "1gmf2c" }],
    ]);
    e.s(["Check", 0, t], 689664);
  },
  716327,
  (e) => {
    "use strict";
    let t = (0, e.i(456420).default)("chevron-down", [
      ["path", { d: "m6 9 6 6 6-6", key: "qrunsl" }],
    ]);
    e.s(["ChevronDown", 0, t], 716327);
  },
  548161,
  (e) => {
    "use strict";
    let t = (0, e.i(456420).default)("circle-check-big", [
      ["path", { d: "M21.801 10A10 10 0 1 1 17 3.335", key: "yps3ct" }],
      ["path", { d: "m9 11 3 3L22 4", key: "1pflzl" }],
    ]);
    e.s(["CheckCircle", 0, t], 548161);
  },
  551757,
  (e) => {
    "use strict";
    let t = (0, e.i(456420).default)("circle-check", [
      ["circle", { cx: "12", cy: "12", r: "10", key: "1mglay" }],
      ["path", { d: "m9 12 2 2 4-4", key: "dzmm74" }],
    ]);
    e.s(["CheckCircle2", 0, t], 551757);
  },
  474544,
  (e) => {
    "use strict";
    let t = (0, e.i(456420).default)("clock", [
      ["circle", { cx: "12", cy: "12", r: "10", key: "1mglay" }],
      ["path", { d: "M12 6v6l4 2", key: "mmk7yg" }],
    ]);
    e.s(["Clock", 0, t], 474544);
  },
  995774,
  (e) => {
    "use strict";
    let t = (0, e.i(456420).default)("file-pen-line", [
      [
        "path",
        {
          d: "M14.364 13.634a2 2 0 0 0-.506.854l-.837 2.87a.5.5 0 0 0 .62.62l2.87-.837a2 2 0 0 0 .854-.506l4.013-4.009a1 1 0 0 0-3.004-3.004z",
          key: "ukzhwg",
        },
      ],
      ["path", { d: "M14.487 7.858A1 1 0 0 1 14 7V2", key: "1klhew" }],
      [
        "path",
        {
          d: "M20 19.645V20a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h8a2.4 2.4 0 0 1 1.704.706l2.516 2.516",
          key: "rxaxab",
        },
      ],
      ["path", { d: "M8 18h1", key: "13wk12" }],
    ]);
    e.s(["FileSignature", 0, t], 995774);
  },
  226091,
  (e) => {
    "use strict";
    let t = (0, e.i(456420).default)("file-text", [
      [
        "path",
        {
          d: "M6 22a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h8a2.4 2.4 0 0 1 1.704.706l3.588 3.588A2.4 2.4 0 0 1 20 8v12a2 2 0 0 1-2 2z",
          key: "1oefj6",
        },
      ],
      ["path", { d: "M14 2v5a1 1 0 0 0 1 1h5", key: "wfsgrz" }],
      ["path", { d: "M10 9H8", key: "b1mrlr" }],
      ["path", { d: "M16 13H8", key: "t4e002" }],
      ["path", { d: "M16 17H8", key: "z1uh3a" }],
    ]);
    e.s(["FileText", 0, t], 226091);
  },
  826970,
  (e) => {
    "use strict";
    let t = (0, e.i(456420).default)("hard-hat", [
      [
        "path",
        { d: "M10 10V5a1 1 0 0 1 1-1h2a1 1 0 0 1 1 1v5", key: "1p9q5i" },
      ],
      ["path", { d: "M14 6a6 6 0 0 1 6 6v3", key: "1hnv84" }],
      ["path", { d: "M4 15v-3a6 6 0 0 1 6-6", key: "9ciidu" }],
      [
        "rect",
        { x: "2", y: "15", width: "20", height: "4", rx: "1", key: "g3x8cw" },
      ],
    ]);
    e.s(["HardHat", 0, t], 826970);
  },
  281548,
  (e) => {
    "use strict";
    let t = (0, e.i(456420).default)("headphones", [
      [
        "path",
        {
          d: "M3 14h3a2 2 0 0 1 2 2v3a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-7a9 9 0 0 1 18 0v7a2 2 0 0 1-2 2h-1a2 2 0 0 1-2-2v-3a2 2 0 0 1 2-2h3",
          key: "1xhozi",
        },
      ],
    ]);
    e.s(["Headphones", 0, t], 281548);
  },
  632781,
  (e) => {
    "use strict";
    let t = (0, e.i(456420).default)("loader-circle", [
      ["path", { d: "M21 12a9 9 0 1 1-6.219-8.56", key: "13zald" }],
    ]);
    e.s(["Loader2", 0, t], 632781);
  },
  806537,
  (e) => {
    "use strict";
    let t = (0, e.i(456420).default)("lock", [
      [
        "rect",
        {
          width: "18",
          height: "11",
          x: "3",
          y: "11",
          rx: "2",
          ry: "2",
          key: "1w4ew1",
        },
      ],
      ["path", { d: "M7 11V7a5 5 0 0 1 10 0v4", key: "fwvmzm" }],
    ]);
    e.s(["Lock", 0, t], 806537);
  },
  96315,
  (e) => {
    "use strict";
    let t = (0, e.i(456420).default)("mail", [
      ["path", { d: "m22 7-8.991 5.727a2 2 0 0 1-2.009 0L2 7", key: "132q7q" }],
      [
        "rect",
        { x: "2", y: "4", width: "20", height: "16", rx: "2", key: "izxlao" },
      ],
    ]);
    e.s(["Mail", 0, t], 96315);
  },
  420865,
  (e) => {
    "use strict";
    let t = (0, e.i(456420).default)("map-pin", [
      [
        "path",
        {
          d: "M20 10c0 4.993-5.539 10.193-7.399 11.799a1 1 0 0 1-1.202 0C9.539 20.193 4 14.993 4 10a8 8 0 0 1 16 0",
          key: "1r0f0z",
        },
      ],
      ["circle", { cx: "12", cy: "10", r: "3", key: "ilqhr7" }],
    ]);
    e.s(["MapPin", 0, t], 420865);
  },
  593583,
  (e) => {
    "use strict";
    let t = (0, e.i(456420).default)("menu", [
      ["path", { d: "M4 5h16", key: "1tepv9" }],
      ["path", { d: "M4 12h16", key: "1lakjw" }],
      ["path", { d: "M4 19h16", key: "1djgab" }],
    ]);
    e.s(["Menu", 0, t], 593583);
  },
  575387,
  (e) => {
    "use strict";
    let t = (0, e.i(456420).default)("phone", [
      [
        "path",
        {
          d: "M13.832 16.568a1 1 0 0 0 1.213-.303l.355-.465A2 2 0 0 1 17 15h3a2 2 0 0 1 2 2v3a2 2 0 0 1-2 2A18 18 0 0 1 2 4a2 2 0 0 1 2-2h3a2 2 0 0 1 2 2v3a2 2 0 0 1-.8 1.6l-.468.351a1 1 0 0 0-.292 1.233 14 14 0 0 0 6.392 6.384",
          key: "9njp5v",
        },
      ],
    ]);
    e.s(["Phone", 0, t], 575387);
  },
  584026,
  (e) => {
    "use strict";
    let t = (0, e.i(456420).default)("shield-check", [
      [
        "path",
        {
          d: "M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.67-.01C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1z",
          key: "oel41y",
        },
      ],
      ["path", { d: "m9 12 2 2 4-4", key: "dzmm74" }],
    ]);
    e.s(["ShieldCheck", 0, t], 584026);
  },
  879758,
  (e) => {
    "use strict";
    let t = (0, e.i(456420).default)("trending-down", [
      ["path", { d: "M16 17h6v-6", key: "t6n2it" }],
      ["path", { d: "m22 17-8.5-8.5-5 5L2 7", key: "x473p" }],
    ]);
    e.s(["TrendingDown", 0, t], 879758);
  },
  882303,
  (e) => {
    "use strict";
    let t = (0, e.i(456420).default)("users", [
      [
        "path",
        { d: "M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2", key: "1yyitq" },
      ],
      ["path", { d: "M16 3.128a4 4 0 0 1 0 7.744", key: "16gr8j" }],
      ["path", { d: "M22 21v-2a4 4 0 0 0-3-3.87", key: "kshegd" }],
      ["circle", { cx: "9", cy: "7", r: "4", key: "nufk8" }],
    ]);
    e.s(["Users", 0, t], 882303);
  },
  814387,
  (e) => {
    "use strict";
    let t = (0, e.i(456420).default)("x", [
      ["path", { d: "M18 6 6 18", key: "1bl5f8" }],
      ["path", { d: "m6 6 12 12", key: "d8bk6v" }],
    ]);
    e.s(["default", 0, t]);
  },
  263676,
  (e) => {
    "use strict";
    var t = e.i(814387);
    e.s(["X", () => t.default]);
  },
  396661,
  (e) => {
    "use strict";
    e.s([
      "mergeClasses",
      0,
      (...e) =>
        e
          .filter((e, t, r) => !!e && "" !== e.trim() && r.indexOf(e) === t)
          .join(" ")
          .trim(),
    ]);
  },
  796879,
  (e) => {
    "use strict";
    var t = e.i(843476);
    let r = {
      completo: { src: "/marca/obrapro-logo.svg", proporcion: 1876 / 375 },
      logotipo: { src: "/marca/obrapro-logotipo.svg", proporcion: 1876 / 375 },
      isotipo: { src: "/marca/obrapro-isotipo.svg", proporcion: 575 / 375 },
    };
    e.s([
      "ObraProLogo",
      0,
      function ({
        variante: e = "completo",
        alto: a = 32,
        className: o = "",
        style: i,
      }) {
        let { src: s, proporcion: n } = r[e],
          l = `url(${s}) no-repeat center / contain`;
        return (0, t.jsx)("span", {
          role: "img",
          "aria-label": "ObraPro — Construcción & Gestión",
          className: `inline-block shrink-0 align-middle ${o}`,
          style: {
            height: a,
            width: Math.round(a * n),
            backgroundColor: "currentColor",
            WebkitMask: l,
            mask: l,
            printColorAdjust: "exact",
            WebkitPrintColorAdjust: "exact",
            ...i,
          },
        });
      },
    ]);
  },
  692755,
  (e) => {
    "use strict";
    let t = { rrhh: !1, finanzas: !1, abastecimiento: !1, activos: !1, bi: !1 },
      r = { rrhh: !0, finanzas: !0, abastecimiento: !0, activos: !0, bi: !0 },
      a = [
        {
          id: "free",
          nombre: "Gratuito",
          precioCLP: 0,
          modeloCobro: "plano",
          descripcion: "Para explorar ObraPro",
          publico: "Para conocer la plataforma con una obra real, sin costo.",
          features: [
            "1 proyecto activo",
            "Herramientas de cálculo básicas",
            "Normativa de referencia",
            "Sin IA ni exportación PDF",
          ],
          limits: {
            maxProyectos: 1,
            maxUsuarios: 1,
            ia: !1,
            iaConsultasMes: 0,
            pdfExport: !1,
            modulos: t,
            ssoCorporativo: !1,
            auditoria: !1,
            multiOrg: !1,
          },
        },
        {
          id: "estudio",
          nombre: "Estudio",
          precioCLP: 39990,
          modeloCobro: "plano",
          descripcion: "Para estudios técnicos SpA o EIRL pequeñas",
          publico:
            "Para el profesional independiente u oficina técnica: arquitecto, calculista, ITO.",
          features: [
            "Hasta 5 proyectos activos",
            "Hasta 3 usuarios",
            "APU encadenado",
            "Exportación PDF ilimitada",
            "Gestión documental CDE",
          ],
          limits: {
            maxProyectos: 5,
            maxUsuarios: 3,
            ia: !1,
            iaConsultasMes: 0,
            pdfExport: !0,
            modulos: t,
            ssoCorporativo: !1,
            auditoria: !1,
            multiOrg: !1,
          },
        },
        {
          id: "pro",
          nombre: "Pro",
          precioCLP: 119990,
          modeloCobro: "dotacion",
          dotacion: { incluidos: 10, precioPorTrabajadorCLP: 0 },
          descripcion: "Para constructoras y estudios en operación",
          publico:
            "Para la constructora con equipo: obra, personal y finanzas cruzados en un solo lugar.",
          destacado: !0,
          features: [
            "Proyectos ilimitados",
            "Hasta 15 usuarios",
            "Todos los motores normativos (RIC, NCh, RIDAA)",
            "IA ObraPro Copiloto",
            "Gantt CPM + Curva S",
            "Estados de pago (EDP)",
            "RRHH + liquidaciones",
            "Finanzas y tesorería",
            "Abastecimiento y activos",
            "Exportación PDF profesional",
            "Soporte prioritario",
          ],
          limits: {
            maxProyectos: 1 / 0,
            maxUsuarios: 15,
            ia: !0,
            iaConsultasMes: 500,
            pdfExport: !0,
            modulos: r,
            ssoCorporativo: !1,
            auditoria: !1,
            multiOrg: !1,
          },
        },
        {
          id: "enterprise",
          nombre: "Enterprise",
          precioCLP: -1,
          modeloCobro: "dotacion",
          descripcion: "Para empresas con múltiples obras simultáneas",
          publico:
            "Para la empresa con varias obras y áreas: gobierno, auditoría e integración con sus sistemas.",
          features: [
            "Todo lo de Pro",
            "Usuarios ilimitados",
            "Multi-organización (próximamente)",
            "Inicio de sesión único corporativo (próximamente)",
            "Bitácora de auditoría (próximamente)",
            "Soporte con SLA contractual",
            "Capacitación en terreno",
            "Precio a convenir",
          ],
          limits: {
            maxProyectos: 1 / 0,
            maxUsuarios: 1 / 0,
            ia: !0,
            iaConsultasMes: 1 / 0,
            pdfExport: !0,
            modulos: r,
            ssoCorporativo: !0,
            auditoria: !0,
            multiOrg: !0,
          },
        },
      ],
      o = a.reduce((e, t) => ((e[t.id] = t.limits), e), {});
    e.s([
      "CATALOGO_PLANES",
      0,
      a,
      "DESCUENTO_ANUAL",
      0,
      0.2,
      "PLANES",
      0,
      a,
      "planConfig",
      0,
      function (e) {
        return a.find((t) => t.id === e) ?? a[0];
      },
      "planLimits",
      0,
      function (e) {
        return o[e] ?? o.free;
      },
      "precioMensualAnualizado",
      0,
      function (e) {
        return e <= 0 ? e : 10 * Math.round((0.8 * e) / 10);
      },
    ]);
  },
]);
