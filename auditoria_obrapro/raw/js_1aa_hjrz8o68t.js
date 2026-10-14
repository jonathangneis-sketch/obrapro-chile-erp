(globalThis.TURBOPACK || (globalThis.TURBOPACK = [])).push([
  "object" == typeof document ? document.currentScript : void 0,
  605500,
  (e, t, a) => {
    "use strict";
    (e.i(247167),
      Object.defineProperty(a, "__esModule", { value: !0 }),
      Object.defineProperty(a, "Image", {
        enumerable: !0,
        get: function () {
          return j;
        },
      }));
    let r = e.r(555682),
      s = e.r(190809),
      i = e.r(843476),
      l = s._(e.r(271645)),
      o = r._(e.r(174080)),
      n = r._(e.r(325633)),
      c = e.r(908927),
      d = e.r(987690),
      u = e.r(918556),
      p = e.r(65856),
      m = r._(e.r(1948)),
      f = e.r(818581),
      x = {
        deviceSizes: [640, 750, 828, 1080, 1200, 1920, 2048, 3840],
        imageSizes: [32, 48, 64, 96, 128, 256, 384],
        qualities: [75],
        path: "/_next/image",
        loader: "default",
        dangerouslyAllowSVG: !1,
        unoptimized: !1,
      };
    function g(e, t, a, r, s, i, l) {
      let o = e?.src;
      e &&
        e["data-loaded-src"] !== o &&
        ((e["data-loaded-src"] = o),
        ("decode" in e ? e.decode() : Promise.resolve())
          .catch(() => {})
          .then(() => {
            if (e.parentElement && e.isConnected) {
              if (("empty" !== t && s(!0), a?.current)) {
                let t = new Event("load");
                Object.defineProperty(t, "target", { writable: !1, value: e });
                let r = !1,
                  s = !1;
                a.current({
                  ...t,
                  nativeEvent: t,
                  currentTarget: e,
                  target: e,
                  isDefaultPrevented: () => r,
                  isPropagationStopped: () => s,
                  persist: () => {},
                  preventDefault: () => {
                    ((r = !0), t.preventDefault());
                  },
                  stopPropagation: () => {
                    ((s = !0), t.stopPropagation());
                  },
                });
              }
              r?.current && r.current(e);
            }
          }));
    }
    function h(e) {
      return l.use ? { fetchPriority: e } : { fetchpriority: e };
    }
    "u" < typeof window && (globalThis.__NEXT_IMAGE_IMPORTED = !0);
    let y = "u" < typeof window ? l.useEffect : l.useLayoutEffect,
      b = (0, l.forwardRef)(
        (
          {
            src: e,
            srcSet: t,
            sizes: a,
            height: r,
            width: s,
            decoding: o,
            className: n,
            style: c,
            fetchPriority: d,
            placeholder: u,
            loading: p,
            unoptimized: m,
            fill: x,
            onLoadRef: b,
            onLoadingCompleteRef: v,
            setBlurComplete: j,
            setShowAltText: N,
            sizesInput: w,
            onLoad: k,
            onError: F,
            ...C
          },
          A,
        ) => {
          let S = (0, l.useRef)(!1),
            E = (0, l.useRef)(null);
          y(() => {
            let { current: e } = S,
              { current: t } = E;
            e ||
              null === t ||
              (F && (t.src = t.src),
              t.complete && g(t, u, b, v, j, m, w),
              (S.current = !0));
          }, [e, u, b, v, F, m, w]);
          let _ = (0, f.useMergedRef)(A, E);
          return (0, i.jsx)("img", {
            ...C,
            ...h(d),
            loading: p,
            width: s,
            height: r,
            decoding: o,
            "data-nimg": x ? "fill" : "1",
            className: n,
            style: c,
            sizes: a,
            srcSet: t,
            src: e,
            ref: _,
            onLoad: (e) => {
              g(e.currentTarget, u, b, v, j, m, w);
            },
            onError: (e) => {
              (N(!0), "empty" !== u && j(!0), F && F(e));
            },
          });
        },
      );
    function v({ isAppRouter: e, imgAttributes: t }) {
      let a = {
        as: "image",
        imageSrcSet: t.srcSet,
        imageSizes: t.sizes,
        crossOrigin: t.crossOrigin,
        referrerPolicy: t.referrerPolicy,
        ...h(t.fetchPriority),
      };
      return e && o.default.preload
        ? (o.default.preload(t.src, a), null)
        : (0, i.jsx)(n.default, {
            children: (0, i.jsx)(
              "link",
              { rel: "preload", href: t.srcSet ? void 0 : t.src, ...a },
              "__nimg-" + t.src + t.srcSet + t.sizes,
            ),
          });
    }
    let j = (0, l.forwardRef)((e, t) => {
      let a = (0, l.useContext)(p.RouterContext),
        r = (0, l.useContext)(u.ImageConfigContext),
        s = (0, l.useMemo)(() => {
          let e = x || r || d.imageConfigDefault,
            t = [...e.deviceSizes, ...e.imageSizes].sort((e, t) => e - t),
            a = e.deviceSizes.sort((e, t) => e - t),
            s = e.qualities?.sort((e, t) => e - t);
          return {
            ...e,
            allSizes: t,
            deviceSizes: a,
            qualities: s,
            localPatterns:
              "u" < typeof window ? r?.localPatterns : e.localPatterns,
          };
        }, [r]),
        { onLoad: o, onLoadingComplete: n } = e,
        f = (0, l.useRef)(o);
      (0, l.useEffect)(() => {
        f.current = o;
      }, [o]);
      let g = (0, l.useRef)(n);
      (0, l.useEffect)(() => {
        g.current = n;
      }, [n]);
      let [h, y] = (0, l.useState)(!1),
        [j, N] = (0, l.useState)(!1),
        { props: w, meta: k } = (0, c.getImgProps)(e, {
          defaultLoader: m.default,
          imgConf: s,
          blurComplete: h,
          showAltText: j,
        });
      return (0, i.jsxs)(i.Fragment, {
        children: [
          (0, i.jsx)(b, {
            ...w,
            unoptimized: k.unoptimized,
            placeholder: k.placeholder,
            fill: k.fill,
            onLoadRef: f,
            onLoadingCompleteRef: g,
            setBlurComplete: y,
            setShowAltText: N,
            sizesInput: e.sizes,
            ref: t,
          }),
          k.preload
            ? (0, i.jsx)(v, { isAppRouter: !a, imgAttributes: w })
            : null,
        ],
      });
    });
    ("function" == typeof a.default ||
      ("object" == typeof a.default && null !== a.default)) &&
      void 0 === a.default.__esModule &&
      (Object.defineProperty(a.default, "__esModule", { value: !0 }),
      Object.assign(a.default, a),
      (t.exports = a.default));
  },
  794909,
  (e, t, a) => {
    "use strict";
    (e.i(247167), Object.defineProperty(a, "__esModule", { value: !0 }));
    var r = {
      default: function () {
        return d;
      },
      getImageProps: function () {
        return c;
      },
    };
    for (var s in r) Object.defineProperty(a, s, { enumerable: !0, get: r[s] });
    let i = e.r(555682),
      l = e.r(908927),
      o = e.r(605500),
      n = i._(e.r(1948));
    function c(e) {
      let { props: t } = (0, l.getImgProps)(e, {
        defaultLoader: n.default,
        imgConf: {
          deviceSizes: [640, 750, 828, 1080, 1200, 1920, 2048, 3840],
          imageSizes: [32, 48, 64, 96, 128, 256, 384],
          qualities: [75],
          path: "/_next/image",
          loader: "default",
          dangerouslyAllowSVG: !1,
          unoptimized: !1,
        },
      });
      for (let [e, a] of Object.entries(t)) void 0 === a && delete t[e];
      return { props: t };
    }
    let d = o.Image;
  },
  657688,
  (e, t, a) => {
    t.exports = e.r(794909);
  },
  670965,
  (e, t, a) => {
    "use strict";
    function r(e, t) {
      let a = e || 75;
      return t?.qualities?.length
        ? t.qualities.reduce(
            (e, t) => (Math.abs(t - a) < Math.abs(e - a) ? t : e),
            t.qualities[0],
          )
        : a;
    }
    (Object.defineProperty(a, "__esModule", { value: !0 }),
      Object.defineProperty(a, "findClosestQuality", {
        enumerable: !0,
        get: function () {
          return r;
        },
      }));
  },
  1948,
  (e, t, a) => {
    "use strict";
    (e.i(247167),
      Object.defineProperty(a, "__esModule", { value: !0 }),
      Object.defineProperty(a, "default", {
        enumerable: !0,
        get: function () {
          return l;
        },
      }));
    let r = e.r(670965),
      s = e.r(543369);
    function i({ config: e, src: t, width: a, quality: l }) {
      let o = (0, s.getDeploymentId)();
      if (t.startsWith("/") && !t.startsWith("//"))
        if (t.includes("/_next/static/immutable") && !(0, s.getAssetToken)())
          o = void 0;
        else {
          let e = t.indexOf("?");
          if (-1 !== e) {
            let a = new URLSearchParams(t.slice(e + 1)),
              r = a.get("dpl");
            if (r) {
              ((o = r), a.delete("dpl"));
              let s = a.toString();
              t = t.slice(0, e) + (s ? "?" + s : "");
            }
          }
        }
      if (
        t.startsWith("/") &&
        t.includes("?") &&
        e.localPatterns?.length === 1 &&
        "**" === e.localPatterns[0].pathname &&
        "" === e.localPatterns[0].search
      )
        throw Object.defineProperty(
          Error(`Image with src "${t}" is using a query string which is not configured in images.localPatterns.
Read more: https://nextjs.org/docs/messages/next-image-unconfigured-localpatterns`),
          "__NEXT_ERROR_CODE",
          { value: "E871", enumerable: !1, configurable: !0 },
        );
      let n = (0, r.findClosestQuality)(l, e);
      return `${e.path}?url=${encodeURIComponent(t)}&w=${a}&q=${n}${t.startsWith("/") && o ? `&dpl=${o}` : ""}`;
    }
    i.__next_img_default = !0;
    let l = i;
  },
  325633,
  (e, t, a) => {
    "use strict";
    (e.i(247167), Object.defineProperty(a, "__esModule", { value: !0 }));
    var r = {
      default: function () {
        return x;
      },
      defaultHead: function () {
        return u;
      },
    };
    for (var s in r) Object.defineProperty(a, s, { enumerable: !0, get: r[s] });
    let i = e.r(555682),
      l = e.r(190809),
      o = e.r(843476),
      n = l._(e.r(271645)),
      c = i._(e.r(898879)),
      d = e.r(742732);
    function u() {
      return [
        (0, o.jsx)("meta", { charSet: "utf-8" }, "charset"),
        (0, o.jsx)(
          "meta",
          { name: "viewport", content: "width=device-width" },
          "viewport",
        ),
      ];
    }
    function p(e, t) {
      return "string" == typeof t || "number" == typeof t
        ? e
        : t.type === n.default.Fragment
          ? e.concat(
              n.default.Children.toArray(t.props.children).reduce(
                (e, t) =>
                  "string" == typeof t || "number" == typeof t
                    ? e
                    : e.concat(t),
                [],
              ),
            )
          : e.concat(t);
    }
    let m = ["name", "httpEquiv", "charSet", "itemProp"];
    function f(e) {
      let t, a, r, s;
      return e
        .reduce(p, [])
        .reverse()
        .concat(u().reverse())
        .filter(
          ((t = new Set()),
          (a = new Set()),
          (r = new Set()),
          (s = {}),
          (e) => {
            let i = !0,
              l = !1;
            if (e.key && "number" != typeof e.key && e.key.indexOf("$") > 0) {
              l = !0;
              let a = e.key.slice(e.key.indexOf("$") + 1);
              t.has(a) ? (i = !1) : t.add(a);
            }
            switch (e.type) {
              case "title":
              case "base":
                a.has(e.type) ? (i = !1) : a.add(e.type);
                break;
              case "meta":
                for (let t = 0, a = m.length; t < a; t++) {
                  let a = m[t];
                  if (e.props.hasOwnProperty(a))
                    if ("charSet" === a) r.has(a) ? (i = !1) : r.add(a);
                    else {
                      let t = e.props[a],
                        r = s[a] || new Set();
                      ("name" !== a || !l) && r.has(t)
                        ? (i = !1)
                        : (r.add(t), (s[a] = r));
                    }
                }
            }
            return i;
          }),
        )
        .reverse()
        .map((e, t) => {
          let a = e.key || t;
          return n.default.cloneElement(e, { key: a });
        });
    }
    let x = function ({ children: e }) {
      let t = (0, n.useContext)(d.HeadManagerContext);
      return (0, o.jsx)(c.default, {
        reduceComponentsToState: f,
        headManager: t,
        children: e,
      });
    };
    ("function" == typeof a.default ||
      ("object" == typeof a.default && null !== a.default)) &&
      void 0 === a.default.__esModule &&
      (Object.defineProperty(a.default, "__esModule", { value: !0 }),
      Object.assign(a.default, a),
      (t.exports = a.default));
  },
  918556,
  (e, t, a) => {
    "use strict";
    (e.i(247167),
      Object.defineProperty(a, "__esModule", { value: !0 }),
      Object.defineProperty(a, "ImageConfigContext", {
        enumerable: !0,
        get: function () {
          return i;
        },
      }));
    let r = e.r(555682)._(e.r(271645)),
      s = e.r(987690),
      i = r.default.createContext(s.imageConfigDefault);
  },
  488143,
  (e, t, a) => {
    "use strict";
    function r({
      widthInt: e,
      heightInt: t,
      blurWidth: a,
      blurHeight: s,
      blurDataURL: i,
      objectFit: l,
    }) {
      let o = a ? 40 * a : e,
        n = s ? 40 * s : t,
        c = o && n ? `viewBox='0 0 ${o} ${n}'` : "";
      return `%3Csvg xmlns='http://www.w3.org/2000/svg' ${c}%3E%3Cfilter id='b' color-interpolation-filters='sRGB'%3E%3CfeGaussianBlur stdDeviation='20'/%3E%3CfeColorMatrix values='1 0 0 0 0 0 1 0 0 0 0 0 1 0 0 0 0 0 100 -1' result='s'/%3E%3CfeFlood x='0' y='0' width='100%25' height='100%25'/%3E%3CfeComposite operator='out' in='s'/%3E%3CfeComposite in2='SourceGraphic'/%3E%3CfeGaussianBlur stdDeviation='20'/%3E%3C/filter%3E%3Cimage width='100%25' height='100%25' x='0' y='0' preserveAspectRatio='${c ? "none" : "contain" === l ? "xMidYMid" : "cover" === l ? "xMidYMid slice" : "none"}' style='filter: url(%23b);' href='${i}'/%3E%3C/svg%3E`;
    }
    (Object.defineProperty(a, "__esModule", { value: !0 }),
      Object.defineProperty(a, "getImageBlurSvg", {
        enumerable: !0,
        get: function () {
          return r;
        },
      }));
  },
  987690,
  (e, t, a) => {
    "use strict";
    Object.defineProperty(a, "__esModule", { value: !0 });
    var r = {
      VALID_LOADERS: function () {
        return i;
      },
      imageConfigDefault: function () {
        return l;
      },
    };
    for (var s in r) Object.defineProperty(a, s, { enumerable: !0, get: r[s] });
    let i = ["default", "imgix", "cloudinary", "akamai", "custom"],
      l = {
        deviceSizes: [640, 750, 828, 1080, 1200, 1920, 2048, 3840],
        imageSizes: [32, 48, 64, 96, 128, 256, 384],
        path: "/_next/image",
        loader: "default",
        loaderFile: "",
        domains: [],
        disableStaticImages: !1,
        minimumCacheTTL: 14400,
        formats: ["image/webp"],
        maximumDiskCacheSize: void 0,
        maximumRedirects: 3,
        maximumResponseBody: 5e7,
        dangerouslyAllowLocalIP: !1,
        dangerouslyAllowSVG: !1,
        contentSecurityPolicy: "script-src 'none'; frame-src 'none'; sandbox;",
        contentDispositionType: "attachment",
        localPatterns: void 0,
        remotePatterns: [],
        qualities: [75],
        unoptimized: !1,
        customCacheHandler: !1,
      };
  },
  908927,
  (e, t, a) => {
    "use strict";
    (e.i(247167),
      Object.defineProperty(a, "__esModule", { value: !0 }),
      Object.defineProperty(a, "getImgProps", {
        enumerable: !0,
        get: function () {
          return c;
        },
      }));
    let r = e.r(543369),
      s = e.r(488143),
      i = e.r(987690),
      l = ["-moz-initial", "fill", "none", "scale-down", void 0];
    function o(e) {
      return void 0 !== e.default;
    }
    function n(e) {
      return void 0 === e
        ? e
        : "number" == typeof e
          ? Number.isFinite(e)
            ? e
            : NaN
          : "string" == typeof e && /^[0-9]+$/.test(e)
            ? parseInt(e, 10)
            : NaN;
    }
    function c(
      {
        src: e,
        sizes: t,
        unoptimized: a = !1,
        priority: d = !1,
        preload: u = !1,
        loading: p,
        className: m,
        quality: f,
        width: x,
        height: g,
        fill: h = !1,
        style: y,
        overrideSrc: b,
        onLoad: v,
        onLoadingComplete: j,
        placeholder: N = "empty",
        blurDataURL: w,
        fetchPriority: k,
        decoding: F = "async",
        layout: C,
        objectFit: A,
        objectPosition: S,
        lazyBoundary: E,
        lazyRoot: _,
        ...P
      },
      V,
    ) {
      var O;
      let D,
        R,
        B,
        { imgConf: z, showAltText: I, blurComplete: L, defaultLoader: M } = V,
        T = z || i.imageConfigDefault;
      if ("allSizes" in T) D = T;
      else {
        let e = [...T.deviceSizes, ...T.imageSizes].sort((e, t) => e - t),
          t = T.deviceSizes.sort((e, t) => e - t),
          a = T.qualities?.sort((e, t) => e - t);
        D = { ...T, allSizes: e, deviceSizes: t, qualities: a };
      }
      if (void 0 === M)
        throw Object.defineProperty(
          Error(
            "images.loaderFile detected but the file is missing default export.\nRead more: https://nextjs.org/docs/messages/invalid-images-config",
          ),
          "__NEXT_ERROR_CODE",
          { value: "E163", enumerable: !1, configurable: !0 },
        );
      let q = P.loader || M;
      (delete P.loader, delete P.srcSet);
      let U = "__next_img_default" in q;
      if (U) {
        if ("custom" === D.loader)
          throw Object.defineProperty(
            Error(`Image with src "${e}" is missing "loader" prop.
Read more: https://nextjs.org/docs/messages/next-image-missing-loader`),
            "__NEXT_ERROR_CODE",
            { value: "E252", enumerable: !1, configurable: !0 },
          );
      } else {
        let e = q;
        q = (t) => {
          let { config: a, ...r } = t;
          return e(r);
        };
      }
      if (C) {
        "fill" === C && (h = !0);
        let e = {
          intrinsic: { maxWidth: "100%", height: "auto" },
          responsive: { width: "100%", height: "auto" },
        }[C];
        e && (y = { ...y, ...e });
        let a = { responsive: "100vw", fill: "100vw" }[C];
        a && !t && (t = a);
      }
      let $ = "",
        H = n(x),
        W = n(g),
        G = !1;
      if ((O = e) && "object" == typeof O && (o(O) || void 0 !== O.src)) {
        let t = o(e) ? e.default : e;
        if (!t.src)
          throw Object.defineProperty(
            Error(
              `An object should only be passed to the image component src parameter if it comes from a static image import. It must include src. Received ${JSON.stringify(t)}`,
            ),
            "__NEXT_ERROR_CODE",
            { value: "E460", enumerable: !1, configurable: !0 },
          );
        if (!t.height || !t.width)
          throw Object.defineProperty(
            Error(
              `An object should only be passed to the image component src parameter if it comes from a static image import. It must include height and width. Received ${JSON.stringify(t)}`,
            ),
            "__NEXT_ERROR_CODE",
            { value: "E48", enumerable: !1, configurable: !0 },
          );
        if (
          ((R = t.blurWidth),
          (B = t.blurHeight),
          (w = w || t.blurDataURL),
          ($ = t.src),
          (G = /\.avif(?:\?|$)/i.test($)),
          !h)
        )
          if (H || W) {
            if (H && !W) {
              let e = H / t.width;
              W = Math.round(t.height * e);
            } else if (!H && W) {
              let e = W / t.height;
              H = Math.round(t.width * e);
            }
          } else ((H = t.width), (W = t.height));
      }
      G && "blur" === N && !w && (N = "empty");
      let X = !d && !u && ("lazy" === p || void 0 === p);
      ((!(e = "string" == typeof e ? e : $) ||
        e.startsWith("data:") ||
        e.startsWith("blob:")) &&
        ((a = !0), (X = !1)),
        D.unoptimized && (a = !0),
        U &&
          !D.dangerouslyAllowSVG &&
          e.split("?", 1)[0].endsWith(".svg") &&
          (a = !0));
      let K = n(f),
        Y = Object.assign(
          h
            ? {
                position: "absolute",
                height: "100%",
                width: "100%",
                left: 0,
                top: 0,
                right: 0,
                bottom: 0,
                objectFit: A,
                objectPosition: S,
              }
            : {},
          I ? {} : { color: "transparent" },
          y,
        ),
        J =
          L || "empty" === N
            ? null
            : "blur" === N
              ? `url("data:image/svg+xml;charset=utf-8,${(0, s.getImageBlurSvg)({ widthInt: H, heightInt: W, blurWidth: R, blurHeight: B, blurDataURL: w || "", objectFit: Y.objectFit })}")`
              : `url("${N}")`,
        Q = l.includes(Y.objectFit)
          ? "fill" === Y.objectFit
            ? "100% 100%"
            : "cover"
          : Y.objectFit,
        Z = J
          ? {
              backgroundSize: Q,
              backgroundPosition: Y.objectPosition || "50% 50%",
              backgroundRepeat: "no-repeat",
              backgroundImage: J,
            }
          : {},
        ee = (function ({
          config: e,
          src: t,
          unoptimized: a,
          width: s,
          quality: i,
          sizes: l,
          loader: o,
        }) {
          if (a) {
            if (t.startsWith("/") && !t.startsWith("//")) {
              let e = (0, r.getDeploymentId)();
              if (
                t.includes("/_next/static/immutable") &&
                !(0, r.getAssetToken)()
              )
                e = void 0;
              else if (e) {
                let a = t.indexOf("?");
                if (-1 !== a) {
                  let r = new URLSearchParams(t.slice(a + 1));
                  r.get("dpl") ||
                    (r.append("dpl", e),
                    (t = t.slice(0, a) + "?" + r.toString()));
                } else t += `?dpl=${e}`;
              }
            }
            return { src: t, srcSet: void 0, sizes: void 0 };
          }
          let { widths: n, kind: c } = (function (
              { deviceSizes: e, allSizes: t },
              a,
              r,
            ) {
              if (r) {
                let a = /(^|\s)(1?\d?\d)vw/g,
                  s = [];
                for (let e; (e = a.exec(r));) s.push(parseInt(e[2]));
                if (s.length) {
                  let a = 0.01 * Math.min(...s);
                  return { widths: t.filter((t) => t >= e[0] * a), kind: "w" };
                }
                return { widths: t, kind: "w" };
              }
              return "number" != typeof a
                ? { widths: e, kind: "w" }
                : {
                    widths: [
                      ...new Set(
                        [a, 2 * a].map(
                          (e) => t.find((t) => t >= e) || t[t.length - 1],
                        ),
                      ),
                    ],
                    kind: "x",
                  };
            })(e, s, l),
            d = n.length - 1;
          return {
            sizes: l || "w" !== c ? l : "100vw",
            srcSet: n
              .map(
                (a, r) =>
                  `${o({ config: e, src: t, quality: i, width: a })} ${"w" === c ? a : r + 1}${c}`,
              )
              .join(", "),
            src: o({ config: e, src: t, quality: i, width: n[d] }),
          };
        })({
          config: D,
          src: e,
          unoptimized: a,
          width: H,
          quality: K,
          sizes: t,
          loader: q,
        }),
        et = X ? "lazy" : p;
      return {
        props: {
          ...P,
          loading: et,
          fetchPriority: k,
          width: H,
          height: W,
          decoding: F,
          className: m,
          style: { ...Y, ...Z },
          sizes: ee.sizes,
          srcSet: ee.srcSet,
          src: b || ee.src,
        },
        meta: { unoptimized: a, preload: u || d, placeholder: N, fill: h },
      };
    }
  },
  898879,
  (e, t, a) => {
    "use strict";
    (Object.defineProperty(a, "__esModule", { value: !0 }),
      Object.defineProperty(a, "default", {
        enumerable: !0,
        get: function () {
          return o;
        },
      }));
    let r = e.r(271645),
      s = "u" < typeof window,
      i = s ? () => {} : r.useLayoutEffect,
      l = s ? () => {} : r.useEffect;
    function o(e) {
      let { headManager: t, reduceComponentsToState: a } = e;
      function o() {
        if (t && t.mountedInstances) {
          let e = r.Children.toArray(
            Array.from(t.mountedInstances).filter(Boolean),
          );
          t.updateHead(a(e));
        }
      }
      return (
        s && (t?.mountedInstances?.add(e.children), o()),
        i(
          () => (
            t?.mountedInstances?.add(e.children),
            () => {
              t?.mountedInstances?.delete(e.children);
            }
          ),
        ),
        i(
          () => (
            t && (t._pendingUpdate = o),
            () => {
              t && (t._pendingUpdate = o);
            }
          ),
        ),
        l(
          () => (
            t &&
              t._pendingUpdate &&
              (t._pendingUpdate(), (t._pendingUpdate = null)),
            () => {
              t &&
                t._pendingUpdate &&
                (t._pendingUpdate(), (t._pendingUpdate = null));
            }
          ),
        ),
        null
      );
    }
  },
  308378,
  (e) => {
    "use strict";
    var t = e.i(843476),
      a = e.i(796879),
      r = e.i(846932),
      s = e.i(571164),
      i = e.i(138544),
      l = e.i(271645);
    function o() {
      s.hasReducedMotionListener.current || (0, i.initPrefersReducedMotion)();
      let [e] = (0, l.useState)(s.prefersReducedMotion.current);
      return e;
    }
    let n = "rgba(200,191,181,0.1)",
      c = "#F4F6F9",
      d = "#6B7280",
      u = "#FF6B2B",
      p = [
        { name: "Archivo Previred", short: "Previred", type: "RRHH" },
        {
          name: "Libro de Remuneraciones (DT)",
          short: "LRE",
          type: "Cumplimiento",
        },
        { name: "Microsoft Excel", short: "Excel", type: "Exportación" },
        { name: "Exportación CSV", short: "CSV", type: "Exportación" },
        { name: "Exportación PDF", short: "PDF", type: "Reportes" },
      ];
    function m() {
      let e = o();
      return (0, t.jsxs)("section", {
        id: "integrations",
        className: "py-24 md:py-32 relative border-t",
        style: { background: "#111827", borderColor: n },
        children: [
          (0, t.jsx)("div", {
            className: "absolute inset-0 pointer-events-none opacity-[0.03]",
            style: {
              backgroundImage: `linear-gradient(${c} 1px, transparent 1px), linear-gradient(90deg, ${c} 1px, transparent 1px)`,
              backgroundSize: "64px 64px",
            },
          }),
          (0, t.jsx)("div", {
            className: "relative z-10 mx-auto max-w-7xl px-4 sm:px-6 lg:px-8",
            children: (0, t.jsxs)("div", {
              className:
                "grid grid-cols-1 lg:grid-cols-2 gap-16 lg:gap-24 items-center",
              children: [
                (0, t.jsxs)(r.motion.div, {
                  initial: e ? { opacity: 1 } : { opacity: 0, x: -20 },
                  whileInView: { opacity: 1, x: 0 },
                  viewport: { once: !0, margin: "-100px" },
                  transition: { duration: 0.8, ease: [0.16, 1, 0.3, 1] },
                  children: [
                    (0, t.jsxs)("h2", {
                      className:
                        "text-3xl md:text-5xl font-bold tracking-tight mb-6 leading-[1.1]",
                      style: { color: c },
                      children: [
                        "Sale de ObraPro,",
                        (0, t.jsx)("br", {}),
                        (0, t.jsx)("span", {
                          className: "opacity-50",
                          children: "listo para donde lo necesites.",
                        }),
                      ],
                    }),
                    (0, t.jsx)("p", {
                      className: "text-[17px] leading-relaxed mb-10 max-w-lg",
                      style: { color: d },
                      children:
                        "Los archivos que tu constructora ya sabe entregar — Previred, Libro de Remuneraciones, planillas y reportes — salen de ObraPro en el formato correcto, sin retipear nada.",
                    }),
                    (0, t.jsxs)("div", {
                      className: "flex flex-col gap-4",
                      children: [
                        (0, t.jsxs)("div", {
                          className: "flex items-center gap-4",
                          children: [
                            (0, t.jsx)("div", {
                              className: "h-px flex-1",
                              style: { background: n },
                            }),
                            (0, t.jsx)("span", {
                              className:
                                "text-[11px] font-bold uppercase tracking-[0.2em]",
                              style: { color: c },
                              children: "Exportación de datos",
                            }),
                          ],
                        }),
                        (0, t.jsx)("ul", {
                          className: "grid grid-cols-2 gap-x-8 gap-y-4 mt-4",
                          children: [
                            "Archivo Previred (105 campos)",
                            "Libro de Remuneraciones DT",
                            "Exportación a Excel",
                            "Exportación CSV/PDF",
                          ].map((e, a) =>
                            (0, t.jsxs)(
                              "li",
                              {
                                className:
                                  "flex items-center gap-3 text-[14px] font-medium",
                                style: { color: d },
                                children: [
                                  (0, t.jsx)("div", {
                                    className: "w-1 h-1 rounded-full",
                                    style: { background: u },
                                  }),
                                  e,
                                ],
                              },
                              a,
                            ),
                          ),
                        }),
                      ],
                    }),
                  ],
                }),
                (0, t.jsx)(r.motion.div, {
                  initial: e ? { opacity: 1 } : { opacity: 0, y: 30 },
                  whileInView: { opacity: 1, y: 0 },
                  viewport: { once: !0, margin: "-100px" },
                  transition: {
                    duration: 0.8,
                    ease: [0.16, 1, 0.3, 1],
                    delay: 0.2,
                  },
                  className:
                    "grid grid-cols-2 md:grid-cols-3 gap-px bg-transparent border",
                  style: { borderColor: n, background: n },
                  children: p.map((e, a) =>
                    (0, t.jsxs)(
                      "div",
                      {
                        className:
                          "group relative h-32 flex flex-col items-center justify-center p-6 transition-colors duration-500 cursor-default",
                        style: { background: "#F0F3F8" },
                        children: [
                          (0, t.jsx)("div", {
                            className:
                              "absolute inset-0 opacity-0 group-hover:opacity-100 transition-opacity duration-500 pointer-events-none",
                            style: {
                              background: `radial-gradient(circle at center, color-mix(in srgb, ${u} 5%, transparent), transparent 70%)`,
                            },
                          }),
                          (0, t.jsx)("span", {
                            className:
                              "text-xl font-bold tracking-tight mb-2 group-hover:scale-105 transition-transform duration-500",
                            style: { color: c },
                            children: e.short,
                          }),
                          (0, t.jsx)("span", {
                            className:
                              "text-[11px] font-medium uppercase tracking-wider",
                            style: { color: d },
                            children: e.type,
                          }),
                        ],
                      },
                      e.short,
                    ),
                  ),
                }),
              ],
            }),
          }),
        ],
      });
    }
    var f = e.i(584026),
      x = e.i(456420);
    let g = (0, x.default)("server", [
      [
        "rect",
        {
          width: "20",
          height: "8",
          x: "2",
          y: "2",
          rx: "2",
          ry: "2",
          key: "ngkwjq",
        },
      ],
      [
        "rect",
        {
          width: "20",
          height: "8",
          x: "2",
          y: "14",
          rx: "2",
          ry: "2",
          key: "iecqi9",
        },
      ],
      ["line", { x1: "6", x2: "6.01", y1: "6", y2: "6", key: "16zg32" }],
      ["line", { x1: "6", x2: "6.01", y1: "18", y2: "18", key: "nzw8ys" }],
    ]);
    var h = e.i(806537);
    let y = (0, x.default)("database-backup", [
        ["ellipse", { cx: "12", cy: "5", rx: "9", ry: "3", key: "msslwz" }],
        ["path", { d: "M3 12a9 3 0 0 0 5 2.69", key: "1ui2ym" }],
        ["path", { d: "M21 9.3V5", key: "6k6cib" }],
        ["path", { d: "M3 5v14a9 3 0 0 0 6.47 2.88", key: "i62tjy" }],
        ["path", { d: "M12 12v4h4", key: "1bxaet" }],
        [
          "path",
          {
            d: "M13 20a5 5 0 0 0 9-3 4.5 4.5 0 0 0-4.5-4.5c-1.33 0-2.54.54-3.41 1.41L12 16",
            key: "1f4ei9",
          },
        ],
      ]),
      b = "#111827",
      v = "rgba(200,191,181,0.1)",
      j = "#F4F6F9",
      N = "#6B7280",
      w = [
        { icon: (0, t.jsx)(g, { size: 20 }), label: "Uptime", value: "99.9%" },
        {
          icon: (0, t.jsx)(h.Lock, { size: 20 }),
          label: "Encriptación",
          value: "AES-256",
        },
        {
          icon: (0, t.jsx)(y, { size: 20 }),
          label: "Backups",
          value: "Diarios",
        },
        {
          icon: (0, t.jsx)(f.ShieldCheck, { size: 20 }),
          label: "Infra",
          value: "AWS / GCP",
        },
      ];
    function k() {
      let e = o();
      return (0, t.jsx)("section", {
        className: "py-24 border-t",
        style: { background: "#F0F3F8", borderColor: v },
        children: (0, t.jsx)("div", {
          className: "mx-auto max-w-7xl px-4 sm:px-6 lg:px-8",
          children: (0, t.jsxs)("div", {
            className:
              "flex flex-col lg:flex-row gap-16 justify-between items-center",
            children: [
              (0, t.jsxs)(r.motion.div, {
                initial: e ? { opacity: 1 } : { opacity: 0, y: 20 },
                whileInView: { opacity: 1, y: 0 },
                viewport: { once: !0, margin: "-100px" },
                transition: { duration: 0.8 },
                className: "lg:w-1/3",
                children: [
                  (0, t.jsxs)("div", {
                    className:
                      "inline-flex items-center gap-2 px-3 py-1 mb-6 rounded-full border text-[11px] font-bold uppercase tracking-widest",
                    style: { borderColor: v, color: j, background: b },
                    children: [
                      (0, t.jsx)("div", {
                        className: "w-1.5 h-1.5 rounded-full bg-green-500",
                      }),
                      "Grado Empresarial",
                    ],
                  }),
                  (0, t.jsx)("h2", {
                    className: "text-3xl font-bold tracking-tight mb-4",
                    style: { color: j },
                    children: "Seguridad sin concesiones.",
                  }),
                  (0, t.jsx)("p", {
                    className: "text-[15px] leading-relaxed",
                    style: { color: N },
                    children:
                      "Sabemos que los presupuestos y contratos de tus obras son el activo más crítico. Cifrado en tránsito y en reposo, control de acceso por rol y organización, y aislamiento estricto de datos entre empresas verificado con pruebas automatizadas sobre las reglas de seguridad.",
                  }),
                ],
              }),
              (0, t.jsx)("div", {
                className: "lg:w-3/5 grid grid-cols-2 gap-4",
                children: w.map((a, s) =>
                  (0, t.jsxs)(
                    r.motion.div,
                    {
                      initial: e ? { opacity: 1 } : { opacity: 0, scale: 0.95 },
                      whileInView: { opacity: 1, scale: 1 },
                      viewport: { once: !0, margin: "-50px" },
                      transition: { duration: 0.5, delay: 0.1 * s },
                      className:
                        "p-6 rounded-xl border flex flex-col justify-between",
                      style: { background: b, borderColor: v },
                      children: [
                        (0, t.jsx)("div", {
                          className: "mb-8",
                          style: { color: N },
                          children: a.icon,
                        }),
                        (0, t.jsxs)("div", {
                          children: [
                            (0, t.jsx)("div", {
                              className:
                                "text-[12px] font-medium uppercase tracking-wider mb-1",
                              style: { color: N },
                              children: a.label,
                            }),
                            (0, t.jsx)("div", {
                              className: "text-2xl font-mono tracking-tight",
                              style: { color: j },
                              children: a.value,
                            }),
                          ],
                        }),
                      ],
                    },
                    s,
                  ),
                ),
              }),
            ],
          }),
        }),
      });
    }
    var F = e.i(88653),
      C = e.i(716327);
    let A = [
        {
          q: "¿Qué diferencia a ObraPro de un ERP administrativo?",
          a: "Los ERP administrativos (SAP, Softland, Defontana) parten en la factura. ObraPro parte en la obra: cubica, calcula el presupuesto con NCh 1156, programa el Gantt y genera la propuesta. La ingeniería y el dinero viven en el mismo sistema.",
        },
        {
          q: "¿Cumple con la normativa chilena (RIC, NCh, Ley Karin)?",
          a: "Absolutamente. Este es nuestro diferencial principal. ObraPro incluye motores de cálculo nativos para RIC (SEC), NCh 853, RIDAA y DS 66. El módulo de RRHH tiene portal nativo para Ley Karin (Ley 21.643).",
        },
        {
          q: "¿Los Estados de Pago se conectan con el avance real?",
          a: "Sí. El avance físico reportado desde terreno se encadena a los APUs para generar el EDP del período, con retenciones y respaldo documental automático. Nada se actualiza manualmente.",
        },
      ],
      S = [
        {
          q: "¿Puedo controlar licitaciones de Mercado Público?",
          a: "Sí. El auditor de bases analiza los requisitos de la licitación — capital mínimo, anexos F30, equipo técnico — para reducir el riesgo de que tu oferta quede inadmisible.",
        },
        {
          q: "¿Se integra con Previred o factura electrónica?",
          a: "El módulo de RRHH genera los archivos listos para Previred y la Mutual. La integración directa con SII está en roadmap. Hoy el sistema cubre desde la cubicación hasta el EDP con respaldo documental completo.",
        },
        {
          q: "¿Cuánto tiempo toma la implementación?",
          a: "Al ser 100% cloud-native (SaaS), no hay instalación de servidores. Constructoras pequeñas operan en menos de 24 horas. Para empresas medianas ofrecemos onboarding guiado de 2 a 3 semanas.",
        },
      ];
    function E({ faq: e, index: a, openKey: s, onToggle: i }) {
      let l = s === a;
      return (0, t.jsxs)("div", {
        className:
          "rounded-2xl overflow-hidden mb-3 transition-all duration-300",
        style: {
          background: l ? "rgba(255,107,43,0.06)" : "rgba(255,255,255,0.02)",
          border: l
            ? "1px solid rgba(255,107,43,0.25)"
            : "1px solid rgba(255,255,255,0.08)",
        },
        children: [
          (0, t.jsxs)("button", {
            className:
              "w-full px-6 py-5 flex items-center justify-between text-left focus:outline-none",
            onClick: () => i(a),
            children: [
              (0, t.jsx)("span", {
                className: "text-[15px] font-semibold pr-4 leading-snug",
                style: { color: l ? "#FF6B2B" : "#F4F6F9" },
                children: e.q,
              }),
              (0, t.jsx)(r.motion.div, {
                animate: { rotate: 180 * !!l },
                transition: { duration: 0.25 },
                className:
                  "shrink-0 w-7 h-7 rounded-2xl flex items-center justify-center",
                style: {
                  background: l ? "#FF6B2B" : "rgba(255,255,255,0.05)",
                  color: l ? "#111827" : "#F4F6F9",
                },
                children: (0, t.jsx)(C.ChevronDown, {
                  size: 14,
                  strokeWidth: 2.5,
                }),
              }),
            ],
          }),
          (0, t.jsx)(F.AnimatePresence, {
            children:
              l &&
              (0, t.jsx)(r.motion.div, {
                initial: { height: 0, opacity: 0 },
                animate: { height: "auto", opacity: 1 },
                exit: { height: 0, opacity: 0 },
                transition: { duration: 0.28 },
                className: "overflow-hidden",
                children: (0, t.jsx)("p", {
                  className: "px-6 pb-6 text-[14.5px] leading-relaxed",
                  style: { color: "rgba(200,191,181,0.7)" },
                  children: e.a,
                }),
              }),
          }),
        ],
      });
    }
    function _() {
      let [e, a] = (0, l.useState)("col1-0"),
        r = (t) => a(e === t ? null : t);
      return (0, t.jsx)("section", {
        className: "py-28 px-4",
        style: { background: "#111827" },
        children: (0, t.jsxs)("div", {
          className: "mx-auto max-w-6xl",
          children: [
            (0, t.jsxs)("div", {
              className: "text-center mb-16",
              children: [
                (0, t.jsx)("h2", {
                  className:
                    "text-3xl md:text-5xl font-black tracking-tight mb-5 leading-none",
                  style: { color: "#F4F6F9" },
                  children: "Respuestas directas",
                }),
                (0, t.jsx)("p", {
                  className: "text-[16px] max-w-xl mx-auto",
                  style: { color: "rgba(200,191,181,0.7)" },
                  children:
                    "Todo lo que el equipo de TI, Finanzas e Ingeniería necesita saber antes de implementar.",
                }),
              ],
            }),
            (0, t.jsxs)("div", {
              className: "grid grid-cols-1 md:grid-cols-2 gap-x-8",
              children: [
                (0, t.jsx)("div", {
                  children: A.map((a, s) =>
                    (0, t.jsx)(
                      E,
                      { faq: a, index: `col1-${s}`, openKey: e, onToggle: r },
                      a.q,
                    ),
                  ),
                }),
                (0, t.jsx)("div", {
                  children: S.map((a, s) =>
                    (0, t.jsx)(
                      E,
                      { faq: a, index: `col2-${s}`, openKey: e, onToggle: r },
                      a.q,
                    ),
                  ),
                }),
              ],
            }),
          ],
        }),
      });
    }
    var P = e.i(768877),
      V = e.i(548161),
      O = e.i(826970);
    let D = [0.25, 0.46, 0.45, 0.94],
      R = [
        "Sin costos de implementación ocultos",
        "Onboarding en menos de 48 horas",
        "Soporte en español con expertos en construcción",
      ];
    function B() {
      return (0, t.jsxs)("section", {
        className: "relative py-32 px-4 overflow-hidden",
        style: { background: "#111827" },
        children: [
          (0, t.jsx)("div", {
            className: "absolute inset-0 opacity-20",
            style: {
              backgroundImage: "url('/assets/landing/hero-concrete-bg.jpg')",
              backgroundSize: "cover",
              backgroundPosition: "center 60%",
            },
          }),
          (0, t.jsx)("div", {
            className: "absolute inset-0 pointer-events-none",
            style: {
              backgroundImage:
                "linear-gradient(rgba(196,120,58,0.05) 1px, transparent 1px), linear-gradient(90deg, rgba(196,120,58,0.05) 1px, transparent 1px)",
              backgroundSize: "48px 48px",
            },
          }),
          (0, t.jsx)("div", {
            className: "absolute inset-0",
            style: {
              background:
                "linear-gradient(160deg, rgba(26,24,21,0.96) 0%, rgba(26,24,21,0.88) 100%)",
            },
          }),
          (0, t.jsx)("div", {
            className: "absolute top-0 left-0 right-0 h-[3px]",
            style: {
              background:
                "repeating-linear-gradient(90deg, #FF6B2B 0px, #FF6B2B 28px, #111827 28px, #111827 56px)",
            },
          }),
          (0, t.jsx)("div", {
            className: "absolute top-6 left-6 pointer-events-none",
            children: (0, t.jsx)("svg", {
              width: "24",
              height: "24",
              viewBox: "0 0 24 24",
              fill: "none",
              children: (0, t.jsx)("path", {
                d: "M2 22 L2 2 L22 2",
                stroke: "#FF6B2B",
                strokeWidth: "1.5",
                opacity: "0.4",
              }),
            }),
          }),
          (0, t.jsx)("div", {
            className: "absolute top-6 right-6 pointer-events-none rotate-90",
            children: (0, t.jsx)("svg", {
              width: "24",
              height: "24",
              viewBox: "0 0 24 24",
              fill: "none",
              children: (0, t.jsx)("path", {
                d: "M2 22 L2 2 L22 2",
                stroke: "#FF6B2B",
                strokeWidth: "1.5",
                opacity: "0.4",
              }),
            }),
          }),
          (0, t.jsx)("div", {
            className: "relative z-10 mx-auto max-w-4xl text-center",
            children: (0, t.jsxs)(r.motion.div, {
              initial: { opacity: 0, y: 32 },
              whileInView: { opacity: 1, y: 0 },
              viewport: { once: !0 },
              transition: { duration: 0.85, ease: D },
              children: [
                (0, t.jsxs)("div", {
                  className: "flex items-center justify-center gap-3 mb-8",
                  children: [
                    (0, t.jsx)("div", {
                      className: "h-px w-16",
                      style: { background: "rgba(196,120,58,0.4)" },
                    }),
                    (0, t.jsx)("span", {
                      className:
                        "text-[9px] font-bold tracking-[0.3em] uppercase font-mono",
                      style: { color: "rgba(196,120,58,0.7)" },
                      children: "FASE FINAL · COMENZAR HOY",
                    }),
                    (0, t.jsx)("div", {
                      className: "h-px w-16",
                      style: { background: "rgba(196,120,58,0.4)" },
                    }),
                  ],
                }),
                (0, t.jsxs)("h2", {
                  className:
                    "text-4xl md:text-6xl font-black tracking-tight mb-7 leading-[1.04] text-[var(--bg-base)]",
                  children: [
                    "Un error de cubicación",
                    (0, t.jsx)("br", { className: "hidden md:block" }),
                    "no se paga en la planilla:",
                    (0, t.jsx)("br", { className: "hidden md:block" }),
                    "se paga en ",
                    (0, t.jsx)("span", {
                      style: { color: "#FF6B2B" },
                      children: "la obra, tres meses después.",
                    }),
                  ],
                }),
                (0, t.jsx)("p", {
                  className: "text-[18px] mb-10 max-w-2xl mx-auto",
                  style: { color: "rgba(200,191,181,0.55)" },
                  children:
                    "Deja de adivinar tus márgenes. Centraliza, controla y proyecta con precisión ingenieril.",
                }),
                (0, t.jsx)("div", {
                  className:
                    "flex flex-col sm:flex-row items-center justify-center gap-6 mb-12",
                  children: R.map((e) =>
                    (0, t.jsxs)(
                      "div",
                      {
                        className: "flex items-center gap-2 text-[13px]",
                        style: { color: "rgba(200,191,181,0.45)" },
                        children: [
                          (0, t.jsx)(V.CheckCircle, {
                            size: 14,
                            style: { color: "#6B7280" },
                          }),
                          (0, t.jsx)("span", { children: e }),
                        ],
                      },
                      e,
                    ),
                  ),
                }),
                (0, t.jsxs)("div", {
                  className:
                    "flex flex-col sm:flex-row items-center justify-center gap-4",
                  children: [
                    (0, t.jsxs)("button", {
                      onClick: () =>
                        window.dispatchEvent(new Event("openDemoModal")),
                      className:
                        "group inline-flex items-center justify-center gap-3 text-[16px] font-bold px-10 py-4 transition-all duration-300 hover:brightness-110 active:scale-[0.98] rounded-2xl",
                      style: {
                        background: "#FF6B2B",
                        color: "#111827",
                        boxShadow: "0 8px 40px rgba(196,120,58,0.2)",
                      },
                      children: [
                        (0, t.jsx)(O.HardHat, { size: 18 }),
                        (0, t.jsx)("span", { children: "Agendar una demo" }),
                        (0, t.jsx)(P.ArrowRight, {
                          size: 17,
                          strokeWidth: 2.5,
                          className:
                            "transition-transform duration-300 group-hover:translate-x-1",
                        }),
                      ],
                    }),
                    (0, t.jsx)("a", {
                      href: "/login",
                      className:
                        "inline-flex items-center justify-center gap-2 text-[14px] font-semibold px-8 py-4 transition-all duration-300 hover:bg-[color-mix(in_srgb,var(--bg-base)_10%,transparent)] rounded-2xl",
                      style: {
                        background: "rgba(200,191,181,0.06)",
                        border: "1px solid rgba(200,191,181,0.15)",
                        color: "rgba(200,191,181,0.7)",
                      },
                      children: "Empleador",
                    }),
                  ],
                }),
                (0, t.jsx)("p", {
                  className:
                    "mt-10 text-[10px] font-mono tracking-[0.15em] uppercase",
                  style: { color: "rgba(200,191,181,0.15)" },
                  children:
                    "ObraPro Chile · Sistema ERP Construcción · Normativa NCh · RIC · Ley 21.643",
                }),
              ],
            }),
          }),
        ],
      });
    }
    var z = e.i(522016),
      I = e.i(420865),
      L = e.i(96315),
      M = e.i(575387),
      T = e.i(846696);
    let q = "rgba(200,191,181,0.1)",
      U = "#F4F6F9",
      $ = "#6B7280";
    function H() {
      let e = (e) => {
        (e.preventDefault(),
          T.toast.info(
            "Esta sección estará disponible próximamente. ¡Pide tu demo mientras tanto!",
          ));
      };
      return (0, t.jsx)("footer", {
        className: "pt-24 pb-12 border-t",
        style: { background: "#111827", borderColor: q },
        children: (0, t.jsxs)("div", {
          className: "mx-auto max-w-7xl px-4 sm:px-6 lg:px-8",
          children: [
            (0, t.jsxs)("div", {
              className:
                "grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-12 mb-16",
              children: [
                (0, t.jsxs)("div", {
                  className: "lg:col-span-2",
                  children: [
                    (0, t.jsx)("div", {
                      className: "mb-6",
                      style: { color: U },
                      children: (0, t.jsx)(a.ObraProLogo, {
                        variante: "completo",
                        alto: 40,
                      }),
                    }),
                    (0, t.jsx)("p", {
                      className: "text-[14px] leading-relaxed max-w-xs mb-8",
                      style: { color: $ },
                      children:
                        "El Sistema Operativo de la Construcción. Centralizamos presupuestos, programación, control de terreno y normativa en un solo entorno de alta precisión.",
                    }),
                  ],
                }),
                (0, t.jsxs)("div", {
                  children: [
                    (0, t.jsx)("h4", {
                      className:
                        "text-[13px] font-bold uppercase tracking-widest mb-6",
                      style: { color: U },
                      children: "Producto",
                    }),
                    (0, t.jsxs)("ul", {
                      className: "space-y-4 text-[14px]",
                      style: { color: $ },
                      children: [
                        (0, t.jsx)("li", {
                          children: (0, t.jsx)(z.default, {
                            href: "#architecture",
                            className: "hover:opacity-70 transition-opacity",
                            children: "Estudio y Propuesta",
                          }),
                        }),
                        (0, t.jsx)("li", {
                          children: (0, t.jsx)(z.default, {
                            href: "#architecture",
                            className: "hover:opacity-70 transition-opacity",
                            children: "Control de Terreno",
                          }),
                        }),
                        (0, t.jsx)("li", {
                          children: (0, t.jsx)(z.default, {
                            href: "#architecture",
                            className: "hover:opacity-70 transition-opacity",
                            children: "Ingeniería y Normativa",
                          }),
                        }),
                        (0, t.jsx)("li", {
                          children: (0, t.jsx)(z.default, {
                            href: "#integrations",
                            className: "hover:opacity-70 transition-opacity",
                            children: "Integraciones API",
                          }),
                        }),
                        (0, t.jsx)("li", {
                          children: (0, t.jsx)(z.default, {
                            href: "#pricing",
                            className: "hover:opacity-70 transition-opacity",
                            children: "Precios",
                          }),
                        }),
                      ],
                    }),
                  ],
                }),
                (0, t.jsxs)("div", {
                  children: [
                    (0, t.jsx)("h4", {
                      className:
                        "text-[13px] font-bold uppercase tracking-widest mb-6",
                      style: { color: U },
                      children: "Compañía",
                    }),
                    (0, t.jsxs)("ul", {
                      className: "space-y-4 text-[14px]",
                      style: { color: $ },
                      children: [
                        (0, t.jsx)("li", {
                          children: (0, t.jsx)("a", {
                            href: "#",
                            onClick: e,
                            className: "hover:opacity-70 transition-opacity",
                            children: "Quiénes Somos",
                          }),
                        }),
                        (0, t.jsx)("li", {
                          children: (0, t.jsx)("a", {
                            href: "#",
                            onClick: e,
                            className: "hover:opacity-70 transition-opacity",
                            children: "Casos de Éxito",
                          }),
                        }),
                        (0, t.jsx)("li", {
                          children: (0, t.jsx)("a", {
                            href: "#",
                            onClick: e,
                            className: "hover:opacity-70 transition-opacity",
                            children: "Blog Técnico",
                          }),
                        }),
                        (0, t.jsx)("li", {
                          children: (0, t.jsx)("a", {
                            href: "mailto:contacto@obrapro.cl",
                            className: "hover:opacity-70 transition-opacity",
                            children: "Soporte y Ayuda",
                          }),
                        }),
                      ],
                    }),
                  ],
                }),
                (0, t.jsxs)("div", {
                  children: [
                    (0, t.jsx)("h4", {
                      className:
                        "text-[13px] font-bold uppercase tracking-widest mb-6",
                      style: { color: U },
                      children: "Contacto",
                    }),
                    (0, t.jsxs)("ul", {
                      className: "space-y-4 text-[14px]",
                      style: { color: $ },
                      children: [
                        (0, t.jsxs)("li", {
                          className: "flex items-start gap-3",
                          children: [
                            (0, t.jsx)(L.Mail, {
                              size: 16,
                              className: "mt-0.5 shrink-0",
                            }),
                            (0, t.jsx)("span", {
                              children: "contacto@obrapro.cl",
                            }),
                          ],
                        }),
                        (0, t.jsxs)("li", {
                          className: "flex items-start gap-3",
                          children: [
                            (0, t.jsx)(M.Phone, {
                              size: 16,
                              className: "mt-0.5 shrink-0",
                            }),
                            (0, t.jsx)("span", { children: "+56 9 1234 5678" }),
                          ],
                        }),
                        (0, t.jsxs)("li", {
                          className: "flex items-start gap-3",
                          children: [
                            (0, t.jsx)(I.MapPin, {
                              size: 16,
                              className: "mt-0.5 shrink-0",
                            }),
                            (0, t.jsxs)("span", {
                              children: [
                                "Providencia, Santiago,",
                                (0, t.jsx)("br", {}),
                                "Región Metropolitana",
                              ],
                            }),
                          ],
                        }),
                      ],
                    }),
                  ],
                }),
              ],
            }),
            (0, t.jsxs)("div", {
              className:
                "pt-8 border-t flex flex-col md:flex-row items-center justify-between gap-4",
              style: { borderColor: q },
              children: [
                (0, t.jsxs)("div", {
                  className: "text-[13px]",
                  style: { color: $ },
                  children: [
                    "© ",
                    new Date().getFullYear(),
                    " ObraPro Chile. Todos los derechos reservados.",
                  ],
                }),
                (0, t.jsxs)("div", {
                  className: "flex gap-6 text-[13px]",
                  style: { color: $ },
                  children: [
                    (0, t.jsx)(z.default, {
                      href: "/legal/terminos",
                      className: "hover:opacity-70 transition-opacity",
                      children: "Términos Legales",
                    }),
                    (0, t.jsx)(z.default, {
                      href: "/legal/privacidad",
                      className: "hover:opacity-70 transition-opacity",
                      children: "Privacidad",
                    }),
                  ],
                }),
              ],
            }),
          ],
        }),
      });
    }
    var W = e.i(689664),
      G = e.i(692755);
    let X = "rgba(200,191,181,0.1)",
      K = "#C8BFB5",
      Y = "#8B7A65",
      J = "#C4783A",
      Q = (e) =>
        new Intl.NumberFormat("es-CL", {
          style: "currency",
          currency: "CLP",
          maximumFractionDigits: 0,
        }).format(e);
    function Z() {
      let [e, a] = (0, l.useState)(!0),
        s = o();
      return (0, t.jsx)("section", {
        id: "pricing",
        className: "py-24 md:py-32 relative border-t",
        style: { background: "#2D2926", borderColor: X },
        children: (0, t.jsxs)("div", {
          className: "mx-auto max-w-7xl px-4 sm:px-6 lg:px-8",
          children: [
            (0, t.jsxs)("div", {
              className: "text-center max-w-3xl mx-auto mb-16",
              children: [
                (0, t.jsx)("h2", {
                  className:
                    "text-3xl md:text-5xl font-bold tracking-tight mb-6",
                  style: { color: K },
                  children: "Inversión transparente",
                }),
                (0, t.jsx)("p", {
                  className: "text-[17px] mb-10",
                  style: { color: Y },
                  children:
                    "Sin costos ocultos de implementación. Recupera la inversión en el primer cierre de mes.",
                }),
                (0, t.jsxs)("div", {
                  className:
                    "flex items-center justify-center gap-4 text-[14px] font-medium",
                  style: { color: K },
                  children: [
                    (0, t.jsx)("span", {
                      className: e ? "opacity-50" : "opacity-100",
                      children: "Mensual",
                    }),
                    (0, t.jsx)("button", {
                      onClick: () => a(!e),
                      "aria-pressed": e,
                      "aria-label": "Cambiar entre facturación mensual y anual",
                      className:
                        "relative w-14 h-8 rounded-full border transition-colors duration-300",
                      style: {
                        background: e ? J : "transparent",
                        borderColor: e ? J : X,
                      },
                      children: (0, t.jsx)("div", {
                        className:
                          "absolute top-1 left-1 w-6 h-6 rounded-full bg-white transition-transform duration-300 shadow-sm",
                        style: {
                          transform: e ? "translateX(24px)" : "translateX(0)",
                        },
                      }),
                    }),
                    (0, t.jsx)("span", {
                      className: e ? "opacity-100" : "opacity-50",
                      children: "Anual",
                    }),
                    (0, t.jsxs)(r.motion.div, {
                      initial: !1,
                      animate: { scale: e ? 1 : 0.9, opacity: +!!e },
                      className:
                        "ml-2 px-2 py-0.5 rounded-full text-[11px] font-bold",
                      style: {
                        background: `color-mix(in srgb, ${J} 20%, transparent)`,
                        color: J,
                      },
                      children: [
                        "Ahorra ",
                        Math.round(100 * G.DESCUENTO_ANUAL),
                        "%",
                      ],
                    }),
                  ],
                }),
              ],
            }),
            (0, t.jsx)("div", {
              className: "grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6",
              children: G.CATALOGO_PLANES.map((a, i) => {
                let l =
                  0 === a.precioCLP
                    ? { valor: "Gratis", sufijo: "", nota: "" }
                    : a.precioCLP < 0
                      ? {
                          valor: "A convenir",
                          sufijo: "",
                          nota: "Según dotación y obras",
                        }
                      : {
                          valor: Q(
                            e
                              ? (0, G.precioMensualAnualizado)(a.precioCLP)
                              : a.precioCLP,
                          ),
                          sufijo: "/ mes + IVA",
                          nota: e
                            ? `Facturado ${Q(a.precioCLP)} si pagas mes a mes`
                            : "",
                        };
                return (0, t.jsxs)(
                  r.motion.div,
                  {
                    initial: s ? { opacity: 1 } : { opacity: 0, y: 20 },
                    whileInView: { opacity: 1, y: 0 },
                    viewport: { once: !0, margin: "-100px" },
                    transition: { duration: 0.6, delay: 0.1 * i },
                    className:
                      "relative flex flex-col p-7 rounded-2xl border bg-transparent overflow-visible",
                    style: {
                      borderColor: a.destacado ? J : X,
                      boxShadow: a.destacado
                        ? `0 0 40px -10px color-mix(in srgb, ${J} 20%, transparent)`
                        : "none",
                    },
                    children: [
                      a.destacado &&
                        (0, t.jsx)("div", {
                          className:
                            "absolute -top-4 left-0 right-0 flex justify-center z-10",
                          children: (0, t.jsx)("div", {
                            className:
                              "px-4 py-1 text-[12px] font-bold uppercase tracking-wider rounded-full",
                            style: { background: J, color: "white" },
                            children: "Más Recomendado",
                          }),
                        }),
                      (0, t.jsx)("h3", {
                        className: "text-xl font-bold tracking-tight mb-2",
                        style: { color: K },
                        children: a.nombre,
                      }),
                      (0, t.jsx)("p", {
                        className:
                          "text-[13px] min-h-[56px] mb-6 leading-relaxed",
                        style: { color: Y },
                        children: a.publico,
                      }),
                      (0, t.jsxs)("div", {
                        className: "mb-8",
                        children: [
                          (0, t.jsx)("span", {
                            className: "text-3xl font-extrabold tracking-tight",
                            style: { color: K },
                            children: l.valor,
                          }),
                          l.sufijo &&
                            (0, t.jsx)("span", {
                              className: "text-[13px] ml-2",
                              style: { color: Y },
                              children: l.sufijo,
                            }),
                          l.nota &&
                            (0, t.jsx)("div", {
                              className: "text-[12px] mt-1 opacity-60",
                              style: { color: Y },
                              children: l.nota,
                            }),
                        ],
                      }),
                      (0, t.jsx)("ul", {
                        className: "flex-1 space-y-3 mb-8",
                        children: a.features.map((e) =>
                          (0, t.jsxs)(
                            "li",
                            {
                              className: "flex items-start gap-3",
                              children: [
                                (0, t.jsx)(W.Check, {
                                  size: 15,
                                  className: "mt-0.5 shrink-0",
                                  style: { color: "#C8BFB5" },
                                }),
                                (0, t.jsx)("span", {
                                  className: "text-[13px] font-medium",
                                  style: { color: K },
                                  children: e,
                                }),
                              ],
                            },
                            e,
                          ),
                        ),
                      }),
                      (0, t.jsx)("button", {
                        onClick: (e) => {
                          (e.preventDefault(),
                            window.dispatchEvent(new Event("openDemoModal")));
                        },
                        className:
                          "w-full py-3 rounded-lg text-[14px] font-bold transition-all duration-300 hover:scale-[1.02] flex items-center justify-center",
                        style: {
                          background: a.destacado ? K : "transparent",
                          color: a.destacado ? "#1A1815" : K,
                          border: a.destacado ? "none" : `1px solid ${X}`,
                        },
                        children:
                          a.precioCLP < 0
                            ? "Hablemos"
                            : `Comenzar con ${a.nombre}`,
                      }),
                    ],
                  },
                  a.id,
                );
              }),
            }),
          ],
        }),
      });
    }
    let ee = (0, x.default)("smartphone", [
      [
        "rect",
        {
          width: "14",
          height: "20",
          x: "5",
          y: "2",
          rx: "2",
          ry: "2",
          key: "1yt0o3",
        },
      ],
      ["path", { d: "M12 18h.01", key: "mhygvu" }],
    ]);
    var et = e.i(226091),
      ea = e.i(995774),
      er = e.i(474544),
      es = e.i(551757);
    let ei = "rgba(10, 10, 10, 0.85)",
      el = "rgba(17, 17, 17, 0.90)",
      eo = "rgba(255,255,255,0.15)",
      en = "#FFFFFF",
      ec = "#A1A1AA",
      ed = "#FF6B00",
      eu = [0.32, 0.72, 0, 1],
      ep = {
        initial: { opacity: 0, y: 20 },
        whileInView: { opacity: 1, y: 0 },
        viewport: { once: !0, margin: "-40px" },
        transition: { duration: 0.6, ease: eu },
      },
      em = [
        {
          title: "Liquidaciones y Certificados",
          desc: "Visualización y descarga inmediata de liquidaciones de sueldo, certificados de antigüedad y comprobantes de vacaciones.",
          icon: (0, t.jsx)(et.FileText, { size: 20, strokeWidth: 1.5 }),
        },
        {
          title: "Firma Electrónica Avanzada",
          desc: "Firma de contratos, anexos y finiquitos desde el dispositivo móvil con validez legal completa ante la Dirección del Trabajo.",
          icon: (0, t.jsx)(ea.FileSignature, { size: 20, strokeWidth: 1.5 }),
        },
        {
          title: "Control de Asistencia Móvil",
          desc: "Marcaje de asistencia por geolocalización o código QR. Revisión del historial de horas extras y atrasos en tiempo real.",
          icon: (0, t.jsx)(er.Clock, { size: 20, strokeWidth: 1.5 }),
        },
        {
          title: "Ley Karín, por el canal que corresponde",
          desc: "El portal informa al trabajador sus derechos bajo la Ley 21.643 y lo deriva al canal oficial de la Dirección del Trabajo — sin simular una recepción que ObraPro no hace.",
          icon: (0, t.jsx)(f.ShieldCheck, { size: 20, strokeWidth: 1.5 }),
        },
      ];
    function ef() {
      let e = o();
      return (0, t.jsxs)("section", {
        className:
          "py-24 px-4 overflow-hidden relative bg-[var(--text-primary)]",
        children: [
          (0, t.jsx)("div", {
            className:
              "absolute inset-0 z-0 pointer-events-none bg-cover bg-center bg-no-repeat opacity-50",
            style: { backgroundImage: "url('/login-bg.jpg')" },
          }),
          (0, t.jsx)("div", {
            className:
              "absolute inset-0 z-0 opacity-10 pointer-events-none mix-blend-overlay",
            style: {
              backgroundImage: `
          linear-gradient(to right, #ffffff 1px, transparent 1px),
          linear-gradient(to bottom, #ffffff 1px, transparent 1px)
        `,
              backgroundSize: "40px 40px",
            },
          }),
          (0, t.jsx)("div", {
            className: "absolute inset-0 z-0 pointer-events-none bg-black/10",
          }),
          (0, t.jsx)("div", {
            className: "mx-auto max-w-7xl relative z-10",
            children: (0, t.jsxs)("div", {
              className:
                "grid grid-cols-1 lg:grid-cols-2 gap-16 lg:gap-8 items-center",
              children: [
                (0, t.jsxs)(r.motion.div, {
                  ...(e ? {} : ep),
                  className: "max-w-2xl",
                  children: [
                    (0, t.jsx)("div", {
                      className:
                        "mb-6 inline-flex items-center px-4 py-1.5 rounded-full border",
                      style: { borderColor: eo, background: "transparent" },
                      children: (0, t.jsx)("span", {
                        className:
                          "text-[10.5px] uppercase tracking-[0.2em] font-bold font-mono",
                        style: { color: ec },
                        children: "[ APP COLABORADORES ]",
                      }),
                    }),
                    (0, t.jsxs)("h2", {
                      className:
                        "text-4xl md:text-5xl font-black tracking-tight mb-6 leading-none font-sora uppercase",
                      style: { color: en },
                      children: [
                        "PORTAL DEL TRABAJADOR",
                        (0, t.jsx)("br", {}),
                        (0, t.jsx)("span", {
                          style: { color: ed },
                          children: "AUTOGESTIÓN TOTAL.",
                        }),
                      ],
                    }),
                    (0, t.jsx)("p", {
                      className:
                        "text-[16px] md:text-[18px] mb-12 leading-relaxed",
                      style: { color: ec },
                      children:
                        "Empodera a tus equipos en obra y oficina. Un portal móvil centralizado donde cada trabajador puede firmar documentos, descargar sus liquidaciones y consultar su información contractual sin pasar por RRHH.",
                    }),
                    (0, t.jsx)("div", {
                      className: "flex flex-col gap-8",
                      children: em.map((a, s) =>
                        (0, t.jsxs)(
                          r.motion.div,
                          {
                            initial: e
                              ? { opacity: 1 }
                              : { opacity: 0, x: -20 },
                            whileInView: { opacity: 1, x: 0 },
                            viewport: { once: !0 },
                            transition: {
                              duration: 0.5,
                              delay: 0.1 * s,
                              ease: eu,
                            },
                            className: "flex items-start gap-5",
                            children: [
                              (0, t.jsx)("div", {
                                className:
                                  "w-12 h-12 rounded-2xl flex items-center justify-center shrink-0 border",
                                style: {
                                  background: ei,
                                  borderColor: eo,
                                  color: ed,
                                  backdropFilter: "blur(20px)",
                                },
                                children: a.icon,
                              }),
                              (0, t.jsxs)("div", {
                                children: [
                                  (0, t.jsx)("h4", {
                                    className:
                                      "text-[14px] font-bold mb-1.5 font-mono uppercase tracking-widest",
                                    style: { color: en },
                                    children: a.title,
                                  }),
                                  (0, t.jsx)("p", {
                                    className:
                                      "text-[14.5px] leading-relaxed font-medium",
                                    style: { color: ec },
                                    children: a.desc,
                                  }),
                                ],
                              }),
                            ],
                          },
                          s,
                        ),
                      ),
                    }),
                  ],
                }),
                (0, t.jsxs)(r.motion.div, {
                  initial: e ? { opacity: 1 } : { opacity: 0, scale: 0.95 },
                  whileInView: { opacity: 1, scale: 1 },
                  viewport: { once: !0 },
                  transition: { duration: 0.7, ease: eu },
                  className: "relative flex justify-center lg:justify-end",
                  children: [
                    (0, t.jsxs)("div", {
                      className:
                        "relative w-full max-w-[380px] aspect-[9/19] p-3 shadow-2xl rounded-none",
                      style: {
                        background: "rgba(10,10,10,0.5)",
                        border: "1px solid rgba(255,255,255,0.1)",
                        backdropFilter: "blur(40px)",
                      },
                      children: [
                        (0, t.jsx)("div", {
                          className:
                            "absolute top-0 inset-x-0 h-10 flex justify-center items-start pt-3 z-20",
                          children: (0, t.jsx)("div", {
                            className:
                              "w-24 h-6 rounded-full bg-black/40 backdrop-blur-md border border-white/10",
                          }),
                        }),
                        (0, t.jsx)("div", {
                          className:
                            "w-full h-full overflow-hidden relative rounded-none",
                          style: {
                            background: ei,
                            backdropFilter: "blur(20px)",
                          },
                          children: (0, t.jsxs)("div", {
                            className: "p-6 pt-16 flex flex-col h-full",
                            children: [
                              (0, t.jsxs)("div", {
                                className: "flex items-center gap-4 mb-8",
                                children: [
                                  (0, t.jsx)("div", {
                                    className:
                                      "w-12 h-12 rounded-2xl border flex items-center justify-center text-white font-bold text-lg",
                                    style: { background: el, borderColor: eo },
                                    children: "JD",
                                  }),
                                  (0, t.jsxs)("div", {
                                    children: [
                                      (0, t.jsx)("div", {
                                        className:
                                          "text-[10px] font-mono uppercase tracking-widest",
                                        style: { color: ec },
                                        children: "HOLA,",
                                      }),
                                      (0, t.jsx)("div", {
                                        className:
                                          "text-[18px] font-black uppercase tracking-tight font-sora",
                                        style: { color: en },
                                        children: "JUAN DÍAZ",
                                      }),
                                    ],
                                  }),
                                ],
                              }),
                              (0, t.jsxs)("div", {
                                className: "space-y-4",
                                children: [
                                  (0, t.jsxs)("div", {
                                    className:
                                      "p-4 flex items-center justify-between border",
                                    style: { background: el, borderColor: eo },
                                    children: [
                                      (0, t.jsxs)("div", {
                                        className: "flex items-center gap-4",
                                        children: [
                                          (0, t.jsx)("div", {
                                            className:
                                              "text-[var(--pt-accent)]",
                                            children: (0, t.jsx)(
                                              ea.FileSignature,
                                              { size: 18 },
                                            ),
                                          }),
                                          (0, t.jsxs)("div", {
                                            children: [
                                              (0, t.jsx)("div", {
                                                className:
                                                  "text-[12px] font-bold font-mono uppercase tracking-widest",
                                                style: { color: en },
                                                children: "Anexo de Contrato",
                                              }),
                                              (0, t.jsx)("div", {
                                                className:
                                                  "text-[10px] font-mono uppercase tracking-widest mt-1",
                                                style: { color: ed },
                                                children: "Pendiente de firma",
                                              }),
                                            ],
                                          }),
                                        ],
                                      }),
                                      (0, t.jsx)("div", {
                                        className:
                                          "w-2 h-2 bg-[var(--pt-accent)] animate-pulse",
                                      }),
                                    ],
                                  }),
                                  (0, t.jsxs)("div", {
                                    className:
                                      "p-4 flex items-center justify-between border",
                                    style: { background: el, borderColor: eo },
                                    children: [
                                      (0, t.jsxs)("div", {
                                        className: "flex items-center gap-4",
                                        children: [
                                          (0, t.jsx)("div", {
                                            className:
                                              "text-[var(--status-success)]",
                                            children: (0, t.jsx)(et.FileText, {
                                              size: 18,
                                            }),
                                          }),
                                          (0, t.jsxs)("div", {
                                            children: [
                                              (0, t.jsx)("div", {
                                                className:
                                                  "text-[12px] font-bold font-mono uppercase tracking-widest",
                                                style: { color: en },
                                                children:
                                                  "Liquidación Jul 2026",
                                              }),
                                              (0, t.jsx)("div", {
                                                className:
                                                  "text-[10px] font-mono uppercase tracking-widest mt-1",
                                                style: { color: ec },
                                                children:
                                                  "Lista para descargar",
                                              }),
                                            ],
                                          }),
                                        ],
                                      }),
                                      (0, t.jsx)(es.CheckCircle2, {
                                        size: 16,
                                        className:
                                          "text-[var(--status-success)]",
                                      }),
                                    ],
                                  }),
                                  (0, t.jsx)("div", {
                                    className:
                                      "p-4 flex items-center justify-between border",
                                    style: { background: el, borderColor: eo },
                                    children: (0, t.jsxs)("div", {
                                      className: "flex items-center gap-4",
                                      children: [
                                        (0, t.jsx)("div", {
                                          className:
                                            "text-[var(--status-info)]",
                                          children: (0, t.jsx)(ee, {
                                            size: 18,
                                          }),
                                        }),
                                        (0, t.jsxs)("div", {
                                          children: [
                                            (0, t.jsx)("div", {
                                              className:
                                                "text-[12px] font-bold font-mono uppercase tracking-widest",
                                              style: { color: en },
                                              children: "Marca Asistencia",
                                            }),
                                            (0, t.jsx)("div", {
                                              className:
                                                "text-[10px] font-mono uppercase tracking-widest mt-1",
                                              style: { color: ec },
                                              children: "En Faena (GPS OK)",
                                            }),
                                          ],
                                        }),
                                      ],
                                    }),
                                  }),
                                ],
                              }),
                              (0, t.jsx)("div", {
                                className: "mt-auto pt-6",
                                children: (0, t.jsx)("div", {
                                  className:
                                    "w-full h-12 flex items-center justify-center font-mono font-bold text-[12px] uppercase tracking-widest transition-colors cursor-pointer border",
                                  style: {
                                    background: "rgba(255,107,0,0.15)",
                                    color: ed,
                                    borderColor: "rgba(255,107,0,0.3)",
                                  },
                                  children: "Marcar Salida",
                                }),
                              }),
                            ],
                          }),
                        }),
                      ],
                    }),
                    (0, t.jsx)("div", {
                      className:
                        "absolute inset-0 bg-[color-mix(in_srgb,var(--primary)_10%,transparent)] blur-[100px] pointer-events-none -z-10 transform scale-75",
                    }),
                  ],
                }),
              ],
            }),
          }),
        ],
      });
    }
    var ex = e.i(879758);
    let eg = (0, x.default)("timer", [
        ["line", { x1: "10", x2: "14", y1: "2", y2: "2", key: "14vaq8" }],
        ["line", { x1: "12", x2: "15", y1: "14", y2: "11", key: "17fdiu" }],
        ["circle", { cx: "12", cy: "14", r: "8", key: "1e1u0o" }],
      ]),
      eh = [0.25, 0.46, 0.45, 0.94],
      ey = [
        {
          icon: ex.TrendingDown,
          value: "En vivo",
          label: "Control presupuestario por partida",
          sub: "Compara presupuesto vs. gasto real, automático",
          color: "#6B7280",
          accentBg: "rgba(107,114,128,0.08)",
        },
        {
          icon: eg,
          value: "1 flujo",
          label: "EDP y remuneraciones integradas",
          sub: "Sin duplicar datos entre planillas",
          color: "#6B7280",
          accentBg: "rgba(107,114,128,0.08)",
        },
        {
          icon: f.ShieldCheck,
          value: "Nativo",
          label: "Normativa chilena incorporada",
          sub: "NCh433 · RIC · RIDAA · DS66 · Ley Karin",
          color: "#FF6B2B",
          accentBg: "rgba(255,107,43,0.08)",
        },
        {
          icon: O.HardHat,
          value: "Llave en mano",
          label: "De la primera partida a la entrega",
          sub: "Estudio, obra, RRHH y finanzas en un sistema",
          color: "#FF6B2B",
          accentBg: "rgba(255,107,43,0.08)",
        },
      ];
    function eb() {
      let e = o();
      return (0, t.jsxs)("section", {
        className: "py-16 px-4 relative overflow-hidden",
        style: { background: "#161C2A" },
        children: [
          (0, t.jsx)("div", {
            className: "absolute top-0 left-0 right-0 h-px",
            style: {
              background:
                "linear-gradient(to right, transparent, rgba(255,107,43,0.5), transparent)",
            },
          }),
          (0, t.jsx)("div", {
            className: "absolute bottom-0 left-0 right-0 h-px",
            style: {
              background:
                "linear-gradient(to right, transparent, rgba(255,255,255,0.06), transparent)",
            },
          }),
          (0, t.jsx)("div", {
            className: "absolute inset-0 pointer-events-none",
            style: {
              backgroundImage:
                "linear-gradient(rgba(255,107,43,0.03) 1px, transparent 1px), linear-gradient(90deg, rgba(255,107,43,0.03) 1px, transparent 1px)",
              backgroundSize: "48px 48px",
            },
          }),
          (0, t.jsx)("div", {
            className: "relative z-10 mx-auto max-w-6xl",
            children: (0, t.jsx)("div", {
              className: "grid grid-cols-2 lg:grid-cols-4 gap-px",
              style: { background: "rgba(255,255,255,0.04)" },
              children: ey.map((a, s) =>
                (0, t.jsxs)(
                  r.motion.div,
                  {
                    initial: e ? { opacity: 1 } : { opacity: 0, y: 16 },
                    whileInView: { opacity: 1, y: 0 },
                    viewport: { once: !0, margin: "-40px" },
                    transition: { duration: 0.5, ease: eh, delay: 0.07 * s },
                    className:
                      "group flex flex-col p-8 transition-colors duration-300",
                    style: { background: "#161C2A" },
                    children: [
                      (0, t.jsx)("div", {
                        className:
                          "inline-flex items-center justify-center w-9 h-9 mb-5 rounded-xl",
                        style: { background: a.accentBg, color: a.color },
                        children: (0, t.jsx)(a.icon, {
                          size: 16,
                          strokeWidth: 1.8,
                        }),
                      }),
                      (0, t.jsx)("div", {
                        className:
                          "text-3xl font-black mb-2 leading-none font-mono",
                        style: { color: a.color },
                        children: a.value,
                      }),
                      (0, t.jsx)("div", {
                        className: "text-[14px] font-bold mb-1.5",
                        style: { color: "#E2E8F0" },
                        children: a.label,
                      }),
                      (0, t.jsx)("div", {
                        className: "text-[12px] leading-relaxed",
                        style: { color: "rgba(148,163,184,0.7)" },
                        children: a.sub,
                      }),
                      (0, t.jsx)("div", {
                        className:
                          "mt-5 h-0.5 w-8 transition-all duration-500 group-hover:w-full",
                        style: { background: a.color },
                      }),
                    ],
                  },
                  a.label,
                ),
              ),
            }),
          }),
        ],
      });
    }
    var ev = e.i(263676),
      ej = e.i(632781),
      eN = e.i(681307),
      ew = (e) => e instanceof Date,
      ek = (e) => null == e,
      eF = (e) => !ek(e) && !Array.isArray(e) && "object" == typeof e && !ew(e),
      eC = (e) => {
        let t = e.constructor && e.constructor.prototype;
        return eF(t) && t.hasOwnProperty("isPrototypeOf");
      },
      eA =
        "u" > typeof window &&
        void 0 !== window.HTMLElement &&
        "u" > typeof document;
    function eS(e) {
      if (e instanceof Date) return new Date(e);
      let t = "u" > typeof FileList && e instanceof FileList;
      if (eA && (e instanceof Blob || t)) return e;
      let a = Array.isArray(e);
      if (!a && !(eF(e) && eC(e))) return e;
      let r = a ? [] : Object.create(Object.getPrototypeOf(e));
      for (let t in e)
        Object.prototype.hasOwnProperty.call(e, t) && (r[t] = eS(e[t]));
      return r;
    }
    let eE = "trigger",
      e_ = "onChange",
      eP = "onSubmit",
      eV = "maxLength",
      eO = "minLength",
      eD = "pattern",
      eR = "required",
      eB = "validate",
      ez = "root",
      eI = ["__proto__", "constructor", "prototype"],
      eL = /^\w*$/;
    var eM = (e) => void 0 === e;
    let eT = /[.[\]'"]/;
    var eq = (e) => e.split(eT).filter(Boolean),
      eU = (e, t, a) => {
        if (!t || !eF(e)) return a;
        let r = eL.test(t) ? [t] : eq(t);
        if (r.some((e) => eI.includes(e))) return a;
        let s = r.reduce((e, t) => (ek(e) ? void 0 : e[t]), e);
        return eM(s) || s === e ? (eM(e[t]) ? a : e[t]) : s;
      },
      e$ = (e) => "function" == typeof e,
      eH = (e, t, a) => {
        let r = -1,
          s = eL.test(t) ? [t] : eq(t),
          i = s.length,
          l = i - 1;
        for (; ++r < i;) {
          let t = s[r],
            i = a;
          if (r !== l) {
            let a = e[t];
            i = eF(a) || Array.isArray(a) ? a : isNaN(+s[r + 1]) ? {} : [];
          }
          if (eI.includes(t)) return;
          ((e[t] = i), (e = e[t]));
        }
      };
    l.default.createContext(null).displayName = "HookFormControlContext";
    let eW = eA ? l.default.useLayoutEffect : l.default.useEffect;
    var eG = (e) => "string" == typeof e,
      eX = (e) => ek(e) || "object" != typeof e;
    let eK = (e, t) => 0 === t.length && !Array.isArray(e) && !eC(e);
    function eY(e, t, a = new WeakMap()) {
      if (e === t) return !0;
      if (eX(e) || eX(t)) return Object.is(e, t);
      if (ew(e) && ew(t)) return Object.is(e.getTime(), t.getTime());
      let r = Object.keys(e),
        s = Object.keys(t);
      if (r.length !== s.length) return !1;
      if (eK(e, r) || eK(t, s)) return Object.is(e, t);
      if (!r.length && Array.isArray(e) !== Array.isArray(t)) return !1;
      let i = a.get(e);
      if (i && i.has(t)) return !0;
      if (i) i.add(t);
      else {
        let r = new WeakSet();
        (r.add(t), a.set(e, r));
      }
      for (let s of r) {
        let r = e[s];
        if (!(s in t)) return !1;
        if ("ref" !== s) {
          let e = t[s];
          if (
            (ew(r) && ew(e)) ||
            ((eF(r) || Array.isArray(r)) && (eF(e) || Array.isArray(e)))
              ? !eY(r, e, a)
              : !Object.is(r, e)
          )
            return !1;
        }
      }
      return !0;
    }
    l.default.createContext(null).displayName = "HookFormContext";
    var eJ = (e, t, a, r, s) =>
        t
          ? {
              ...a[e],
              types: {
                ...(a[e] && a[e].types ? a[e].types : {}),
                [r]: s || !0,
              },
            }
          : {},
      eQ = (e) => (Array.isArray(e) ? e.filter(Boolean) : []),
      eZ = (e) => (Array.isArray(e) ? e : [e]),
      e0 = () => {
        let e = [];
        return {
          get observers() {
            return e;
          },
          next: (t) => {
            for (let a of e) a.next && a.next(t);
          },
          subscribe: (t) => (
            e.push(t),
            {
              unsubscribe: () => {
                e = e.filter((e) => e !== t);
              },
            }
          ),
          unsubscribe: () => {
            e = [];
          },
        };
      },
      e1 = (e) => eF(e) && !Object.keys(e).length,
      e2 = (e) => {
        if (!eA) return !1;
        let t = e ? e.ownerDocument : 0;
        return (
          e instanceof
          (t && t.defaultView ? t.defaultView.HTMLElement : HTMLElement)
        );
      },
      e5 = (e) => e2(e) && e.isConnected;
    function e4(e, t) {
      if (eG(t) && Object.prototype.hasOwnProperty.call(e, t))
        return (delete e[t], e);
      let a = Array.isArray(t) ? t : eL.test(t) ? [t] : eq(t),
        r =
          1 === a.length
            ? e
            : (function (e, t) {
                let a = t.slice(0, -1).length,
                  r = 0;
                for (; r < a;) {
                  if (ek(e)) {
                    e = void 0;
                    break;
                  }
                  ((e = e[t[r]]), r++);
                }
                return e;
              })(e, a),
        s = a.length - 1,
        i = a[s];
      return (
        r && delete r[i],
        0 !== s &&
          ((eF(r) && e1(r)) ||
            (Array.isArray(r) &&
              (function (e) {
                for (let t in e)
                  if (e.hasOwnProperty(t) && !eM(e[t])) return !1;
                return !0;
              })(r))) &&
          e4(e, a.slice(0, -1)),
        e
      );
    }
    function e6(e) {
      return (
        Array.isArray(e) ||
        (eF(e) &&
          !((e) => {
            for (let t in e) if (e$(e[t])) return !0;
            return !1;
          })(e))
      );
    }
    function e8(e, t = {}) {
      for (let a in e) {
        let r = e[a];
        e6(r)
          ? ((t[a] = Array.isArray(r) ? [] : {}), e8(r, t[a]))
          : eM(r) || (t[a] = !0);
      }
      return t;
    }
    function e3(e, t, a) {
      for (let r in (a || (a = e8(t)), e)) {
        let s = e[r];
        if (e6(s))
          eM(t) || eX(a[r])
            ? (a[r] = e8(s, Array.isArray(s) ? [] : {}))
            : e3(s, ek(t) ? {} : t[r], a[r]);
        else {
          let e = t[r];
          a[r] = !eY(s, e);
        }
      }
      return (
        (function e(t) {
          if (!1 !== t) {
            if (!0 === t) return !0;
            if (Array.isArray(t)) {
              let a = t.map((t) => e(t));
              return a.some((e) => void 0 !== e) ? a : void 0;
            }
            if (eF(t)) {
              let a = {};
              for (let r in t) {
                let s = e(t[r]);
                eM(s) || (a[r] = s);
              }
              return Object.keys(a).length ? a : void 0;
            }
          }
        })(a) || {}
      );
    }
    let e9 = { value: !1, isValid: !1 },
      e7 = { value: !0, isValid: !0 };
    var te = (e) => {
        if (Array.isArray(e)) {
          if (e.length > 1) {
            let t = e
              .filter((e) => e && e.checked && !e.disabled)
              .map((e) => e.value);
            return { value: t, isValid: !!t.length };
          }
          return e[0].checked && !e[0].disabled
            ? e[0].attributes && !eM(e[0].attributes.value)
              ? eM(e[0].value) || "" === e[0].value
                ? e7
                : { value: e[0].value, isValid: !0 }
              : e7
            : e9;
        }
        return e9;
      },
      tt = (e, { valueAsNumber: t, valueAsDate: a, setValueAs: r }) =>
        eM(e)
          ? e
          : t
            ? "" === e
              ? NaN
              : e
                ? +e
                : e
            : a && eG(e)
              ? new Date(e)
              : r
                ? r(e)
                : e;
    let ta = { isValid: !1, value: null };
    var tr = (e) =>
      Array.isArray(e)
        ? e.reduce(
            (e, t) =>
              t && t.checked && !t.disabled
                ? { isValid: !0, value: t.value }
                : e,
            ta,
          )
        : ta;
    function ts(e) {
      let t = e.ref;
      return "file" === t.type
        ? t.files
        : "radio" === t.type
          ? tr(e.refs).value
          : "select-multiple" === t.type
            ? [...t.selectedOptions].map(({ value: e }) => e)
            : "checkbox" === t.type
              ? te(e.refs).value
              : tt(eM(t.value) ? e.ref.value : t.value, e);
    }
    var ti = (e) =>
        eM(e)
          ? e
          : e instanceof RegExp
            ? e.source
            : eF(e)
              ? e.value instanceof RegExp
                ? e.value.source
                : e.value
              : e,
      tl = (e) => ({
        isOnSubmit: !e || e === eP,
        isOnBlur: "onBlur" === e,
        isOnChange: e === e_,
        isOnAll: "all" === e,
        isOnTouch: "onTouched" === e,
      });
    let to = "AsyncFunction";
    var tn = (e) => {
        if (!e || !e.validate) return !1;
        if (e$(e.validate)) return e.validate.constructor.name === to;
        if (eF(e.validate)) {
          for (let t in e.validate)
            if (e.validate[t].constructor.name === to) return !0;
        }
        return !1;
      },
      tc = (e, t, a) => {
        if (a) return !1;
        if (t.watchAll || t.watch.has(e)) return !0;
        for (let a of t.watch)
          if (e.startsWith(a) && "." === e.charAt(a.length)) return !0;
        return !1;
      };
    let td = (e, t, a, r) => {
      for (let s of a || Object.keys(e)) {
        let a = eU(e, s);
        if (a) {
          let { _f: e, ...i } = a;
          if (e) {
            if (e.refs && e.refs[0] && t(e.refs[0], s) && !r) return !0;
            else if (e.ref && t(e.ref, e.name) && !r) return !0;
            else if (td(i, t)) break;
          } else if (eF(i) && td(i, t)) break;
        }
      }
    };
    function tu(e, t, a) {
      let r = eU(e, a);
      if (r || eL.test(a)) return { error: r, name: a };
      let s = a.split(".");
      for (; s.length;) {
        let r = s.join("."),
          i = eU(t, r),
          l = eU(e, r);
        if (i && !Array.isArray(i) && a !== r) break;
        if (l && l.type) return { name: r, error: l };
        if (l && l.root && l.root.type)
          return { name: `${r}.root`, error: l.root };
        s.pop();
      }
      return { name: a };
    }
    var tp = (e, t, a) => {
      let r = eU(e, a),
        s = Array.isArray(r) ? r : [];
      return (eH(s, ez, t[a]), eH(e, a, s), e);
    };
    function tm(e, t, a = "validate") {
      if (
        eG(e) ||
        (Array.isArray(e) && e.every(eG)) ||
        ("boolean" == typeof e && !e)
      )
        return { type: a, message: eG(e) ? e : "", ref: t };
    }
    var tf = (e) =>
        !eF(e) || e instanceof RegExp ? { value: e, message: "" } : e,
      tx = async (e, t, a, r, s, i) => {
        let {
            ref: l,
            refs: o,
            required: n,
            maxLength: c,
            minLength: d,
            min: u,
            max: p,
            pattern: m,
            validate: f,
            name: x,
            valueAsNumber: g,
            mount: h,
          } = e._f,
          y = eU(a, x);
        if (!h || t.has(x)) return {};
        let b = o ? o[0] : l,
          v = (e) => {
            if (s && b.reportValidity) {
              let t = "boolean" == typeof e ? "" : e || "";
              (o
                ? o.forEach((e) => e.setCustomValidity(t))
                : b.setCustomValidity(t),
                b.reportValidity());
            }
          },
          j = {},
          N = "radio" === l.type,
          w = "checkbox" === l.type,
          k =
            ((g || "file" === l.type) && eM(l.value) && eM(y)) ||
            (e2(l) && "" === l.value) ||
            "" === y ||
            (Array.isArray(y) && !y.length),
          F = eJ.bind(null, x, r, j),
          C = (e, t, a, r = eV, s = eO) => {
            let i = e ? t : a;
            j[x] = { type: e ? r : s, message: i, ref: l, ...F(e ? r : s, i) };
          };
        if (
          i
            ? !Array.isArray(y) || !y.length
            : n &&
              ((!(N || w) && (k || ek(y))) ||
                ("boolean" == typeof y && !y) ||
                (w && !te(o).isValid) ||
                (N && !tr(o).isValid))
        ) {
          let { value: e, message: t } = eG(n)
            ? { value: !!n, message: n }
            : tf(n);
          if (e && ((j[x] = { type: eR, message: t, ref: b, ...F(eR, t) }), !r))
            return (v(t), j);
        }
        if (!k && (!ek(u) || !ek(p))) {
          let e,
            t,
            a = tf(p),
            s = tf(u);
          if (ek(y) || isNaN(y)) {
            let r = l.valueAsDate || new Date(y),
              i = (e) => new Date(new Date().toDateString() + " " + e),
              o = "time" == l.type,
              n = "week" == l.type;
            (eG(a.value) &&
              y &&
              (e = o
                ? i(y) > i(a.value)
                : n
                  ? y > a.value
                  : r > new Date(a.value)),
              eG(s.value) &&
                y &&
                (t = o
                  ? i(y) < i(s.value)
                  : n
                    ? y < s.value
                    : r < new Date(s.value)));
          } else {
            let r = l.valueAsNumber || (y ? +y : y);
            (ek(a.value) || (e = r > a.value),
              ek(s.value) || (t = r < s.value));
          }
          if ((e || t) && (C(!!e, a.message, s.message, "max", "min"), !r))
            return (v(j[x].message), j);
        }
        if ((c || d) && !k && (eG(y) || (i && Array.isArray(y)))) {
          let e = tf(c),
            t = tf(d),
            a = !ek(e.value) && y.length > +e.value,
            s = !ek(t.value) && y.length < +t.value;
          if ((a || s) && (C(a, e.message, t.message), !r))
            return (v(j[x].message), j);
        }
        if (m && !k && eG(y)) {
          let { value: e, message: t } = tf(m);
          if (
            e instanceof RegExp &&
            !y.match(e) &&
            ((j[x] = { type: eD, message: t, ref: l, ...F(eD, t) }), !r)
          )
            return (v(t), j);
        }
        if (f) {
          if (e$(f)) {
            let e = tm(await f(y, a), b);
            if (e && ((j[x] = { ...e, ...F(eB, e.message) }), !r))
              return (v(e.message), j);
          } else if (eF(f)) {
            let e = {};
            for (let t in f) {
              if (!e1(e) && !r) break;
              let s = tm(await f[t](y, a), b, t);
              s &&
                ((e = { ...s, ...F(t, s.message) }),
                v(s.message),
                r && (j[x] = e));
            }
            if (!e1(e) && ((j[x] = { ref: b, ...e }), !r)) return j;
          }
        }
        return (v(!0), j);
      };
    let tg = { mode: eP, reValidateMode: e_, shouldFocusError: !0 },
      th = "form",
      ty = {
        submitCount: 0,
        isDirty: !1,
        isReady: !1,
        isValidating: !1,
        isSubmitted: !1,
        isSubmitting: !1,
        isSubmitSuccessful: !1,
        isValid: !1,
        touchedFields: {},
        dirtyFields: {},
        validatingFields: {},
      },
      tb = (e, t, a) => {
        if (e && "reportValidity" in e) {
          let r = eU(a, t);
          (e.setCustomValidity((r && r.message) || ""), e.reportValidity());
        }
      },
      tv = (e, t) => {
        for (let a in t.fields) {
          let r = t.fields[a];
          r && r.ref && "reportValidity" in r.ref
            ? tb(r.ref, a, e)
            : r && r.refs && r.refs.forEach((t) => tb(t, a, e));
        }
      },
      tj = (e, t) => {
        t.shouldUseNativeValidation && tv(e, t);
        let a = {};
        for (let r in e) {
          let s = eU(t.fields, r),
            i = Object.assign(e[r] || {}, { ref: s && s.ref });
          if (tN(t.names || Object.keys(e), r)) {
            let e = Object.assign({}, eU(a, r));
            (eH(e, "root", i), eH(a, r, e));
          } else eH(a, r, i);
        }
        return a;
      },
      tN = (e, t) => {
        let a = tw(t).replace(/[.*+?^${}()|\\]/g, "\\$&");
        return e.some((e) => tw(e).match(`^${a}\\.\\d+`));
      };
    function tw(e) {
      return e.replace(/[\[\]]/g, "");
    }
    var tk = e.i(374969),
      tF = e.i(803108);
    function tC() {
      return (tC = Object.assign.bind()).apply(null, arguments);
    }
    function tA(e, t) {
      try {
        var a = e();
      } catch (e) {
        return t(e);
      }
      return a && a.then ? a.then(void 0, t) : a;
    }
    let tS = eN.z.object({
      email: eN.z
        .string()
        .email({ message: "Ingresa un email corporativo válido." }),
      company: eN.z
        .string()
        .min(2, { message: "El nombre de la empresa es muy corto." }),
    });
    function tE({ isOpen: e, onClose: a, initialEmail: s = "" }) {
      let [i, o] = (0, l.useState)(!1),
        [n, c] = (0, l.useState)(!1),
        {
          register: d,
          handleSubmit: u,
          setValue: p,
          formState: { errors: m },
        } = (function (e = {}) {
          let t = l.default.useRef(void 0),
            a = l.default.useRef(void 0),
            r = l.default.useRef(e.formControl),
            [s, i] = l.default.useState(() => ({
              ...eS(ty),
              isLoading: e$(e.defaultValues),
              errors: e.errors || {},
              disabled: e.disabled || !1,
              defaultValues: e$(e.defaultValues) ? void 0 : e.defaultValues,
            }));
          if (!t.current || (e.formControl && r.current !== e.formControl))
            if (((r.current = e.formControl), e.formControl))
              ((t.current = { ...e.formControl, formState: s }),
                e.defaultValues &&
                  !e$(e.defaultValues) &&
                  e.formControl.reset(e.defaultValues, e.resetOptions));
            else {
              let { formControl: a, ...r } = (function (e = {}) {
                let t,
                  a = { ...tg, ...e },
                  r = {
                    ...eS(ty),
                    isLoading: e$(a.defaultValues),
                    errors: a.errors || {},
                    disabled: a.disabled || !1,
                  },
                  s = {},
                  i =
                    ((eF(a.defaultValues) || eF(a.values)) &&
                      eS(a.defaultValues || a.values)) ||
                    {},
                  l = a.shouldUnregister ? {} : eS(i),
                  o = { action: !1, mount: !1, watch: !1, keepIsValid: !1 },
                  n = {
                    mount: new Set(),
                    disabled: new Set(),
                    unMount: new Set(),
                    array: new Set(),
                    watch: new Set(),
                    registerName: new Set(),
                  },
                  c = 0,
                  d = 0,
                  u = tl(a.mode),
                  p = tl(a.reValidateMode),
                  m = {
                    isDirty: !1,
                    dirtyFields: !1,
                    validatingFields: !1,
                    touchedFields: !1,
                    isValidating: !1,
                    isValid: !1,
                    errors: !1,
                  },
                  f = { ...m },
                  x = { ...f },
                  g = { array: e0(), state: e0() },
                  h = "all" === a.criteriaMode,
                  y = async (e) => {
                    if (
                      !o.keepIsValid &&
                      !a.disabled &&
                      (f.isValid || x.isValid || e)
                    ) {
                      let e;
                      (a.resolver
                        ? ((e = e1((await w()).errors)), b())
                        : (e = await C({
                            fields: s,
                            onlyCheckValid: !0,
                            eventType: "valid",
                          })),
                        e !== r.isValid && g.state.next({ isValid: e }));
                    }
                  },
                  b = (e, t) => {
                    !a.disabled &&
                      (f.isValidating ||
                        f.validatingFields ||
                        x.isValidating ||
                        x.validatingFields) &&
                      ((e || Array.from(n.mount)).forEach((e) => {
                        e &&
                          (t
                            ? eH(r.validatingFields, e, t)
                            : e4(r.validatingFields, e));
                      }),
                      g.state.next({
                        validatingFields: r.validatingFields,
                        isValidating: !e1(r.validatingFields),
                      }));
                  },
                  v = () => {
                    r.dirtyFields = e3(i, l);
                  },
                  j = (t, a, c, d) => {
                    let u = eU(s, t);
                    if (u) {
                      if (
                        ((e) => {
                          let t = eL.test(e) ? [e] : eq(e),
                            a = l,
                            r = i;
                          for (let e = 0; e < t.length - 1; e++) {
                            let s = t[e];
                            if (
                              ((a = ek(a) ? a : a[s]),
                              (r = ek(r) ? r : r[s]),
                              null === a && null !== r)
                            )
                              return !0;
                          }
                          return !1;
                        })(t)
                      )
                        return;
                      let s = eM(eU(l, t)),
                        p = eU(l, t, eM(c) ? eU(i, t) : c);
                      (eM(p) || (d && d.defaultChecked) || a
                        ? eH(l, t, a ? p : ts(u._f))
                        : E(t, p),
                        o.mount &&
                          !o.action &&
                          (y(),
                          s &&
                            r.isDirty &&
                            (f.isDirty || x.isDirty) &&
                            (A() || ((r.isDirty = !1), g.state.next({ ...r }))),
                          e.shouldUnregister &&
                            s &&
                            !eM(eU(l, t)) &&
                            tc(t, n) &&
                            (o.watch = !0)));
                    }
                  },
                  N = (e, t, s, o, n) => {
                    let c = !1,
                      d = !1,
                      u = { name: e };
                    if (!a.disabled) {
                      if (!s || o) {
                        let a = eY(eU(i, e), t);
                        ((f.isDirty || x.isDirty) &&
                          ((d = r.isDirty),
                          (r.isDirty = u.isDirty = !a || A()),
                          (c = d !== u.isDirty)),
                          (d = !!eU(r.dirtyFields, e)),
                          a !== r.isDirty
                            ? (r.dirtyFields = e3(i, l))
                            : a
                              ? e4(r.dirtyFields, e)
                              : eH(r.dirtyFields, e, !0),
                          (u.dirtyFields = r.dirtyFields),
                          (c =
                            c ||
                            ((f.dirtyFields || x.dirtyFields) && !a !== d)));
                      }
                      if (s) {
                        let t = eU(r.touchedFields, e);
                        t ||
                          (eH(r.touchedFields, e, s),
                          (u.touchedFields = r.touchedFields),
                          (c =
                            c ||
                            ((f.touchedFields || x.touchedFields) && t !== s)));
                      }
                      c && n && g.state.next(u);
                    }
                    return c ? u : {};
                  },
                  w = async (e) => (
                    b(e, !0),
                    await a.resolver(
                      l,
                      a.context,
                      ((e, t, a, r) => {
                        let s = {};
                        for (let a of e) {
                          let e = eU(t, a);
                          e && eH(s, a, e._f);
                        }
                        return {
                          criteriaMode: a,
                          names: [...e],
                          fields: s,
                          shouldUseNativeValidation: r,
                        };
                      })(
                        e || n.mount,
                        s,
                        a.criteriaMode,
                        a.shouldUseNativeValidation,
                      ),
                    )
                  ),
                  k = async (e) => {
                    let { errors: t } = await w(e);
                    if ((b(e), e)) {
                      for (let a of e) {
                        let e = eU(t, a);
                        e
                          ? n.array.has(a) &&
                            eF(e) &&
                            !Object.keys(e).some(
                              (e) => !Number.isNaN(Number(e)),
                            )
                            ? tp(r.errors, { [a]: e }, a)
                            : eH(r.errors, a, e)
                          : e4(r.errors, a);
                      }
                      r.errors = { ...r.errors };
                    } else r.errors = t;
                    return t;
                  },
                  F = async ({ name: t, eventType: a }) => {
                    if (e.validate) {
                      let s = await e.validate({
                        formValues: l,
                        formState: r,
                        name: t,
                        eventType: a,
                      });
                      if (eF(s))
                        for (let e in s) {
                          let t = s[e];
                          t &&
                            I(`${th}.${e}`, {
                              message: eG(t.message) ? t.message : "",
                              type: t.type || eB,
                            });
                        }
                      else
                        eG(s) || !s
                          ? I(th, { message: s || "", type: eB })
                          : z(th);
                      return s;
                    }
                    return !0;
                  },
                  C = async ({
                    fields: t,
                    onlyCheckValid: s,
                    name: i,
                    eventType: o,
                    context: c = { valid: !0, runRootValidation: !1 },
                  }) => {
                    if (
                      e.validate &&
                      ((c.runRootValidation = !0),
                      !(await F({ name: i, eventType: o }))) &&
                      ((c.valid = !1), s)
                    )
                      return c.valid;
                    for (let i in t) {
                      let d = t[i];
                      if (d) {
                        let { _f: t, ...u } = d;
                        if (t) {
                          let i = n.array.has(t.name),
                            o = d._f && tn(d._f),
                            u =
                              f.validatingFields ||
                              f.isValidating ||
                              x.validatingFields ||
                              x.isValidating;
                          o && u && b([t.name], !0);
                          let p = await tx(
                            d,
                            n.disabled,
                            l,
                            h,
                            a.shouldUseNativeValidation && !s,
                            i,
                          );
                          if (
                            (o && u && b([t.name]),
                            (p[t.name] && ((c.valid = !1), s)) ||
                              (s ||
                                (eU(p, t.name)
                                  ? i
                                    ? tp(r.errors, p, t.name)
                                    : eH(r.errors, t.name, p[t.name])
                                  : e4(r.errors, t.name)),
                              e.shouldUseNativeValidation && p[t.name]))
                          )
                            break;
                        }
                        e1(u) ||
                          (await C({
                            context: c,
                            onlyCheckValid: s,
                            fields: u,
                            name: i,
                            eventType: o,
                          }));
                      }
                    }
                    return c.valid;
                  },
                  A = (e, t) =>
                    !a.disabled &&
                    (e && t && eH(l, e, t), !eY(o.mount ? l : i, i)),
                  S = (e, t, a) => {
                    var r, s;
                    return (
                      (r = n),
                      (s = {
                        ...(o.mount ? l : eM(t) ? i : eG(e) ? { [e]: t } : t),
                      }),
                      eG(e)
                        ? (a && r.watch.add(e), eU(s, e, t))
                        : Array.isArray(e)
                          ? e.map((e) => (a && r.watch.add(e), eU(s, e)))
                          : (a && (r.watchAll = !0), s)
                    );
                  },
                  E = (e, t, a = {}, r = !1, i = !1) => {
                    let o = eU(s, e),
                      n = t;
                    if (o) {
                      let a = o._f;
                      a &&
                        (a.disabled || eH(l, e, tt(t, a)),
                        (n = e2(a.ref) && ek(t) ? "" : t),
                        "select-multiple" === a.ref.type
                          ? [...a.ref.options].forEach(
                              (e) => (e.selected = n.includes(e.value)),
                            )
                          : a.refs
                            ? "checkbox" === a.ref.type
                              ? a.refs.forEach((e) => {
                                  (e.defaultChecked && e.disabled) ||
                                    (Array.isArray(n)
                                      ? (e.checked = !!n.find(
                                          (t) => t === e.value,
                                        ))
                                      : (e.checked = n === e.value || !!n));
                                })
                              : a.refs.forEach(
                                  (e) => (e.checked = e.value === n),
                                )
                            : "file" === a.ref.type
                              ? (a.ref.value = "")
                              : ((a.ref.value = n),
                                a.ref.type ||
                                  i ||
                                  g.state.next({
                                    name: e,
                                    values: r ? l : eS(l),
                                  })));
                    }
                    ((a.shouldDirty || a.shouldTouch) &&
                      N(e, n, a.shouldTouch, a.shouldDirty, !i),
                      a.shouldValidate && R(e));
                  },
                  _ = (e, t, a, r = !1, i = !1) => {
                    for (let l in t) {
                      if (!t.hasOwnProperty(l)) return;
                      let o = t[l],
                        c = e + "." + l,
                        d = eU(s, c);
                      (n.array.has(e) || eF(o) || (d && !d._f)) && !ew(o)
                        ? _(c, o, a, r, i)
                        : E(c, o, a, r, i);
                    }
                  },
                  P = (e, t, a, i, c = !1) => {
                    let d = eU(s, e),
                      u = n.array.has(e),
                      p = i ? t : eS(t),
                      m = eY(eU(l, e), p);
                    if ((m || eH(l, e, p), u))
                      (g.array.next({ name: e, values: i ? l : eS(l) }),
                        (f.isDirty ||
                          f.dirtyFields ||
                          x.isDirty ||
                          x.dirtyFields) &&
                          a.shouldDirty &&
                          (v(),
                          c ||
                            g.state.next({
                              name: e,
                              dirtyFields: r.dirtyFields,
                              isDirty: A(e, p),
                            })));
                    else {
                      let t = (Array.isArray(p) && !p.length) || e1(p);
                      !d || d._f || ek(p) || t
                        ? E(e, p, a, i, c)
                        : _(e, p, a, i, c);
                    }
                    if (!m && !c) {
                      let t = tc(e, n),
                        a = i ? l : eS(l);
                      g.state.next({
                        ...(t && r),
                        name: o.mount || t ? e : void 0,
                        values: a,
                      });
                    }
                  },
                  V = (e, t, a = {}) => P(e, t, a, !1),
                  O = async (i) => {
                    o.mount = !0;
                    let m = i.target,
                      v = m.name,
                      j = !0,
                      k = eU(s, v),
                      A = (e) => {
                        j =
                          Number.isNaN(e) ||
                          (ew(e) && isNaN(e.getTime())) ||
                          eY(e, eU(l, v, e));
                      };
                    if (k) {
                      let o,
                        z,
                        I,
                        L,
                        M = m.type
                          ? ts(k._f)
                          : eF((o = i)) && o.target
                            ? "checkbox" === o.target.type
                              ? o.target.checked
                              : o.target.value
                            : o,
                        T = "blur" === i.type || "focusout" === i.type,
                        q =
                          !(
                            (L = k._f).mount &&
                            (L.required ||
                              L.min ||
                              L.max ||
                              L.maxLength ||
                              L.minLength ||
                              L.pattern ||
                              L.validate)
                          ) &&
                          !e.validate &&
                          !a.resolver &&
                          !eU(r.errors, v) &&
                          !k._f.deps,
                        U =
                          q ||
                          ((S = T),
                          (E = eU(r.touchedFields, v)),
                          (_ = r.isSubmitted),
                          (P = p),
                          !(V = u).isOnAll &&
                            (!_ && V.isOnTouch
                              ? !(E || S)
                              : (_ ? P.isOnBlur : V.isOnBlur)
                                ? !S
                                : (_ ? !P.isOnChange : !V.isOnChange) || S)),
                        $ = tc(v, n, T);
                      (eH(l, v, M),
                        T
                          ? (m && m.readOnly) ||
                            (k._f.onBlur && k._f.onBlur(i), t && t(0))
                          : k._f.onChange && k._f.onChange(i));
                      let H = N(v, M, T),
                        W = !e1(H) || $;
                      if (
                        (T ||
                          g.state.next({
                            name: v,
                            type: i.type,
                            ...(d ? { values: eS(l) } : {}),
                          }),
                        U)
                      )
                        return (
                          (!q || !r.isValid) &&
                            (f.isValid || x.isValid) &&
                            ("onBlur" === a.mode ? T && y() : T || y()),
                          W && g.state.next({ name: v, ...($ ? {} : H) })
                        );
                      if (
                        (!a.resolver &&
                          e.validate &&
                          (await F({ name: v, eventType: i.type })),
                        !T && $ && g.state.next({ ...r }),
                        a.resolver)
                      ) {
                        let { errors: e } = await w([v]);
                        if ((b([v]), A(M), !j)) {
                          e1(H) || g.state.next(H);
                          return;
                        }
                        let t = tu(r.errors, s, v),
                          a = tu(e, s, t.name || v);
                        ((z = a.error), (v = a.name), (I = e1(e)));
                      } else
                        (b([v], !0),
                          (z = (
                            await tx(
                              k,
                              n.disabled,
                              l,
                              h,
                              a.shouldUseNativeValidation,
                            )
                          )[v]),
                          b([v]),
                          A(M),
                          j &&
                            (z
                              ? (I = !1)
                              : (f.isValid || x.isValid) &&
                                (I = await C({
                                  fields: s,
                                  onlyCheckValid: !0,
                                  name: v,
                                  eventType: i.type,
                                }))));
                      if (j) {
                        k._f.deps &&
                          (!Array.isArray(k._f.deps) || k._f.deps.length > 0) &&
                          R(k._f.deps);
                        var S,
                          E,
                          _,
                          P,
                          V,
                          O = v,
                          D = I,
                          B = z;
                        let e = eU(r.errors, O),
                          s =
                            (f.isValid || x.isValid) &&
                            "boolean" == typeof D &&
                            r.isValid !== D;
                        if (a.delayError && B) {
                          let e;
                          ((e = () => {
                            (eH(r.errors, O, B),
                              (r.errors = { ...r.errors }),
                              g.state.next({ errors: r.errors }));
                          }),
                            (t = (t) => {
                              (clearTimeout(c), (c = setTimeout(e, t)));
                            })(a.delayError));
                        } else
                          (clearTimeout(c),
                            (t = null),
                            B ? eH(r.errors, O, B) : e4(r.errors, O),
                            (r.errors = { ...r.errors }));
                        if ((B ? !eY(e, B) : e) || !e1(H) || s) {
                          let e = {
                            ...H,
                            ...(s && "boolean" == typeof D
                              ? { isValid: D }
                              : {}),
                            errors: r.errors,
                            name: O,
                          };
                          ((r = { ...r, ...e }), g.state.next(e));
                        }
                      }
                    }
                  },
                  D = (e, t) => {
                    if (eU(r.errors, t) && e.focus) return (e.focus(), 1);
                  },
                  R = async (e, t = {}) => {
                    let i,
                      l,
                      o = eZ(e);
                    if (a.resolver) {
                      let t = await k(eM(e) ? e : o);
                      ((i = e1(t)), (l = e ? !o.some((e) => eU(t, e)) : i));
                    } else
                      e
                        ? ((l = (
                            await Promise.all(
                              o.map(async (e) => {
                                let t = eU(s, e);
                                return await C({
                                  fields: t && t._f ? { [e]: t } : t,
                                  eventType: eE,
                                });
                              }),
                            )
                          ).every(Boolean)) ||
                            r.isValid) &&
                          y()
                        : (l = i =
                            await C({ fields: s, name: e, eventType: eE }));
                    return (
                      g.state.next({
                        ...(!eG(e) ||
                        ((f.isValid || x.isValid) && i !== r.isValid)
                          ? {}
                          : { name: e }),
                        ...(a.resolver || !e ? { isValid: i } : {}),
                        errors: r.errors,
                      }),
                      t.shouldFocus && !l && td(s, D, e ? o : n.mount),
                      l
                    );
                  },
                  B = (e, t) => ({
                    invalid: !!eU((t || r).errors, e),
                    isDirty: !!eU((t || r).dirtyFields, e),
                    error: eU((t || r).errors, e),
                    isValidating: !!eU(r.validatingFields, e),
                    isTouched: !!eU((t || r).touchedFields, e),
                  }),
                  z = (e) => {
                    let t = e ? eZ(e) : void 0;
                    (null == t || t.forEach((e) => e4(r.errors, e)),
                      t
                        ? t.forEach((e) => {
                            g.state.next({ name: e, errors: r.errors });
                          })
                        : g.state.next({ errors: {} }));
                  },
                  I = (e, t, a) => {
                    let i = (eU(s, e, { _f: {} })._f || {}).ref,
                      {
                        ref: l,
                        message: o,
                        type: n,
                        ...c
                      } = eU(r.errors, e) || {};
                    (eH(r.errors, e, { ...c, ...t, ref: i }),
                      g.state.next({ name: e, errors: r.errors, isValid: !1 }),
                      a && a.shouldFocus && i && i.focus && i.focus());
                  },
                  L = (e) => {
                    var t;
                    let a = !!(null == (t = e.formState) ? void 0 : t.values);
                    a && d++;
                    let { unsubscribe: s } = g.state.subscribe({
                      next: (t) => {
                        let a, s, o;
                        if (
                          ((a = e.name),
                          (s = t.name),
                          (o = e.exact),
                          (!a ||
                            !s ||
                            a === s ||
                            eZ(a).some(
                              (e) =>
                                e &&
                                (o
                                  ? e === s
                                  : e.startsWith(s) || s.startsWith(e)),
                            )) &&
                            ((e, t, a, r) => {
                              a(e);
                              let { name: s, ...i } = e,
                                l = Object.keys(i);
                              return (
                                !l.length ||
                                (r && l.length >= Object.keys(t).length) ||
                                l.find((e) => t[e] === (!r || "all"))
                              );
                            })(t, e.formState || f, G, e.reRenderRoot))
                        ) {
                          let a = { ...l };
                          e.callback({
                            values: a,
                            ...r,
                            ...t,
                            defaultValues: i,
                          });
                        }
                      },
                    });
                    if (!a) return s;
                    let o = !1;
                    return () => {
                      o || ((o = !0), d--, s());
                    };
                  },
                  M = (e, t = {}) => {
                    for (let o of e ? eZ(e) : n.mount)
                      (n.mount.delete(o),
                        n.array.delete(o),
                        t.keepValue || (e4(s, o), e4(l, o)),
                        t.keepError || e4(r.errors, o),
                        t.keepDirty || e4(r.dirtyFields, o),
                        t.keepTouched || e4(r.touchedFields, o),
                        t.keepIsValidating || e4(r.validatingFields, o),
                        a.shouldUnregister || t.keepDefaultValue || e4(i, o));
                    (g.state.next({ values: eS(l) }),
                      g.state.next({
                        ...r,
                        ...(!t.keepDirty ? {} : { isDirty: A() }),
                      }),
                      t.keepIsValid || y());
                  },
                  T = ({ disabled: e, name: t }) => {
                    if (
                      ("boolean" == typeof e && o.mount) ||
                      e ||
                      n.disabled.has(t)
                    ) {
                      let a = n.disabled.has(t);
                      (e ? n.disabled.add(t) : n.disabled.delete(t),
                        !!e !== a && o.mount && !o.action && y());
                    }
                  },
                  q = (e, t = {}) => {
                    let r = eU(s, e),
                      l =
                        "boolean" == typeof t.disabled ||
                        "boolean" == typeof a.disabled,
                      c = !n.registerName.has(e) && r && r._f && !r._f.mount;
                    return (
                      (eH(s, e, {
                        ...(r || {}),
                        _f: {
                          ...(r && r._f ? r._f : { ref: { name: e } }),
                          name: e,
                          mount: !0,
                          ...t,
                        },
                      }),
                      n.mount.add(e),
                      r && !c)
                        ? T({
                            disabled:
                              "boolean" == typeof t.disabled
                                ? t.disabled
                                : a.disabled,
                            name: e,
                          })
                        : j(e, !0, t.value),
                      {
                        ...(l ? { disabled: t.disabled || a.disabled } : {}),
                        ...(a.progressive
                          ? {
                              required: !!t.required,
                              min: ti(t.min),
                              max: ti(t.max),
                              minLength: ti(t.minLength),
                              maxLength: ti(t.maxLength),
                              pattern: ti(t.pattern),
                            }
                          : {}),
                        name: e,
                        onChange: O,
                        onBlur: O,
                        ref: (l) => {
                          if (l) {
                            let a;
                            (n.registerName.add(e),
                              q(e, t),
                              n.registerName.delete(e),
                              (r = eU(s, e)));
                            let o =
                                (eM(l.value) &&
                                  l.querySelectorAll &&
                                  l.querySelectorAll(
                                    "input,select,textarea",
                                  )[0]) ||
                                l,
                              c =
                                "radio" === (a = o).type ||
                                "checkbox" === a.type,
                              d = r._f.refs || [];
                            (c ? d.find((e) => e === o) : o === r._f.ref) ||
                              (eH(s, e, {
                                _f: {
                                  ...r._f,
                                  ...(c
                                    ? {
                                        refs: [
                                          ...d.filter(e5),
                                          o,
                                          ...(Array.isArray(eU(i, e))
                                            ? [{}]
                                            : []),
                                        ],
                                        ref: { type: o.type, name: e },
                                      }
                                    : { ref: o }),
                                },
                              }),
                              j(e, !1, void 0, o));
                          } else {
                            let i;
                            ((r = eU(s, e, {}))._f && (r._f.mount = !1),
                              (a.shouldUnregister || t.shouldUnregister) &&
                                ((i = n.array),
                                !e
                                  .split(".")
                                  .some(
                                    (e, t, a) =>
                                      !isNaN(Number(e)) &&
                                      i.has(a.slice(0, t).join(".")),
                                  ) || !o.action) &&
                                n.unMount.add(e));
                          }
                        },
                      }
                    );
                  },
                  U = () =>
                    a.shouldFocusError &&
                    !a.shouldUseNativeValidation &&
                    td(s, D, n.mount),
                  $ = (e, t) => async (i) => {
                    let o;
                    i &&
                      (i.preventDefault && i.preventDefault(),
                      i.persist && i.persist());
                    let c = eS(l);
                    if ((g.state.next({ isSubmitting: !0 }), a.resolver)) {
                      let { errors: e, values: t } = await w();
                      (b(), (r.errors = e), (c = eS(t)));
                    } else await C({ fields: s, eventType: "submit" });
                    if (n.disabled.size) for (let e of n.disabled) e4(c, e);
                    if ((e4(r.errors, ez), e1(r.errors))) {
                      g.state.next({ errors: {} });
                      try {
                        await e(c, i);
                      } catch (e) {
                        o = e;
                      }
                    } else
                      (t && (await t({ ...r.errors }, i)), U(), setTimeout(U));
                    if (
                      (g.state.next({
                        isSubmitted: !0,
                        isSubmitting: !1,
                        isSubmitSuccessful: e1(r.errors) && !o,
                        submitCount: r.submitCount + 1,
                        errors: r.errors,
                      }),
                      o)
                    )
                      throw o;
                  },
                  H = (e, t = {}) => {
                    let c = e ? eS(e) : i,
                      d = eS(c),
                      u = e1(e);
                    if ((t.keepDefaultValues || (i = c), !t.keepValues)) {
                      if (t.keepDirtyValues)
                        for (let e of Array.from(
                          new Set([...n.mount, ...Object.keys(e3(i, l))]),
                        )) {
                          let t = eU(r.dirtyFields, e),
                            a = eU(l, e),
                            s = eU(d, e);
                          t && !eM(a) ? eH(d, e, a) : t || eM(s) || V(e, s);
                        }
                      else {
                        if (eA && eM(e))
                          for (let e of n.mount) {
                            let t = eU(s, e);
                            if (t && t._f) {
                              let e = Array.isArray(t._f.refs)
                                ? t._f.refs[0]
                                : t._f.ref;
                              if (e2(e)) {
                                let t = e.closest("form");
                                if (t) {
                                  t.reset();
                                  break;
                                }
                              }
                            }
                          }
                        if (t.keepFieldsRef)
                          for (let e of n.mount) V(e, eU(d, e));
                        else s = {};
                      }
                      if (a.shouldUnregister) {
                        if (
                          ((l = t.keepDefaultValues ? eS(i) : {}),
                          t.keepFieldsRef)
                        )
                          for (let e of n.mount) eH(l, e, eU(d, e));
                      } else l = eS(d);
                      (g.array.next({ values: { ...d } }),
                        g.state.next({ values: { ...d } }));
                    }
                    ((n = {
                      mount: t.keepDirtyValues ? n.mount : new Set(),
                      unMount: new Set(),
                      array: new Set(),
                      registerName: new Set(),
                      disabled: new Set(),
                      watch: new Set(),
                      watchAll: !1,
                      focus: "",
                    }),
                      (o.mount =
                        !f.isValid ||
                        !!t.keepIsValid ||
                        !!t.keepDirtyValues ||
                        (!a.shouldUnregister && !e1(d))),
                      (o.watch = !!a.shouldUnregister),
                      (o.keepIsValid = !!t.keepIsValid),
                      (o.action = !1),
                      t.keepErrors || (r.errors = {}),
                      g.state.next({
                        submitCount: t.keepSubmitCount ? r.submitCount : 0,
                        isDirty:
                          !u &&
                          (t.keepDirty
                            ? r.isDirty
                            : t.keepValues
                              ? A()
                              : !!(t.keepDefaultValues && !eY(e, i))),
                        isSubmitted: !!t.keepIsSubmitted && r.isSubmitted,
                        dirtyFields: u
                          ? {}
                          : t.keepDirtyValues
                            ? t.keepDefaultValues && l
                              ? e3(i, l)
                              : r.dirtyFields
                            : t.keepDefaultValues && e
                              ? e3(i, e)
                              : t.keepDirty
                                ? r.dirtyFields
                                : {},
                        touchedFields: t.keepTouched ? r.touchedFields : {},
                        errors: t.keepErrors ? r.errors : {},
                        isSubmitSuccessful:
                          !!t.keepIsSubmitSuccessful && r.isSubmitSuccessful,
                        isSubmitting: !1,
                        defaultValues: i,
                      }));
                  },
                  W = (e, t) =>
                    H(e$(e) ? e(l) : e, { ...a.resetOptions, ...t }),
                  G = (e) => {
                    r = { ...r, ...e };
                  },
                  X = {
                    control: {
                      register: q,
                      unregister: M,
                      getFieldState: B,
                      handleSubmit: $,
                      setError: I,
                      _subscribe: L,
                      _runSchema: w,
                      _updateIsValidating: b,
                      _focusError: U,
                      _getWatch: S,
                      _getDirty: A,
                      _setValid: y,
                      _setFieldArray: (e, t = [], i, n, c = !0, d = !0) => {
                        if (n && i && !a.disabled) {
                          if (((o.action = !0), d && Array.isArray(eU(s, e)))) {
                            let t = i(eU(s, e), n.argA, n.argB);
                            c && eH(s, e, t);
                          }
                          if (d && Array.isArray(eU(r.errors, e))) {
                            let t,
                              a = i(eU(r.errors, e), n.argA, n.argB);
                            (c && eH(r.errors, e, a),
                              eQ(eU((t = r.errors), e)).length || e4(t, e));
                          }
                          if (
                            (f.touchedFields || x.touchedFields) &&
                            d &&
                            Array.isArray(eU(r.touchedFields, e))
                          ) {
                            let t = i(eU(r.touchedFields, e), n.argA, n.argB);
                            c && eH(r.touchedFields, e, t);
                          }
                          ((f.dirtyFields || x.dirtyFields) && v(),
                            g.state.next({
                              name: e,
                              isDirty: A(e, t),
                              dirtyFields: r.dirtyFields,
                              errors: r.errors,
                              isValid: r.isValid,
                            }));
                        } else eH(l, e, t);
                      },
                      _setDisabledField: T,
                      _setErrors: (e) => {
                        ((r.errors = e),
                          g.state.next({ errors: r.errors, isValid: !1 }));
                      },
                      _getFieldArray: (e) =>
                        eQ(
                          eU(
                            o.mount ? l : i,
                            e,
                            a.shouldUnregister ? eU(i, e, []) : [],
                          ),
                        ),
                      _reset: H,
                      _resetDefaultValues: () =>
                        e$(a.defaultValues) &&
                        a.defaultValues().then((e) => {
                          (W(e, a.resetOptions),
                            g.state.next({ isLoading: !1 }));
                        }),
                      _removeUnmounted: () => {
                        for (let e of n.unMount) {
                          let t = eU(s, e);
                          t &&
                            (t._f.refs
                              ? t._f.refs.every((e) => !e5(e))
                              : !e5(t._f.ref)) &&
                            M(e);
                        }
                        n.unMount = new Set();
                      },
                      _disableForm: (e) => {
                        "boolean" == typeof e &&
                          (g.state.next({ disabled: e }),
                          td(
                            s,
                            (t, a) => {
                              let r = eU(s, a);
                              r &&
                                ((t.disabled = r._f.disabled || e),
                                Array.isArray(r._f.refs) &&
                                  r._f.refs.forEach((t) => {
                                    t.disabled = r._f.disabled || e;
                                  }));
                            },
                            0,
                            !1,
                          ));
                      },
                      _subjects: g,
                      _proxyFormState: f,
                      get _fields() {
                        return s;
                      },
                      get _formValues() {
                        return l;
                      },
                      get _state() {
                        return o;
                      },
                      set _state(value) {
                        o = value;
                      },
                      get _defaultValues() {
                        return i;
                      },
                      get _names() {
                        return n;
                      },
                      set _names(value) {
                        n = value;
                      },
                      get _formState() {
                        return r;
                      },
                      get _options() {
                        return a;
                      },
                      set _options(value) {
                        ((u = tl((a = { ...a, ...value }).mode)),
                          (p = tl(a.reValidateMode)));
                      },
                    },
                    subscribe: (e) => (
                      (o.mount = !0),
                      (x = { ...x, ...e.formState }),
                      L({ ...e, formState: { ...m, ...e.formState } })
                    ),
                    trigger: R,
                    register: q,
                    handleSubmit: $,
                    watch: (e, t) => {
                      if (e$(e)) {
                        d++;
                        let { unsubscribe: a } = g.state.subscribe({
                            next: (a) =>
                              "values" in a && e(a.values || S(void 0, t), a),
                          }),
                          r = !1;
                        return {
                          unsubscribe: () => {
                            r || ((r = !0), d--, a());
                          },
                        };
                      }
                      return S(e, t, !0);
                    },
                    setValue: V,
                    setValues: (e, t = {}) => {
                      let a = e$(e) ? e(l) : e;
                      if (!eY(l, a)) {
                        for (let e of ((l = { ...l, ...a }), n.mount))
                          P(e, eU(a, e), t, !0, !0);
                        (g.state.next({
                          ...r,
                          name: void 0,
                          type: void 0,
                          ...(d ? { values: l } : {}),
                        }),
                          t.shouldValidate && y());
                      }
                    },
                    getValues: (e, t) => {
                      let a = { ...(o.mount ? l : i) };
                      return (
                        t &&
                          (a = (function e(t, a) {
                            let r = {};
                            for (let s in t)
                              if (t.hasOwnProperty(s)) {
                                let i = t[s],
                                  l = a[s];
                                if (i && eF(i) && l) {
                                  let t = e(i, l);
                                  eF(t) && (r[s] = t);
                                } else t[s] && (r[s] = l);
                              }
                            return r;
                          })(
                            t.dirtyFields ? r.dirtyFields : r.touchedFields,
                            a,
                          )),
                        eM(e) ? a : eG(e) ? eU(a, e) : e.map((e) => eU(a, e))
                      );
                    },
                    reset: W,
                    resetField: (e, t = {}) => {
                      eU(s, e) &&
                        (eM(t.defaultValue)
                          ? V(e, eS(eU(i, e)))
                          : (V(e, t.defaultValue),
                            eH(i, e, eS(t.defaultValue))),
                        t.keepTouched || e4(r.touchedFields, e),
                        t.keepDirty ||
                          (e4(r.dirtyFields, e),
                          (r.isDirty = t.defaultValue
                            ? A(e, eS(eU(i, e)))
                            : A())),
                        !t.keepError && (e4(r.errors, e), f.isValid && y()),
                        g.state.next({ ...r }));
                    },
                    resetDefaultValues: (e, t = {}) => {
                      if (((i = eS(e)), !t.keepDirty)) {
                        let e = e3(i, l);
                        ((r.dirtyFields = e), (r.isDirty = !e1(e)));
                      }
                      (t.keepIsValid || y(),
                        g.state.next({ ...r, defaultValues: i }));
                    },
                    clearErrors: z,
                    unregister: M,
                    setError: I,
                    setFocus: (e, t = {}) => {
                      let a = eU(s, e),
                        r = a && a._f;
                      if (r) {
                        let e = r.refs ? r.refs[0] : r.ref;
                        e.focus &&
                          setTimeout(() => {
                            (e.focus(),
                              t.shouldSelect && e$(e.select) && e.select());
                          });
                      }
                    },
                    getFieldState: B,
                  };
                return { ...X, formControl: X };
              })(e);
              t.current = { ...r, formState: s };
            }
          let o = t.current.control;
          return (
            (o._options = e),
            eW(() => {
              let e = o._subscribe({
                formState: o._proxyFormState,
                callback: () =>
                  i({ ...o._formState, defaultValues: o._defaultValues }),
                reRenderRoot: !0,
              });
              return (
                i((e) => ({ ...e, isReady: !0 })),
                (o._formState.isReady = !0),
                e
              );
            }, [o]),
            l.default.useEffect(
              () => o._disableForm(e.disabled),
              [o, e.disabled],
            ),
            l.default.useEffect(() => {
              (e.mode && (o._options.mode = e.mode),
                e.reValidateMode &&
                  (o._options.reValidateMode = e.reValidateMode));
            }, [o, e.mode, e.reValidateMode]),
            l.default.useEffect(() => {
              e.errors && (o._setErrors(e.errors), o._focusError());
            }, [o, e.errors]),
            l.default.useEffect(() => {
              e.shouldUnregister &&
                o._subjects.state.next({ values: o._getWatch() });
            }, [o, e.shouldUnregister]),
            l.default.useEffect(() => {
              if (o._proxyFormState.isDirty) {
                let e = o._getDirty();
                e !== s.isDirty && o._subjects.state.next({ isDirty: e });
              }
            }, [o, s.isDirty]),
            l.default.useEffect(() => {
              var t;
              e.values && !eY(e.values, a.current)
                ? (o._reset(e.values, {
                    keepFieldsRef: !0,
                    ...o._options.resetOptions,
                  }),
                  (null == (t = o._options.resetOptions)
                    ? void 0
                    : t.keepIsValid) || o._setValid(),
                  (a.current = e.values),
                  i((e) => ({ ...e })))
                : o._resetDefaultValues();
            }, [o, e.values]),
            l.default.useEffect(() => {
              (o._state.mount || (o._setValid(), (o._state.mount = !0)),
                o._state.watch &&
                  ((o._state.watch = !1),
                  o._subjects.state.next({ ...o._formState })),
                o._removeUnmounted());
            }),
            (t.current.formState = l.default.useMemo(
              () =>
                ((e, t, a = !0) => {
                  let r = {};
                  for (let s in e)
                    Object.defineProperty(r, s, {
                      get: () => (
                        "all" !== t._proxyFormState[s] &&
                          (t._proxyFormState[s] = !a || "all"),
                        e[s]
                      ),
                    });
                  return r;
                })(s, o),
              [o, s],
            )),
            t.current
          );
        })({
          resolver: (function (e, t) {
            if (
              (void 0 === t && (t = {}),
              "_def" in e && "object" == typeof e._def && "typeName" in e._def)
            )
              return function (a, r, s) {
                try {
                  return Promise.resolve(
                    tA(
                      function () {
                        return Promise.resolve(
                          e["sync" === t.mode ? "parse" : "parseAsync"](
                            a,
                            void 0,
                          ),
                        ).then(function (e) {
                          return (
                            s.shouldUseNativeValidation && tv({}, s),
                            {
                              errors: {},
                              values: t.raw ? Object.assign({}, a) : e,
                            }
                          );
                        });
                      },
                      function (e) {
                        if (Array.isArray(null == e ? void 0 : e.issues))
                          return {
                            values: {},
                            errors: tj(
                              (function (e, t) {
                                for (var a = {}; e.length;) {
                                  var r = e[0],
                                    s = r.code,
                                    i = r.message,
                                    l = r.path.join(".");
                                  if (!a[l])
                                    if ("unionErrors" in r) {
                                      var o = r.unionErrors[0].errors[0];
                                      a[l] = {
                                        message: o.message,
                                        type: o.code,
                                      };
                                    } else a[l] = { message: i, type: s };
                                  if (
                                    ("unionErrors" in r &&
                                      r.unionErrors.forEach(function (t) {
                                        return t.errors.forEach(function (t) {
                                          return e.push(t);
                                        });
                                      }),
                                    t)
                                  ) {
                                    var n = a[l].types,
                                      c = n && n[r.code];
                                    a[l] = eJ(
                                      l,
                                      t,
                                      a,
                                      s,
                                      c ? [].concat(c, r.message) : r.message,
                                    );
                                  }
                                  e.shift();
                                }
                                return a;
                              })(
                                e.errors,
                                !s.shouldUseNativeValidation &&
                                  "all" === s.criteriaMode,
                              ),
                              s,
                            ),
                          };
                        throw e;
                      },
                    ),
                  );
                } catch (e) {
                  return Promise.reject(e);
                }
              };
            if ("_zod" in e && "object" == typeof e._zod)
              return function (a, r, s) {
                try {
                  return Promise.resolve(
                    tA(
                      function () {
                        return Promise.resolve(
                          ("sync" === t.mode ? tF.parse : tF.parseAsync)(
                            e,
                            a,
                            void 0,
                          ),
                        ).then(function (e) {
                          return (
                            s.shouldUseNativeValidation && tv({}, s),
                            {
                              errors: {},
                              values: t.raw ? Object.assign({}, a) : e,
                            }
                          );
                        });
                      },
                      function (e) {
                        if (e instanceof tk.$ZodError)
                          return {
                            values: {},
                            errors: tj(
                              (function (e, t) {
                                for (var a = {}; e.length;)
                                  !(function () {
                                    var r = e[0],
                                      s = r.code,
                                      i = r.message,
                                      l = r.path.join(".");
                                    if (!a[l])
                                      if (
                                        "invalid_union" === r.code &&
                                        r.errors.length > 0
                                      ) {
                                        var o = r.errors[0][0];
                                        a[l] = {
                                          message: o.message,
                                          type: o.code,
                                        };
                                      } else a[l] = { message: i, type: s };
                                    if (
                                      ("invalid_union" === r.code &&
                                        r.errors.forEach(function (t) {
                                          return t.forEach(function (t) {
                                            return e.push(
                                              tC({}, t, {
                                                path: [].concat(r.path, t.path),
                                              }),
                                            );
                                          });
                                        }),
                                      t)
                                    ) {
                                      var n = a[l].types,
                                        c = n && n[r.code];
                                      a[l] = eJ(
                                        l,
                                        t,
                                        a,
                                        s,
                                        c ? [].concat(c, r.message) : r.message,
                                      );
                                    }
                                    e.shift();
                                  })();
                                return a;
                              })(
                                e.issues,
                                !s.shouldUseNativeValidation &&
                                  "all" === s.criteriaMode,
                              ),
                              s,
                            ),
                          };
                        throw e;
                      },
                    ),
                  );
                } catch (e) {
                  return Promise.reject(e);
                }
              };
            throw Error("Invalid input: not a Zod schema");
          })(tS),
          defaultValues: { email: s, company: "" },
        });
      (0, l.useEffect)(() => {
        s && p("email", s);
      }, [s, p]);
      let f = async (e) => {
        (o(!0),
          await new Promise((e) => setTimeout(e, 1e3)),
          console.log("Lead captured:", e),
          window.dataLayer &&
            window.dataLayer.push({
              event: "demo_requested",
              company: e.company,
            }),
          o(!1),
          c(!0),
          setTimeout(() => {
            (a(), c(!1));
          }, 3e3));
      };
      return (0, t.jsx)(F.AnimatePresence, {
        children:
          e &&
          (0, t.jsxs)(t.Fragment, {
            children: [
              (0, t.jsx)(r.motion.div, {
                initial: { opacity: 0 },
                animate: { opacity: 1 },
                exit: { opacity: 0 },
                className: "fixed inset-0 z-50 bg-black/60 backdrop-blur-sm",
                onClick: a,
              }),
              (0, t.jsxs)(r.motion.div, {
                initial: { opacity: 0, scale: 0.95, y: 20 },
                animate: { opacity: 1, scale: 1, y: 0 },
                exit: { opacity: 0, scale: 0.95, y: 20 },
                className:
                  "fixed left-1/2 top-1/2 z-50 w-[calc(100%-2rem)] max-w-md max-h-[90dvh] overflow-y-auto -translate-x-1/2 -translate-y-1/2 rounded-2xl bg-white p-6 shadow-xl dark:bg-slate-900 border border-slate-200 dark:border-slate-800",
                children: [
                  (0, t.jsx)("button", {
                    onClick: a,
                    className:
                      "absolute right-4 top-4 text-slate-400 hover:text-slate-600 dark:hover:text-slate-300",
                    children: (0, t.jsx)(ev.X, { className: "h-5 w-5" }),
                  }),
                  n
                    ? (0, t.jsxs)(r.motion.div, {
                        initial: { opacity: 0, scale: 0.9 },
                        animate: { opacity: 1, scale: 1 },
                        className:
                          "flex flex-col items-center justify-center space-y-4 py-8 text-center",
                        children: [
                          (0, t.jsx)("div", {
                            className:
                              "rounded-full bg-green-100 p-3 dark:bg-green-900/30",
                            children: (0, t.jsx)(es.CheckCircle2, {
                              className:
                                "h-8 w-8 text-green-600 dark:text-green-400",
                            }),
                          }),
                          (0, t.jsxs)("div", {
                            children: [
                              (0, t.jsx)("h3", {
                                className:
                                  "text-xl font-semibold text-slate-900 dark:text-white",
                                children: "¡Solicitud recibida!",
                              }),
                              (0, t.jsx)("p", {
                                className:
                                  "mt-2 text-sm text-slate-600 dark:text-slate-400",
                                children:
                                  "Nos pondremás en contacto contigo pronto.",
                              }),
                            ],
                          }),
                        ],
                      })
                    : (0, t.jsxs)("div", {
                        className: "space-y-6",
                        children: [
                          (0, t.jsxs)("div", {
                            children: [
                              (0, t.jsx)("h3", {
                                className:
                                  "text-2xl font-semibold tracking-tight text-slate-900 dark:text-white",
                                children: "Solicita una Demo VIP",
                              }),
                              (0, t.jsx)("p", {
                                className:
                                  "mt-2 text-sm text-slate-600 dark:text-slate-400",
                                children:
                                  "Déjanos tus datos y un especialista en construcción pesada se pondrá en contacto contigo en menos de 24 horas.",
                              }),
                            ],
                          }),
                          (0, t.jsxs)("form", {
                            onSubmit: u(f),
                            className: "space-y-4",
                            children: [
                              (0, t.jsxs)("div", {
                                className: "space-y-2",
                                children: [
                                  (0, t.jsx)("label", {
                                    htmlFor: "email",
                                    className:
                                      "text-sm font-medium text-slate-900 dark:text-white",
                                    children: "Email Corporativo",
                                  }),
                                  (0, t.jsx)("input", {
                                    ...d("email"),
                                    type: "email",
                                    id: "email",
                                    className:
                                      "w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-white/50 dark:border-slate-700 dark:bg-slate-800 dark:text-white dark:focus:ring-white/50",
                                    placeholder: "nombre@empresa.com",
                                  }),
                                  m.email &&
                                    (0, t.jsx)("p", {
                                      className: "text-xs text-red-500",
                                      children: m.email.message,
                                    }),
                                ],
                              }),
                              (0, t.jsxs)("div", {
                                className: "space-y-2",
                                children: [
                                  (0, t.jsx)("label", {
                                    htmlFor: "company",
                                    className:
                                      "text-sm font-medium text-slate-900 dark:text-white",
                                    children: "Empresa",
                                  }),
                                  (0, t.jsx)("input", {
                                    ...d("company"),
                                    type: "text",
                                    id: "company",
                                    className:
                                      "w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-white/50 dark:border-slate-700 dark:bg-slate-800 dark:text-white dark:focus:ring-white/50",
                                    placeholder: "Constructora ABC",
                                  }),
                                  m.company &&
                                    (0, t.jsx)("p", {
                                      className: "text-xs text-red-500",
                                      children: m.company.message,
                                    }),
                                ],
                              }),
                              (0, t.jsx)("button", {
                                type: "submit",
                                disabled: i,
                                className:
                                  "flex w-full items-center justify-center rounded-lg bg-white text-black px-4 py-2.5 text-sm font-bold hover:opacity-90 focus:outline-none focus:ring-2 focus:ring-white/50 focus:ring-offset-2 disabled:opacity-50 dark:bg-white dark:text-black dark:hover:opacity-90",
                                children: i
                                  ? (0, t.jsxs)(t.Fragment, {
                                      children: [
                                        (0, t.jsx)(ej.Loader2, {
                                          className:
                                            "mr-2 h-4 w-4 animate-spin",
                                        }),
                                        "Enviando...",
                                      ],
                                    })
                                  : "Solicitar Demo",
                              }),
                              (0, t.jsxs)("p", {
                                className:
                                  "text-[11px] text-slate-500 text-center mt-4",
                                children: [
                                  "Tus datos se usan solo para contactarte. Ver ",
                                  (0, t.jsx)("a", {
                                    href: "/legal/privacidad",
                                    className: "underline hover:text-slate-300",
                                    children: "Política de Privacidad",
                                  }),
                                  ".",
                                ],
                              }),
                            ],
                          }),
                        ],
                      }),
                ],
              }),
            ],
          }),
      });
    }
    var t_ = e.i(657688);
    let tP = [0.25, 0.46, 0.45, 0.94];
    function tV({ position: e }) {
      return (0, t.jsx)("div", {
        className: `absolute ${{ tl: "top-0 left-0", tr: "top-0 right-0 rotate-90", bl: "bottom-0 left-0 -rotate-90", br: "bottom-0 right-0 rotate-180" }[e]} w-8 h-8 pointer-events-none`,
        children: (0, t.jsxs)("svg", {
          width: "32",
          height: "32",
          viewBox: "0 0 32 32",
          fill: "none",
          children: [
            (0, t.jsx)("path", {
              d: "M2 30 L2 2 L30 2",
              stroke: "#FF6B2B",
              strokeWidth: "1.5",
              opacity: "0.6",
            }),
            (0, t.jsx)("circle", {
              cx: "2",
              cy: "2",
              r: "2",
              fill: "#FF6B2B",
              opacity: "0.6",
            }),
          ],
        }),
      });
    }
    function tO({ label: e, value: a, color: r = "#FF6B2B" }) {
      return (0, t.jsxs)("div", {
        className: "flex flex-col items-center",
        style: { borderLeft: `2px solid ${r}`, paddingLeft: "10px" },
        children: [
          (0, t.jsx)("span", {
            className:
              "text-[9px] uppercase tracking-[0.2em] font-bold text-white/40 leading-none mb-1",
            children: e,
          }),
          (0, t.jsx)("span", {
            className: "text-[14px] font-black leading-none",
            style: { color: r },
            children: a,
          }),
        ],
      });
    }
    function tD() {
      let [e, a] = (0, l.useState)(!1),
        s = o();
      return (
        (0, l.useEffect)(() => {
          let e = () => a(!0);
          return (
            window.addEventListener("openDemoModal", e),
            () => window.removeEventListener("openDemoModal", e)
          );
        }, []),
        (0, t.jsxs)("section", {
          className:
            "relative flex flex-col justify-center px-4 overflow-hidden min-h-[100dvh]",
          style: { background: "#111827" },
          children: [
            (0, t.jsxs)("div", {
              className: "absolute inset-0 z-0",
              children: [
                (0, t.jsx)(t_.default, {
                  src: "/assets/landing/hero-concrete-bg.jpg",
                  alt: "Obra de hormigón arquitectónico",
                  fill: !0,
                  className: "object-cover",
                  priority: !0,
                  quality: 85,
                }),
                (0, t.jsx)("div", {
                  className: "absolute inset-0",
                  style: {
                    background:
                      "linear-gradient(to right, rgba(26,24,21,0.95) 0%, rgba(26,24,21,0.75) 55%, rgba(26,24,21,0.4) 100%)",
                  },
                }),
                (0, t.jsx)("div", {
                  className: "absolute bottom-0 left-0 right-0 h-48",
                  style: {
                    background: "linear-gradient(to top, #111827, transparent)",
                  },
                }),
              ],
            }),
            (0, t.jsx)("div", {
              className: "absolute inset-0 z-[1] pointer-events-none",
              style: {
                backgroundImage:
                  "linear-gradient(rgba(196,120,58,0.06) 1px, transparent 1px), linear-gradient(90deg, rgba(196,120,58,0.06) 1px, transparent 1px)",
                backgroundSize: "64px 64px",
                maskImage:
                  "linear-gradient(to right, black 50%, transparent 100%)",
              },
            }),
            (0, t.jsx)("div", {
              className: "absolute top-0 left-0 right-0 h-[3px] z-10",
              style: {
                background:
                  "repeating-linear-gradient(90deg, #FF6B2B 0px, #FF6B2B 32px, #111827 32px, #111827 64px)",
              },
            }),
            (0, t.jsxs)("div", {
              className: "absolute inset-4 z-10 pointer-events-none",
              children: [
                (0, t.jsx)(tV, { position: "tl" }),
                (0, t.jsx)(tV, { position: "tr" }),
                (0, t.jsx)(tV, { position: "bl" }),
                (0, t.jsx)(tV, { position: "br" }),
              ],
            }),
            (0, t.jsx)("div", {
              className: "absolute top-8 left-8 z-10 pointer-events-none",
              children: (0, t.jsx)("span", {
                className: "text-[9px] font-bold tracking-[0.25em] uppercase",
                style: {
                  color: "rgba(196,120,58,0.45)",
                  fontFamily: "monospace",
                },
                children: "REF: OBRAPRO-CL · GESTIÓN INTEGRAL",
              }),
            }),
            (0, t.jsx)("div", {
              className:
                "absolute top-8 right-8 z-10 pointer-events-none text-right",
              children: (0, t.jsx)("span", {
                className: "text-[9px] font-bold tracking-[0.2em] uppercase",
                style: {
                  color: "rgba(255,255,255,0.2)",
                  fontFamily: "monospace",
                },
                children: "ESCALA 1:1 · CICLO COMPLETO DE OBRA",
              }),
            }),
            (0, t.jsx)("div", {
              className:
                "relative z-10 mx-auto max-w-7xl w-full pt-32 pb-20 px-4 lg:px-8 flex flex-col lg:flex-row",
              children: (0, t.jsxs)("div", {
                className: "w-full lg:w-[45%] xl:w-[42%] relative z-20",
                children: [
                  (0, t.jsx)(r.motion.div, {
                    initial: s ? { opacity: 1 } : { opacity: 0, y: 16 },
                    animate: { opacity: 1, y: 0 },
                    transition: { duration: 0.7, ease: tP },
                    children: (0, t.jsxs)("div", {
                      className:
                        "mb-8 inline-flex items-center gap-3 px-4 py-2 rounded-2xl",
                      style: {
                        background: "rgba(196,120,58,0.12)",
                        border: "1px solid rgba(196,120,58,0.35)",
                      },
                      children: [
                        (0, t.jsx)(O.HardHat, {
                          size: 13,
                          style: { color: "#FF6B2B" },
                        }),
                        (0, t.jsx)("span", {
                          className:
                            "text-[11px] uppercase tracking-[0.22em] font-bold",
                          style: { color: "#FF6B2B", fontFamily: "monospace" },
                          children: "ERP Integral · Constructoras Chilenas",
                        }),
                      ],
                    }),
                  }),
                  (0, t.jsxs)(r.motion.h1, {
                    initial: s ? { opacity: 1 } : { opacity: 0, y: 28 },
                    animate: { opacity: 1, y: 0 },
                    transition: { duration: 0.85, ease: tP, delay: 0.1 },
                    className: "font-black tracking-tight mb-6 leading-[1.0]",
                    style: {
                      fontSize: "clamp(2.5rem, 5vw, 4.5rem)",
                      color: "#F4F6F9",
                    },
                    children: [
                      "Construye de cero",
                      (0, t.jsx)("br", {}),
                      (0, t.jsx)("span", {
                        style: { color: "#FF6B2B", WebkitTextStroke: "0px" },
                        children: "a la entrega de llaves.",
                      }),
                    ],
                  }),
                  (0, t.jsxs)(r.motion.p, {
                    initial: s ? { opacity: 1 } : { opacity: 0, y: 20 },
                    animate: { opacity: 1, y: 0 },
                    transition: { duration: 0.8, ease: tP, delay: 0.2 },
                    className:
                      "text-[17px] md:text-[19px] mb-10 max-w-[52ch] leading-relaxed",
                    style: { color: "rgba(200,191,181,0.7)" },
                    children: [
                      "Sistema de gestión integral para constructoras chilenas: une estudio, terreno, RRHH, finanzas y normativa NCh en una sola plataforma, desde el primer plano hasta el cierre de obra.",
                      " ",
                      (0, t.jsx)("span", {
                        className: "font-semibold",
                        style: { color: "rgba(200,191,181,0.9)" },
                        children: "Sin Excel. Sin carpetas. Sin sorpresas.",
                      }),
                    ],
                  }),
                  (0, t.jsxs)(r.motion.div, {
                    initial: s ? { opacity: 1 } : { opacity: 0, y: 16 },
                    animate: { opacity: 1, y: 0 },
                    transition: { duration: 0.7, ease: tP, delay: 0.25 },
                    className:
                      "flex flex-wrap items-center gap-6 sm:gap-8 mb-10",
                    children: [
                      (0, t.jsx)(tO, {
                        label: "Alcance",
                        value: "Estudio → Llave en mano",
                        color: "#6B7280",
                      }),
                      (0, t.jsx)(tO, {
                        label: "Normativa",
                        value: "RIC · RIDAA · NCh433",
                        color: "#FF6B2B",
                      }),
                      (0, t.jsx)(tO, {
                        label: "Gestión",
                        value: "Obra + RRHH + Finanzas",
                        color: "#6B7280",
                      }),
                    ],
                  }),
                  (0, t.jsxs)(r.motion.div, {
                    initial: s ? { opacity: 1 } : { opacity: 0, y: 20 },
                    animate: { opacity: 1, y: 0 },
                    transition: { duration: 0.8, ease: tP, delay: 0.3 },
                    className: "flex flex-col sm:flex-row items-start gap-3",
                    children: [
                      (0, t.jsxs)("button", {
                        onClick: () => a(!0),
                        className:
                          "group inline-flex items-center justify-center gap-3 text-[15px] font-bold px-8 py-4 rounded-2xl overflow-hidden transition-all duration-300 hover:brightness-110 active:scale-[0.98]",
                        style: {
                          background: "#FF6B2B",
                          color: "#111827",
                          boxShadow:
                            "0 0 0 1px rgba(196,120,58,0.5), 0 8px 32px rgba(196,120,58,0.25)",
                        },
                        children: [
                          (0, t.jsx)("span", { children: "Agendar una demo" }),
                          (0, t.jsx)(P.ArrowRight, {
                            size: 16,
                            strokeWidth: 2.5,
                            className:
                              "transition-transform duration-300 group-hover:translate-x-1",
                          }),
                        ],
                      }),
                      (0, t.jsx)(z.default, {
                        href: "/login",
                        className:
                          "inline-flex items-center justify-center gap-3 text-[14px] font-semibold px-8 py-4 rounded-2xl transition-all duration-300 hover:bg-[color-mix(in_srgb,var(--bg-base)_10%,transparent)]",
                        style: {
                          background: "rgba(200,191,181,0.06)",
                          border: "1px solid rgba(200,191,181,0.2)",
                          color: "rgba(200,191,181,0.8)",
                        },
                        children: "Empleador",
                      }),
                    ],
                  }),
                ],
              }),
            }),
            (0, t.jsx)(tE, {
              isOpen: e,
              onClose: () => a(!1),
              initialEmail: "",
            }),
          ],
        })
      );
    }
    let tR = (0, x.default)("rocket", [
      ["path", { d: "M12 15v5s3.03-.55 4-2c1.08-1.62 0-5 0-5", key: "qeys4" }],
      [
        "path",
        {
          d: "M4.5 16.5c-1.5 1.26-2 5-2 5s3.74-.5 5-2c.71-.84.7-2.13-.09-2.91a2.18 2.18 0 0 0-2.91-.09",
          key: "u4xsad",
        },
      ],
      [
        "path",
        {
          d: "M9 12a22 22 0 0 1 2-3.95A12.88 12.88 0 0 1 22 2c0 2.72-.78 7.5-6 11a22.4 22.4 0 0 1-4 2z",
          key: "676m9",
        },
      ],
      [
        "path",
        { d: "M9 12H4s.55-3.03 2-4c1.62-1.08 5 .05 5 .05", key: "92ym6u" },
      ],
    ]);
    var tB = e.i(882303),
      tz = e.i(281548);
    let tI = [0.25, 0.46, 0.45, 0.94],
      tL = [
        { name: "ESTUDIO", style: "font-black tracking-tighter" },
        { name: "APU", style: "font-bold tracking-wide" },
        { name: "LICITACIONES", style: "font-semibold tracking-tight" },
        { name: "CUBICACIÓN", style: "font-black" },
        { name: "INGENIERÍA", style: "font-bold tracking-widest text-[11px]" },
        {
          name: "OBRA Y TERRENO",
          style: "font-semibold tracking-tight text-[11px]",
        },
        { name: "RRHH", style: "font-bold tracking-tight text-[11px]" },
        { name: "FINANZAS", style: "font-black tracking-tight" },
        { name: "ABASTECIMIENTO", style: "font-semibold" },
        { name: "ACTIVOS", style: "font-black tracking-wide" },
        { name: "REPORTES Y BI", style: "font-bold tracking-tight" },
        { name: "SII", style: "font-black tracking-widest text-[11px]" },
      ],
      tM = [
        {
          icon: tR,
          accentColor: "#6B7280",
          title: "Acceso anticipado",
          body: "Sé una de las primeras constructoras en Chile en operar con ObraPro, antes del lanzamiento comercial general.",
        },
        {
          icon: tB.Users,
          accentColor: "#6B7280",
          title: "El sistema se construye contigo",
          body: "Lo que falta por afinar se prioriza según necesidades reales de obra, no según un roadmap genérico.",
        },
        {
          icon: tz.Headphones,
          accentColor: "#FF6B2B",
          title: "Soporte directo con el equipo",
          body: "Hablas con quienes construyen el sistema, no con un ticket en una cola de soporte.",
        },
      ];
    function tT() {
      let e = o(),
        a = [...tL, ...tL];
      return (0, t.jsxs)("section", {
        className: "py-24 overflow-hidden",
        style: {
          background: "#111827",
          borderTop: "1px solid rgba(255,255,255,0.06)",
          borderBottom: "1px solid rgba(255,255,255,0.06)",
        },
        children: [
          (0, t.jsxs)("div", {
            className: "mx-auto max-w-7xl px-4",
            children: [
              (0, t.jsx)("div", {
                className: "overflow-hidden mb-24",
                style: {
                  maskImage:
                    "linear-gradient(to right, transparent 0%, black 10%, black 90%, transparent 100%)",
                  WebkitMaskImage:
                    "linear-gradient(to right, transparent 0%, black 10%, black 90%, transparent 100%)",
                },
                children: (0, t.jsx)("div", {
                  className: "flex whitespace-nowrap",
                  style: {
                    animation: "scroll-logos 28s linear infinite",
                    width: "max-content",
                  },
                  children: a.map((e, a) =>
                    (0, t.jsx)(
                      "div",
                      {
                        className: `inline-flex mx-10 items-center justify-center h-9 opacity-35 hover:opacity-80 transition-opacity duration-300 cursor-default select-none ${e.style}`,
                        style: {
                          color: "#F4F6F9",
                          fontSize: "13px",
                          minWidth: "max-content",
                        },
                        children: e.name,
                      },
                      `${e.name}-${a}`,
                    ),
                  ),
                }),
              }),
              (0, t.jsx)("div", {
                className: "grid grid-cols-1 md:grid-cols-3 gap-6",
                children: tM.map((a, s) =>
                  (0, t.jsxs)(
                    r.motion.div,
                    {
                      initial: e ? { opacity: 1 } : { opacity: 0, y: 24 },
                      whileInView: { opacity: 1, y: 0 },
                      viewport: { once: !0, margin: "-60px" },
                      transition: { duration: 0.65, ease: tI, delay: 0.1 * s },
                      className: "flex flex-col p-7 rounded-2xl",
                      style: {
                        background:
                          2 === s
                            ? "rgba(255,107,43,0.06)"
                            : "rgba(255,255,255,0.04)",
                        border:
                          2 === s
                            ? "1px solid rgba(255,107,43,0.2)"
                            : "1px solid rgba(255,255,255,0.08)",
                      },
                      children: [
                        (0, t.jsx)("div", {
                          className:
                            "inline-flex items-center justify-center w-10 h-10 mb-5 rounded-2xl self-start",
                          style: {
                            background: `${a.accentColor}15`,
                            border: `1px solid ${a.accentColor}25`,
                          },
                          children: (0, t.jsx)(a.icon, {
                            size: 18,
                            style: { color: a.accentColor },
                            strokeWidth: 2.25,
                          }),
                        }),
                        (0, t.jsx)("div", {
                          className: "text-[15px] font-bold mb-2",
                          style: { color: "#F1F5F9" },
                          children: a.title,
                        }),
                        (0, t.jsx)("div", {
                          className: "text-[13.5px] leading-relaxed",
                          style: { color: "rgba(148,163,184,0.85)" },
                          children: a.body,
                        }),
                      ],
                    },
                    a.title,
                  ),
                ),
              }),
            ],
          }),
          (0, t.jsx)("style", {
            children: `
        @keyframes scroll-logos {
          0% { transform: translateX(0); }
          100% { transform: translateX(-50%); }
        }
      `,
          }),
        ],
      });
    }
    var tq = e.i(593583);
    let tU = (0, x.default)("code-xml", [
        ["path", { d: "m18 16 4-4-4-4", key: "1inbqp" }],
        ["path", { d: "m6 8-4 4 4 4", key: "15zrgr" }],
        ["path", { d: "m14.5 4-5 16", key: "e7oirm" }],
      ]),
      t$ = (0, x.default)("factory", [
        ["path", { d: "M12 16h.01", key: "1drbdi" }],
        ["path", { d: "M16 16h.01", key: "1f9h7w" }],
        [
          "path",
          {
            d: "M3 19a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V8.5a.5.5 0 0 0-.769-.422l-4.462 2.844A.5.5 0 0 1 15 10.5v-2a.5.5 0 0 0-.769-.422L9.77 10.922A.5.5 0 0 1 9 10.5V5a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2z",
            key: "1iv0i2",
          },
        ],
        ["path", { d: "M8 16h.01", key: "18s6g9" }],
      ]);
    var tH = e.i(749803);
    let tW = [0.25, 0.46, 0.45, 0.94];
    function tG() {
      return (0, t.jsx)("div", {
        className: "w-full h-[6px] overflow-hidden",
        children: (0, t.jsx)("div", {
          className: "h-full w-full",
          style: {
            background:
              "repeating-linear-gradient(90deg, #FF6B2B 0px, #FF6B2B 28px, #111827 28px, #111827 56px)",
          },
        }),
      });
    }
    function tX() {
      let [e, s] = (0, l.useState)(!1);
      return (0, t.jsxs)(r.motion.header, {
        initial: { opacity: 0, y: -16 },
        animate: { opacity: 1, y: 0 },
        transition: { duration: 0.7, ease: tW },
        className: "fixed left-0 right-0 z-50 flex justify-center top-4 px-4",
        children: [
          (0, t.jsxs)("div", {
            className:
              "flex items-center justify-between w-full max-w-5xl px-5 py-3 rounded-2xl",
            style: {
              background: "rgba(26,24,21,0.92)",
              backdropFilter: "blur(20px)",
              border: "1px solid rgba(196,120,58,0.2)",
              borderTop: "2px solid #FF6B2B",
              boxShadow: "0 4px 32px rgba(0,0,0,0.5)",
            },
            children: [
              (0, t.jsxs)(z.default, {
                href: "/",
                className: "flex items-center text-[#F4F6F9]",
                "aria-label": "ObraPro — Inicio",
                children: [
                  (0, t.jsx)("span", {
                    className: "sm:hidden",
                    children: (0, t.jsx)(a.ObraProLogo, {
                      variante: "logotipo",
                      alto: 28,
                    }),
                  }),
                  (0, t.jsx)("span", {
                    className: "hidden sm:inline",
                    children: (0, t.jsx)(a.ObraProLogo, {
                      variante: "completo",
                      alto: 36,
                    }),
                  }),
                ],
              }),
              (0, t.jsx)("nav", {
                className: "hidden md:flex items-center gap-1",
                children: [
                  { href: "/#architecture", label: "Plataforma" },
                  { href: "/#pricing", label: "Precios" },
                  { href: "/#integrations", label: "Integraciones" },
                ].map(({ href: e, label: a }) =>
                  (0, t.jsx)(
                    z.default,
                    {
                      href: e,
                      className:
                        "px-3 py-1.5 text-[13px] font-medium transition-colors",
                      style: { color: "rgba(200,191,181,0.55)" },
                      children: a,
                    },
                    a,
                  ),
                ),
              }),
              (0, t.jsxs)("div", {
                className: "hidden md:flex items-center gap-2",
                children: [
                  (0, t.jsx)(z.default, {
                    href: "/portal/login",
                    className:
                      "px-4 py-2 text-[12px] font-medium transition-opacity hover:opacity-70",
                    style: { color: "rgba(200,191,181,0.45)" },
                    children: "Portal Trabajadores",
                  }),
                  (0, t.jsxs)(z.default, {
                    href: "/login",
                    className:
                      "group inline-flex items-center gap-2 text-[13px] font-bold px-5 py-2 transition-all duration-200 hover:brightness-110 rounded-2xl",
                    style: { background: "#FF6B2B", color: "#111827" },
                    children: [
                      (0, t.jsx)(O.HardHat, { size: 13 }),
                      "Empleador",
                      (0, t.jsx)(P.ArrowRight, {
                        size: 12,
                        strokeWidth: 2.5,
                        className:
                          "transition-transform group-hover:translate-x-0.5",
                      }),
                    ],
                  }),
                ],
              }),
              (0, t.jsx)("button", {
                className: "md:hidden p-2",
                style: { color: "#FF6B2B" },
                onClick: () => s(!e),
                "aria-label": e ? "Cerrar menú" : "Abrir menú",
                children: e
                  ? (0, t.jsx)(ev.X, { size: 18 })
                  : (0, t.jsx)(tq.Menu, { size: 18 }),
              }),
            ],
          }),
          e &&
            (0, t.jsx)(r.motion.div, {
              initial: { opacity: 0, y: -8 },
              animate: { opacity: 1, y: 0 },
              transition: { duration: 0.2 },
              className:
                "absolute top-[calc(100%+4px)] left-4 right-4 overflow-hidden p-4 rounded-2xl",
              style: {
                background: "rgba(26,24,21,0.97)",
                backdropFilter: "blur(20px)",
                border: "1px solid rgba(196,120,58,0.25)",
                borderTop: "2px solid #FF6B2B",
                boxShadow: "0 12px 32px rgba(0,0,0,0.5)",
              },
              children: (0, t.jsxs)("div", {
                className: "flex flex-col gap-3",
                children: [
                  (0, t.jsx)(z.default, {
                    href: "/portal/login",
                    className:
                      "text-[13px] font-medium text-center py-3 border rounded-2xl",
                    style: {
                      color: "rgba(200,191,181,0.6)",
                      borderColor: "rgba(196,120,58,0.2)",
                    },
                    onClick: () => s(!1),
                    children: "Portal Trabajadores",
                  }),
                  (0, t.jsxs)(z.default, {
                    href: "/login",
                    className:
                      "flex items-center justify-center gap-2 text-[14px] font-bold py-3 rounded-2xl",
                    style: { background: "#FF6B2B", color: "#111827" },
                    onClick: () => s(!1),
                    children: [
                      (0, t.jsx)(O.HardHat, { size: 14 }),
                      "Empleador",
                    ],
                  }),
                ],
              }),
            }),
        ],
      });
    }
    let tK = [
      {
        num: "01",
        tag: "ESTUDIO Y PROPUESTA",
        title: "Del APU al presupuesto en un solo flujo",
        icon: tH.BarChart3,
        items: [
          "APU con catálogo maestro de partidas",
          "Presupuestos y licitaciones NCh 1156",
          "Programación Gantt y Ruta Crítica",
          "Valor Ganado — avance físico vs financiero",
        ],
        span: "md:col-span-7",
        bg: "#0F172A",
        accentColor: "#FF6B2B",
        textLight: !0,
      },
      {
        num: "02",
        tag: "CONTROL DE EJECUCIÓN",
        title: "Parte diario y subcontratos desde el terreno",
        icon: t$,
        items: [
          "Parte diario de obra digital",
          "Gestión de subcontratos",
          "Control de bodega y activos",
          "Órdenes de compra con aprobación",
        ],
        span: "md:col-span-5",
        bg: "#FF6B2B",
        accentColor: "#111827",
        textLight: !0,
      },
      {
        num: "03",
        tag: "FINANZAS Y RRHH",
        title: "EDP, remuneraciones y Ley Karin integrados",
        icon: f.ShieldCheck,
        items: [
          "Estados de Pago (EDP) y flujo de caja",
          "Remuneraciones, finiquitos y Previred",
          "Asistencia en terreno con código QR",
          "Portal de Denuncia Ley Karin",
        ],
        span: "md:col-span-5",
        bg: "#0D1F12",
        accentColor: "#4ADE80",
        textLight: !0,
      },
      {
        num: "04",
        tag: "INGENIERÍA NORMATIVA",
        title: "Motores de cálculo 100% normativos",
        icon: tU,
        items: [
          "Cálculos eléctricos RIC / SEC",
          "Sanitario y Gas (RIDAA / DS66)",
          "Térmica NCh 853",
          "Mecánica de suelos y topografía",
        ],
        span: "md:col-span-7",
        bg: "#1A0A2E",
        accentColor: "#A78BFA",
        textLight: !0,
      },
    ];
    function tY() {
      let e = o();
      return (0, t.jsx)("section", {
        id: "architecture",
        className: "py-24 px-4",
        style: { background: "#111827" },
        children: (0, t.jsxs)("div", {
          className: "mx-auto max-w-7xl",
          children: [
            (0, t.jsxs)(r.motion.div, {
              initial: e ? { opacity: 1 } : { opacity: 0, y: 20 },
              whileInView: { opacity: 1, y: 0 },
              viewport: { once: !0 },
              transition: { duration: 0.65, ease: tW },
              className: "mb-16",
              children: [
                (0, t.jsxs)("div", {
                  className: "flex items-center gap-4 mb-6",
                  children: [
                    (0, t.jsx)("div", {
                      className: "h-px flex-1",
                      style: { background: "rgba(255,255,255,0.1)" },
                    }),
                    (0, t.jsx)("span", {
                      className:
                        "text-[9px] font-bold tracking-[0.3em] uppercase font-mono",
                      style: { color: "rgba(255,107,43,0.6)" },
                      children: "MOD-001 · ARQUITECTURA DEL SISTEMA",
                    }),
                    (0, t.jsx)("div", {
                      className: "h-px flex-1",
                      style: { background: "rgba(255,255,255,0.1)" },
                    }),
                  ],
                }),
                (0, t.jsxs)("h2", {
                  className:
                    "text-4xl md:text-5xl font-black tracking-tight mb-4 leading-none",
                  style: { color: "#F4F6F9" },
                  children: [
                    "Cuatro módulos.",
                    (0, t.jsx)("br", {}),
                    (0, t.jsx)("span", {
                      style: { color: "#FF6B2B" },
                      children: "Un solo sistema.",
                    }),
                  ],
                }),
                (0, t.jsx)("p", {
                  className: "text-[16px] max-w-lg",
                  style: { color: "rgba(200,191,181,0.7)" },
                  children:
                    "Desde el estudio de licitación hasta el cierre financiero — todo conectado en una plataforma construida para la obra.",
                }),
              ],
            }),
            (0, t.jsx)("div", {
              className: "grid grid-cols-1 md:grid-cols-12 gap-3",
              children: tK.map((a, s) =>
                (0, t.jsx)(
                  r.motion.div,
                  {
                    initial: e ? { opacity: 1 } : { opacity: 0, y: 28 },
                    whileInView: { opacity: 1, y: 0 },
                    viewport: { once: !0, margin: "-80px" },
                    transition: { duration: 0.6, ease: tW, delay: 0.08 * s },
                    className: `group ${a.span}`,
                    children: (0, t.jsxs)("div", {
                      className:
                        "relative h-full overflow-hidden rounded-2xl transition-all duration-500 hover:shadow-2xl hover:scale-[1.01]",
                      style: { background: a.bg },
                      children: [
                        a.textLight &&
                          (0, t.jsx)("div", {
                            className:
                              "absolute inset-0 pointer-events-none opacity-[0.05]",
                            style: {
                              backgroundImage:
                                "linear-gradient(rgba(200,191,181,0.8) 1px, transparent 1px), linear-gradient(90deg, rgba(200,191,181,0.8) 1px, transparent 1px)",
                              backgroundSize: "28px 28px",
                            },
                          }),
                        (0, t.jsx)("div", {
                          className:
                            "absolute bottom-2 right-4 text-[100px] font-black leading-none pointer-events-none select-none",
                          style: {
                            color: a.textLight
                              ? "rgba(200,191,181,0.04)"
                              : "rgba(26,24,21,0.06)",
                          },
                          children: a.num,
                        }),
                        (0, t.jsx)("div", {
                          className: "absolute top-0 left-0 bottom-0 w-1",
                          style: { background: a.accentColor },
                        }),
                        (0, t.jsxs)("div", {
                          className:
                            "relative p-8 md:p-10 pl-10 md:pl-12 h-full flex flex-col",
                          children: [
                            (0, t.jsxs)("div", {
                              className:
                                "flex items-center justify-between mb-6",
                              children: [
                                (0, t.jsx)("span", {
                                  className:
                                    "text-[9px] font-bold tracking-[0.25em] uppercase font-mono",
                                  style: {
                                    color: a.textLight
                                      ? "rgba(200,191,181,0.4)"
                                      : "rgba(26,24,21,0.4)",
                                  },
                                  children: a.tag,
                                }),
                                (0, t.jsx)("div", {
                                  className:
                                    "w-9 h-9 flex items-center justify-center rounded-2xl",
                                  style: {
                                    background: a.textLight
                                      ? "rgba(200,191,181,0.08)"
                                      : "rgba(26,24,21,0.08)",
                                    color: a.accentColor,
                                  },
                                  children: (0, t.jsx)(a.icon, {
                                    size: 18,
                                    strokeWidth: 1.8,
                                  }),
                                }),
                              ],
                            }),
                            (0, t.jsx)("h3", {
                              className:
                                "text-[18px] md:text-[20px] font-bold mb-6 leading-snug",
                              style: {
                                color: a.textLight ? "#F4F6F9" : "#111827",
                              },
                              children: a.title,
                            }),
                            (0, t.jsx)("ul", {
                              className: "space-y-3 mt-auto",
                              children: a.items.map((e) =>
                                (0, t.jsxs)(
                                  "li",
                                  {
                                    className: "flex items-start gap-3",
                                    children: [
                                      (0, t.jsx)(V.CheckCircle, {
                                        size: 14,
                                        className: "mt-0.5 shrink-0",
                                        style: {
                                          color: a.accentColor,
                                          opacity: a.textLight ? 0.8 : 1,
                                        },
                                      }),
                                      (0, t.jsx)("span", {
                                        className: "text-[13.5px] leading-snug",
                                        style: {
                                          color: a.textLight
                                            ? "rgba(200,191,181,0.7)"
                                            : "rgba(26,24,21,0.8)",
                                        },
                                        children: e,
                                      }),
                                    ],
                                  },
                                  e,
                                ),
                              ),
                            }),
                          ],
                        }),
                      ],
                    }),
                  },
                  a.title,
                ),
              ),
            }),
          ],
        }),
      });
    }
    e.s(
      [
        "default",
        0,
        function () {
          return (0, t.jsxs)("div", {
            className: "min-h-[100dvh] font-sans overflow-x-hidden",
            style: { background: "#111827" },
            children: [
              (0, t.jsx)(tX, {}),
              (0, t.jsx)(tD, {}),
              (0, t.jsx)(eb, {}),
              (0, t.jsx)(tT, {}),
              (0, t.jsx)(tG, {}),
              (0, t.jsx)(tY, {}),
              (0, t.jsx)(ef, {}),
              (0, t.jsx)(Z, {}),
              (0, t.jsx)(m, {}),
              (0, t.jsx)(k, {}),
              (0, t.jsx)(_, {}),
              (0, t.jsx)(B, {}),
              (0, t.jsx)(H, {}),
            ],
          });
        },
      ],
      308378,
    );
  },
]);
