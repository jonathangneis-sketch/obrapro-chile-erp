(globalThis.TURBOPACK || (globalThis.TURBOPACK = [])).push([
  "object" == typeof document ? document.currentScript : void 0,
  45990,
  (e) => {
    e.v((t) =>
      Promise.all(
        ["static/immutable/chunks/3slfjgl0y20r5.js"].map((t) => e.l(t)),
      ).then(() => t(146523)),
    );
  },
  627510,
  (e) => {
    e.v((t) =>
      Promise.all(
        ["static/immutable/chunks/3zydk-3ggdn3n.js"].map((t) => e.l(t)),
      ).then(() => t(648323)),
    );
  },
  522016,
  (e, t, r) => {
    "use strict";
    (e.i(247167), Object.defineProperty(r, "__esModule", { value: !0 }));
    var n = {
      default: function () {
        return b;
      },
      useLinkStatus: function () {
        return v;
      },
    };
    for (var a in n) Object.defineProperty(r, a, { enumerable: !0, get: n[a] });
    let o = e.r(190809),
      l = e.r(843476),
      u = o._(e.r(271645)),
      i = e.r(195057),
      s = e.r(8372),
      d = e.r(818581),
      c = e.r(718967),
      f = e.r(405550),
      p = e.r(388540),
      m = e.r(91949),
      h = e.r(573668),
      y = e.r(509396);
    function b(t) {
      var r;
      let n,
        a,
        o,
        [b, v] = (0, u.useOptimistic)(m.IDLE_LINK_STATUS),
        _ = (0, u.useRef)(null),
        {
          href: P,
          as: x,
          children: j,
          prefetch: O = null,
          passHref: C,
          replace: T,
          shallow: S,
          scroll: R,
          onClick: E,
          onMouseEnter: M,
          onTouchStart: k,
          legacyBehavior: D = !1,
          onNavigate: F,
          transitionTypes: A,
          ref: N,
          unstable_dynamicOnHover: B,
          ...w
        } = t;
      ((n = j),
        D &&
          ("string" == typeof n || "number" == typeof n) &&
          (n = (0, l.jsx)("a", { children: n })));
      let L = u.default.useContext(s.AppRouterContext),
        I = !1 !== O,
        U = !1 === O ? "none" : !0 === O ? "full" : "auto",
        H =
          "none" !== U
            ? "auto" === U
              ? y.FetchStrategy.PPR
              : y.FetchStrategy.Full
            : y.FetchStrategy.PPR,
        K = "string" == typeof (r = x || P) ? r : (0, i.formatUrl)(r);
      if (D) {
        if (n?.$$typeof === Symbol.for("react.lazy"))
          throw Object.defineProperty(
            Error(
              "`<Link legacyBehavior>` received a direct child that is either a Server Component, or JSX that was loaded with React.lazy(). This is not supported. Either remove legacyBehavior, or make the direct child a Client Component that renders the Link's `<a>` tag.",
            ),
            "__NEXT_ERROR_CODE",
            { value: "E863", enumerable: !1, configurable: !0 },
          );
        a = u.default.Children.only(n);
      }
      let V = D ? a && "object" == typeof a && a.ref : N,
        z,
        W = u.default.useCallback(
          (e) => (
            null !== L &&
              (_.current = (0, m.mountLinkInstance)(e, K, L, H, I, v, z)),
            () => {
              (_.current &&
                ((0, m.unmountLinkForCurrentNavigation)(_.current),
                (_.current = null)),
                (0, m.unmountPrefetchableInstance)(e));
            }
          ),
          [I, K, L, H, v, z],
        ),
        X = {
          ref: (0, d.useMergedRef)(W, V),
          onClick(t) {
            (D || "function" != typeof E || E(t),
              D &&
                a.props &&
                "function" == typeof a.props.onClick &&
                a.props.onClick(t),
              !L ||
                t.defaultPrevented ||
                (function (t, r, n, a, o, l, i, s = "none") {
                  if ("u" > typeof window) {
                    let d,
                      { nodeName: c } = t.currentTarget;
                    if (
                      ("A" === c.toUpperCase() &&
                        (((d = t.currentTarget.getAttribute("target")) &&
                          "_self" !== d) ||
                          t.metaKey ||
                          t.ctrlKey ||
                          t.shiftKey ||
                          t.altKey ||
                          (t.nativeEvent && 2 === t.nativeEvent.which))) ||
                      t.currentTarget.hasAttribute("download")
                    )
                      return;
                    if (!(0, h.isLocalURL)(r)) {
                      a && (t.preventDefault(), location.replace(r));
                      return;
                    }
                    if ((t.preventDefault(), l)) {
                      let e = !1;
                      if (
                        (l({
                          preventDefault: () => {
                            e = !0;
                          },
                        }),
                        e)
                      )
                        return;
                    }
                    let { dispatchNavigateAction: f } = e.r(699781);
                    u.default.startTransition(() => {
                      f(
                        r,
                        a ? "replace" : "push",
                        !1 === o
                          ? p.ScrollBehavior.NoScroll
                          : p.ScrollBehavior.Default,
                        n.current,
                        i,
                        s,
                      );
                    });
                  }
                })(t, K, _, T, R, F, A, U));
          },
          onMouseEnter(e) {
            (D || "function" != typeof M || M(e),
              D &&
                a.props &&
                "function" == typeof a.props.onMouseEnter &&
                a.props.onMouseEnter(e),
              L && I && (0, m.onNavigationIntent)(e.currentTarget, !0 === B));
          },
          onTouchStart: function (e) {
            (D || "function" != typeof k || k(e),
              D &&
                a.props &&
                "function" == typeof a.props.onTouchStart &&
                a.props.onTouchStart(e),
              L && I && (0, m.onNavigationIntent)(e.currentTarget, !0 === B));
          },
        };
      return (
        (0, c.isAbsoluteUrl)(K)
          ? (X.href = K)
          : (D && !C && ("a" !== a.type || "href" in a.props)) ||
            (X.href = (0, f.addBasePath)(K)),
        (o = D
          ? u.default.cloneElement(a, X)
          : (0, l.jsx)("a", { ...w, ...X, children: n })),
        (0, l.jsx)(g.Provider, { value: b, children: o })
      );
    }
    let g = (0, u.createContext)(m.IDLE_LINK_STATUS),
      v = () => (0, u.useContext)(g);
    ("function" == typeof r.default ||
      ("object" == typeof r.default && null !== r.default)) &&
      void 0 === r.default.__esModule &&
      (Object.defineProperty(r.default, "__esModule", { value: !0 }),
      Object.assign(r.default, r),
      (t.exports = r.default));
  },
  728298,
  (e, t, r) => {
    "use strict";
    (e.i(247167),
      Object.defineProperty(r, "__esModule", { value: !0 }),
      Object.defineProperty(r, "useRouterBFCache", {
        enumerable: !0,
        get: function () {
          return a;
        },
      }));
    let n = e.r(271645);
    function a(e, t, r) {
      let [a, o] = (0, n.useState)(() => ({
        tree: e,
        cacheNode: t,
        stateKey: r,
        next: null,
      }));
      if (a.tree === e) return a;
      let l = { tree: e, cacheNode: t, stateKey: r, next: null },
        u = 1,
        i = a,
        s = l;
      for (; null !== i && u < 1;) {
        if (i.stateKey === r) {
          s.next = i.next;
          break;
        }
        {
          u++;
          let e = {
            tree: i.tree,
            cacheNode: i.cacheNode,
            stateKey: i.stateKey,
            next: null,
          };
          ((s.next = e), (s = e));
        }
        i = i.next;
      }
      return (o(l), l);
    }
    ("function" == typeof r.default ||
      ("object" == typeof r.default && null !== r.default)) &&
      void 0 === r.default.__esModule &&
      (Object.defineProperty(r.default, "__esModule", { value: !0 }),
      Object.assign(r.default, r),
      (t.exports = r.default));
  },
  347257,
  (e, t, r) => {
    "use strict";
    (Object.defineProperty(r, "__esModule", { value: !0 }),
      Object.defineProperty(r, "ClientPageRoot", {
        enumerable: !0,
        get: function () {
          return s;
        },
      }));
    let n = e.r(843476),
      a = e.r(8372),
      o = e.r(271645),
      l = e.r(33906),
      u = e.r(261994),
      i = e.r(15783);
    function s({ Component: e, serverProvidedParams: t }) {
      let r, d;
      if (null !== t) ((r = t.searchParams), (d = t.params));
      else {
        let e = (0, o.use)(a.LayoutRouterContext);
        ((d = null !== e ? e.parentParams : {}),
          (r = (0, l.urlSearchParamsToParsedUrlQuery)(
            (0, o.use)(u.SearchParamsContext),
          )));
      }
      let c = (0, i.createClientSearchParams)(r),
        f = (0, i.createClientParams)(d);
      return (0, n.jsx)(e, { params: f, searchParams: c });
    }
    ("function" == typeof r.default ||
      ("object" == typeof r.default && null !== r.default)) &&
      void 0 === r.default.__esModule &&
      (Object.defineProperty(r.default, "__esModule", { value: !0 }),
      Object.assign(r.default, r),
      (t.exports = r.default));
  },
  92825,
  (e, t, r) => {
    "use strict";
    (Object.defineProperty(r, "__esModule", { value: !0 }),
      Object.defineProperty(r, "ClientSegmentRoot", {
        enumerable: !0,
        get: function () {
          return u;
        },
      }));
    let n = e.r(843476),
      a = e.r(8372),
      o = e.r(271645),
      l = e.r(15783);
    function u({ Component: e, slots: t, serverProvidedParams: r }) {
      let i;
      if (null !== r) i = r.params;
      else {
        let e = (0, o.use)(a.LayoutRouterContext);
        i = null !== e ? e.parentParams : {};
      }
      let s = (0, l.createClientParams)(i);
      return (0, n.jsx)(e, { ...t, params: s });
    }
    ("function" == typeof r.default ||
      ("object" == typeof r.default && null !== r.default)) &&
      void 0 === r.default.__esModule &&
      (Object.defineProperty(r.default, "__esModule", { value: !0 }),
      Object.assign(r.default, r),
      (t.exports = r.default));
  },
  768017,
  (e, t, r) => {
    "use strict";
    (e.i(247167),
      Object.defineProperty(r, "__esModule", { value: !0 }),
      Object.defineProperty(r, "HTTPAccessFallbackBoundary", {
        enumerable: !0,
        get: function () {
          return d;
        },
      }));
    let n = e.r(190809),
      a = e.r(843476),
      o = n._(e.r(271645)),
      l = e.r(590373),
      u = e.r(754394),
      i = e.r(8372);
    class s extends o.default.Component {
      constructor(e) {
        (super(e),
          (this.state = {
            triggeredStatus: void 0,
            previousPathname: e.pathname,
          }));
      }
      componentDidCatch() {}
      static getDerivedStateFromError(e) {
        if ((0, u.isHTTPAccessFallbackError)(e))
          return { triggeredStatus: (0, u.getAccessFallbackHTTPStatus)(e) };
        throw e;
      }
      static getDerivedStateFromProps(e, t) {
        return e.pathname !== t.previousPathname && t.triggeredStatus
          ? { triggeredStatus: void 0, previousPathname: e.pathname }
          : {
              triggeredStatus: t.triggeredStatus,
              previousPathname: e.pathname,
            };
      }
      render() {
        let {
            notFound: e,
            forbidden: t,
            unauthorized: r,
            children: n,
          } = this.props,
          { triggeredStatus: o } = this.state,
          l = {
            [u.HTTPAccessErrorStatus.NOT_FOUND]: e,
            [u.HTTPAccessErrorStatus.FORBIDDEN]: t,
            [u.HTTPAccessErrorStatus.UNAUTHORIZED]: r,
          };
        if (o) {
          let i = o === u.HTTPAccessErrorStatus.NOT_FOUND && e,
            s = o === u.HTTPAccessErrorStatus.FORBIDDEN && t,
            d = o === u.HTTPAccessErrorStatus.UNAUTHORIZED && r;
          return i || s || d
            ? (0, a.jsxs)(a.Fragment, {
                children: [
                  (0, a.jsx)("meta", { name: "robots", content: "noindex" }),
                  !1,
                  l[o],
                ],
              })
            : n;
        }
        return n;
      }
    }
    function d({ notFound: e, forbidden: t, unauthorized: r, children: n }) {
      let u = (0, l.useUntrackedPathname)(),
        c = (0, o.useContext)(i.MissingSlotContext);
      return e || t || r
        ? (0, a.jsx)(s, {
            pathname: u,
            notFound: e,
            forbidden: t,
            unauthorized: r,
            missingSlots: c,
            children: n,
          })
        : (0, a.jsx)(a.Fragment, { children: n });
    }
    ("function" == typeof r.default ||
      ("object" == typeof r.default && null !== r.default)) &&
      void 0 === r.default.__esModule &&
      (Object.defineProperty(r.default, "__esModule", { value: !0 }),
      Object.assign(r.default, r),
      (t.exports = r.default));
  },
  722976,
  (e, t, r) => {
    "use strict";
    Object.defineProperty(r, "__esModule", { value: !0 });
    var n = {
      InstantValidationBoundaryContext: function () {
        return o;
      },
      PlaceValidationBoundaryBelowThisLevel: function () {
        return l;
      },
      RenderValidationBoundaryAtThisLevel: function () {
        return u;
      },
      SlotMarker: function () {
        return i;
      },
    };
    for (var a in n) Object.defineProperty(r, a, { enumerable: !0, get: n[a] });
    let o = null,
      l = null,
      u = null,
      i = null;
    ("function" == typeof r.default ||
      ("object" == typeof r.default && null !== r.default)) &&
      void 0 === r.default.__esModule &&
      (Object.defineProperty(r.default, "__esModule", { value: !0 }),
      Object.assign(r.default, r),
      (t.exports = r.default));
  },
  877694,
  (e, t, r) => {
    "use strict";
    Object.defineProperty(r, "__esModule", { value: !0 });
    var n = {
      InstantValidationBoundaryContext: function () {
        return o.InstantValidationBoundaryContext;
      },
      PlaceValidationBoundaryBelowThisLevel: function () {
        return o.PlaceValidationBoundaryBelowThisLevel;
      },
      RenderValidationBoundaryAtThisLevel: function () {
        return o.RenderValidationBoundaryAtThisLevel;
      },
      SlotMarker: function () {
        return o.SlotMarker;
      },
    };
    for (var a in n) Object.defineProperty(r, a, { enumerable: !0, get: n[a] });
    let o = e.r(722976);
    ("function" == typeof r.default ||
      ("object" == typeof r.default && null !== r.default)) &&
      void 0 === r.default.__esModule &&
      (Object.defineProperty(r.default, "__esModule", { value: !0 }),
      Object.assign(r.default, r),
      (t.exports = r.default));
  },
  339756,
  (e, t, r) => {
    "use strict";
    (e.i(247167), Object.defineProperty(r, "__esModule", { value: !0 }));
    var n = {
      LoadingBoundaryProvider: function () {
        return C;
      },
      default: function () {
        return S;
      },
    };
    for (var a in n) Object.defineProperty(r, a, { enumerable: !0, get: n[a] });
    let o = e.r(555682),
      l = e.r(190809),
      u = e.r(843476),
      i = l._(e.r(271645)),
      s = o._(e.r(174080)),
      d = e.r(8372),
      c = e.r(201244),
      f = e.r(972383),
      p = e.r(491915),
      m = e.r(358442),
      h = e.r(768017);
    e.r(877694);
    let y = e.r(270725),
      b = e.r(728298);
    e.r(174180);
    let g = e.r(261994),
      v = e.r(33906),
      _ = e.r(595871);
    s.default.__DOM_INTERNALS_DO_NOT_USE_OR_WARN_USERS_THEY_CANNOT_UPGRADE;
    function P(e, t, r) {
      let n = e.getClientRects();
      if (0 === n.length) return 0;
      let a = 1 / 0;
      for (let e = 0; e < n.length; e++) {
        let t = n[e];
        t.top < a && (a = t.top);
      }
      return a >= r() && a <= t ? 1 : 2;
    }
    i.default.Component;
    let x = function (e) {
      let t = i.default.useRef(null);
      return (
        (0, i.useLayoutEffect)(
          () => {
            let { focusAndScrollRef: r, cacheNode: n } = e,
              a = r.forceScroll ? r.scrollRef : n.scrollRef;
            if (null === a || !a.current) return;
            let o = null,
              l = r.hashFragment;
            if (l) {
              var u;
              if (
                null ===
                (o =
                  "top" === (u = l)
                    ? document.body
                    : (document.getElementById(u) ??
                      document.getElementsByName(u)[0] ??
                      null))
              ) {
                ((a.current = !1),
                  (r.onlyHashChange = !1),
                  (r.hashFragment = null));
                return;
              }
            } else o = t.current;
            if (null === o) return;
            let i = !1;
            ((0, p.disableSmoothScrollDuringRouteTransition)(
              () => {
                let e = document.documentElement,
                  t = null,
                  r = null,
                  n = null,
                  u = () => {
                    var r, a;
                    let o, l;
                    return (
                      null === n &&
                        ((r = e),
                        (a = t),
                        (n =
                          !Number.isFinite(
                            (l = Number.parseFloat(
                              (o = getComputedStyle(r).scrollPaddingTop),
                            )),
                          ) || l < 0
                            ? 0
                            : o.endsWith("px")
                              ? l
                              : o.endsWith("%")
                                ? (l / 100) * a
                                : 0)),
                      n
                    );
                  };
                (l || ((t = e.clientHeight), 0 !== (r = P(o, t, u)))) &&
                  (((i = !0), (a.current = !1), l)
                    ? o.scrollIntoView()
                    : 1 !== r &&
                      ((e.scrollTop = 0),
                      2 === P(o, t, u) && o.scrollIntoView()));
              },
              { dontForceLayout: !0, onlyHashChange: r.onlyHashChange },
            ),
              i && ((r.onlyHashChange = !1), (r.hashFragment = null)));
          },
          void 0,
        ),
        (0, u.jsx)(i.Fragment, { ref: t, children: e.children })
      );
    };
    function j({ children: e, cacheNode: t }) {
      let r = (0, i.useContext)(d.GlobalLayoutRouterContext);
      if (!r)
        throw Object.defineProperty(
          Error("invariant global layout router not mounted"),
          "__NEXT_ERROR_CODE",
          { value: "E473", enumerable: !1, configurable: !0 },
        );
      return (0, u.jsx)(x, {
        focusAndScrollRef: r.focusAndScrollRef,
        cacheNode: t,
        children: e,
      });
    }
    function O({
      tree: e,
      segmentPath: t,
      debugNameContext: r,
      cacheNode: n,
      params: a,
      url: o,
      isActive: l,
    }) {
      let s,
        f = (0, i.useContext)(d.GlobalLayoutRouterContext);
      if (((0, i.useContext)(g.NavigationPromisesContext), !f))
        throw Object.defineProperty(
          Error("invariant global layout router not mounted"),
          "__NEXT_ERROR_CODE",
          { value: "E473", enumerable: !1, configurable: !0 },
        );
      let p = null !== n ? n : (0, i.use)(c.unresolvedThenable),
        m = null !== p.prefetchRsc ? p.prefetchRsc : p.rsc,
        h = (0, i.useDeferredValue)(p.rsc, m);
      if ((0, _.isDeferredRsc)(h)) {
        let e = (0, i.use)(h);
        (null === e && (0, i.use)(c.unresolvedThenable), (s = e));
      } else (null === h && (0, i.use)(c.unresolvedThenable), (s = h));
      let y = s;
      return (0, u.jsx)(d.LayoutRouterContext.Provider, {
        value: {
          parentTree: e,
          parentCacheNode: p,
          parentSegmentPath: t,
          parentParams: a,
          parentLoadingData: null,
          debugNameContext: r,
          url: o,
          isActive: l,
        },
        children: y,
      });
    }
    function C({ loading: e, children: t }) {
      let r = (0, i.use)(d.LayoutRouterContext);
      return null === r
        ? t
        : (0, u.jsx)(d.LayoutRouterContext.Provider, {
            value: {
              parentTree: r.parentTree,
              parentCacheNode: r.parentCacheNode,
              parentSegmentPath: r.parentSegmentPath,
              parentParams: r.parentParams,
              parentLoadingData: e,
              debugNameContext: r.debugNameContext,
              url: r.url,
              isActive: r.isActive,
            },
            children: t,
          });
    }
    function T({ name: e, loading: t, children: r }) {
      if (null !== t) {
        let n = t[0],
          a = t[1],
          o = t[2];
        return (0, u.jsx)(i.Suspense, {
          name: e,
          fallback: (0, u.jsxs)(u.Fragment, { children: [a, o, n] }),
          children: r,
        });
      }
      return (0, u.jsx)(u.Fragment, { children: r });
    }
    function S({
      parallelRouterKey: e,
      error: t,
      errorStyles: r,
      errorScripts: n,
      templateStyles: a,
      templateScripts: o,
      template: l,
      notFound: s,
      forbidden: p,
      unauthorized: g,
      segmentViewBoundaries: _,
    }) {
      let P = (0, i.useContext)(d.LayoutRouterContext);
      if (!P)
        throw Object.defineProperty(
          Error("invariant expected layout router to be mounted"),
          "__NEXT_ERROR_CODE",
          { value: "E56", enumerable: !1, configurable: !0 },
        );
      let {
          parentTree: x,
          parentCacheNode: C,
          parentSegmentPath: R,
          parentParams: E,
          parentLoadingData: M,
          url: k,
          isActive: D,
          debugNameContext: F,
        } = P,
        A = x[0],
        N = null === R ? [e] : R.concat([A, e]),
        B = x[1][e],
        w = C.slots;
      (void 0 === B || null === w) && (0, i.use)(c.unresolvedThenable);
      let L = B[0],
        I = w[e] ?? null,
        U = (0, y.createRouterCacheKey)(L, !0),
        H = (0, b.useRouterBFCache)(B, I, U),
        K = [];
      do {
        let e = H.tree,
          i = H.cacheNode,
          c = H.stateKey,
          y = e[0],
          b = E;
        if (Array.isArray(y)) {
          let e = y[0],
            t = y[1],
            r = y[2],
            n = (0, v.getParamValueFromCacheKey)(t, r);
          null !== n && (b = { ...E, [e]: n });
        }
        let _ = (function (e) {
            if ("/" === e) return "/";
            if ("string" == typeof e)
              if ("(__SLOT__)" === e) return;
              else return e + "/";
            return e[1] + "/";
          })(y),
          P = _ ?? F,
          x = void 0 === _ ? void 0 : F,
          C = (0, u.jsxs)(j, {
            cacheNode: i,
            children: [
              (0, u.jsx)(f.ErrorBoundary, {
                errorComponent: t,
                errorStyles: r,
                errorScripts: n,
                children: (0, u.jsx)(T, {
                  name: x,
                  loading: M,
                  children: (0, u.jsx)(h.HTTPAccessFallbackBoundary, {
                    notFound: s,
                    forbidden: p,
                    unauthorized: g,
                    children: (0, u.jsxs)(m.RedirectBoundary, {
                      children: [
                        (0, u.jsx)(O, {
                          url: k,
                          tree: e,
                          params: b,
                          cacheNode: i,
                          segmentPath: N,
                          debugNameContext: P,
                          isActive: D && c === U,
                        }),
                        null,
                      ],
                    }),
                  }),
                }),
              }),
              null,
            ],
          }),
          S = (0, u.jsxs)(
            d.TemplateContext.Provider,
            { value: C, children: [a, o, l] },
            c,
          );
        (K.push(S), (H = H.next));
      } while (null !== H);
      return K;
    }
    ("function" == typeof r.default ||
      ("object" == typeof r.default && null !== r.default)) &&
      void 0 === r.default.__esModule &&
      (Object.defineProperty(r.default, "__esModule", { value: !0 }),
      Object.assign(r.default, r),
      (t.exports = r.default));
  },
  837457,
  (e, t, r) => {
    "use strict";
    (Object.defineProperty(r, "__esModule", { value: !0 }),
      Object.defineProperty(r, "default", {
        enumerable: !0,
        get: function () {
          return u;
        },
      }));
    let n = e.r(190809),
      a = e.r(843476),
      o = n._(e.r(271645)),
      l = e.r(8372);
    function u() {
      let e = (0, o.useContext)(l.TemplateContext);
      return (0, a.jsx)(a.Fragment, { children: e });
    }
    ("function" == typeof r.default ||
      ("object" == typeof r.default && null !== r.default)) &&
      void 0 === r.default.__esModule &&
      (Object.defineProperty(r.default, "__esModule", { value: !0 }),
      Object.assign(r.default, r),
      (t.exports = r.default));
  },
  806831,
  (e, t, r) => {
    "use strict";
    (Object.defineProperty(r, "__esModule", { value: !0 }),
      Object.defineProperty(r, "createRenderParamsFromClient", {
        enumerable: !0,
        get: function () {
          return a;
        },
      }));
    let n = new WeakMap();
    function a(e) {
      let t = n.get(e);
      if (t) return t;
      let r = Promise.resolve(e);
      return (n.set(e, r), r);
    }
    ("function" == typeof r.default ||
      ("object" == typeof r.default && null !== r.default)) &&
      void 0 === r.default.__esModule &&
      (Object.defineProperty(r.default, "__esModule", { value: !0 }),
      Object.assign(r.default, r),
      (t.exports = r.default));
  },
  797689,
  (e, t, r) => {
    "use strict";
    (e.i(247167),
      Object.defineProperty(r, "__esModule", { value: !0 }),
      Object.defineProperty(r, "createRenderParamsFromClient", {
        enumerable: !0,
        get: function () {
          return n;
        },
      }));
    let n = e.r(806831).createRenderParamsFromClient;
    ("function" == typeof r.default ||
      ("object" == typeof r.default && null !== r.default)) &&
      void 0 === r.default.__esModule &&
      (Object.defineProperty(r.default, "__esModule", { value: !0 }),
      Object.assign(r.default, r),
      (t.exports = r.default));
  },
  793504,
  (e, t, r) => {
    "use strict";
    (Object.defineProperty(r, "__esModule", { value: !0 }),
      Object.defineProperty(r, "createRenderSearchParamsFromClient", {
        enumerable: !0,
        get: function () {
          return a;
        },
      }));
    let n = new WeakMap();
    function a(e) {
      let t = n.get(e);
      if (t) return t;
      let r = Promise.resolve(e);
      return (n.set(e, r), r);
    }
    ("function" == typeof r.default ||
      ("object" == typeof r.default && null !== r.default)) &&
      void 0 === r.default.__esModule &&
      (Object.defineProperty(r.default, "__esModule", { value: !0 }),
      Object.assign(r.default, r),
      (t.exports = r.default));
  },
  266996,
  (e, t, r) => {
    "use strict";
    (e.i(247167),
      Object.defineProperty(r, "__esModule", { value: !0 }),
      Object.defineProperty(r, "createRenderSearchParamsFromClient", {
        enumerable: !0,
        get: function () {
          return n;
        },
      }));
    let n = e.r(793504).createRenderSearchParamsFromClient;
    ("function" == typeof r.default ||
      ("object" == typeof r.default && null !== r.default)) &&
      void 0 === r.default.__esModule &&
      (Object.defineProperty(r.default, "__esModule", { value: !0 }),
      Object.assign(r.default, r),
      (t.exports = r.default));
  },
  15783,
  (e, t, r) => {
    "use strict";
    Object.defineProperty(r, "__esModule", { value: !0 });
    var n = {
      createClientParams: function () {
        return o.createRenderParamsFromClient;
      },
      createClientSearchParams: function () {
        return l.createRenderSearchParamsFromClient;
      },
    };
    for (var a in n) Object.defineProperty(r, a, { enumerable: !0, get: n[a] });
    let o = e.r(797689),
      l = e.r(266996);
    ("function" == typeof r.default ||
      ("object" == typeof r.default && null !== r.default)) &&
      void 0 === r.default.__esModule &&
      (Object.defineProperty(r.default, "__esModule", { value: !0 }),
      Object.assign(r.default, r),
      (t.exports = r.default));
  },
  818581,
  (e, t, r) => {
    "use strict";
    (Object.defineProperty(r, "__esModule", { value: !0 }),
      Object.defineProperty(r, "useMergedRef", {
        enumerable: !0,
        get: function () {
          return a;
        },
      }));
    let n = e.r(271645);
    function a(e, t) {
      let r = (0, n.useRef)(null),
        a = (0, n.useRef)(null);
      return (0, n.useCallback)(
        (n) => {
          if (null === n) {
            let e = r.current;
            e && ((r.current = null), e());
            let t = a.current;
            t && ((a.current = null), t());
          } else (e && (r.current = o(e, n)), t && (a.current = o(t, n)));
        },
        [e, t],
      );
    }
    function o(e, t) {
      if ("function" != typeof e)
        return (
          (e.current = t),
          () => {
            e.current = null;
          }
        );
      {
        let r = e(t);
        return "function" == typeof r ? r : () => e(null);
      }
    }
    ("function" == typeof r.default ||
      ("object" == typeof r.default && null !== r.default)) &&
      void 0 === r.default.__esModule &&
      (Object.defineProperty(r.default, "__esModule", { value: !0 }),
      Object.assign(r.default, r),
      (t.exports = r.default));
  },
  27201,
  (e, t, r) => {
    "use strict";
    (Object.defineProperty(r, "__esModule", { value: !0 }),
      Object.defineProperty(r, "IconMark", {
        enumerable: !0,
        get: function () {
          return a;
        },
      }));
    let n = e.r(843476),
      a = () =>
        "u" > typeof window ? null : (0, n.jsx)("meta", { name: "«nxt-icon»" });
  },
  802246,
  (e) => {
    "use strict";
    e.i(247167);
    var t = e.i(843476),
      r = e.i(271645);
    class n extends r.Component {
      state = { hasError: !1, error: null };
      static getDerivedStateFromError(e) {
        return { hasError: !0, error: e };
      }
      componentDidCatch(e, t) {}
      render() {
        return this.state.hasError
          ? (0, t.jsxs)("div", {
              style: {
                padding: "24px",
                background: "var(--bg-surface, #0f172a)",
                color: "var(--text-primary, #e2e8f0)",
                border: "1px solid #ef4444",
                borderRadius: "8px",
                margin: "16px",
              },
              children: [
                (0, t.jsx)("h2", {
                  style: { color: "#ef4444", marginBottom: "8px" },
                  children: "Error inesperado",
                }),
                (0, t.jsx)("p", {
                  style: {
                    color: "var(--text-muted, #94a3b8)",
                    fontSize: "14px",
                  },
                  children: "Algo salió mal. Por favor recarga la página.",
                }),
                !1,
              ],
            })
          : this.props.children;
      }
    }
    e.s(["DebugErrorBoundary", 0, n]);
  },
  877842,
  (e) => {
    "use strict";
    var t = e.i(843476),
      r = e.i(271645),
      n = e.i(522016);
    let a = "obrapro:cookie-notice-visto";
    e.s([
      "CookieNotice",
      0,
      function () {
        let [e, o] = (0, r.useState)(!1);
        return ((0, r.useEffect)(() => {
          try {
            localStorage.getItem(a) || o(!0);
          } catch {}
        }, []),
        e)
          ? (0, t.jsxs)("div", {
              role: "status",
              style: {
                position: "fixed",
                bottom: "1rem",
                left: "1rem",
                right: "1rem",
                maxWidth: 480,
                margin: "0 auto",
                zIndex: 200,
                background: "var(--bg-surface)",
                border: "1px solid var(--border-default)",
                borderRadius: "16px",
                padding: "14px 16px",
                boxShadow: "0 8px 32px rgba(0,0,0,0.16)",
                display: "flex",
                alignItems: "center",
                gap: "12px",
                flexWrap: "wrap",
              },
              children: [
                (0, t.jsxs)("p", {
                  style: {
                    flex: 1,
                    minWidth: 220,
                    margin: 0,
                    fontSize: "12.5px",
                    color: "var(--text-secondary)",
                    lineHeight: 1.5,
                  },
                  children: [
                    "Usamos solo cookies esenciales para mantener tu sesión — no rastreamos tu actividad ni usamos cookies de publicidad.",
                    " ",
                    (0, t.jsx)(n.default, {
                      href: "/legal/privacidad",
                      style: { color: "var(--primary)", fontWeight: 700 },
                      children: "Ver política de privacidad",
                    }),
                  ],
                }),
                (0, t.jsx)("button", {
                  onClick: () => {
                    o(!1);
                    try {
                      localStorage.setItem(a, "1");
                    } catch {}
                  },
                  style: {
                    flexShrink: 0,
                    padding: "8px 16px",
                    background: "var(--primary)",
                    color: "#fff",
                    border: "none",
                    borderRadius: "999px",
                    fontSize: "12px",
                    fontWeight: 700,
                    cursor: "pointer",
                  },
                  children: "Entendido",
                }),
              ],
            })
          : null;
      },
    ]);
  },
  725359,
  (e) => {
    "use strict";
    var t = e.i(843476),
      r = e.i(557951),
      n = e.i(9560);
    e.s([
      "ThemeBootstrap",
      0,
      function ({ children: e }) {
        let { user: a } = (0, r.useAuth)(),
          o = a && !a.isAnonymous ? a.uid : null;
        return (0, t.jsx)(n.ThemeProvider, { uid: o, children: e });
      },
    ]);
  },
  9560,
  (e) => {
    "use strict";
    var t = e.i(843476),
      r = e.i(271645);
    let n = [
        {
          id: "obrapro-canvas",
          name: "ObraPro",
          description: "Diseño oficial: papel, tinta y naranja de seguridad.",
          preview: { bg: "#F4F4F0", primary: "#050505", accent: "#F97316" },
          mode: "light",
          tags: ["Light", "Oficial", "Default"],
        },
        {
          id: "obrapro-industrial",
          name: "ObraPro Industrial",
          description:
            "Identidad oficial Dark Tech. OLED Black, Acero y Safety Orange.",
          preview: { bg: "#050505", primary: "#3f3f46", accent: "#FF4500" },
          mode: "dark",
          tags: ["Dark", "Tech"],
        },
        {
          id: "graphite",
          name: "Graphite",
          description: "Negro puro + grises. Minimalismo de alto contraste.",
          preview: { bg: "#000000", primary: "#ffffff", accent: "#3b82f6" },
          mode: "dark",
          tags: ["Dark", "Minimal"],
        },
        {
          id: "midnight",
          name: "Midnight",
          description: "Neutro oscuro absoluto. Inspirado en Linear y Raycast.",
          preview: { bg: "#09090b", primary: "#6366f1", accent: "#8b5cf6" },
          mode: "dark",
          tags: ["Dark", "Software"],
        },
        {
          id: "ingenieria-clasica",
          name: "Ingenieria Clasica",
          description: "Oscuro tecnico. Inspirado en Autodesk, ETAP y Bentley.",
          preview: { bg: "#08090c", primary: "#00B4D8", accent: "#E20613" },
          mode: "dark",
          tags: ["Dark", "Tecnico"],
        },
        {
          id: "ocean",
          name: "Ocean",
          description: "Tecnologia y agua. Azul profundo con acentos cyan.",
          preview: { bg: "#030d1a", primary: "#00B8D9", accent: "#3B82F6" },
          mode: "dark",
          tags: ["Dark", "Moderno"],
        },
        {
          id: "emerald",
          name: "Emerald",
          description: "Sustentabilidad y BIM verde. Energia renovable.",
          preview: { bg: "#020d09", primary: "#10B981", accent: "#34D399" },
          mode: "dark",
          tags: ["Dark", "BIM"],
        },
        {
          id: "royal",
          name: "Royal",
          description:
            "Premium y futurista. Inspirado en Linear y Arc Browser.",
          preview: { bg: "#060311", primary: "#7C3AED", accent: "#A855F7" },
          mode: "dark",
          tags: ["Dark", "Premium"],
        },
        {
          id: "sunset",
          name: "Sunset",
          description: "Moderno y creativo. Mas amigable y calido.",
          preview: { bg: "#0f0805", primary: "#F97316", accent: "#FB7185" },
          mode: "dark",
          tags: ["Dark", "Creativo"],
        },
        {
          id: "light-enterprise",
          name: "Light Enterprise",
          description:
            "Sidebar oscura + contenido claro. Inspirado en Procore.",
          preview: { bg: "#f8fafc", primary: "#1B365D", accent: "#E20613" },
          mode: "light",
          tags: ["Light", "Enterprise"],
        },
      ],
      a = "obrapro-canvas",
      o = "obrapro:theme";
    function l(e) {
      return n.find((t) => t.id === e) ?? n.find((e) => e.id === a);
    }
    function u(e) {
      return "string" == typeof e && n.some((t) => t.id === e);
    }
    function i(e) {
      if ("u" < typeof document) return;
      let t = l(e),
        r = document.documentElement;
      (r.setAttribute("data-theme", e),
        r.setAttribute("data-mode", t.mode),
        "dark" === t.mode
          ? r.classList.add("dark")
          : r.classList.remove("dark"));
    }
    e.i(436180);
    var s = e.i(386205),
      d = e.i(263802),
      c = e.i(959141);
    async function f(e, t) {
      try {
        localStorage.setItem(o, t);
      } catch {}
      if (e && c.isFirebaseReady)
        try {
          await (0, d.setDoc)(
            (0, s.doc)(c.db, "usuarios", e),
            { preferences: { theme: t } },
            { merge: !0 },
          );
        } catch (e) {
          console.warn(
            "[ObraPro Theme] No se pudo sincronizar tema con Firestore:",
            e,
          );
        }
    }
    async function p(e) {
      if (!c.isFirebaseReady) return null;
      try {
        let t = await (0, d.getDoc)((0, s.doc)(c.db, "usuarios", e));
        if (!t.exists()) return null;
        let r = t.data()?.preferences?.theme;
        return u(r) ? r : null;
      } catch (e) {
        return (
          console.warn(
            "[ObraPro Theme] No se pudo cargar tema desde Firestore:",
            e,
          ),
          null
        );
      }
    }
    let m = (0, r.createContext)({
      theme: a,
      themeDefinition: l(a),
      themes: n,
      isDark: !0,
      setTheme: () => {},
    });
    e.s(
      [
        "ThemeProvider",
        0,
        function ({ children: e, uid: s = null }) {
          let [d, c] = (0, r.useState)(() => {
            if ("u" > typeof document) {
              let e = document.documentElement.getAttribute("data-theme");
              if (u(e)) return e;
            }
            return a;
          });
          (0, r.useEffect)(() => {
            s &&
              p(s).then((e) => {
                if (e && e !== d) {
                  (i(e), c(e));
                  try {
                    localStorage.setItem(o, e);
                  } catch {}
                }
              });
          }, [s]);
          let h = (0, r.useCallback)(
              (e) => {
                (i(e), c(e), f(s, e).catch(console.warn));
              },
              [s],
            ),
            y = (0, r.useMemo)(() => {
              let e = l(d);
              return {
                theme: d,
                themeDefinition: e,
                themes: n,
                isDark: "dark" === e.mode,
                setTheme: h,
              };
            }, [d, h]);
          return (0, t.jsx)(m.Provider, { value: y, children: e });
        },
        "useTheme",
        0,
        function () {
          let e = (0, r.useContext)(m);
          if (!e)
            throw Error(
              "[ObraPro] useTheme debe usarse dentro de <ThemeProvider>",
            );
          return e;
        },
      ],
      9560,
    );
  },
]);
