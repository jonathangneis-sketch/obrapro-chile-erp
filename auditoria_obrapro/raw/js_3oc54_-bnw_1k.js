(globalThis.TURBOPACK || (globalThis.TURBOPACK = [])).push([
  "object" == typeof document ? document.currentScript : void 0,
  501061,
  116492,
  355360,
  122364,
  856998,
  575100,
  791338,
  901538,
  224339,
  668595,
  32108,
  958120,
  735271,
  641482,
  724385,
  701194,
  303798,
  14438,
  891745,
  187638,
  921295,
  27615,
  856237,
  183330,
  940426,
  150038,
  846933,
  291590,
  341384,
  249859,
  748651,
  6699,
  445575,
  1812,
  24695,
  678593,
  474417,
  420183,
  433330,
  511640,
  988531,
  866757,
  472785,
  168277,
  664847,
  673753,
  284037,
  145231,
  36022,
  686635,
  765548,
  563406,
  333778,
  525902,
  650150,
  292052,
  750253,
  693346,
  (e) => {
    "use strict";
    let t, r, n, a, i, o, s, l, u, c, p, d, f, h, m;
    var g = e.i(247167),
      _ = e.i(272598),
      E = e.i(225304),
      y = e.i(591401);
    function v(e, t, r = [t], n = "npm") {
      let a = ((e._metadata = e._metadata || {}).sdk = e._metadata.sdk || {});
      a.name ||
        ((a.name = `sentry.javascript.${t}`),
        (a.packages = r.map((e) => ({
          name: `${n}:@sentry/${e}`,
          version: y.SDK_VERSION,
        }))),
        (a.version = y.SDK_VERSION));
    }
    var T = e.i(662537),
      S = e.i(250804),
      b = e.i(901020);
    let R = [];
    function I(e) {
      let t,
        r,
        n = e.defaultIntegrations || [],
        a = e.integrations;
      if (
        (n.forEach((e) => {
          e.isDefaultInstance = !0;
        }),
        Array.isArray(a))
      )
        t = [...n, ...a];
      else if ("function" == typeof a) {
        let e = a(n);
        t = Array.isArray(e) ? e : [e];
      } else t = n;
      return (
        (r = {}),
        t.forEach((e) => {
          let { name: t } = e,
            n = r[t];
          (n && !n.isDefaultInstance && e.isDefaultInstance) || (r[t] = e);
        }),
        Object.values(r)
      );
    }
    function P(e, t) {
      let r = {};
      return (
        t.forEach((t) => {
          t?.beforeSetup && t.beforeSetup(e);
        }),
        t.forEach((t) => {
          t && O(e, t, r);
        }),
        r
      );
    }
    function N(e, t) {
      for (let r of t) r?.afterAllSetup && r.afterAllSetup(e);
    }
    function O(e, t, r) {
      if (r[t.name]) {
        b.DEBUG_BUILD &&
          _.debug.log(
            `Integration skipped because it was already installed: ${t.name}`,
          );
        return;
      }
      if (
        ((r[t.name] = t),
        R.includes(t.name) ||
          "function" != typeof t.setupOnce ||
          (t.setupOnce(), R.push(t.name)),
        t.setup && "function" == typeof t.setup && t.setup(e),
        "function" == typeof t.preprocessEvent)
      ) {
        let r = t.preprocessEvent.bind(t);
        e.on("preprocessEvent", (t, n) => r(t, n, e));
      }
      if ("function" == typeof t.processEvent) {
        let r = t.processEvent.bind(t),
          n = Object.assign((t, n) => r(t, n, e), { id: t.name });
        e.addEventProcessor(n);
      }
      (["processSpan", "processSegmentSpan"].forEach((r) => {
        let n = t[r];
        "function" == typeof n && e.on(r, (r) => n.call(t, r, e));
      }),
        b.DEBUG_BUILD && _.debug.log(`Integration installed: ${t.name}`));
    }
    function w(e) {
      return e;
    }
    function A(e) {
      let t = [];
      e.message && t.push(e.message);
      try {
        let r = e.exception.values[e.exception.values.length - 1];
        r?.value &&
          (t.push(r.value), r.type && t.push(`${r.type}: ${r.value}`));
      } catch {}
      return t;
    }
    e.s(
      [
        "addIntegration",
        0,
        function (e) {
          let t = (0, S.getClient)();
          if (!t) {
            b.DEBUG_BUILD &&
              _.debug.warn(
                `Cannot add integration "${e.name}" because no SDK Client is available.`,
              );
            return;
          }
          t.addIntegration(e);
        },
        "afterSetupIntegrations",
        0,
        N,
        "defineIntegration",
        0,
        w,
        "getIntegrationsToSetup",
        0,
        I,
        "setupIntegration",
        0,
        O,
        "setupIntegrations",
        0,
        P,
      ],
      116492,
    );
    var C = e.i(682564),
      x = e.i(821593);
    let L = [
        /^Script error\.?$/,
        /^Javascript error: Script error\.? on line 0$/,
        /^ResizeObserver loop completed with undelivered notifications.$/,
        /^Cannot redefine property: googletag$/,
        /^Can't find variable: gmo$/,
        /^undefined is not an object \(evaluating 'a\.[A-Z]'\)$/,
        /can't redefine non-configurable property "solana"/,
        /vv\(\)\.getRestrictions is not a function/,
        /Can't find variable: _AutofillCallbackHandler/,
        /Object Not Found Matching Id:\d+, MethodName:simulateEvent/,
        /^Java exception was raised during method invocation$/,
      ],
      M = w((e = {}) => {
        let t;
        return {
          name: "EventFilters",
          setup(r) {
            t = B(e, r.getOptions());
          },
          processEvent: (r, n, a) => (
            t || (t = B(e, a.getOptions())),
            !(function (e, t) {
              if (e.type) {
                if (
                  "transaction" === e.type &&
                  (function (e, t) {
                    if (!t?.length) return !1;
                    let r = e.transaction;
                    return !!r && (0, x.stringMatchesSomePattern)(r, t);
                  })(e, t.ignoreTransactions)
                )
                  return (
                    b.DEBUG_BUILD &&
                      _.debug
                        .warn(`Event dropped due to being matched by \`ignoreTransactions\` option.
Event: ${(0, C.getEventDescription)(e)}`),
                    !0
                  );
              } else {
                var r, n, a;
                if (
                  ((r = e),
                  (n = t.ignoreErrors),
                  n?.length &&
                    A(r).some((e) => (0, x.stringMatchesSomePattern)(e, n)))
                )
                  return (
                    b.DEBUG_BUILD &&
                      _.debug
                        .warn(`Event dropped due to being matched by \`ignoreErrors\` option.
Event: ${(0, C.getEventDescription)(e)}`),
                    !0
                  );
                if (
                  ((a = e),
                  a.exception?.values?.length &&
                    !a.message &&
                    !a.exception.values.some(
                      (e) =>
                        e.stacktrace ||
                        (e.type && "Error" !== e.type) ||
                        e.value,
                    ))
                )
                  return (
                    b.DEBUG_BUILD &&
                      _.debug
                        .warn(`Event dropped due to not having an error message, error type or stacktrace.
Event: ${(0, C.getEventDescription)(e)}`),
                    !0
                  );
                if (
                  (function (e, t) {
                    if (!t?.length) return !1;
                    let r = D(e);
                    return !!r && (0, x.stringMatchesSomePattern)(r, t);
                  })(e, t.denyUrls)
                )
                  return (
                    b.DEBUG_BUILD &&
                      _.debug
                        .warn(`Event dropped due to being matched by \`denyUrls\` option.
Event: ${(0, C.getEventDescription)(e)}.
Url: ${D(e)}`),
                    !0
                  );
                if (
                  !(function (e, t) {
                    if (!t?.length) return !0;
                    let r = D(e);
                    return !r || (0, x.stringMatchesSomePattern)(r, t);
                  })(e, t.allowUrls)
                )
                  return (
                    b.DEBUG_BUILD &&
                      _.debug
                        .warn(`Event dropped due to not being matched by \`allowUrls\` option.
Event: ${(0, C.getEventDescription)(e)}.
Url: ${D(e)}`),
                    !0
                  );
              }
              return !1;
            })(r, t)
              ? r
              : null
          ),
        };
      }),
      U = w((e = {}) => ({ ...M(e), name: "InboundFilters" }));
    function B(e = {}, t = {}) {
      return {
        allowUrls: [...(e.allowUrls || []), ...(t.allowUrls || [])],
        denyUrls: [...(e.denyUrls || []), ...(t.denyUrls || [])],
        ignoreErrors: [
          ...(e.ignoreErrors || []),
          ...(t.ignoreErrors || []),
          ...(e.disableErrorDefaults ? [] : L),
        ],
        ignoreTransactions: [
          ...(e.ignoreTransactions || []),
          ...(t.ignoreTransactions || []),
        ],
      };
    }
    function D(e) {
      try {
        let t = [...(e.exception?.values ?? [])]
            .reverse()
            .find(
              (e) =>
                e.mechanism?.parent_id === void 0 &&
                e.stacktrace?.frames?.length,
            ),
          r = t?.stacktrace?.frames;
        return r
          ? (function (e = []) {
              for (let t = e.length - 1; t >= 0; t--) {
                let r = e[t];
                if (
                  r &&
                  "<anonymous>" !== r.filename &&
                  "[native code]" !== r.filename
                )
                  return r.filename || null;
              }
              return null;
            })(r)
          : null;
      } catch {
        return (
          b.DEBUG_BUILD &&
            _.debug.error(
              `Cannot extract url for event ${(0, C.getEventDescription)(e)}`,
            ),
          null
        );
      }
    }
    e.s(
      ["eventFiltersIntegration", 0, M, "inboundFiltersIntegration", 0, U],
      355360,
    );
    var k = e.i(951497);
    let $ = new WeakMap(),
      j = w(() => ({
        name: "FunctionToString",
        setupOnce() {
          t = Function.prototype.toString;
          try {
            Function.prototype.toString = function (...e) {
              let r = (0, k.getOriginalFunction)(this),
                n = $.has((0, S.getClient)()) && void 0 !== r ? r : this;
              return t.apply(n, e);
            };
          } catch {}
        },
        setup(e) {
          $.set(e, !0);
        },
      }));
    e.s(["functionToStringIntegration", 0, j], 122364);
    var F = e.i(519988),
      H = e.i(304661);
    let W = w(() => ({
      name: "ConversationId",
      setup(e) {
        e.on("spanStart", (e) => {
          let t = (0, S.getCurrentScope)().getScopeData(),
            r = (0, S.getIsolationScope)().getScopeData(),
            n = t.conversationId || r.conversationId;
          if (n) {
            let { op: t, data: r, description: a } = (0, H.spanToJSON)(e);
            if (
              !t?.startsWith("gen_ai.") &&
              !r["ai.operationId"] &&
              !a?.startsWith("ai.")
            )
              return;
            e.setAttribute(F.GEN_AI_CONVERSATION_ID_ATTRIBUTE, n);
          }
        });
      },
    }));
    var G = e.i(936032);
    let q = w(() => {
      let e;
      return {
        name: "Dedupe",
        processEvent(t) {
          if (t.type) return t;
          try {
            var r, n, a, i, o, s;
            let l, u, c, p;
            if (
              ((r = t),
              (n = e) &&
                ((a = r),
                (i = n),
                (l = a.message),
                (u = i.message),
                ((l || u) &&
                  (!l || u) &&
                  (l || !u) &&
                  l === u &&
                  z(a, i) &&
                  Y(a, i) &&
                  1) ||
                  ((o = r),
                  (s = n),
                  (c = X(s)),
                  (p = X(o)),
                  c &&
                    p &&
                    c.type === p.type &&
                    c.value === p.value &&
                    z(o, s) &&
                    Y(o, s))))
            )
              return (
                b.DEBUG_BUILD &&
                  _.debug.warn(
                    "Event dropped due to being a duplicate of previously captured event.",
                  ),
                null
              );
          } catch {}
          return (e = t);
        },
      };
    });
    function Y(e, t) {
      let r = (0, G.getFramesFromEvent)(e),
        n = (0, G.getFramesFromEvent)(t);
      if (!r && !n) return !0;
      if ((r && !n) || (!r && n) || n.length !== r.length) return !1;
      for (let e = 0; e < n.length; e++) {
        let t = n[e],
          a = r[e];
        if (
          t.filename !== a.filename ||
          t.lineno !== a.lineno ||
          t.colno !== a.colno ||
          t.function !== a.function
        )
          return !1;
      }
      return !0;
    }
    function z(e, t) {
      let r = e.fingerprint,
        n = t.fingerprint;
      if (!r && !n) return !0;
      if ((r && !n) || (!r && n)) return !1;
      try {
        return r.join("") === n.join("");
      } catch {
        return !1;
      }
    }
    function X(e) {
      return e.exception?.values?.[0];
    }
    e.s(["dedupeIntegration", 0, q], 856998);
    var J = e.i(45968);
    function V(e, t) {
      (!0 === t.debug &&
        (b.DEBUG_BUILD
          ? _.debug.enable()
          : (0, _.consoleSandbox)(() => {
              console.warn(
                "[Sentry] Cannot initialize SDK with `debug` option using a non-debug bundle.",
              );
            })),
        (0, S.getCurrentScope)().update(t.initialScope));
      let r = new e(t);
      return (K(r), r.init(), r);
    }
    function K(e) {
      (0, S.getCurrentScope)().setClient(e);
    }
    e.s(["initAndBind", 0, V, "setCurrentClient", 0, K], 575100);
    var Z = e.i(339435);
    function Q(e) {
      let t = e.protocol ? `${e.protocol}:` : "",
        r = e.port ? `:${e.port}` : "";
      return `${t}//${e.host}${r}${e.path ? `/${e.path}` : ""}/api/`;
    }
    function ee(e, t, r) {
      let n;
      return (
        t ||
        `${Q(e)}${e.projectId}/envelope/?${((n = { sentry_version: "7" }), e.publicKey && (n.sentry_key = e.publicKey), r && (n.sentry_client = `${r.name}/${r.version}`), new URLSearchParams(n).toString())}`
      );
    }
    e.s(
      [
        "getEnvelopeEndpointWithUrlEncodedAuth",
        0,
        ee,
        "getReportDialogEndpoint",
        0,
        function (e, t) {
          let r = (0, Z.makeDsn)(e);
          if (!r) return "";
          let n = `${Q(r)}embed/error-page/`,
            a = `dsn=${(0, Z.dsnToString)(r)}`;
          for (let e in t)
            if ("dsn" !== e && "onClose" !== e)
              if ("user" === e) {
                let e = t.user;
                if (!e) continue;
                (e.name && (a += `&name=${encodeURIComponent(e.name)}`),
                  e.email && (a += `&email=${encodeURIComponent(e.email)}`));
              } else
                a += `&${encodeURIComponent(e)}=${encodeURIComponent(t[e])}`;
          return `${n}?${a}`;
        },
      ],
      791338,
    );
    var et = e.i(373250),
      er = e.i(869766),
      en = e.i(759075),
      ea = e.i(923288),
      ei = e.i(453288),
      eo = e.i(571993),
      es = e.i(821061),
      el = e.i(605394);
    let eu = 0;
    function ec(e) {
      let t = Math.floor(1e3 * e);
      void 0 !== r && t !== r && (eu = 0);
      let n = eu;
      return (
        eu++,
        (r = t),
        {
          key: "sentry.timestamp.sequence",
          value: { value: n, type: "integer" },
        }
      );
    }
    var ep = e.i(473753);
    function ed(e, t) {
      return t
        ? (0, S.withScope)(t, () => {
            let r = (0, H.getActiveSpan)(),
              n = r
                ? (0, H.spanToTraceContext)(r)
                : (0, S.getTraceContextFromScope)(t);
            return [
              r
                ? (0, ep.getDynamicSamplingContextFromSpan)(r)
                : (0, ep.getDynamicSamplingContextFromScope)(e, t),
              n,
            ];
          })
        : [void 0, void 0];
    }
    let ef = { trace: 1, debug: 5, info: 9, warn: 13, error: 17, fatal: 21 };
    var eh = e.i(67486);
    function em() {
      let e;
      return (
        "u" > typeof window &&
        (!(
          !(
            "u" > typeof __SENTRY_BROWSER_BUNDLE__ && __SENTRY_BROWSER_BUNDLE__
          ) &&
          "[object process]" ===
            Object.prototype.toString.call(void 0 !== g.default ? g.default : 0)
        ) ||
          ((e = E.GLOBAL_OBJ.process), e?.type === "renderer"))
      );
    }
    function eg(e, t, r, n = !0) {
      r && (!e[t] || n) && (e[t] = r);
    }
    function e_(e, t) {
      var r;
      let n = ey(),
        a = ((r = e), ey().get(r));
      void 0 === a
        ? n.set(e, [t])
        : a.length >= 100
          ? (eE(e, a), n.set(e, [t]))
          : n.set(e, [...a, t]);
    }
    function eE(e, t) {
      var r, n, a, i, o;
      let s,
        l,
        u = t ?? ((o = e), ey().get(o)) ?? [];
      if (0 === u.length) return;
      let c = e.getOptions(),
        p =
          ((r = c._metadata),
          (n = c.tunnel),
          (a = e.getDsn()),
          (i = e.getDataCollectionOptions().userInfo),
          (s = {}),
          r?.sdk && (s.sdk = { name: r.sdk.name, version: r.sdk.version }),
          n && a && (s.dsn = (0, Z.dsnToString)(a)),
          (0, eh.createEnvelope)(s, [
            ((l = i ? "auto" : "never"),
            [
              {
                type: "log",
                item_count: u.length,
                content_type: "application/vnd.sentry.items.log+json",
              },
              {
                version: 2,
                ...(em() && {
                  ingest_settings: { infer_ip: l, infer_user_agent: l },
                }),
                items: u,
              },
            ]),
          ]));
      (ey().set(e, []), e.emit("flushLogs"), e.sendEnvelope(p));
    }
    e.s(["isBrowser", 0, em], 901538);
    function ey() {
      return (0, ea.getGlobalSingleton)(
        "clientToLogBufferMap",
        () => new WeakMap(),
      );
    }
    function ev(e) {
      let t = Object(e),
        r = t.isWellFormed,
        n = t.toWellFormed;
      return "function" == typeof r && "function" == typeof n
        ? r.call(e)
          ? e
          : n.call(e)
        : e;
    }
    function eT(e, t, r, n = !0) {
      !r || (!n && t in e) || (e[t] = r);
    }
    function eS(e, t) {
      var r;
      let n = eR(),
        a = ((r = e), eR().get(r));
      void 0 === a
        ? n.set(e, [t])
        : a.length >= 1e3
          ? (eb(e, a), n.set(e, [t]))
          : n.set(e, [...a, t]);
    }
    function eb(e, t) {
      var r, n, a, i, o;
      let s,
        l,
        u = t ?? ((o = e), eR().get(o)) ?? [];
      if (0 === u.length) return;
      let c = e.getOptions(),
        p =
          ((r = c._metadata),
          (n = c.tunnel),
          (a = e.getDsn()),
          (i = e.getDataCollectionOptions().userInfo),
          (s = {}),
          r?.sdk && (s.sdk = { name: r.sdk.name, version: r.sdk.version }),
          n && a && (s.dsn = (0, Z.dsnToString)(a)),
          (0, eh.createEnvelope)(s, [
            ((l = i ? "auto" : "never"),
            [
              {
                type: "trace_metric",
                item_count: u.length,
                content_type: "application/vnd.sentry.items.trace-metric+json",
              },
              {
                version: 2,
                ...(em() && {
                  ingest_settings: { infer_ip: l, infer_user_agent: l },
                }),
                items: u,
              },
            ]),
          ]));
      (eR().set(e, []), e.emit("flushMetrics"), e.sendEnvelope(p));
    }
    e.s(
      [
        "_INTERNAL_captureLog",
        0,
        function (e, t = (0, S.getCurrentScope)(), r = e_) {
          let n = t?.getClient() ?? (0, S.getClient)();
          if (!n) {
            b.DEBUG_BUILD &&
              _.debug.warn("No client available to capture log.");
            return;
          }
          let {
            release: a,
            environment: i,
            enableLogs: o = !1,
            beforeSendLog: s,
          } = n.getOptions();
          if (!o) {
            b.DEBUG_BUILD &&
              _.debug.warn(
                "logging option not enabled, log will not be captured.",
              );
            return;
          }
          let [, l] = ed(n, t),
            u = { ...e.attributes },
            {
              user: { id: c, email: p, username: d },
              attributes: f = {},
            } = (0, eo.getCombinedScopeData)((0, S.getIsolationScope)(), t);
          (eg(u, "user.id", c, !1),
            eg(u, "user.email", p, !1),
            eg(u, "user.name", d, !1),
            eg(u, "sentry.release", a),
            eg(u, "sentry.environment", i));
          let { name: h, version: m } = n.getSdkMetadata()?.sdk ?? {};
          (eg(u, "sentry.sdk.name", h), eg(u, "sentry.sdk.version", m));
          let g = n.getIntegrationByName("Replay"),
            E = g?.getReplayId(!0);
          (eg(u, "sentry.replay_id", E),
            E &&
              g?.getRecordingMode() === "buffer" &&
              eg(u, "sentry._internal.replay_is_buffering", !0));
          let y = e.message;
          if ((0, ei.isParameterizedString)(y)) {
            let {
              __sentry_template_string__: e,
              __sentry_template_values__: t = [],
            } = y;
            (t?.length && (u["sentry.message.template"] = e),
              t.forEach((e, t) => {
                u[`sentry.message.parameter.${t}`] = e;
              }));
          }
          let v = (0, es._getSpanForScope)(t);
          eg(u, "sentry.trace.parent_span_id", v?.spanContext().spanId);
          let T = { ...e, attributes: u };
          n.emit("beforeCaptureLog", T);
          let R = s ? (0, _.consoleSandbox)(() => s(T)) : T;
          if (!R) {
            (n.recordDroppedEvent("before_send", "log_item", 1),
              b.DEBUG_BUILD &&
                _.debug.warn(
                  "beforeSendLog returned null, log will not be captured.",
                ));
            return;
          }
          let {
              level: I,
              message: P,
              attributes: N = {},
              severityNumber: O,
            } = R,
            w = (0, el.timestampInSeconds)(),
            A = ec(w);
          (r(n, {
            timestamp: w,
            level: I,
            body: ev(String(P)),
            trace_id: l?.trace_id,
            severity_number: O ?? ef[I],
            attributes: (function (e) {
              let t = {};
              for (let [r, n] of Object.entries(e)) {
                let e = ev(r);
                "string" === n.type
                  ? (t[e] = { ...n, value: ev(n.value) })
                  : (t[e] = n);
              }
              return t;
            })({
              ...(0, en.serializeAttributes)(f),
              ...(0, en.serializeAttributes)(N, !0),
              [A.key]: A.value,
            }),
          }),
            n.emit("afterCaptureLog", R));
        },
        "_INTERNAL_flushLogsBuffer",
        0,
        eE,
      ],
      224339,
    );
    function eR() {
      return (0, ea.getGlobalSingleton)(
        "clientToMetricBufferMap",
        () => new WeakMap(),
      );
    }
    e.s(
      [
        "_INTERNAL_captureMetric",
        0,
        function (e, t) {
          let r = t?.scope ?? (0, S.getCurrentScope)(),
            n = t?.captureSerializedMetric ?? eS,
            a = r?.getClient() ?? (0, S.getClient)();
          if (!a) {
            b.DEBUG_BUILD &&
              _.debug.warn("No client available to capture metric.");
            return;
          }
          let {
            _experiments: i,
            enableMetrics: o,
            beforeSendMetric: s,
          } = a.getOptions();
          if (!(o ?? i?.enableMetrics ?? !0)) {
            b.DEBUG_BUILD &&
              _.debug.warn(
                "metrics option not enabled, metric will not be captured.",
              );
            return;
          }
          let { user: l, attributes: u } = (0, eo.getCombinedScopeData)(
              (0, S.getIsolationScope)(),
              r,
            ),
            c = (function (e, t, r) {
              let { release: n, environment: a } = t.getOptions(),
                i = { ...e.attributes };
              (eT(i, "user.id", r.id, !1),
                eT(i, "user.email", r.email, !1),
                eT(i, "user.name", r.username, !1),
                eT(i, "sentry.release", n),
                eT(i, "sentry.environment", a));
              let { name: o, version: s } = t.getSdkMetadata()?.sdk ?? {};
              (eT(i, "sentry.sdk.name", o), eT(i, "sentry.sdk.version", s));
              let l = t.getIntegrationByName("Replay"),
                u = l?.getReplayId(!0);
              return (
                eT(i, "sentry.replay_id", u),
                u &&
                  l?.getRecordingMode() === "buffer" &&
                  eT(i, "sentry._internal.replay_is_buffering", !0),
                { ...e, attributes: i }
              );
            })(e, a, l);
          a.emit("processMetric", c);
          let p = s || i?.beforeSendMetric,
            d = p ? p(c) : c;
          if (!d) {
            b.DEBUG_BUILD &&
              _.debug.log(
                "`beforeSendMetric` returned `null`, will not send metric.",
              );
            return;
          }
          let f = (function (e, t, r, n) {
            let [, a] = ed(t, r),
              i = (0, es._getSpanForScope)(r),
              o = i ? i.spanContext().traceId : a?.trace_id,
              s = i ? i.spanContext().spanId : void 0,
              l = (0, el.timestampInSeconds)(),
              u = ec(l);
            return {
              timestamp: l,
              trace_id: o ?? "",
              span_id: s,
              name: e.name,
              type: e.type,
              unit: e.unit,
              value: e.value,
              attributes: {
                ...(0, en.serializeAttributes)(n),
                ...(0, en.serializeAttributes)(e.attributes, "skip-undefined"),
                [u.key]: u.value,
              },
            };
          })(d, a, r, u);
          (b.DEBUG_BUILD && _.debug.log("[Metric]", f),
            n(a, f),
            a.emit("afterCaptureMetric", d));
        },
        "_INTERNAL_flushMetricsBuffer",
        0,
        eb,
      ],
      668595,
    );
    var eI = e.i(341041),
      eP = e.i(286564),
      eN = e.i(812024),
      eO = e.i(580611);
    function ew(e) {
      return (
        "object" == typeof e && "function" == typeof e.unref && e.unref(),
        e
      );
    }
    e.s(["safeUnref", 0, ew], 32108);
    let eA = Symbol.for("SentryBufferFullError");
    function eC(e = 100) {
      let t = new Set();
      return {
        get $() {
          return Array.from(t);
        },
        add: function (r) {
          if (!(t.size < e)) return (0, eO.rejectedSyncPromise)(eA);
          let n = r();
          return (
            t.add(n),
            n.then(
              () => {
                t.delete(n);
              },
              () => {
                t.delete(n);
              },
            ),
            n
          );
        },
        drain: function (e) {
          if (!t.size) return (0, eO.resolvedSyncPromise)(!0);
          let r = Promise.allSettled(Array.from(t)).then(() => !0);
          return e
            ? Promise.race([
                r,
                new Promise((t) => ew(setTimeout(() => t(!1), e))),
              ])
            : r;
        },
      };
    }
    var ex = e.i(111139);
    function eL(e, t = (0, ex.safeDateNow)()) {
      let r = parseInt(`${e}`, 10);
      if (!isNaN(r)) return 1e3 * r;
      let n = Date.parse(`${e}`);
      return isNaN(n) ? 6e4 : n - t;
    }
    function eM(e, t, r = (0, ex.safeDateNow)()) {
      return (e[t] || e.all || 0) > r;
    }
    function eU(e, { statusCode: t, headers: r }, n = (0, ex.safeDateNow)()) {
      let a = { ...e },
        i = r?.["x-sentry-rate-limits"],
        o = r?.["retry-after"];
      if (i)
        for (let e of i.trim().split(",")) {
          let [t, r, , , i] = e.split(":", 5),
            o = parseInt(t, 10),
            s = (isNaN(o) ? 60 : o) * 1e3;
          if (r)
            for (let e of r.split(";"))
              "metric_bucket" === e
                ? (!i || i.split(";").includes("custom")) && (a[e] = n + s)
                : (a[e] = n + s);
          else a.all = n + s;
        }
      else o ? (a.all = n + eL(o, n)) : 429 === t && (a.all = n + 6e4);
      return a;
    }
    function eB(e, t, r = eC(e.bufferSize || 64)) {
      let n = {};
      return {
        send: function (a) {
          let i = [];
          if (
            ((0, eh.forEachEnvelopeItem)(a, (t, r) => {
              let a = (0, eh.envelopeItemTypeToDataCategory)(r);
              eM(n, a)
                ? e.recordDroppedEvent("ratelimit_backoff", a)
                : i.push(t);
            }),
            0 === i.length)
          )
            return Promise.resolve({});
          let o = (0, eh.createEnvelope)(a[0], i),
            s = (t) => {
              if ((0, eh.envelopeContainsItemType)(o, ["client_report"])) {
                b.DEBUG_BUILD &&
                  _.debug.warn(
                    `Dropping client report. Will not send outcomes (reason: ${t}).`,
                  );
                return;
              }
              (0, eh.forEachEnvelopeItem)(o, (r, n) => {
                e.recordDroppedEvent(
                  t,
                  (0, eh.envelopeItemTypeToDataCategory)(n),
                );
              });
            };
          return r
            .add(() =>
              t({ body: (0, eh.serializeEnvelope)(o) }).then(
                (e) => (
                  413 === e.statusCode
                    ? (b.DEBUG_BUILD &&
                        _.debug.error(
                          "Sentry responded with status code 413. Envelope was discarded due to exceeding size limits.",
                        ),
                      s("send_error"))
                    : (b.DEBUG_BUILD &&
                        void 0 !== e.statusCode &&
                        (e.statusCode < 200 || e.statusCode >= 300) &&
                        _.debug.warn(
                          `Sentry responded with status code ${e.statusCode} to sent event.`,
                        ),
                      (n = eU(n, e))),
                  e
                ),
                (e) => {
                  throw (
                    s("network_error"),
                    b.DEBUG_BUILD &&
                      _.debug.error(
                        "Encountered error running transport request:",
                        e,
                      ),
                    e
                  );
                },
              ),
            )
            .then(
              (e) => e,
              (e) => {
                if (e === eA)
                  return (
                    b.DEBUG_BUILD &&
                      _.debug.error(
                        "Skipped sending event because buffer is full.",
                      ),
                    s("queue_overflow"),
                    Promise.resolve({})
                  );
                throw e;
              },
            );
        },
        flush: (e) => r.drain(e),
      };
    }
    (e.s(
      [
        "isRateLimited",
        0,
        eM,
        "parseRetryAfterHeader",
        0,
        eL,
        "updateRateLimits",
        0,
        eU,
      ],
      958120,
    ),
      e.s(
        ["DEFAULT_TRANSPORT_BUFFER_SIZE", 0, 64, "createTransport", 0, eB],
        735271,
      ));
    var eD = e.i(318746),
      ek = e.i(170637),
      e$ = e.i(213186),
      ej = e.i(454300);
    let eF = ["forwarded", "-ip", "remote-", "via", "-user"];
    function eH(e) {
      return !0 === e
        ? {
            userInfo: !0,
            cookies: !0,
            httpHeaders: { request: !0, response: !0 },
            httpBodies: [
              "incomingRequest",
              "outgoingRequest",
              "incomingResponse",
              "outgoingResponse",
            ],
            queryParams: !0,
            genAI: { inputs: !0, outputs: !0 },
            stackFrameVariables: !0,
            frameContextLines: 7,
          }
        : {
            userInfo: !1,
            cookies: { deny: eF },
            httpHeaders: { request: { deny: eF }, response: { deny: eF } },
            httpBodies: [],
            queryParams: { deny: eF },
            genAI: { inputs: !1, outputs: !1 },
            stackFrameVariables: !0,
            frameContextLines: 7,
          };
    }
    (e.s(
      [
        "FILTERED_VALUE",
        0,
        "[Filtered]",
        "PII_HEADER_SNIPPETS",
        0,
        eF,
        "SENSITIVE_COOKIE_NAME_SNIPPETS",
        0,
        [
          ".sid",
          "sessid",
          "remember",
          "oidc",
          "pkce",
          "nonce",
          "__secure-",
          "__host-",
          "awsalb",
          "awselb",
          "akamai",
          "__stripe",
          "cognito",
          "firebase",
          "supabase",
          "sb-",
          "mfa",
          "2fa",
        ],
        "SENSITIVE_KEY_SNIPPETS",
        0,
        [
          "auth",
          "token",
          "secret",
          "session",
          "password",
          "passwd",
          "pwd",
          "key",
          "jwt",
          "bearer",
          "sso",
          "saml",
          "csrf",
          "xsrf",
          "credentials",
          "sid",
          "identity",
          "set-cookie",
          "cookie",
        ],
      ],
      641482,
    ),
      e.s(["defaultPiiToCollectionOptions", 0, eH], 724385));
    let eW = {
        userInfo: !0,
        cookies: !0,
        httpHeaders: { request: !0, response: !0 },
        httpBodies: [
          "incomingRequest",
          "outgoingRequest",
          "incomingResponse",
          "outgoingResponse",
        ],
        queryParams: !0,
        genAI: { inputs: !0, outputs: !0 },
        stackFrameVariables: !0,
        frameContextLines: 5,
      },
      eG = "Not capturing exception because it's already been captured.",
      eq = "Discarded session because of missing or non-string release",
      eY = Symbol.for("SentryInternalError"),
      ez = Symbol.for("SentryDoNotSendEventError");
    function eX(e) {
      return { message: e, [eY]: !0 };
    }
    function eJ(e) {
      return { message: e, [ez]: !0 };
    }
    function eV(e) {
      return !!e && "object" == typeof e && eY in e;
    }
    function eK(e) {
      return !!e && "object" == typeof e && ez in e;
    }
    function eZ(e, t, r, n, a) {
      let i,
        o = 0,
        s = !1;
      (e.on(r, () => {
        ((o = 0), clearTimeout(i), (s = !1));
      }),
        e.on(t, (t) => {
          if ((o += n(t)) >= 8e5) a(e);
          else if (!s) {
            let t = e.getOptions()._flushInterval ?? 5e3;
            t > 0 &&
              ((s = !0),
              (i = ew(
                setTimeout(() => {
                  a(e);
                }, t),
              )));
          }
        }),
        e.on("flush", () => {
          a(e);
        }));
    }
    class eQ {
      constructor(e) {
        if (
          ((this._options = e),
          (this._integrations = {}),
          (this._numProcessing = 0),
          (this._outcomes = {}),
          (this._hooks = {}),
          (this._eventProcessors = []),
          (this._promiseBuffer = eC(e.transportOptions?.bufferSize ?? 64)),
          (this._dataCollection = (function (e) {
            let t = null != e.dataCollection ? eW : eH(e.sendDefaultPii),
              r = e.dataCollection ?? {};
            return {
              userInfo: r.userInfo ?? t.userInfo,
              cookies: r.cookies ?? t.cookies,
              httpHeaders: {
                request: r.httpHeaders?.request ?? t.httpHeaders.request,
                response: r.httpHeaders?.response ?? t.httpHeaders.response,
              },
              httpBodies: r.httpBodies ?? t.httpBodies,
              queryParams: r.queryParams ?? t.queryParams,
              genAI: {
                inputs: r.genAI?.inputs ?? t.genAI.inputs,
                outputs: r.genAI?.outputs ?? t.genAI.outputs,
              },
              stackFrameVariables:
                r.stackFrameVariables ?? t.stackFrameVariables,
              frameContextLines: r.frameContextLines ?? t.frameContextLines,
            };
          })(e)),
          e.dsn
            ? (this._dsn = (0, Z.makeDsn)(e.dsn))
            : b.DEBUG_BUILD &&
              _.debug.warn("No DSN provided, client will not send events."),
          this._dsn)
        ) {
          const t = ee(
            this._dsn,
            e.tunnel,
            e._metadata ? e._metadata.sdk : void 0,
          );
          this._transport = e.transport({
            tunnel: this._options.tunnel,
            recordDroppedEvent: this.recordDroppedEvent.bind(this),
            ...e.transportOptions,
            url: t,
          });
        }
        ((this._options.enableLogs =
          this._options.enableLogs ?? this._options._experiments?.enableLogs),
          this._options.enableLogs &&
            eZ(this, "afterCaptureLog", "flushLogs", e3, eE),
          (this._options.enableMetrics ??
            this._options._experiments?.enableMetrics ??
            !0) &&
            eZ(this, "afterCaptureMetric", "flushMetrics", e2, eb));
      }
      captureException(e, t, r) {
        let n = (0, C.uuid4)();
        if ((0, C.checkOrSetAlreadyCaught)(e))
          return (b.DEBUG_BUILD && _.debug.log(eG), n);
        let a = { event_id: n, ...t };
        return (
          this._process(
            () =>
              this.eventFromException(e, a)
                .then((e) => this._captureEvent(e, a, r))
                .then((e) => e),
            "error",
          ),
          a.event_id
        );
      }
      captureMessage(e, t, r, n) {
        let a = { event_id: (0, C.uuid4)(), ...r },
          i = (0, ei.isParameterizedString)(e) ? e : String(e),
          o = (0, ei.isPrimitive)(e),
          s = o
            ? this.eventFromMessage(i, t, a)
            : this.eventFromException(e, a);
        return (
          this._process(
            () => s.then((e) => this._captureEvent(e, a, n)),
            o ? "unknown" : "error",
          ),
          a.event_id
        );
      }
      captureEvent(e, t, r) {
        let n = (0, C.uuid4)();
        if (
          t?.originalException &&
          (0, C.checkOrSetAlreadyCaught)(t.originalException)
        )
          return (b.DEBUG_BUILD && _.debug.log(eG), n);
        let a = { event_id: n, ...t },
          i = e.sdkProcessingMetadata || {},
          o = i.capturedSpanScope,
          s = i.capturedSpanIsolationScope,
          l = e0(e.type);
        return (
          this._process(() => this._captureEvent(e, a, o || r, s), l),
          a.event_id
        );
      }
      captureSession(e) {
        (this.sendSession(e), (0, eI.updateSession)(e, { init: !1 }));
      }
      getDsn() {
        return this._dsn;
      }
      getOptions() {
        return this._options;
      }
      getDataCollectionOptions() {
        return this._dataCollection;
      }
      getSdkMetadata() {
        return this._options._metadata;
      }
      getTransport() {
        return this._transport;
      }
      async flush(e) {
        let t = this._transport;
        if ((this.emit("flush"), !t)) return !0;
        let r = await this._isClientDoneProcessing(e),
          n = await t.flush(e);
        return r && n;
      }
      async close(e) {
        eE(this);
        let t = await this.flush(e);
        return ((this.getOptions().enabled = !1), this.emit("close"), t);
      }
      getEventProcessors() {
        return this._eventProcessors;
      }
      addEventProcessor(e) {
        this._eventProcessors.push(e);
      }
      init() {
        (this._isEnabled() ||
          this._options.integrations.some(({ name: e }) =>
            e.startsWith("Spotlight"),
          )) &&
          this._setupIntegrations();
      }
      getIntegrationByName(e) {
        return this._integrations[e];
      }
      getIntegrationNames() {
        return Object.keys(this._integrations);
      }
      addIntegration(e) {
        let t = this._integrations[e.name];
        (!t && e.beforeSetup && e.beforeSetup(this),
          O(this, e, this._integrations),
          t || N(this, [e]));
      }
      sendEvent(e, t = {}) {
        this.emit("beforeSendEvent", e, t);
        let r = (function (e, t) {
            if (
              "transaction" !== e.type ||
              !e.spans?.length ||
              !e.sdkProcessingMetadata?.hasGenAiSpans ||
              !t.getOptions().streamGenAiSpans ||
              (0, eN.hasSpanStreamingEnabled)(t)
            )
              return;
            let r = [],
              n = [];
            for (let t of e.spans)
              t.op?.startsWith("gen_ai.")
                ? r.push(
                    (function (e) {
                      let t = {
                        trace_id: e.trace_id,
                        span_id: e.span_id,
                        parent_span_id: e.parent_span_id,
                        name: e.description || "",
                        start_timestamp: e.start_timestamp,
                        end_timestamp: e.timestamp || e.start_timestamp,
                        status:
                          e.status &&
                          "ok" !== e.status &&
                          "cancelled" !== e.status
                            ? "error"
                            : "ok",
                        is_segment: !1,
                        attributes: { ...e.data },
                        links: e.links,
                      };
                      return (0, H.streamedSpanJsonToSerializedSpan)(t);
                    })(t),
                  )
                : n.push(t);
            if (0 === r.length) return;
            e.spans = n;
            let a = t.getDataCollectionOptions().userInfo ? "auto" : "never";
            return [
              {
                type: "span",
                item_count: r.length,
                content_type: "application/vnd.sentry.items.span.v2+json",
              },
              {
                version: 2,
                ...(em() && {
                  ingest_settings: { infer_ip: a, infer_user_agent: a },
                }),
                items: r,
              },
            ];
          })(e, this),
          n = (0, er.createEventEnvelope)(
            e,
            this._dsn,
            this._options._metadata,
            this._options.tunnel,
          );
        for (let e of t.attachments || [])
          n = (0, eh.addItemToEnvelope)(
            n,
            (0, eh.createAttachmentEnvelopeItem)(e),
          );
        (r && (n = (0, eh.addItemToEnvelope)(n, r)),
          this.sendEnvelope(n).then((t) => this.emit("afterSendEvent", e, t)));
      }
      sendSession(e) {
        let { release: t, environment: r = et.DEFAULT_ENVIRONMENT } =
          this._options;
        if ("aggregates" in e) {
          let n = e.attrs || {};
          if (!n.release && !t) {
            b.DEBUG_BUILD && _.debug.warn(eq);
            return;
          }
          ((n.release = n.release || t),
            (n.environment = n.environment || r),
            (e.attrs = n));
        } else {
          if (!e.release && !t) {
            b.DEBUG_BUILD && _.debug.warn(eq);
            return;
          }
          ((e.release = e.release || t), (e.environment = e.environment || r));
        }
        this.emit("beforeSendSession", e);
        let n = (0, er.createSessionEnvelope)(
          e,
          this._dsn,
          this._options._metadata,
          this._options.tunnel,
        );
        this.sendEnvelope(n);
      }
      recordDroppedEvent(e, t, r = 1) {
        if (this._options.sendClientReports) {
          let n = `${e}:${t}`;
          (b.DEBUG_BUILD &&
            _.debug.log(
              `Recording outcome: "${n}"${r > 1 ? ` (${r} times)` : ""}`,
            ),
            (this._outcomes[n] = (this._outcomes[n] || 0) + r));
        }
      }
      on(e, t) {
        let r = (this._hooks[e] = this._hooks[e] || new Set()),
          n = (...e) => t(...e);
        return (
          r.add(n),
          () => {
            r.delete(n);
          }
        );
      }
      emit(e, ...t) {
        let r = this._hooks[e];
        r && r.forEach((e) => e(...t));
      }
      async sendEnvelope(e) {
        if (
          (this.emit("beforeEnvelope", e), this._isEnabled() && this._transport)
        )
          try {
            return await this._transport.send(e);
          } catch (e) {
            return (
              b.DEBUG_BUILD &&
                _.debug.error("Error while sending envelope:", e),
              {}
            );
          }
        return (b.DEBUG_BUILD && _.debug.error("Transport disabled"), {});
      }
      registerCleanup(e) {}
      dispose() {}
      _setupIntegrations() {
        let { integrations: e } = this._options;
        ((this._integrations = P(this, e)), N(this, e));
      }
      _updateSessionFromEvent(e, t) {
        let r = "fatal" === t.level,
          n = !1,
          a = t.exception?.values;
        if (a) {
          for (let e of ((n = !0), (r = !1), a))
            if (e.mechanism?.handled === !1) {
              r = !0;
              break;
            }
        }
        let i = "ok" === e.status;
        ((i && 0 === e.errors) || (i && r)) &&
          ((0, eI.updateSession)(e, {
            ...(r && { status: "crashed" }),
            errors: e.errors || Number(n || r),
          }),
          this.captureSession(e));
      }
      async _isClientDoneProcessing(e) {
        let t = 0;
        for (; !e || t < e;) {
          if (
            (await new Promise((e) => setTimeout(e, 1)), !this._numProcessing)
          )
            return !0;
          t++;
        }
        return !1;
      }
      _isEnabled() {
        return !1 !== this.getOptions().enabled && void 0 !== this._transport;
      }
      _prepareEvent(e, t, r, n) {
        let a = this.getOptions(),
          i = this.getIntegrationNames();
        return (
          !t.integrations && i.length && (t.integrations = i),
          this.emit("preprocessEvent", e, t),
          e.type || n.setLastEventId(e.event_id || t.event_id),
          (0, e$.prepareEvent)(a, e, t, r, this, n).then(
            (e) => (
              null === e ||
                (this.emit("postprocessEvent", e, t),
                (e.contexts = {
                  trace: {
                    ...e.contexts?.trace,
                    ...(0, S.getTraceContextFromScope)(r),
                  },
                  ...e.contexts,
                }),
                (e.sdkProcessingMetadata = {
                  dynamicSamplingContext: (0,
                  ep.getDynamicSamplingContextFromScope)(this, r),
                  ...e.sdkProcessingMetadata,
                })),
              e
            ),
          )
        );
      }
      _captureEvent(
        e,
        t = {},
        r = (0, S.getCurrentScope)(),
        n = (0, S.getIsolationScope)(),
      ) {
        return (
          b.DEBUG_BUILD &&
            e1(e) &&
            _.debug.log(`Captured error event \`${A(e)[0] || "<unknown>"}\``),
          this._processEvent(e, t, r, n).then(
            (e) => e.event_id,
            (e) => {
              b.DEBUG_BUILD &&
                (eK(e)
                  ? _.debug.log(e.message)
                  : eV(e)
                    ? _.debug.warn(e.message)
                    : _.debug.warn(e));
            },
          )
        );
      }
      _processEvent(e, t, r, n) {
        let a = this.getOptions(),
          { sampleRate: i } = a,
          o = e5(e),
          s = e1(e),
          l = e.type || "error",
          u = `before send for type \`${l}\``,
          c = void 0 === i ? void 0 : (0, ek.parseSampleRate)(i);
        if (s && "number" == typeof c && (0, ex.safeMathRandom)() > c)
          return (
            this.recordDroppedEvent("sample_rate", "error"),
            (0, eO.rejectedSyncPromise)(
              eJ(
                `Discarding event because it's not included in the random sample (sampling rate = ${i})`,
              ),
            )
          );
        let p = e0(e.type);
        return this._prepareEvent(e, t, r, n)
          .then((e) => {
            if (null === e)
              throw (
                this.recordDroppedEvent("event_processor", p),
                eJ("An event processor returned `null`, will not send event.")
              );
            return t.data?.__sentry__ === !0
              ? e
              : (function (e, t) {
                  let r = `${t} must return \`null\` or a valid event.`;
                  if ((0, ei.isThenable)(e))
                    return e.then(
                      (e) => {
                        if (!(0, ei.isPlainObject)(e) && null !== e)
                          throw eX(r);
                        return e;
                      },
                      (e) => {
                        throw eX(`${t} rejected with ${e}`);
                      },
                    );
                  if (!(0, ei.isPlainObject)(e) && null !== e) throw eX(r);
                  return e;
                })(
                  (function (e, t, r, n) {
                    let {
                        beforeSend: a,
                        beforeSendTransaction: i,
                        ignoreSpans: o,
                      } = t,
                      s =
                        !(0, eP.isStreamedBeforeSendSpanCallback)(
                          t.beforeSendSpan,
                        ) && t.beforeSendSpan,
                      l = r;
                    if (e1(l) && a) return a(l, n);
                    if (e5(l)) {
                      if (s || o) {
                        let t = (function (e) {
                          let {
                            trace_id: t,
                            parent_span_id: r,
                            span_id: n,
                            status: a,
                            origin: i,
                            data: o,
                            op: s,
                          } = e.contexts?.trace ?? {};
                          return {
                            data: o ?? {},
                            description: e.transaction,
                            op: s,
                            parent_span_id: r,
                            span_id: n ?? "",
                            start_timestamp: e.start_timestamp ?? 0,
                            status: a,
                            timestamp: e.timestamp,
                            trace_id: t ?? "",
                            origin: i,
                            profile_id: o?.[F.SEMANTIC_ATTRIBUTE_PROFILE_ID],
                            exclusive_time:
                              o?.[F.SEMANTIC_ATTRIBUTE_EXCLUSIVE_TIME],
                            measurements: e.measurements,
                            is_segment: !0,
                          };
                        })(l);
                        if (
                          o?.length &&
                          (0, ej.shouldIgnoreSpan)(
                            {
                              description: t.description,
                              op: t.op,
                              attributes: t.data,
                            },
                            o,
                          )
                        )
                          return null;
                        if (s) {
                          let e = s(t);
                          if (e)
                            l = (0, eD.merge)(r, {
                              type: "transaction",
                              timestamp: e.timestamp,
                              start_timestamp: e.start_timestamp,
                              transaction: e.description,
                              contexts: {
                                trace: {
                                  trace_id: e.trace_id,
                                  span_id: e.span_id,
                                  parent_span_id: e.parent_span_id,
                                  op: e.op,
                                  status: e.status,
                                  origin: e.origin,
                                  data: {
                                    ...e.data,
                                    ...(e.profile_id && {
                                      [F.SEMANTIC_ATTRIBUTE_PROFILE_ID]:
                                        e.profile_id,
                                    }),
                                    ...(e.exclusive_time && {
                                      [F.SEMANTIC_ATTRIBUTE_EXCLUSIVE_TIME]:
                                        e.exclusive_time,
                                    }),
                                  },
                                },
                              },
                              measurements: e.measurements,
                            });
                          else (0, H.showSpanDropWarning)();
                        }
                        if (l.spans) {
                          let t = [],
                            r = l.spans;
                          for (let e of r) {
                            if (
                              o?.length &&
                              (0, ej.shouldIgnoreSpan)(
                                {
                                  description: e.description,
                                  op: e.op,
                                  attributes: e.data,
                                },
                                o,
                              )
                            ) {
                              (0, ej.reparentChildSpans)(r, e);
                              continue;
                            }
                            if (s) {
                              let r = s(e);
                              r
                                ? t.push(r)
                                : ((0, H.showSpanDropWarning)(), t.push(e));
                            } else t.push(e);
                          }
                          let n = l.spans.length - t.length;
                          (n && e.recordDroppedEvent("before_send", "span", n),
                            (l.spans = t));
                        }
                      }
                      if (i) {
                        if (l.spans) {
                          let e = l.spans.length;
                          l.sdkProcessingMetadata = {
                            ...r.sdkProcessingMetadata,
                            spanCountBeforeProcessing: e,
                          };
                        }
                        return i(l, n);
                      }
                    }
                    return l;
                  })(this, a, e, t),
                  u,
                );
          })
          .then((a) => {
            if (null === a) {
              if ((this.recordDroppedEvent("before_send", p), o)) {
                let t = 1 + (e.spans || []).length;
                this.recordDroppedEvent("before_send", "span", t);
              }
              throw eJ(`${u} returned \`null\`, will not send event.`);
            }
            let i = r.getSession() || n.getSession();
            if ((s && i && this._updateSessionFromEvent(i, a), o)) {
              let e =
                (a.sdkProcessingMetadata?.spanCountBeforeProcessing || 0) -
                (a.spans ? a.spans.length : 0);
              e > 0 && this.recordDroppedEvent("before_send", "span", e);
            }
            let l = a.transaction_info;
            return (
              o &&
                l &&
                a.transaction !== e.transaction &&
                (a.transaction_info = { ...l, source: "custom" }),
              this.sendEvent(a, t),
              a
            );
          })
          .then(null, (e) => {
            if (eK(e) || eV(e)) throw e;
            throw (
              this.captureException(e, {
                mechanism: { handled: !1, type: "internal" },
                data: { __sentry__: !0 },
                originalException: e,
              }),
              eX(`Event processing pipeline threw an error, original event will not be sent. Details have been sent as a new event.
Reason: ${e}`)
            );
          });
      }
      _process(e, t) {
        (this._numProcessing++,
          this._promiseBuffer.add(e).then(
            (e) => (this._numProcessing--, e),
            (e) => (
              this._numProcessing--,
              e === eA && this.recordDroppedEvent("queue_overflow", t),
              e
            ),
          ));
      }
      _clearOutcomes() {
        let e = this._outcomes;
        return (
          (this._outcomes = {}),
          Object.entries(e).map(([e, t]) => {
            let [r, n] = e.split(":");
            return { reason: r, category: n, quantity: t };
          })
        );
      }
      _flushOutcomes() {
        var e;
        let t;
        b.DEBUG_BUILD && _.debug.log("Flushing outcomes...");
        let r = this._clearOutcomes();
        if (0 === r.length) {
          b.DEBUG_BUILD && _.debug.log("No outcomes to send");
          return;
        }
        if (!this._dsn) {
          b.DEBUG_BUILD &&
            _.debug.log("No dsn provided, will not send outcomes");
          return;
        }
        b.DEBUG_BUILD && _.debug.log("Sending outcomes:", r);
        let n =
          ((e = this._options.tunnel && (0, Z.dsnToString)(this._dsn)),
          (t = [
            { type: "client_report" },
            {
              timestamp: (0, el.dateTimestampInSeconds)(),
              discarded_events: r,
            },
          ]),
          (0, eh.createEnvelope)(e ? { dsn: e } : {}, [t]));
        this.sendEnvelope(n);
      }
    }
    function e0(e) {
      return "replay_event" === e ? "replay" : e || "error";
    }
    function e1(e) {
      return void 0 === e.type;
    }
    function e5(e) {
      return "transaction" === e.type;
    }
    function e2(e) {
      let t = 0;
      return (e.name && (t += 2 * e.name.length), (t += 8) + e4(e.attributes));
    }
    function e3(e) {
      let t = 0;
      return (e.message && (t += 2 * e.message.length), t + e4(e.attributes));
    }
    function e4(e) {
      if (!e) return 0;
      let t = 0;
      return (
        Object.values(e).forEach((e) => {
          Array.isArray(e)
            ? (t += e.length * e8(e[0]))
            : (0, ei.isPrimitive)(e)
              ? (t += e8(e))
              : (t += 100);
        }),
        t
      );
    }
    function e8(e) {
      return "string" == typeof e
        ? 2 * e.length
        : "number" == typeof e
          ? 8
          : 4 * ("boolean" == typeof e);
    }
    function e7(e) {
      "aggregates" in e
        ? e.attrs?.ip_address === void 0 &&
          (e.attrs = { ...e.attrs, ip_address: "{{auto}}" })
        : void 0 === e.ipAddress && (e.ipAddress = "{{auto}}");
    }
    function e6(e) {
      return (0, ei.isError)(e) &&
        "__sentry_fetch_url_host__" in e &&
        "string" == typeof e.__sentry_fetch_url_host__
        ? `${e.message} (${e.__sentry_fetch_url_host__})`
        : e.message;
    }
    function e9(e, t) {
      var r, n;
      let a,
        i,
        o = tt(e, t),
        s = {
          type:
            ((r = t),
            !(a = r?.name) && tn(r)
              ? r.message && Array.isArray(r.message) && 2 == r.message.length
                ? r.message[0]
                : "WebAssembly.Exception"
              : a),
          value:
            ((n = t),
            (i = n?.message),
            tn(n)
              ? Array.isArray(n.message) && 2 == n.message.length
                ? n.message[1]
                : "wasm exception"
              : i
                ? i.error && "string" == typeof i.error.message
                  ? e6(i.error)
                  : e6(n)
                : "No error message"),
        };
      return (
        o.length && (s.stacktrace = { frames: o }),
        void 0 === s.type &&
          "" === s.value &&
          (s.value = "Unrecoverable error caught"),
        s
      );
    }
    function te(e, t) {
      return { exception: { values: [e9(e, t)] } };
    }
    function tt(e, t) {
      var r, n;
      let a = t.stacktrace || t.stack || "",
        i = (r = t) && tr.test(r.message) ? 1 : 0,
        o = "number" == typeof (n = t).framesToPop ? n.framesToPop : 0;
      try {
        return e(a, i, o);
      } catch {}
      return [];
    }
    let tr = /Minified React error #\d+;/i;
    function tn(e) {
      return (
        "u" > typeof WebAssembly &&
        void 0 !== WebAssembly.Exception &&
        e instanceof WebAssembly.Exception
      );
    }
    function ta(e, t, r, n) {
      let a = to(e, t, r?.syntheticException || void 0, n);
      return (
        (0, C.addExceptionMechanism)(a),
        (a.level = "error"),
        r?.event_id && (a.event_id = r.event_id),
        (0, eO.resolvedSyncPromise)(a)
      );
    }
    function ti(e, t, r = "info", n, a) {
      let i = ts(e, t, n?.syntheticException || void 0, a);
      return (
        (i.level = r),
        n?.event_id && (i.event_id = n.event_id),
        (0, eO.resolvedSyncPromise)(i)
      );
    }
    function to(e, t, r, n, a) {
      let i;
      if ((0, ei.isErrorEvent)(t) && t.error) return te(e, t.error);
      if ((0, ei.isDOMError)(t) || (0, ei.isDOMException)(t)) {
        if ("stack" in t) {
          i = te(e, t);
          let a = i.exception?.values?.[0];
          if (n && r && a && !a.stacktrace) {
            let t = tt(e, r);
            t.length &&
              ((a.stacktrace = { frames: t }),
              (0, C.addExceptionMechanism)(i, { synthetic: !0 }));
          }
        } else {
          let a =
              t.name || ((0, ei.isDOMError)(t) ? "DOMError" : "DOMException"),
            o = t.message ? `${a}: ${t.message}` : a;
          ((i = ts(e, o, r, n)), (0, C.addExceptionTypeValue)(i, o));
        }
        return (
          "code" in t &&
            (i.tags = { ...i.tags, "DOMException.code": `${t.code}` }),
          i
        );
      }
      return (0, ei.isError)(t)
        ? te(e, t)
        : ((0, ei.isPlainObject)(t) || (0, ei.isEvent)(t)
            ? (i = (function (e, t, r, n) {
                let a = (0, S.getClient)(),
                  i = a?.getOptions().normalizeDepth,
                  o = Object.values(t).find((e) => e instanceof Error),
                  s = { __serialized__: (0, J.normalizeToSize)(t, i) };
                if (o) return { exception: { values: [e9(e, o)] }, extra: s };
                let l = {
                  exception: {
                    values: [
                      {
                        type: (0, ei.isEvent)(t)
                          ? t.constructor.name
                          : n
                            ? "UnhandledRejection"
                            : "Error",
                        value: (function (e, { isUnhandledRejection: t }) {
                          let r = (0, k.extractExceptionKeysForMessage)(e),
                            n = t ? "promise rejection" : "exception";
                          if ((0, ei.isErrorEvent)(e))
                            return `Event \`ErrorEvent\` captured as ${n} with message \`${e.message}\``;
                          if ((0, ei.isEvent)(e)) {
                            let t = (function (e) {
                              try {
                                let t = Object.getPrototypeOf(e);
                                return t ? t.constructor.name : void 0;
                              } catch {}
                            })(e);
                            return `Event \`${t}\` (type=${e.type}) captured as ${n}`;
                          }
                          return `Object captured as ${n} with keys: ${r}`;
                        })(t, { isUnhandledRejection: n }),
                      },
                    ],
                  },
                  extra: s,
                };
                if (r) {
                  let t = tt(e, r);
                  t.length &&
                    (l.exception.values[0].stacktrace = { frames: t });
                }
                return l;
              })(e, t, r, a))
            : ((i = ts(e, t, r, n)),
              (0, C.addExceptionTypeValue)(i, `${t}`, void 0)),
          (0, C.addExceptionMechanism)(i, { synthetic: !0 }),
          i);
    }
    function ts(e, t, r, n) {
      let a = {};
      if (n && r) {
        let n = tt(e, r);
        (n.length &&
          (a.exception = { values: [{ value: t, stacktrace: { frames: n } }] }),
          (0, C.addExceptionMechanism)(a, { synthetic: !0 }));
      }
      if ((0, ei.isParameterizedString)(t)) {
        let { __sentry_template_string__: e, __sentry_template_values__: r } =
          t;
        return ((a.logentry = { message: e, params: r }), a);
      }
      return ((a.message = t), a);
    }
    e.s(
      [
        "eventFromException",
        0,
        ta,
        "eventFromMessage",
        0,
        ti,
        "eventFromUnknownInput",
        0,
        to,
        "exceptionFromError",
        0,
        e9,
      ],
      701194,
    );
    let tl = E.GLOBAL_OBJ;
    function tu() {
      try {
        return tl.document.location.href;
      } catch {
        return "";
      }
    }
    function tc(e, t = 5) {
      if (!tl.HTMLElement) return null;
      let r = e;
      for (let e = 0; e < t && r; e++) {
        if (r instanceof HTMLElement) {
          if (r.dataset.sentryComponent) return r.dataset.sentryComponent;
          if (r.dataset.sentryElement) return r.dataset.sentryElement;
        }
        r = r.parentNode;
      }
      return null;
    }
    e.s(["getComponentName", 0, tc, "getLocationHref", 0, tu], 303798);
    let tp = E.GLOBAL_OBJ,
      td = 0;
    function tf() {
      return td > 0;
    }
    function th(e, t = {}) {
      if ("function" != typeof e) return e;
      try {
        let t = e.__sentry_wrapped__;
        if (t)
          if ("function" == typeof t) return t;
          else return e;
        if ((0, k.getOriginalFunction)(e)) return e;
      } catch {
        return e;
      }
      let r = function (...r) {
        E.GLOBAL_OBJ._sentryWrappedDepth =
          (E.GLOBAL_OBJ._sentryWrappedDepth || 0) + 1;
        try {
          let n = r.map((e) => th(e, t));
          return e.apply(this, n);
        } catch (e) {
          throw (
            td++,
            setTimeout(() => {
              td--;
            }),
            (0, S.withScope)((n) => {
              (n.addEventProcessor(
                (e) => (
                  t.mechanism &&
                    ((0, C.addExceptionTypeValue)(e, void 0, void 0),
                    (0, C.addExceptionMechanism)(e, t.mechanism)),
                  (e.extra = { ...e.extra, arguments: r }),
                  e
                ),
              ),
                (0, T.captureException)(e));
            }),
            e
          );
        } finally {
          E.GLOBAL_OBJ._sentryWrappedDepth =
            (E.GLOBAL_OBJ._sentryWrappedDepth || 0) - 1;
        }
      };
      try {
        for (let t in e)
          Object.prototype.hasOwnProperty.call(e, t) && (r[t] = e[t]);
      } catch {}
      ((0, k.markFunctionWrapped)(r, e),
        (0, k.addNonEnumerableProperty)(e, "__sentry_wrapped__", r));
      try {
        Object.getOwnPropertyDescriptor(r, "name").configurable &&
          Object.defineProperty(r, "name", { get: () => e.name });
      } catch {}
      return r;
    }
    function tm() {
      let e = tu(),
        { referrer: t } = tp.document || {},
        { userAgent: r } = tp.navigator || {};
      return {
        url: e,
        headers: { ...(t && { Referer: t }), ...(r && { "User-Agent": r }) },
      };
    }
    e.s(
      [
        "WINDOW",
        0,
        tp,
        "getHttpRequestData",
        0,
        tm,
        "shouldIgnoreOnError",
        0,
        tf,
        "wrap",
        0,
        th,
      ],
      14438,
    );
    class tg extends eQ {
      constructor(e) {
        const t = (function (e) {
          return {
            release:
              "string" == typeof __SENTRY_RELEASE__
                ? __SENTRY_RELEASE__
                : tp.SENTRY_RELEASE?.id,
            sendClientReports: !0,
            parentSpanIsAlwaysRootSpan: !0,
            ...e,
          };
        })(e);
        (v(t, "browser", ["browser"], tp.SENTRY_SDK_SOURCE || "npm"), super(t));
        const { userInfo: r } = this.getDataCollectionOptions();
        t._metadata?.sdk &&
          (t._metadata.sdk.settings = {
            infer_ip: r ? "auto" : "never",
            ...t._metadata.sdk.settings,
          });
        const {
            sendClientReports: n,
            enableLogs: a,
            _experiments: i,
            enableMetrics: o,
          } = this._options,
          s = o ?? i?.enableMetrics ?? !0;
        (tp.document &&
          (n || a || s) &&
          tp.document.addEventListener("visibilitychange", () => {
            "hidden" === tp.document.visibilityState &&
              (n && this._flushOutcomes(), a && eE(this), s && eb(this));
          }),
          r && this.on("beforeSendSession", e7));
      }
      eventFromException(e, t) {
        return ta(
          this._options.stackParser,
          e,
          t,
          this._options.attachStacktrace,
        );
      }
      eventFromMessage(e, t = "info", r) {
        return ti(
          this._options.stackParser,
          e,
          t,
          r,
          this._options.attachStacktrace,
        );
      }
      _prepareEvent(e, t, r, n) {
        return (
          (e.platform = e.platform || "javascript"),
          super._prepareEvent(e, t, r, n)
        );
      }
    }
    e.s(["BrowserClient", 0, tg], 891745);
    let t_ = {},
      tE = {};
    function ty(e, t) {
      return (
        (t_[e] = t_[e] || []),
        t_[e].push(t),
        () => {
          let r = t_[e];
          if (r) {
            let e = r.indexOf(t);
            -1 !== e && r.splice(e, 1);
          }
        }
      );
    }
    function tv(e, t) {
      if (!tE[e]) {
        tE[e] = !0;
        try {
          t();
        } catch (t) {
          b.DEBUG_BUILD && _.debug.error(`Error while instrumenting ${e}`, t);
        }
      }
    }
    function tT(e, t) {
      let r = e && t_[e];
      if (r)
        for (let n of r)
          try {
            n(t);
          } catch (t) {
            b.DEBUG_BUILD &&
              _.debug.error(
                `Error while triggering instrumentation handler.
Type: ${e}
Name: ${(0, G.getFunctionName)(n)}
Error:`,
                t,
              );
          }
    }
    let tS = new Set([]);
    function tb(e) {
      let t = "console",
        r = ty(t, e);
      return (tv(t, tR), r);
    }
    function tR() {
      "console" in E.GLOBAL_OBJ &&
        _.CONSOLE_LEVELS.forEach(function (e) {
          e in E.GLOBAL_OBJ.console &&
            (0, k.fill)(E.GLOBAL_OBJ.console, e, function (t) {
              return (
                (_.originalConsoleMethods[e] = t),
                function (...t) {
                  let r = t[0],
                    n = _.originalConsoleMethods[e],
                    a =
                      tS.size &&
                      "string" == typeof r &&
                      (0, x.stringMatchesSomePattern)(r, tS);
                  (a || tT("console", { args: t, level: e }),
                    (!a || (b.DEBUG_BUILD && _.debug.isEnabled())) &&
                      n?.apply(E.GLOBAL_OBJ.console, t));
                }
              );
            });
        });
    }
    e.s(["addConsoleInstrumentationHandler", 0, tb], 187638);
    let tI = E.GLOBAL_OBJ;
    function tP() {
      return "history" in tI && !!tI.history;
    }
    function tN(e) {
      return (
        e &&
        /^function\s+\w+\(\)\s+\{\s+\[native code\]\s+\}$/.test(e.toString())
      );
    }
    function tO() {
      if ("string" == typeof EdgeRuntime) return !0;
      if (
        !(function () {
          if (!("fetch" in tI)) return !1;
          try {
            return (new Headers(), new Request("data:,"), new Response(), !0);
          } catch {
            return !1;
          }
        })()
      )
        return !1;
      if (tN(tI.fetch)) return !0;
      let e = !1,
        t = tI.document;
      if (t && "function" == typeof t.createElement)
        try {
          let r = t.createElement("iframe");
          ((r.hidden = !0),
            t.head.appendChild(r),
            r.contentWindow?.fetch && (e = tN(r.contentWindow.fetch)),
            t.head.removeChild(r));
        } catch (e) {
          b.DEBUG_BUILD &&
            _.debug.warn(
              "Could not create sandbox iframe for pure fetch check, bailing to window.fetch: ",
              e,
            );
        }
      return e;
    }
    function tw(e, t) {
      let r = "fetch",
        n = ty(r, e);
      return (tv(r, () => tC(void 0, t)), n);
    }
    function tA(e) {
      let t = "fetch-body-resolved",
        r = ty(t, e);
      return (tv(t, () => tC(tL)), r);
    }
    function tC(e, t = !1) {
      (!t || tO()) &&
        (0, k.fill)(E.GLOBAL_OBJ, "fetch", function (t) {
          return function (...r) {
            let n = Error(),
              { method: a, url: i } = (function (e) {
                if (0 === e.length) return { method: "GET", url: "" };
                if (2 === e.length) {
                  let [t, r] = e;
                  return {
                    url: tU(t),
                    method: tM(r, "method")
                      ? String(r.method).toUpperCase()
                      : (0, ei.isRequest)(t) && tM(t, "method")
                        ? String(t.method).toUpperCase()
                        : "GET",
                  };
                }
                let t = e[0];
                return {
                  url: tU(t),
                  method: tM(t, "method")
                    ? String(t.method).toUpperCase()
                    : "GET",
                };
              })(r),
              o = {
                args: r,
                fetchData: { method: a, url: i },
                startTimestamp: 1e3 * (0, el.timestampInSeconds)(),
                virtualError: n,
                headers: (function (e) {
                  let [t, r] = e;
                  try {
                    if (
                      "object" == typeof r &&
                      null !== r &&
                      "headers" in r &&
                      r.headers
                    )
                      return new Headers(r.headers);
                    if ((0, ei.isRequest)(t)) return new Headers(t.headers);
                  } catch {}
                })(r),
              };
            return (
              e || tT("fetch", { ...o }),
              t.apply(E.GLOBAL_OBJ, r).then(
                async (t) => (
                  e
                    ? e(t)
                    : tT("fetch", {
                        ...o,
                        endTimestamp: 1e3 * (0, el.timestampInSeconds)(),
                        response: t,
                      }),
                  t
                ),
                (e) => {
                  (tT("fetch", {
                    ...o,
                    endTimestamp: 1e3 * (0, el.timestampInSeconds)(),
                    error: e,
                  }),
                    (0, ei.isError)(e) &&
                      void 0 === e.stack &&
                      ((e.stack = n.stack),
                      (0, k.addNonEnumerableProperty)(e, "framesToPop", 1)));
                  let t = (0, S.getClient)(),
                    r = t?.getOptions().enhanceFetchErrorMessages ?? "always";
                  if (
                    !1 !== r &&
                    e instanceof TypeError &&
                    ("Failed to fetch" === e.message ||
                      "Load failed" === e.message ||
                      "NetworkError when attempting to fetch resource." ===
                        e.message)
                  )
                    try {
                      let t = new URL(o.fetchData.url).host;
                      "always" === r
                        ? (e.message = `${e.message} (${t})`)
                        : (0, k.addNonEnumerableProperty)(
                            e,
                            "__sentry_fetch_url_host__",
                            t,
                          );
                    } catch {}
                  throw e;
                },
              )
            );
          };
        });
    }
    async function tx(e, t) {
      if (e?.body) {
        let r = e.body,
          n = r.getReader(),
          a = setTimeout(() => {
            r.cancel().then(null, () => {});
          }, 9e4),
          i = !0;
        for (; i;) {
          let e;
          try {
            e = setTimeout(() => {
              r.cancel().then(null, () => {});
            }, 5e3);
            let { done: a } = await n.read();
            (clearTimeout(e), a && (t(), (i = !1)));
          } catch {
            i = !1;
          } finally {
            clearTimeout(e);
          }
        }
        (clearTimeout(a), n.releaseLock(), r.cancel().then(null, () => {}));
      }
    }
    function tL(e) {
      let t;
      try {
        t = e.clone();
      } catch {
        return;
      }
      tx(t, () => {
        tT("fetch-body-resolved", {
          endTimestamp: 1e3 * (0, el.timestampInSeconds)(),
          response: e,
        });
      });
    }
    function tM(e, t) {
      return !!e && "object" == typeof e && !!e[t];
    }
    function tU(e) {
      return "string" == typeof e
        ? e
        : e
          ? tM(e, "url")
            ? e.url
            : e.toString
              ? e.toString()
              : ""
          : "";
    }
    function tB(e) {
      return "warn" === e
        ? "warning"
        : ["fatal", "error", "warning", "log", "info", "debug"].includes(e)
          ? e
          : "log";
    }
    function tD(e, t) {
      let r = (0, S.getClient)(),
        n = (0, S.getIsolationScope)();
      if (!r) return;
      let { beforeBreadcrumb: a = null, maxBreadcrumbs: i = 100 } =
        r.getOptions();
      if (i <= 0) return;
      let o = { timestamp: (0, el.dateTimestampInSeconds)(), ...e },
        s = a ? (0, _.consoleSandbox)(() => a(o, t)) : o;
      null !== s &&
        (r.emit && r.emit("beforeAddBreadcrumb", s, t), n.addBreadcrumb(s, i));
    }
    function tk(e) {
      if (void 0 !== e)
        return e >= 400 && e < 500 ? "warning" : e >= 500 ? "error" : void 0;
    }
    function t$(e) {
      return "isRelative" in e;
    }
    function tj(e, t) {
      let r = 0 >= e.indexOf("://") && 0 !== e.indexOf("//"),
        n = t ?? (r ? "thismessage:/" : void 0);
      try {
        if ("canParse" in URL && !URL.canParse(e, n)) return;
        let t = new URL(e, n);
        if (r)
          return {
            isRelative: r,
            pathname: t.pathname,
            search: t.search,
            hash: t.hash,
          };
        return t;
      } catch {}
    }
    function tF(e) {
      if (t$(e)) return e.pathname;
      let t = new URL(e);
      return (
        (t.search = ""),
        (t.hash = ""),
        ["80", "443"].includes(t.port) && (t.port = ""),
        t.password && (t.password = "%filtered%"),
        t.username && (t.username = "%filtered%"),
        t.toString()
      );
    }
    function tH(e) {
      if (!e) return {};
      let t = e.match(
        /^(([^:/?#]+):)?(\/\/([^/?#]*))?([^?#]*)(\?([^#]*))?(#(.*))?$/,
      );
      if (!t) return {};
      let r = t[6] || "",
        n = t[8] || "";
      return {
        host: t[4],
        path: t[5],
        protocol: t[2],
        search: r,
        hash: n,
        relative: t[5] + r + n,
      };
    }
    function tW(e) {
      return e.split(/[?#]/, 1)[0];
    }
    function tG(e) {
      let { protocol: t, host: r, path: n } = e,
        a =
          r
            ?.replace(/^.*@/, "[filtered]:[filtered]@")
            .replace(/(:80)$/, "")
            .replace(/(:443)$/, "") || "";
      return `${t ? `${t}://` : ""}${a}${n}`;
    }
    function tq(e, t = !0) {
      if (e.startsWith("data:")) {
        let r = e.match(/^data:([^;,]+)/),
          n = r ? r[1] : "text/plain",
          a = e.includes(";base64,"),
          i = e.indexOf(","),
          o = "";
        if (t && -1 !== i) {
          let t = e.slice(i + 1);
          o = t.length > 10 ? `${t.slice(0, 10)}... [truncated]` : t;
        }
        return `data:${n}${a ? ",base64" : ""}${o ? `,${o}` : ""}`;
      }
      return e;
    }
    (e.s(
      [
        "isNativeFunction",
        0,
        tN,
        "supportsHistory",
        0,
        tP,
        "supportsNativeFetch",
        0,
        tO,
        "supportsReportingObserver",
        0,
        function () {
          return "ReportingObserver" in tI;
        },
      ],
      921295,
    ),
      e.s(
        [
          "addFetchEndInstrumentationHandler",
          0,
          tA,
          "addFetchInstrumentationHandler",
          0,
          tw,
        ],
        27615,
      ),
      e.s(["severityLevelFromString", 0, tB], 856237),
      e.s(["addBreadcrumb", 0, tD], 183330),
      e.s(
        [
          "getSanitizedUrlString",
          0,
          tG,
          "getSanitizedUrlStringFromUrlObject",
          0,
          tF,
          "isURLObjectRelative",
          0,
          t$,
          "parseStringToURLObject",
          0,
          tj,
          "parseUrl",
          0,
          tH,
          "stripDataUrlContent",
          0,
          tq,
          "stripUrlQueryAndFragment",
          0,
          tW,
        ],
        940426,
      ));
    let tY = E.GLOBAL_OBJ;
    function tz(e) {
      (ty("dom", e), tv("dom", tX));
    }
    function tX() {
      if (!tY.document) return;
      let e = tT.bind(null, "dom"),
        t = tJ(e, !0);
      (tY.document.addEventListener("click", t, !1),
        tY.document.addEventListener("keypress", t, !1),
        ["EventTarget", "Node"].forEach((t) => {
          let r = tY[t]?.prototype;
          r?.hasOwnProperty?.("addEventListener") &&
            ((0, k.fill)(r, "addEventListener", function (t) {
              return function (r, n, a) {
                if ("click" === r || "keypress" == r)
                  try {
                    let n = (this.__sentry_instrumentation_handlers__ =
                        this.__sentry_instrumentation_handlers__ || {}),
                      i = (n[r] = n[r] || { refCount: 0 });
                    if (!i.handler) {
                      let n = tJ(e);
                      ((i.handler = n), t.call(this, r, n, a));
                    }
                    i.refCount++;
                  } catch {}
                return t.call(this, r, n, a);
              };
            }),
            (0, k.fill)(r, "removeEventListener", function (e) {
              return function (t, r, n) {
                if ("click" === t || "keypress" == t)
                  try {
                    let r = this.__sentry_instrumentation_handlers__ || {},
                      a = r[t];
                    a &&
                      (a.refCount--,
                      a.refCount <= 0 &&
                        (e.call(this, t, a.handler, n),
                        (a.handler = void 0),
                        delete r[t]),
                      0 === Object.keys(r).length &&
                        delete this.__sentry_instrumentation_handlers__);
                  } catch {}
                return e.call(this, t, r, n);
              };
            }));
        }));
    }
    function tJ(e, t = !1) {
      return (r) => {
        var o;
        if (!r || r._sentryCaptured) return;
        let s = (function (e) {
          try {
            return e.target;
          } catch {
            return null;
          }
        })(r);
        if (
          ((o = r.type),
          "keypress" === o &&
            (!s?.tagName ||
              ("INPUT" !== s.tagName &&
                "TEXTAREA" !== s.tagName &&
                !s.isContentEditable &&
                1)))
        )
          return;
        ((0, k.addNonEnumerableProperty)(r, "_sentryCaptured", !0),
          s &&
            !s._sentryId &&
            (0, k.addNonEnumerableProperty)(s, "_sentryId", (0, C.uuid4)()));
        let l = "keypress" === r.type ? "input" : r.type;
        (!(function (e) {
          if (e.type !== a) return !1;
          try {
            if (!e.target || e.target._sentryId !== i) return !1;
          } catch {}
          return !0;
        })(r) &&
          (e({ event: r, name: l, global: t }),
          (a = r.type),
          (i = s ? s._sentryId : void 0)),
          clearTimeout(n),
          (n = tY.setTimeout(() => {
            ((i = void 0), (a = void 0));
          }, 1e3)));
      };
    }
    e.s(["addClickKeypressInstrumentationHandler", 0, tz], 150038);
    let tV = "__sentry_xhr_v3__";
    function tK(e) {
      (ty("xhr", e), tv("xhr", tZ));
    }
    function tZ() {
      if (!tY.XMLHttpRequest) return;
      let e = XMLHttpRequest.prototype;
      ((e.open = new Proxy(e.open, {
        apply(e, t, r) {
          let n = Error(),
            a = 1e3 * (0, el.timestampInSeconds)(),
            i = (0, ei.isString)(r[0]) ? r[0].toUpperCase() : void 0,
            o = (function (e) {
              if ((0, ei.isString)(e)) return e;
              try {
                return e.toString();
              } catch {}
            })(r[1]);
          if (!i || !o) return e.apply(t, r);
          ((t[tV] = { method: i, url: o, request_headers: {} }),
            "POST" === i &&
              o.match(/sentry_key/) &&
              (t.__sentry_own_request__ = !0));
          let s = () => {
            let e = t[tV];
            if (e && 4 === t.readyState) {
              try {
                e.status_code = t.status;
              } catch {}
              tT("xhr", {
                endTimestamp: 1e3 * (0, el.timestampInSeconds)(),
                startTimestamp: a,
                xhr: t,
                virtualError: n,
              });
            }
          };
          return (
            "onreadystatechange" in t &&
            "function" == typeof t.onreadystatechange
              ? (t.onreadystatechange = new Proxy(t.onreadystatechange, {
                  apply: (e, t, r) => (s(), e.apply(t, r)),
                }))
              : t.addEventListener("readystatechange", s),
            (t.setRequestHeader = new Proxy(t.setRequestHeader, {
              apply(e, t, r) {
                let [n, a] = r,
                  i = t[tV];
                return (
                  i &&
                    (0, ei.isString)(n) &&
                    (0, ei.isString)(a) &&
                    (i.request_headers[n.toLowerCase()] = a),
                  e.apply(t, r)
                );
              },
            })),
            e.apply(t, r)
          );
        },
      })),
        (e.send = new Proxy(e.send, {
          apply(e, t, r) {
            let n = t[tV];
            return (
              n &&
                (void 0 !== r[0] && (n.body = r[0]),
                tT("xhr", {
                  startTimestamp: 1e3 * (0, el.timestampInSeconds)(),
                  xhr: t,
                })),
              e.apply(t, r)
            );
          },
        })));
    }
    function tQ(e) {
      let t = "history";
      (ty(t, e), tv(t, t0));
    }
    function t0() {
      function e(e) {
        return function (...t) {
          let r = t.length > 2 ? t[2] : void 0;
          if (r) {
            let n = o,
              a = (function (e) {
                try {
                  return new URL(e, tY.location.origin).toString();
                } catch {
                  return e;
                }
              })(String(r));
            if (((o = a), n === a)) return e.apply(this, t);
            tT("history", { from: n, to: a });
          }
          return e.apply(this, t);
        };
      }
      (tY.addEventListener("popstate", () => {
        let e = tY.location.href,
          t = o;
        ((o = e), t === e || tT("history", { from: t, to: e }));
      }),
        tP() &&
          ((0, k.fill)(tY.history, "pushState", e),
          (0, k.fill)(tY.history, "replaceState", e)));
    }
    function t1(e, t = {}) {
      if (!e) return "<unknown>";
      try {
        let r,
          n = e,
          a = [],
          i = 0,
          o = 0,
          s = Array.isArray(t) ? t : t.keyAttrs,
          l = (!Array.isArray(t) && t.maxStringLength) || 80;
        for (
          ;
          n &&
          i++ < 5 &&
          ((r = (function (e, t) {
            let r = [];
            if (!e?.tagName) return "";
            if (
              "u" > typeof HTMLElement &&
              e instanceof HTMLElement &&
              e.dataset
            ) {
              if (e.dataset.sentryComponent) return e.dataset.sentryComponent;
              if (e.dataset.sentryElement) return e.dataset.sentryElement;
            }
            r.push(e.tagName.toLowerCase());
            let n = t?.length
              ? t
                  .filter((t) => e.getAttribute(t))
                  .map((t) => [t, e.getAttribute(t)])
              : null;
            if (n?.length)
              n.forEach((e) => {
                r.push(`[${e[0]}="${e[1]}"]`);
              });
            else {
              e.id && r.push(`#${e.id}`);
              let t = e.className;
              if (t && (0, ei.isString)(t))
                for (let e of t.split(/\s+/)) r.push(`.${e}`);
            }
            for (let t of ["aria-label", "type", "name", "title", "alt"]) {
              let n = e.getAttribute(t);
              n && r.push(`[${t}="${n}"]`);
            }
            return r.join("");
          })(n, s)),
          "html" !== r && (!(i > 1) || !(o + 3 * a.length + r.length >= l)));
        )
          (a.push(r), (o += r.length), (n = n.parentNode));
        return a.reverse().join(" > ");
      } catch {
        return "<unknown>";
      }
    }
    (e.s(
      ["SENTRY_XHR_DATA_KEY", 0, tV, "addXhrInstrumentationHandler", 0, tK],
      846933,
    ),
      e.s(["addHistoryInstrumentationHandler", 0, tQ], 291590),
      e.s(["htmlTreeAsString", 0, t1], 341384));
    let t5 = "u" < typeof __SENTRY_DEBUG__ || __SENTRY_DEBUG__;
    e.s(["DEBUG_BUILD", 0, t5], 249859);
    let t2 = w((e = {}) => {
      let t = {
        console: !0,
        dom: !0,
        fetch: !0,
        history: !0,
        sentry: !0,
        xhr: !0,
        ...e,
      };
      return {
        name: "Breadcrumbs",
        setup(e) {
          var r, n, a, i, o, s, l;
          (t.console &&
            tb(
              ((r = e),
              function (e) {
                if ((0, S.getClient)() !== r) return;
                let t = {
                  category: "console",
                  data: { arguments: e.args, logger: "console" },
                  level: tB(e.level),
                  message: (0, x.safeJoin)(e.args, " "),
                };
                if ("assert" === e.level)
                  if (!1 !== e.args[0]) return;
                  else
                    ((t.message = `Assertion failed: ${(0, x.safeJoin)(e.args.slice(1), " ") || "console.assert"}`),
                      (t.data.arguments = e.args.slice(1)));
                tD(t, { input: e.args, level: e.level });
              }),
            ),
            t.dom &&
              tz(
                ((n = e),
                (a = t.dom),
                function (e) {
                  let t, r;
                  if ((0, S.getClient)() !== n) return;
                  let i = "object" == typeof a ? a.serializeAttribute : void 0,
                    o =
                      "object" == typeof a &&
                      "number" == typeof a.maxStringLength
                        ? a.maxStringLength
                        : void 0;
                  (o &&
                    o > 1024 &&
                    (t5 &&
                      _.debug.warn(
                        `\`dom.maxStringLength\` cannot exceed 1024, but a value of ${o} was configured. Sentry will use 1024 instead.`,
                      ),
                    (o = 1024)),
                    "string" == typeof i && (i = [i]));
                  try {
                    var s;
                    let n = e.event,
                      a = (s = n) && s.target ? n.target : n;
                    ((t = t1(a, { keyAttrs: i, maxStringLength: o })),
                      (r = tc(a)));
                  } catch {
                    t = "<unknown>";
                  }
                  if (0 === t.length) return;
                  let l = { category: `ui.${e.name}`, message: t };
                  (r && (l.data = { "ui.component_name": r }),
                    tD(l, { event: e.event, name: e.name, global: e.global }));
                }),
              ),
            t.xhr &&
              tK(
                ((i = e),
                function (e) {
                  if ((0, S.getClient)() !== i) return;
                  let { startTimestamp: t, endTimestamp: r } = e,
                    n = e.xhr[tV];
                  if (!t || !r || !n) return;
                  let { method: a, url: o, status_code: s, body: l } = n,
                    u = {
                      xhr: e.xhr,
                      input: l,
                      startTimestamp: t,
                      endTimestamp: r,
                    },
                    c = {
                      category: "xhr",
                      data: { method: a, url: o, status_code: s },
                      type: "http",
                      level: tk(s),
                    };
                  (i.emit("beforeOutgoingRequestBreadcrumb", c, u), tD(c, u));
                }),
              ),
            t.fetch &&
              tw(
                ((o = e),
                function (e) {
                  if ((0, S.getClient)() !== o) return;
                  let { startTimestamp: t, endTimestamp: r } = e;
                  if (
                    r &&
                    (!e.fetchData.url.match(/sentry_key/) ||
                      "POST" !== e.fetchData.method)
                  )
                    if (e.error) {
                      let n = {
                          data: e.error,
                          input: e.args,
                          startTimestamp: t,
                          endTimestamp: r,
                        },
                        a = {
                          category: "fetch",
                          data: e.fetchData,
                          level: "error",
                          type: "http",
                        };
                      (o.emit("beforeOutgoingRequestBreadcrumb", a, n),
                        tD(a, n));
                    } else {
                      let n = e.response,
                        a = { ...e.fetchData, status_code: n?.status },
                        i = {
                          input: e.args,
                          response: n,
                          startTimestamp: t,
                          endTimestamp: r,
                        },
                        s = {
                          category: "fetch",
                          data: a,
                          type: "http",
                          level: tk(a.status_code),
                        };
                      (o.emit("beforeOutgoingRequestBreadcrumb", s, i),
                        tD(s, i));
                    }
                }),
              ),
            t.history &&
              tQ(
                ((s = e),
                function (e) {
                  if ((0, S.getClient)() !== s) return;
                  let t = e.from,
                    r = e.to,
                    n = tH(tp.location.href),
                    a = t ? tH(t) : void 0,
                    i = tH(r);
                  (a?.path || (a = n),
                    n.protocol === i.protocol &&
                      n.host === i.host &&
                      (r = i.relative),
                    n.protocol === a.protocol &&
                      n.host === a.host &&
                      (t = a.relative),
                    tD({ category: "navigation", data: { from: t, to: r } }));
                }),
              ),
            t.sentry &&
              e.on(
                "beforeSendEvent",
                ((l = e),
                function (e) {
                  (0, S.getClient)() === l &&
                    tD(
                      {
                        category: `sentry.${"transaction" === e.type ? "transaction" : "event"}`,
                        event_id: e.event_id,
                        level: e.level,
                        message: (0, C.getEventDescription)(e),
                      },
                      { event: e },
                    );
                }),
              ));
        },
      };
    });
    e.s(["breadcrumbsIntegration", 0, t2], 748651);
    let t3 =
        "EventTarget,Window,Node,ApplicationCache,AudioTrackList,BroadcastChannel,ChannelMergerNode,CryptoOperation,EventSource,FileReader,HTMLUnknownElement,IDBDatabase,IDBRequest,IDBTransaction,KeyOperation,MediaController,MessagePort,ModalWindow,Notification,SVGElementInstance,Screen,SharedWorker,TextTrack,TextTrackCue,TextTrackList,WebSocket,WebSocketWorker,Worker,XMLHttpRequest,XMLHttpRequestEventTarget,XMLHttpRequestUpload".split(
          ",",
        ),
      t4 = w((e = {}) => {
        let t = {
          XMLHttpRequest: !0,
          eventTarget: !0,
          requestAnimationFrame: !0,
          setInterval: !0,
          setTimeout: !0,
          unregisterOriginalCallbacks: !1,
          ...e,
        };
        return {
          name: "BrowserApiErrors",
          setupOnce() {
            (t.setTimeout && (0, k.fill)(tp, "setTimeout", t8),
              t.setInterval && (0, k.fill)(tp, "setInterval", t8),
              t.requestAnimationFrame &&
                (0, k.fill)(tp, "requestAnimationFrame", t7),
              t.XMLHttpRequest &&
                "XMLHttpRequest" in tp &&
                (0, k.fill)(XMLHttpRequest.prototype, "send", t6));
            let e = t.eventTarget;
            e &&
              (Array.isArray(e) ? e : t3).forEach((e) => {
                var r, n;
                let a;
                return (
                  (r = e),
                  (n = t),
                  (a = tp[r]?.prototype),
                  void (
                    a?.hasOwnProperty?.("addEventListener") &&
                    ((0, k.fill)(a, "addEventListener", function (e) {
                      return function (t, a, i) {
                        var o, s, l, u;
                        try {
                          ((o = a),
                            "function" == typeof o.handleEvent &&
                              (a.handleEvent = th(a.handleEvent, {
                                mechanism: {
                                  data: {
                                    handler: (0, G.getFunctionName)(a),
                                    target: r,
                                  },
                                  handled: !1,
                                  type: "auto.browser.browserapierrors.handleEvent",
                                },
                              })));
                        } catch {}
                        return (
                          n.unregisterOriginalCallbacks &&
                            ((s = this),
                            (l = t),
                            (u = a),
                            s &&
                              "object" == typeof s &&
                              "removeEventListener" in s &&
                              "function" == typeof s.removeEventListener &&
                              s.removeEventListener(l, u)),
                          e.apply(this, [
                            t,
                            th(a, {
                              mechanism: {
                                data: {
                                  handler: (0, G.getFunctionName)(a),
                                  target: r,
                                },
                                handled: !1,
                                type: "auto.browser.browserapierrors.addEventListener",
                              },
                            }),
                            i,
                          ])
                        );
                      };
                    }),
                    (0, k.fill)(a, "removeEventListener", function (e) {
                      return function (t, r, n) {
                        try {
                          let a = r.__sentry_wrapped__;
                          a && e.call(this, t, a, n);
                        } catch {}
                        return e.call(this, t, r, n);
                      };
                    }))
                  )
                );
              });
          },
        };
      });
    function t8(e) {
      return function (...t) {
        let r = t[0];
        return (
          (t[0] = th(r, {
            mechanism: {
              handled: !1,
              type: `auto.browser.browserapierrors.${(0, G.getFunctionName)(e)}`,
            },
          })),
          e.apply(this, t)
        );
      };
    }
    function t7(e) {
      return function (t) {
        return e.apply(this, [
          th(t, {
            mechanism: {
              data: { handler: (0, G.getFunctionName)(e) },
              handled: !1,
              type: "auto.browser.browserapierrors.requestAnimationFrame",
            },
          }),
        ]);
      };
    }
    function t6(e) {
      return function (...t) {
        let r = this;
        return (
          ["onload", "onerror", "onprogress", "onreadystatechange"].forEach(
            (e) => {
              e in r &&
                "function" == typeof r[e] &&
                (0, k.fill)(r, e, function (t) {
                  let r = {
                      mechanism: {
                        data: { handler: (0, G.getFunctionName)(t) },
                        handled: !1,
                        type: `auto.browser.browserapierrors.xhr.${e}`,
                      },
                    },
                    n = (0, k.getOriginalFunction)(t);
                  return (
                    n && (r.mechanism.data.handler = (0, G.getFunctionName)(n)),
                    th(t, r)
                  );
                });
            },
          ),
          e.apply(this, t)
        );
      };
    }
    e.s(["browserApiErrorsIntegration", 0, t4], 6699);
    let t9 = w((e = {}) => {
      let t = e.lifecycle ?? "route";
      return {
        name: "BrowserSession",
        setupOnce() {
          if (void 0 === tp.document) {
            t5 &&
              _.debug.warn(
                "Using the `browserSessionIntegration` in non-browser environments is not supported.",
              );
            return;
          }
          ((0, T.startSession)({ ignoreDuration: !0 }),
            (0, T.captureSession)());
          let e = (0, S.getIsolationScope)(),
            r = e.getUser();
          (e.addScopeListener((e) => {
            let t = e.getUser();
            (r?.id !== t?.id || r?.ip_address !== t?.ip_address) &&
              ((0, T.captureSession)(), (r = t));
          }),
            "route" === t &&
              tQ(({ from: e, to: t }) => {
                e !== t &&
                  ((0, T.startSession)({ ignoreDuration: !0 }),
                  (0, T.captureSession)());
              }));
        },
      };
    });
    e.s(["browserSessionIntegration", 0, t9], 445575);
    var re = e.i(242222);
    function rt(e, t) {
      let r = e.attributes ?? (e.attributes = {});
      Object.entries(t).forEach(([e, t]) => {
        null == t || e in r || (r[e] = t);
      });
    }
    e.s(
      [
        "captureSpan",
        0,
        function (e, t) {
          var r, n;
          let a,
            i,
            o = (0, H.spanToStreamedSpanJSON)(e),
            s = (0, H.INTERNAL_getSegmentSpan)(e),
            l = (0, H.spanToStreamedSpanJSON)(s),
            { isolationScope: u, scope: c } = (0, re.getCapturedScopesOnSpan)(
              e,
            ),
            p = (0, eo.getCombinedScopeData)(u, c);
          ((function (e, t, r, n) {
            let a = r.getSdkMetadata(),
              { release: i, environment: o } = r.getOptions();
            rt(e, {
              [F.SEMANTIC_ATTRIBUTE_SENTRY_RELEASE]: i,
              [F.SEMANTIC_ATTRIBUTE_SENTRY_ENVIRONMENT]: o,
              [F.SEMANTIC_ATTRIBUTE_SENTRY_SEGMENT_NAME]: t.name,
              [F.SEMANTIC_ATTRIBUTE_SENTRY_SEGMENT_ID]: t.span_id,
              [F.SEMANTIC_ATTRIBUTE_SENTRY_SDK_NAME]: a?.sdk?.name,
              [F.SEMANTIC_ATTRIBUTE_SENTRY_SDK_VERSION]: a?.sdk?.version,
              [F.SEMANTIC_ATTRIBUTE_USER_ID]: n.user?.id,
              [F.SEMANTIC_ATTRIBUTE_USER_EMAIL]: n.user?.email,
              [F.SEMANTIC_ATTRIBUTE_USER_IP_ADDRESS]: n.user?.ip_address,
              [F.SEMANTIC_ATTRIBUTE_USER_USERNAME]: n.user?.username,
              ...n.attributes,
            });
          })(o, l, t, p),
            (function (e, t) {
              let r = e.attributes;
              if (!r) return;
              let n = r["http.request.method"] || r["http.method"];
              if (n)
                return (function (e, t, r, n) {
                  let a = ["http"];
                  (2 === r ? a.push("client") : 1 === r && a.push("server"),
                    t["sentry.http.prefetch"] && a.push("prefetch"),
                    rt(e, { [F.SEMANTIC_ATTRIBUTE_SENTRY_OP]: a.join(".") }));
                  let i = t[F.SEMANTIC_ATTRIBUTE_SENTRY_CUSTOM_SPAN_NAME];
                  if ("string" == typeof i) {
                    e.name = i;
                    return;
                  }
                  if ("custom" === t[F.SEMANTIC_ATTRIBUTE_SENTRY_SOURCE])
                    return;
                  let o = t["http.route"];
                  if ("string" == typeof o)
                    ((e.name = `${n} ${o}`),
                      rt(e, { [F.SEMANTIC_ATTRIBUTE_SENTRY_SOURCE]: "route" }));
                  else {
                    if (2 === r || 1 === r) {
                      var s, l;
                      let a,
                        i,
                        o,
                        u,
                        c =
                          ((s = t),
                          (l = r),
                          (a = s["http.url"] || s["url.full"]),
                          (i = s["http.target"]),
                          (u = (o = "string" == typeof a ? tH(a) : void 0)
                            ? tG(o)
                            : void 0),
                          1 === l && "string" == typeof i
                            ? tW(i)
                            : u || ("string" == typeof i ? tW(i) : void 0));
                      c && (e.name = `${n} ${c}`);
                    }
                    rt(e, { [F.SEMANTIC_ATTRIBUTE_SENTRY_SOURCE]: "url" });
                  }
                })(e, r, t, n);
              let a = r["db.system.name"] || r["db.system"],
                i =
                  "string" == typeof r[F.SEMANTIC_ATTRIBUTE_SENTRY_OP] &&
                  `${r[F.SEMANTIC_ATTRIBUTE_SENTRY_OP]}`.startsWith("cache.");
              if (a && !i) {
                var o = e,
                  s = r;
                rt(o, { [F.SEMANTIC_ATTRIBUTE_SENTRY_OP]: "db" });
                let t = s[F.SEMANTIC_ATTRIBUTE_SENTRY_CUSTOM_SPAN_NAME];
                if ("string" == typeof t) {
                  o.name = t;
                  return;
                }
                if ("custom" === s[F.SEMANTIC_ATTRIBUTE_SENTRY_SOURCE]) return;
                let n = s["db.statement"];
                n &&
                  ((o.name = `${n}`),
                  rt(o, { [F.SEMANTIC_ATTRIBUTE_SENTRY_SOURCE]: "task" }));
                return;
              }
              if (r["rpc.service"])
                return rt(e, { [F.SEMANTIC_ATTRIBUTE_SENTRY_OP]: "rpc" });
              if (r["messaging.system"])
                return rt(e, { [F.SEMANTIC_ATTRIBUTE_SENTRY_OP]: "message" });
              let l = r["faas.trigger"];
              l && rt(e, { [F.SEMANTIC_ATTRIBUTE_SENTRY_OP]: `${l}` });
            })(o, e.kind),
            o.is_segment &&
              (rt(
                o,
                (function (e) {
                  let t = {},
                    {
                      response: r,
                      profile: n,
                      cloud_resource: a,
                      culture: i,
                      state: o,
                    } = e;
                  if (
                    (r &&
                      (null != r.status_code &&
                        (t["http.response.status_code"] = r.status_code),
                      null != r.body_size &&
                        (t["http.response.body.size"] = r.body_size)),
                    n &&
                      (n.profile_id && (t["sentry.profile_id"] = n.profile_id),
                      n.profiler_id &&
                        (t["sentry.profiler_id"] = n.profiler_id)),
                    a)
                  )
                    for (let [e, r] of Object.entries(a))
                      null != r && (t[e] = r);
                  (i &&
                    (i.locale && (t["culture.locale"] = i.locale),
                    i.timezone && (t["culture.timezone"] = i.timezone)),
                    o?.state &&
                      "string" == typeof o.state.type &&
                      (t["state.type"] = o.state.type));
                  let s = e.angular;
                  if (s) {
                    let e = s.version;
                    ("string" == typeof e || "number" == typeof e) &&
                      (t["angular.version"] = e);
                  }
                  let l = e.react;
                  if (l) {
                    let e = l.version;
                    ("string" == typeof e || "number" == typeof e) &&
                      (t["react.version"] = e);
                  }
                  return t;
                })(p.contexts),
              ),
              (r = o),
              (a = t.getIntegrationNames()).length &&
                rt(r, { [F.SEMANTIC_ATTRIBUTE_SENTRY_SDK_INTEGRATIONS]: a }),
              t.emit("processSegmentSpan", o)),
            t.emit("processSpan", o));
          let { beforeSendSpan: d } = t.getOptions(),
            f =
              d && (0, eP.isStreamedBeforeSendSpanCallback)(d)
                ? (i = d((n = o))) || ((0, H.showSpanDropWarning)(), n)
                : o,
            h = f.attributes?.[F.SEMANTIC_ATTRIBUTE_SENTRY_SOURCE];
          return (
            h && rt(f, { "sentry.span.source": h }),
            { ...(0, H.streamedSpanJsonToSerializedSpan)(f), _segmentSpan: s }
          );
        },
        "safeSetSpanJSONAttributes",
        0,
        rt,
      ],
      1812,
    );
    let rr = w(() => ({
      name: "CultureContext",
      preprocessEvent(e) {
        let t = rn();
        t &&
          (e.contexts = {
            ...e.contexts,
            culture: { ...t, ...e.contexts?.culture },
          });
      },
      processSegmentSpan(e) {
        let t = rn();
        t &&
          rt(e, {
            "culture.locale": t.locale,
            "culture.timezone": t.timezone,
            "culture.calendar": t.calendar,
          });
      },
    }));
    function rn() {
      try {
        let e = tp.Intl;
        if (!e) return;
        let t = e.DateTimeFormat().resolvedOptions();
        return { locale: t.locale, timezone: t.timeZone, calendar: t.calendar };
      } catch {
        return;
      }
    }
    e.s(["cultureContextIntegration", 0, rr], 24695);
    let ra = null;
    function ri(e) {
      let t = "error";
      (ty(t, e), tv(t, ro));
    }
    function ro() {
      ((ra = E.GLOBAL_OBJ.onerror),
        (E.GLOBAL_OBJ.onerror = function (e, t, r, n, a) {
          return (
            tT("error", { column: n, error: a, line: r, msg: e, url: t }),
            !!ra && ra.apply(this, arguments)
          );
        }),
        (E.GLOBAL_OBJ.onerror.__SENTRY_INSTRUMENTED__ = !0));
    }
    let rs = null;
    function rl(e) {
      let t = "unhandledrejection";
      (ty(t, e), tv(t, ru));
    }
    function ru() {
      ((rs = E.GLOBAL_OBJ.onunhandledrejection),
        (E.GLOBAL_OBJ.onunhandledrejection = function (e) {
          return (
            tT("unhandledrejection", e),
            !rs || rs.apply(this, arguments)
          );
        }),
        (E.GLOBAL_OBJ.onunhandledrejection.__SENTRY_INSTRUMENTED__ = !0));
    }
    let rc = w((e = {}) => {
      let t = { onerror: !0, onunhandledrejection: !0, ...e };
      return {
        name: "GlobalHandlers",
        setupOnce() {
          Error.stackTraceLimit = 50;
        },
        setup(e) {
          var r, n;
          (t.onerror &&
            ((r = e),
            ri((e) => {
              var t, n, a, i;
              let o,
                s,
                l,
                u,
                c,
                { stackParser: p, attachStacktrace: d } = rh();
              if ((0, S.getClient)() !== r || tf()) return;
              let { msg: f, url: h, line: m, column: g, error: _ } = e,
                E =
                  ((t = to(p, _ || f, void 0, d, !1)),
                  (n = h),
                  (a = m),
                  (i = g),
                  0 ===
                    (c = (u = (l = (s = (o = t.exception =
                      t.exception || {}).values =
                      o.values || [])[0] =
                      s[0] || {}).stacktrace =
                      l.stacktrace || {}).frames =
                      u.frames || []).length &&
                    c.push({
                      colno: i,
                      lineno: a,
                      filename:
                        (function (e) {
                          if ((0, ei.isString)(e) && 0 !== e.length)
                            return e.startsWith("data:") ? `<${tq(e, !1)}>` : e;
                        })(n) ?? tu(),
                      function: G.UNKNOWN_FUNCTION,
                      in_app: !0,
                    }),
                  t);
              ((E.level = "error"),
                (0, T.captureEvent)(E, {
                  originalException: _,
                  mechanism: {
                    handled: !1,
                    type: "auto.browser.global_handlers.onerror",
                  },
                }));
            }),
            rf("onerror")),
            t.onunhandledrejection &&
              ((n = e),
              rl((e) => {
                let { stackParser: t, attachStacktrace: r } = rh();
                if ((0, S.getClient)() !== n || tf()) return;
                let a = rp(e),
                  i = (0, ei.isPrimitive)(a) ? rd(a) : to(t, a, void 0, r, !0);
                ((i.level = "error"),
                  (0, T.captureEvent)(i, {
                    originalException: a,
                    mechanism: {
                      handled: !1,
                      type: "auto.browser.global_handlers.onunhandledrejection",
                    },
                  }));
              }),
              rf("onunhandledrejection")));
        },
      };
    });
    function rp(e) {
      if ((0, ei.isPrimitive)(e)) return e;
      try {
        if ("reason" in e) return e.reason;
        if ("detail" in e && "reason" in e.detail) return e.detail.reason;
      } catch {}
      return e;
    }
    function rd(e) {
      return {
        exception: {
          values: [
            {
              type: "UnhandledRejection",
              value: `Non-Error promise rejection captured with value: ${String(e)}`,
            },
          ],
        },
      };
    }
    function rf(e) {
      t5 && _.debug.log(`Global Handler attached: ${e}`);
    }
    function rh() {
      let e = (0, S.getClient)();
      return e?.getOptions() || { stackParser: () => [], attachStacktrace: !1 };
    }
    e.s(
      [
        "_eventFromRejectionWithPrimitive",
        0,
        rd,
        "_getUnhandledRejectionError",
        0,
        rp,
        "globalHandlersIntegration",
        0,
        rc,
      ],
      678593,
    );
    let rm = w(() => ({
      name: "HttpContext",
      preprocessEvent(e) {
        if (!tp.navigator && !tp.location && !tp.document) return;
        let t = tm(),
          r = { ...t.headers, ...e.request?.headers };
        e.request = { ...t, ...e.request, headers: r };
      },
      processSegmentSpan(e) {
        if (!tp.navigator && !tp.location && !tp.document) return;
        let t = tm();
        rt(e, {
          "url.full": t.url || void 0,
          "http.request.header.user_agent": t.headers["User-Agent"],
          "http.request.header.referer": t.headers.Referer,
        });
      },
    }));
    function rg(e) {
      return Array.isArray(e.errors);
    }
    function r_(e, t, r) {
      e.mechanism = {
        handled: !0,
        type: "auto.core.linked_errors",
        ...(rg(r) && { is_exception_group: !0 }),
        ...e.mechanism,
        exception_id: t,
      };
    }
    function rE(e, t, r, n) {
      e.mechanism = {
        handled: !0,
        ...e.mechanism,
        type: "chained",
        source: t,
        exception_id: r,
        parent_id: n,
      };
    }
    e.s(["httpContextIntegration", 0, rm], 474417);
    let ry = w((e = {}) => {
      let t = e.limit || 5,
        r = e.key || "cause";
      return {
        name: "LinkedErrors",
        preprocessEvent(e, n, a) {
          !(function (e, t, r, n, a, i) {
            if (
              !a.exception?.values ||
              !i ||
              !(0, ei.isInstanceOf)(i.originalException, Error)
            )
              return;
            let o =
              a.exception.values.length > 0
                ? a.exception.values[a.exception.values.length - 1]
                : void 0;
            o &&
              (a.exception.values = (function e(t, r, n, a, i, o, s, l) {
                if (o.length >= n + 1) return o;
                let u = [...o];
                if ((0, ei.isInstanceOf)(a[i], Error)) {
                  r_(s, l, a);
                  let o = t(r, a[i]),
                    c = u.length;
                  (rE(o, i, c, l), (u = e(t, r, n, a[i], i, [o, ...u], o, c)));
                }
                return (
                  rg(a) &&
                    a.errors.forEach((o, c) => {
                      if ((0, ei.isInstanceOf)(o, Error)) {
                        r_(s, l, a);
                        let p = t(r, o),
                          d = u.length;
                        (rE(p, `errors[${c}]`, d, l),
                          (u = e(t, r, n, o, i, [p, ...u], p, d)));
                      }
                    }),
                  u
                );
              })(e, t, n, i.originalException, r, a.exception.values, o, 0));
          })(e9, a.getOptions().stackParser, r, t, e, n);
        },
      };
    });
    function rv(e, t, r, n) {
      let a = {
        filename: e,
        function: "<anonymous>" === t ? G.UNKNOWN_FUNCTION : t,
        in_app: !0,
      };
      return (void 0 !== r && (a.lineno = r), void 0 !== n && (a.colno = n), a);
    }
    e.s(["linkedErrorsIntegration", 0, ry], 420183);
    let rT = /^\s*at (\S+?)(?::(\d+))(?::(\d+))\s*$/i,
      rS =
        /^\s*at (?:(.+?\)(?: \[.+\])?|.*?) ?\((?:address at )?)?(?:async )?((?:<anonymous>|[-a-z]+:|.*bundle|\/)?.*?)(?::(\d+))?(?::(\d+))?\)?\s*$/i,
      rb = /\((\S*)(?::(\d+))(?::(\d+))\)/,
      rR = /at (.+?) ?\(data:(.+?),/,
      rI = [
        30,
        (e) => {
          let t = e.match(rR);
          if (t) return { filename: `<data:${t[2]}>`, function: t[1] };
          let r = rT.exec(e);
          if (r) {
            let [, e, t, n] = r;
            return rv(e, G.UNKNOWN_FUNCTION, +t, +n);
          }
          let n = rS.exec(e);
          if (n) {
            if (n[2]?.indexOf("eval") === 0) {
              let e = rb.exec(n[2]);
              e && ((n[2] = e[1]), (n[3] = e[2]), (n[4] = e[3]));
            }
            let [e, t] = rD(n[1] || G.UNKNOWN_FUNCTION, n[2]);
            return rv(t, e, n[3] ? +n[3] : void 0, n[4] ? +n[4] : void 0);
          }
        },
      ],
      rP =
        /^\s*(.*?)(?:\((.*?)\))?(?:^|@)?((?:[-a-z]+)?:\/.*?|\[native code\]|[^@]*(?:bundle|\d+\.js)|\/[\w\-. /=]+)(?::(\d+))?(?::(\d+))?\s*$/i,
      rN = /(\S+) line (\d+)(?: > eval line \d+)* > eval/i,
      rO = [
        50,
        (e) => {
          let t = rP.exec(e);
          if (t) {
            if (t[3] && t[3].indexOf(" > eval") > -1) {
              let e = rN.exec(t[3]);
              e &&
                ((t[1] = t[1] || "eval"),
                (t[3] = e[1]),
                (t[4] = e[2]),
                (t[5] = ""));
            }
            let e = t[3],
              r = t[1] || G.UNKNOWN_FUNCTION;
            return (
              ([r, e] = rD(r, e)),
              rv(e, r, t[4] ? +t[4] : void 0, t[5] ? +t[5] : void 0)
            );
          }
        },
      ],
      rw =
        /^\s*at (?:((?:\[object object\])?.+) )?\(?((?:[-a-z]+):.*?):(\d+)(?::(\d+))?\)?\s*$/i,
      rA = [
        40,
        (e) => {
          let t = rw.exec(e);
          return t
            ? rv(t[2], t[1] || G.UNKNOWN_FUNCTION, +t[3], t[4] ? +t[4] : void 0)
            : void 0;
        },
      ],
      rC = / line (\d+).*script (?:in )?(\S+)(?:: in function (\S+))?$/i,
      rx = [
        10,
        (e) => {
          let t = rC.exec(e);
          return t ? rv(t[2], t[3] || G.UNKNOWN_FUNCTION, +t[1]) : void 0;
        },
      ],
      rL =
        / line (\d+), column (\d+)\s*(?:in (?:<anonymous function: ([^>]+)>|([^)]+))\(.*\))? in (.*):\s*$/i,
      rM = [
        20,
        (e) => {
          let t = rL.exec(e);
          return t
            ? rv(t[5], t[3] || t[4] || G.UNKNOWN_FUNCTION, +t[1], +t[2])
            : void 0;
        },
      ],
      rU = [rI, rO],
      rB = (0, G.createStackParser)(...rU),
      rD = (e, t) => {
        let r = -1 !== e.indexOf("safari-extension"),
          n = -1 !== e.indexOf("safari-web-extension");
        return r || n
          ? [
              -1 !== e.indexOf("@") ? e.split("@")[0] : G.UNKNOWN_FUNCTION,
              r ? `safari-extension:${t}` : `safari-web-extension:${t}`,
            ]
          : [e, t];
      };
    e.s(
      [
        "chromeStackLineParser",
        0,
        rI,
        "defaultStackLineParsers",
        0,
        rU,
        "defaultStackParser",
        0,
        rB,
        "geckoStackLineParser",
        0,
        rO,
        "opera10StackLineParser",
        0,
        rx,
        "opera11StackLineParser",
        0,
        rM,
        "winjsStackLineParser",
        0,
        rA,
      ],
      433330,
    );
    let rk = "u" < typeof __SENTRY_DEBUG__ || __SENTRY_DEBUG__,
      r$ = {};
    function rj(e) {
      let t = r$[e];
      if (t) return t;
      let r = tY[e];
      if (tN(r)) return (r$[e] = r.bind(tY));
      let n = tY.document;
      if (n && "function" == typeof n.createElement)
        try {
          let t = n.createElement("iframe");
          ((t.hidden = !0), n.head.appendChild(t));
          let a = t.contentWindow;
          (a?.[e] && (r = a[e]), n.head.removeChild(t));
        } catch (t) {
          rk &&
            _.debug.warn(
              `Could not create sandbox iframe for ${e} check, bailing to window.${e}: `,
              t,
            );
        }
      return r ? (r$[e] = r.bind(tY)) : r;
    }
    function rF(e) {
      r$[e] = void 0;
    }
    function rH(e, t = rj("fetch")) {
      let r = 0,
        n = 0;
      async function a(a) {
        let i = a.body.length;
        ((r += i), n++);
        let o = {
          body: a.body,
          method: "POST",
          referrerPolicy: "strict-origin",
          headers: e.headers,
          keepalive: r <= 6e4 && n < 15,
          ...e.fetchOptions,
        };
        try {
          let r = await t(e.url, o);
          return {
            statusCode: r.status,
            headers: {
              "x-sentry-rate-limits": r.headers.get("X-Sentry-Rate-Limits"),
              "retry-after": r.headers.get("Retry-After"),
            },
          };
        } catch (e) {
          throw (rF("fetch"), e);
        } finally {
          ((r -= i), n--);
        }
      }
      return eB(e, a, eC(e.bufferSize || 40));
    }
    (e.s(
      [
        "clearCachedImplementation",
        0,
        rF,
        "getNativeImplementation",
        0,
        rj,
        "setTimeout",
        0,
        function (...e) {
          return rj("setTimeout")(...e);
        },
      ],
      511640,
    ),
      e.s(["makeFetchTransport", 0, rH], 988531));
    let rW = /^HTML(\w*)Element$/;
    function rG(e) {
      if ("u" > typeof window && e === window) return "[Window]";
      if ("u" > typeof document && e === document) return "[Document]";
      if (
        (function (e) {
          if ("u" < typeof Element) return !1;
          try {
            return e instanceof Element;
          } catch {
            return !1;
          }
        })(e)
      ) {
        let t,
          r =
            ((t = Object.getPrototypeOf(e)),
            t?.constructor ? t.constructor.name : "null prototype");
        if (rW.test(r)) return `[HTMLElement: ${t1(e)}]`;
      }
    }
    function rq(e) {
      return [U(), j(), W(), t4(), t2(), rc(), ry(), q(), rm(), rr(), t9()];
    }
    function rY(e = {}) {
      let t =
          !e.skipBrowserExtensionCheck &&
          !!(function () {
            if (void 0 === tp.window || tp.nw) return !1;
            let e = tp.chrome || tp.browser;
            if (!e?.runtime?.id) return !1;
            let t = tu();
            return !(
              tp === tp.top &&
              /^(?:chrome-extension|moz-extension|ms-browser-extension|safari-web-extension):\/\//.test(
                t,
              )
            );
          })() &&
          (t5 &&
            (0, _.consoleSandbox)(() => {
              console.error(
                "[Sentry] You cannot use Sentry.init() in a browser extension, see: https://docs.sentry.io/platforms/javascript/best-practices/browser-extensions/",
              );
            }),
          !0),
        r = null == e.defaultIntegrations ? rq() : e.defaultIntegrations,
        n = {
          ...e,
          enabled: !t && e.enabled,
          stackParser: (0, G.stackParserFromStackParserOptions)(
            e.stackParser || rB,
          ),
          integrations: I({
            integrations: e.integrations,
            defaultIntegrations: r,
          }),
          transport: e.transport || rH,
        };
      return ((0, J.setNormalizeStringifier)(rG), V(tg, n));
    }
    (e.s(["normalizeStringifyValue", 0, rG], 866757),
      e.s(
        [
          "forceLoad",
          0,
          function () {},
          "getDefaultIntegrations",
          0,
          rq,
          "init",
          0,
          rY,
          "onLoad",
          0,
          function (e) {
            e();
          },
        ],
        472785,
      ));
    var rz = e.i(271645);
    function rX(e) {
      let t = { ...e };
      (v(t, "react"), (0, T.setContext)("react", { version: rz.version }));
      let r = rY(t);
      return ((0, J.setNormalizeStringifier)(rJ), r);
    }
    function rJ(e) {
      return (0, ei.isPlainObject)(e) &&
        "nativeEvent" in e &&
        "preventDefault" in e &&
        "stopPropagation" in e
        ? "[SyntheticEvent]"
        : rG(e);
    }
    e.s(["init", 0, rX], 168277);
    let rV = "u" < typeof __SENTRY_DEBUG__ || __SENTRY_DEBUG__;
    function rK(e) {
      return (
        (0, ei.isError)(e) &&
        "string" == typeof e.digest &&
        e.digest.startsWith("NEXT_REDIRECT;")
      );
    }
    (e.s(["DEBUG_BUILD", 0, rV], 664847),
      e.s(
        [
          "isNotFoundNavigationError",
          0,
          function (e) {
            return (
              (0, ei.isError)(e) &&
              ["NEXT_NOT_FOUND", "NEXT_HTTP_ERROR_FALLBACK;404"].includes(
                e.digest,
              )
            );
          },
          "isRedirectNavigationError",
          0,
          rK,
        ],
        673753,
      ));
    var rZ = e.i(10008),
      rQ = e.i(728469),
      r0 = e.i(14177),
      r1 = e.i(776710),
      r5 = e.i(541193);
    let r2 = { idleTimeout: 1e3, finalTimeout: 3e4, childSpanTimeout: 15e3 };
    function r3(e, t = {}) {
      var r;
      let n,
        a,
        i = new Map(),
        o = !1,
        s = "externalFinish",
        l = !t.disableAutoFinish,
        u = [],
        {
          idleTimeout: c = r2.idleTimeout,
          finalTimeout: p = r2.finalTimeout,
          childSpanTimeout: d = r2.childSpanTimeout,
          beforeSpanEnd: f,
          trimIdleSpanEndTimestamp: h = !0,
        } = t,
        m = (0, S.getClient)();
      if (!m || !(0, rZ.hasSpansEnabled)()) {
        let e = new rQ.SentryNonRecordingSpan(),
          t = {
            sample_rate: "0",
            sampled: "false",
            ...(0, ep.getDynamicSamplingContextFromSpan)(e),
          };
        return ((0, ep.freezeDscOnSpan)(e, t), e);
      }
      let g = (0, S.getCurrentScope)(),
        E = (0, H.getActiveSpan)(),
        y =
          ((r = e),
          (n = (0, r5.startInactiveSpan)(r)),
          (0, es._setSpanForScope)((0, S.getCurrentScope)(), n),
          b.DEBUG_BUILD &&
            _.debug.log("[Tracing] Started span is an idle span"),
          n);
      function v() {
        a && (clearTimeout(a), (a = void 0));
      }
      function T(e) {
        (v(),
          (a = setTimeout(() => {
            !o && 0 === i.size && l && ((s = "idleTimeout"), y.end(e));
          }, c)));
      }
      function R(e) {
        a = setTimeout(() => {
          !o && l && ((s = "heartbeatFailed"), y.end(e));
        }, d);
      }
      function I(e) {
        ((o = !0),
          i.clear(),
          u.forEach((e) => e()),
          (0, es._setSpanForScope)(g, E));
        let t = (0, H.spanToJSON)(y),
          { start_timestamp: r } = t;
        if (!r) return;
        t.data[F.SEMANTIC_ATTRIBUTE_SENTRY_IDLE_SPAN_FINISH_REASON] ||
          y.setAttribute(
            F.SEMANTIC_ATTRIBUTE_SENTRY_IDLE_SPAN_FINISH_REASON,
            s,
          );
        let n = t.status;
        ((n && "unknown" !== n) || y.setStatus({ code: r1.SPAN_STATUS_OK }),
          _.debug.log(`[Tracing] Idle span "${t.op}" finished`));
        let a = (0, H.getSpanDescendants)(y).filter((e) => e !== y),
          l = 0;
        (a.forEach((t) => {
          t.isRecording() &&
            (t.setStatus({ code: r1.SPAN_STATUS_ERROR, message: "cancelled" }),
            t.end(e),
            b.DEBUG_BUILD &&
              _.debug.log(
                "[Tracing] Cancelling span since span ended early",
                JSON.stringify(t, void 0, 2),
              ));
          let { timestamp: r = 0, start_timestamp: n = 0 } = (0, H.spanToJSON)(
              t,
            ),
            a = n <= e,
            i = r - n <= (p + c) / 1e3;
          if (b.DEBUG_BUILD) {
            let e = JSON.stringify(t, void 0, 2);
            a
              ? i ||
                _.debug.log(
                  "[Tracing] Discarding span since it finished after idle span final timeout",
                  e,
                )
              : _.debug.log(
                  "[Tracing] Discarding span since it happened after idle span was finished",
                  e,
                );
          }
          (!i || !a) && ((0, H.removeChildSpanFromSpan)(y, t), l++);
        }),
          l > 0 && y.setAttribute("sentry.idle_span_discarded_spans", l));
      }
      return (
        (y.end = new Proxy(y.end, {
          apply(e, t, r) {
            if ((f && f(y), t instanceof rQ.SentryNonRecordingSpan)) return;
            let [n, ...a] = r,
              i = n || (0, el.timestampInSeconds)(),
              o = (0, H.spanTimeInputToSeconds)(i),
              s = (0, H.getSpanDescendants)(y).filter((e) => e !== y),
              l = (0, H.spanToJSON)(y);
            if (!s.length || !h) return (I(o), Reflect.apply(e, t, [o, ...a]));
            let u = m.getOptions().ignoreSpans,
              c = s?.reduce(
                (e, t) => {
                  let r = (0, H.spanToJSON)(t);
                  return !r.timestamp ||
                    (u &&
                      (0, ej.shouldIgnoreSpan)(
                        {
                          description: r.description,
                          op: r.op,
                          attributes: r.data,
                        },
                        u,
                      ))
                    ? e
                    : e
                      ? Math.max(e, r.timestamp)
                      : r.timestamp;
                },
                void 0,
              ),
              d = l.start_timestamp,
              g = Math.min(
                d ? d + p / 1e3 : 1 / 0,
                Math.max(d || -1 / 0, Math.min(o, c || 1 / 0)),
              );
            return (I(g), Reflect.apply(e, t, [g, ...a]));
          },
        })),
        u.push(
          m.on("spanStart", (e) => {
            var t;
            !(
              o ||
              e === y ||
              (0, H.spanToJSON)(e).timestamp ||
              (e instanceof r0.SentrySpan && e.isStandaloneSpan())
            ) &&
              (0, H.getSpanDescendants)(y).includes(e) &&
              ((t = e.spanContext().spanId),
              v(),
              i.set(t, !0),
              R((0, el.timestampInSeconds)() + d / 1e3));
          }),
        ),
        u.push(
          m.on("spanEnd", (e) => {
            if (!o) {
              var t;
              ((t = e.spanContext().spanId),
                i.has(t) && i.delete(t),
                0 === i.size && T((0, el.timestampInSeconds)() + c / 1e3));
            }
          }),
        ),
        u.push(
          m.on("idleSpanEnableAutoFinish", (e) => {
            e === y && ((l = !0), T(), i.size && R());
          }),
        ),
        t.disableAutoFinish || T(),
        setTimeout(() => {
          o ||
            (y.setStatus({
              code: r1.SPAN_STATUS_ERROR,
              message: "deadline_exceeded",
            }),
            (s = "finalTimeout"),
            y.end());
        }, p),
        y
      );
    }
    let r4 = !1;
    function r8() {
      r4 || ((r4 = !0), ri(e), rl(e));
      function e() {
        let e = (0, H.getActiveSpan)(),
          t = e && (0, H.getRootSpan)(e);
        if (t) {
          let e = "internal_error";
          (b.DEBUG_BUILD &&
            _.debug.log(`[Tracing] Root span: ${e} -> Global error occurred`),
            t.setStatus({ code: r1.SPAN_STATUS_ERROR, message: e }));
        }
      }
    }
    e.s(["registerSpanErrorInstrumentation", 0, r8], 284037);
    var r7 = e.i(373382),
      r6 = e.i(132584),
      r9 = e.i(804478);
    let ne = (e, t, r, n) => {
        let a, i;
        return (o) => {
          if (
            t.value >= 0 &&
            (o || n) &&
            ((i = t.value - (a ?? 0)) || void 0 === a)
          ) {
            var s;
            ((a = t.value),
              (t.delta = i),
              (s = t.value),
              (t.rating =
                s > r[1] ? "poor" : s > r[0] ? "needs-improvement" : "good"),
              e(t));
          }
        };
      },
      nt = (e = !0) => {
        let t = tY.performance?.getEntriesByType?.("navigation")[0];
        if (
          !e ||
          (t && t.responseStart > 0 && t.responseStart < performance.now())
        )
          return t;
      },
      nr = () => {
        let e = nt();
        return e?.activationStart ?? 0;
      };
    function nn(e, t, r) {
      tY.document && tY.addEventListener(e, t, r);
    }
    function na(e, t, r) {
      tY.document && tY.removeEventListener(e, t, r);
    }
    let ni = -1,
      no = new Set(),
      ns = (e) => {
        if (
          ("pagehide" === e.type ||
            tY.document?.visibilityState === "hidden") &&
          ni > -1
        ) {
          if ("visibilitychange" === e.type || "pagehide" === e.type)
            for (let e of no) e();
          isFinite(ni) ||
            ((ni = "visibilitychange" === e.type ? e.timeStamp : 0),
            na("prerenderingchange", ns, !0));
        }
      },
      nl = () => {
        if (tY.document && ni < 0) {
          let e = nr();
          ((ni =
            (tY.document.prerendering
              ? void 0
              : globalThis.performance
                  .getEntriesByType("visibility-state")
                  .filter((t) => "hidden" === t.name && t.startTime > e)[0]
                  ?.startTime) ??
            (tY.document?.visibilityState !== "hidden" ||
            tY.document?.prerendering
              ? 1 / 0
              : 0)),
            nn("visibilitychange", ns, !0),
            nn("pagehide", ns, !0),
            nn("prerenderingchange", ns, !0));
        }
        return {
          get firstHiddenTime() {
            return ni;
          },
          onHidden(e) {
            no.add(e);
          },
        };
      },
      nu = (e, t = -1) => {
        let r = nt(),
          n = "navigate";
        return (
          r &&
            (tY.document?.prerendering || nr() > 0
              ? (n = "prerender")
              : tY.document?.wasDiscarded
                ? (n = "restore")
                : r.type && (n = r.type.replace(/_/g, "-"))),
          {
            name: e,
            value: t,
            rating: "good",
            delta: 0,
            entries: [],
            id: `v5-${Date.now()}-${Math.floor(Math.random() * (9e12 - 1)) + 1e12}`,
            navigationType: n,
          }
        );
      },
      nc = new WeakMap();
    function np(e, t) {
      try {
        return (nc.get(e) || nc.set(e, new t()), nc.get(e));
      } catch (e) {
        return new t();
      }
    }
    class nd {
      constructor() {
        ((this._sessionValue = 0), (this._sessionEntries = []));
      }
      _processEntry(e) {
        if (e.hadRecentInput) return;
        let t = this._sessionEntries[0],
          r = this._sessionEntries[this._sessionEntries.length - 1];
        (this._sessionValue &&
        t &&
        r &&
        e.startTime - r.startTime < 1e3 &&
        e.startTime - t.startTime < 5e3
          ? ((this._sessionValue += e.value), this._sessionEntries.push(e))
          : ((this._sessionValue = e.value), (this._sessionEntries = [e])),
          this._onAfterProcessingUnexpectedShift?.(e));
      }
    }
    let nf = (e, t, r = {}) => {
        try {
          if (PerformanceObserver.supportedEntryTypes.includes(e)) {
            let n = new PerformanceObserver((e) => {
              Promise.resolve().then(() => {
                t(e.getEntries());
              });
            });
            return (n.observe({ type: e, buffered: !0, ...r }), n);
          }
        } catch {}
      },
      nh = (e) => {
        let t = !1;
        return () => {
          t || (e(), (t = !0));
        };
      },
      nm = (e) => {
        tY.document?.prerendering
          ? addEventListener("prerenderingchange", () => e(), !0)
          : e();
      },
      ng = [1800, 3e3],
      n_ = [0.1, 0.25],
      nE = 0,
      ny = 1 / 0,
      nv = 0,
      nT = (e) => {
        e.forEach((e) => {
          e.interactionId &&
            ((ny = Math.min(ny, e.interactionId)),
            (nE = (nv = Math.max(nv, e.interactionId))
              ? (nv - ny) / 7 + 1
              : 0));
        });
      },
      nS = () => (s ? nE : performance.interactionCount || 0),
      nb = 0;
    class nR {
      constructor() {
        ((this._longestInteractionList = []),
          (this._longestInteractionMap = new Map()));
      }
      _resetInteractions() {
        ((nb = nS()),
          (this._longestInteractionList.length = 0),
          this._longestInteractionMap.clear());
      }
      _estimateP98LongestInteraction() {
        let e = Math.min(
          this._longestInteractionList.length - 1,
          Math.floor((nS() - nb) / 50),
        );
        return this._longestInteractionList[e];
      }
      _processEntry(e) {
        if (
          (this._onBeforeProcessingEntry?.(e),
          !(e.interactionId || "first-input" === e.entryType))
        )
          return;
        let t = this._longestInteractionList.at(-1),
          r = this._longestInteractionMap.get(e.interactionId);
        if (
          r ||
          this._longestInteractionList.length < 10 ||
          e.duration > t._latency
        ) {
          if (
            (r
              ? e.duration > r._latency
                ? ((r.entries = [e]), (r._latency = e.duration))
                : e.duration === r._latency &&
                  e.startTime === r.entries[0].startTime &&
                  r.entries.push(e)
              : ((r = {
                  id: e.interactionId,
                  entries: [e],
                  _latency: e.duration,
                }),
                this._longestInteractionMap.set(r.id, r),
                this._longestInteractionList.push(r)),
            this._longestInteractionList.sort(
              (e, t) => t._latency - e._latency,
            ),
            this._longestInteractionList.length > 10)
          )
            for (let e of this._longestInteractionList.splice(10))
              this._longestInteractionMap.delete(e.id);
          this._onAfterProcessingINPCandidate?.(r);
        }
      }
    }
    let nI = (e) => {
        let t = tY.requestIdleCallback || tY.setTimeout;
        tY.document?.visibilityState === "hidden"
          ? e()
          : (nn("visibilitychange", (e = nh(e)), { once: !0, capture: !0 }),
            nn("pagehide", e, { once: !0, capture: !0 }),
            t(() => {
              (e(),
                na("visibilitychange", e, { capture: !0 }),
                na("pagehide", e, { capture: !0 }));
            }));
      },
      nP = [200, 500];
    class nN {
      _processEntry(e) {
        this._onBeforeProcessingEntry?.(e);
      }
    }
    let nO = [2500, 4e3],
      nw = [800, 1800],
      nA = (e) => {
        tY.document?.prerendering
          ? nm(() => nA(e))
          : tY.document?.readyState !== "complete"
            ? addEventListener("load", () => nA(e), !0)
            : setTimeout(e);
      },
      nC = {},
      nx = {};
    function nL(e, t = !1) {
      return nW("cls", e, n$, l, t);
    }
    function nM(e, t = !1) {
      return nW("lcp", e, nj, u, t);
    }
    function nU(e) {
      return nW("ttfb", e, nF, c);
    }
    function nB(e) {
      return nW("inp", e, nH, p);
    }
    function nD(e, t) {
      var r;
      let n;
      return (
        nG(e, t),
        nx[e] ||
          ((n = {}),
          "event" === (r = e) && (n.durationThreshold = 0),
          nf(
            r,
            (e) => {
              nk(r, { entries: e });
            },
            n,
          ),
          (nx[e] = !0)),
        nq(e, t)
      );
    }
    function nk(e, t) {
      let r = nC[e];
      if (r?.length)
        for (let n of r)
          try {
            n(t);
          } catch (t) {
            rk &&
              _.debug.error(
                `Error while triggering instrumentation handler.
Type: ${e}
Name: ${(0, G.getFunctionName)(n)}
Error:`,
                t,
              );
          }
    }
    function n$() {
      return ((e, t = {}) => {
        ((e, t = {}) => {
          nm(() => {
            let r,
              n = nl(),
              a = nu("FCP"),
              i = nf("paint", (e) => {
                for (let t of e)
                  "first-contentful-paint" === t.name &&
                    (i.disconnect(),
                    t.startTime < n.firstHiddenTime &&
                      ((a.value = Math.max(t.startTime - nr(), 0)),
                      a.entries.push(t),
                      r(!0)));
              });
            i && (r = ne(e, a, ng, t.reportAllChanges));
          });
        })(
          nh(() => {
            let r,
              n = nu("CLS", 0),
              a = nl(),
              i = np(t, nd),
              o = (e) => {
                for (let t of e) i._processEntry(t);
                i._sessionValue > n.value &&
                  ((n.value = i._sessionValue),
                  (n.entries = i._sessionEntries),
                  r());
              },
              s = nf("layout-shift", o);
            s &&
              ((r = ne(e, n, n_, t.reportAllChanges)),
              a.onHidden(() => {
                (o(s.takeRecords()), r(!0));
              }),
              tY?.setTimeout?.(r));
          }),
        );
      })(
        (e) => {
          (nk("cls", { metric: e }), (l = e));
        },
        { reportAllChanges: !0 },
      );
    }
    function nj() {
      return ((e, t = {}) => {
        nm(() => {
          let r,
            n = nl(),
            a = nu("LCP"),
            i = np(t, nN),
            o = (e) => {
              for (let o of (t.reportAllChanges || (e = e.slice(-1)), e))
                (i._processEntry(o),
                  o.startTime < n.firstHiddenTime &&
                    ((a.value = Math.max(o.startTime - nr(), 0)),
                    (a.entries = [o]),
                    r()));
            },
            s = nf("largest-contentful-paint", o);
          if (s) {
            r = ne(e, a, nO, t.reportAllChanges);
            let n = nh(() => {
                (o(s.takeRecords()), s.disconnect(), r(!0));
              }),
              i = (e) => {
                e.isTrusted && (nI(n), na(e.type, i, { capture: !0 }));
              };
            for (let e of ["keydown", "click", "visibilitychange"])
              nn(e, i, { capture: !0 });
          }
        });
      })(
        (e) => {
          (nk("lcp", { metric: e }), (u = e));
        },
        { reportAllChanges: !0 },
      );
    }
    function nF() {
      return ((e, t = {}) => {
        let r = nu("TTFB"),
          n = ne(e, r, nw, t.reportAllChanges);
        nA(() => {
          let e = nt();
          e &&
            ((r.value = Math.max(e.responseStart - nr(), 0)),
            (r.entries = [e]),
            n(!0));
        });
      })((e) => {
        (nk("ttfb", { metric: e }), (c = e));
      });
    }
    function nH() {
      return ((e, t = {}) => {
        if (!(
          globalThis.PerformanceEventTiming &&
          "interactionId" in PerformanceEventTiming.prototype
        ))
          return;
        let r = nl();
        nm(() => {
          let n;
          "interactionCount" in performance ||
            s ||
            (s = nf("event", nT, {
              type: "event",
              buffered: !0,
              durationThreshold: 0,
            }));
          let a = nu("INP"),
            i = np(t, nR),
            o = (e) => {
              nI(() => {
                for (let t of e) i._processEntry(t);
                let t = i._estimateP98LongestInteraction();
                t &&
                  t._latency !== a.value &&
                  ((a.value = t._latency), (a.entries = t.entries), n());
              });
            },
            l = nf("event", o, {
              durationThreshold: t.durationThreshold ?? 40,
            });
          ((n = ne(e, a, nP, t.reportAllChanges)),
            l &&
              (l.observe({ type: "first-input", buffered: !0 }),
              r.onHidden(() => {
                (o(l.takeRecords()), n(!0));
              })));
        });
      })((e) => {
        (nk("inp", { metric: e }), (p = e));
      });
    }
    function nW(e, t, r, n, a = !1) {
      let i;
      return (
        nG(e, t),
        nx[e] || ((i = r()), (nx[e] = !0)),
        n && t({ metric: n }),
        nq(e, t, a ? i : void 0)
      );
    }
    function nG(e, t) {
      ((nC[e] = nC[e] || []), nC[e].push(t));
    }
    function nq(e, t, r) {
      return () => {
        r && r();
        let n = nC[e];
        if (!n) return;
        let a = n.indexOf(t);
        -1 !== a && n.splice(a, 1);
      };
    }
    function nY(e) {
      return "duration" in e;
    }
    function nz(e) {
      return "number" == typeof e && isFinite(e);
    }
    function nX(e, t, r, { ...n }) {
      let a = (0, H.spanToJSON)(e).start_timestamp;
      return (
        a &&
          a > t &&
          "function" == typeof e.updateStartTime &&
          e.updateStartTime(t),
        (0, r5.withActiveSpan)(e, () => {
          let e = (0, r5.startInactiveSpan)({ startTime: t, ...n });
          return (e && e.end(r), e);
        })
      );
    }
    function nJ(e) {
      let t,
        r = (0, S.getClient)();
      if (!r) return;
      let { name: n, transaction: a, attributes: i, startTime: o } = e,
        { release: s, environment: l } = r.getOptions(),
        { userInfo: u } = r.getDataCollectionOptions(),
        c = r.getIntegrationByName("Replay"),
        p = c?.getReplayId(),
        d = (0, S.getCurrentScope)(),
        f = d.getUser(),
        h = void 0 !== f ? f.email || f.id || f.ip_address : void 0;
      try {
        t = d.getScopeData().contexts.profile.profile_id;
      } catch {}
      let m = {
        release: s,
        environment: l,
        user: h || void 0,
        profile_id: t || void 0,
        replay_id: p || void 0,
        transaction: a,
        "user_agent.original": tY.navigator?.userAgent,
        "client.address": u ? "{{auto}}" : void 0,
        ...i,
      };
      return (0, r5.startInactiveSpan)({
        name: n,
        attributes: m,
        startTime: o,
        experimental: { standalone: !0 },
      });
    }
    function nV() {
      return tY.addEventListener && tY.performance;
    }
    function nK(e) {
      return e / 1e3;
    }
    function nZ(e) {
      let t = "unknown",
        r = "unknown",
        n = "";
      for (let a of e) {
        if ("/" === a) {
          [t, r] = e.split("/");
          break;
        }
        if (!isNaN(Number(a))) {
          ((t = "h" === n ? "http" : n), (r = e.split(n)[1]));
          break;
        }
        n += a;
      }
      return (n === e && (t = n), { name: t, version: r });
    }
    function nQ(e) {
      try {
        return PerformanceObserver.supportedEntryTypes.includes(e);
      } catch {
        return !1;
      }
    }
    function n0(e, t) {
      let r,
        n,
        a = !1;
      function i(e) {
        (!a && n && t(e, n.spanContext().spanId, n), (a = !0));
      }
      (nn(
        "visibilitychange",
        (r = (e) => {
          ("pagehide" === e.type ||
            tY.document?.visibilityState === "hidden") &&
            (() => {
              i("pagehide");
            })();
        }),
        { capture: !0, once: !0 },
      ),
        nn("pagehide", r, { capture: !0, once: !0 }));
      let o = e.on("beforeStartNavigationSpan", (e, t) => {
          t?.isRedirect || (i("navigation"), o(), s());
        }),
        s = e.on("afterStartPageLoadSpan", (e) => {
          ((n = e), s());
        });
    }
    function n1(e) {
      return null != e && e > 0 && e <= 6e4;
    }
    function n5(e) {
      return e
        ? (((0, el.browserPerformanceTimeOrigin)() || performance.timeOrigin) +
            e) /
            1e3
        : e;
    }
    function n2(e) {
      let t = {};
      if (void 0 != e.nextHopProtocol) {
        let { name: r, version: n } = nZ(e.nextHopProtocol);
        ((t["network.protocol.version"] = n), (t["network.protocol.name"] = r));
      }
      return (0, el.browserPerformanceTimeOrigin)() || nV()?.timeOrigin
        ? Object.fromEntries(
            Object.entries({
              ...t,
              "http.request.redirect_start": n5(e.redirectStart),
              "http.request.redirect_end": n5(e.redirectEnd),
              "http.request.worker_start": n5(e.workerStart),
              "http.request.fetch_start": n5(e.fetchStart),
              "http.request.domain_lookup_start": n5(e.domainLookupStart),
              "http.request.domain_lookup_end": n5(e.domainLookupEnd),
              "http.request.connect_start": n5(e.connectStart),
              "http.request.secure_connection_start": n5(
                e.secureConnectionStart,
              ),
              "http.request.connection_end": n5(e.connectEnd),
              "http.request.request_start": n5(e.requestStart),
              "http.request.response_start": n5(e.responseStart),
              "http.request.response_end": n5(e.responseEnd),
              "http.request.time_to_first_byte":
                null != e.responseStart ? e.responseStart / 1e3 : void 0,
            }).filter(([, e]) => null != e),
          )
        : t;
    }
    (e.s(
      [
        "addClsInstrumentationHandler",
        0,
        nL,
        "addInpInstrumentationHandler",
        0,
        nB,
        "addLcpInstrumentationHandler",
        0,
        nM,
        "addPerformanceInstrumentationHandler",
        0,
        nD,
        "addTtfbInstrumentationHandler",
        0,
        nU,
        "isPerformanceEventTiming",
        0,
        nY,
      ],
      145231,
    ),
      e.s(
        [
          "extractNetworkProtocol",
          0,
          nZ,
          "getBrowserPerformanceAPI",
          0,
          nV,
          "isMeasurementValue",
          0,
          nz,
          "listenForWebVitalReportEvents",
          0,
          n0,
          "msToSec",
          0,
          nK,
          "startAndEndSpan",
          0,
          nX,
          "startStandaloneWebVitalSpan",
          0,
          nJ,
          "supportsWebVital",
          0,
          nQ,
        ],
        36022,
      ));
    let n3 = 0,
      n4 = {};
    function n8() {
      ((d = void 0), (f = void 0), (n4 = {}));
    }
    function n7(e, t, r, n, a = r) {
      var i;
      let o =
          t[
            "secureConnection" === (i = r)
              ? "connectEnd"
              : "fetch" === i
                ? "domainLookupStart"
                : `${i}End`
          ],
        s = t[`${r}Start`];
      s &&
        o &&
        nX(e, n + nK(s), n + nK(o), {
          op: `browser.${a}`,
          name: t.name,
          attributes: {
            [F.SEMANTIC_ATTRIBUTE_SENTRY_ORIGIN]: "auto.ui.browser.metrics",
            ...("redirect" === r && null != t.redirectCount
              ? { "http.redirect_count": t.redirectCount }
              : {}),
          },
        });
    }
    let n6 = new WeakMap(),
      n9 = new WeakMap(),
      ae = [
        "text/event-stream",
        "application/x-ndjson",
        "application/stream+json",
      ],
      at = w(() => ({
        name: "FetchStreamPerformance",
        setup() {
          (tA((e) => {
            if (e.response) {
              let t = n6.get(e.response);
              if (t && e.endTimestamp) {
                t.end(e.endTimestamp);
                let r = n9.get(e.response);
                r && clearTimeout(r);
              }
            }
          }),
            tw((e) => {
              if (e.endTimestamp && e.response) {
                let t = e.response.headers?.get("content-type") || "";
                if (
                  e.response.headers?.get("content-length") ||
                  !ae.some((e) => t.startsWith(e))
                )
                  return;
                let r = e.fetchData?.url || "",
                  n = e.fetchData?.method || "GET",
                  a = tj(r),
                  i = r.startsWith("data:") ? tq(r) : a ? tF(a) : r,
                  o = (0, r5.startInactiveSpan)({
                    name: `${n} ${i}`,
                    startTime: e.endTimestamp,
                    attributes: {
                      url: tq(r),
                      "http.method": n,
                      type: "fetch",
                      [F.SEMANTIC_ATTRIBUTE_SENTRY_OP]: "http.client.stream",
                      [F.SEMANTIC_ATTRIBUTE_SENTRY_ORIGIN]:
                        "auto.http.browser.stream",
                    },
                  });
                n6.set(e.response, o);
                let s = setTimeout(() => {
                  o.isRecording() && o.end();
                }, 9e4);
                n9.set(e.response, s);
              }
            }));
        },
      }));
    e.s(["fetchStreamPerformanceIntegration", 0, at], 686635);
    let ar = [],
      an = new Map(),
      aa = new Map(),
      ai = {
        click: "click",
        pointerdown: "click",
        pointerup: "click",
        mousedown: "click",
        mouseup: "click",
        touchstart: "click",
        touchend: "click",
        mouseover: "hover",
        mouseout: "hover",
        mouseenter: "hover",
        mouseleave: "hover",
        pointerover: "hover",
        pointerout: "hover",
        pointerenter: "hover",
        pointerleave: "hover",
        dragstart: "drag",
        dragend: "drag",
        drag: "drag",
        dragenter: "drag",
        dragleave: "drag",
        dragover: "drag",
        drop: "drag",
        keydown: "press",
        keyup: "press",
        keypress: "press",
        input: "press",
      },
      ao = ({ metric: e }) => {
        if (void 0 == e.value) return;
        let t = nK(e.value);
        if (t > 60) return;
        let r = e.entries.find((t) => t.duration === e.value && ai[t.name]);
        if (!r) return;
        let { interactionId: n } = r,
          a = ai[r.name],
          i = nK((0, el.browserPerformanceTimeOrigin)() + r.startTime),
          o = (0, H.getActiveSpan)(),
          s = o ? (0, H.getRootSpan)(o) : void 0,
          l = null != n ? an.get(n) : void 0,
          u = l?.span || s,
          c = u
            ? (0, H.spanToJSON)(u).description
            : (0, S.getCurrentScope)().getScopeData().transactionName,
          p = nJ({
            name: l?.elementName || t1(r.target),
            transaction: c,
            attributes: {
              [F.SEMANTIC_ATTRIBUTE_SENTRY_ORIGIN]: "auto.http.browser.inp",
              [F.SEMANTIC_ATTRIBUTE_SENTRY_OP]: `ui.interaction.${a}`,
              [F.SEMANTIC_ATTRIBUTE_EXCLUSIVE_TIME]: r.duration,
            },
            startTime: i,
          });
        p &&
          (p.addEvent("inp", {
            [F.SEMANTIC_ATTRIBUTE_SENTRY_MEASUREMENT_UNIT]: "millisecond",
            [F.SEMANTIC_ATTRIBUTE_SENTRY_MEASUREMENT_VALUE]: e.value,
          }),
          p.end(i + t));
      };
    function as(e) {
      let {
          name: t,
          op: r,
          origin: n,
          metricName: a,
          value: i,
          attributes: o,
          parentSpan: s,
          reportEvent: l,
          startTime: u,
          endTime: c,
        } = e,
        p = (0, S.getCurrentScope)().getScopeData().transactionName,
        d = {
          [F.SEMANTIC_ATTRIBUTE_SENTRY_ORIGIN]: n,
          [F.SEMANTIC_ATTRIBUTE_SENTRY_OP]: r,
          [F.SEMANTIC_ATTRIBUTE_EXCLUSIVE_TIME]: 0,
          [`browser.web_vital.${a}.value`]: i,
          "sentry.transaction": p,
          "user_agent.original": tY.navigator?.userAgent,
          ...o,
        };
      (s &&
        (0, H.spanToStreamedSpanJSON)(s).attributes?.[
          F.SEMANTIC_ATTRIBUTE_SENTRY_OP
        ] === "pageload" &&
        (d["sentry.pageload.span_id"] = s.spanContext().spanId),
        l && (d[`browser.web_vital.${a}.report_event`] = l));
      let f = (0, r5.startInactiveSpan)({
        name: t,
        attributes: d,
        startTime: u,
        parentSpan: s,
      });
      f && f.end(c ?? u);
    }
    let al = "WebVitals",
      au = w((e = {}) => {
        let t = new Set(e.ignore ?? []);
        return {
          name: al,
          setup(r) {
            let n = (0, eN.hasSpanStreamingEnabled)(r),
              { enableStandaloneClsSpans: a, enableStandaloneLcpSpans: i } =
                e._experiments ?? {},
              o = n || t.has("cls") ? void 0 : a || !1,
              s = n || t.has("lcp") ? void 0 : i || !1,
              l = (function ({
                recordClsStandaloneSpans: e,
                recordLcpStandaloneSpans: t,
                client: r,
              }) {
                let n = nV();
                if (n && (0, el.browserPerformanceTimeOrigin)()) {
                  n.mark && tY.performance.mark("sentry-tracing-init");
                  let a = t
                      ? (function (e) {
                          let t,
                            r = 0;
                          if (!nQ("largest-contentful-paint")) return;
                          let n = nM(({ metric: e }) => {
                            let n = e.entries[e.entries.length - 1];
                            n && n1(e.value) && ((r = e.value), (t = n));
                          }, !0);
                          n0(e, (e, a) => {
                            ((function (e, t, r, n) {
                              if (!n1(e)) return;
                              rk && _.debug.log(`Sending LCP span (${e})`);
                              let a = nK(
                                  ((0, el.browserPerformanceTimeOrigin)() ||
                                    0) + (t?.startTime || 0),
                                ),
                                i = (0, S.getCurrentScope)().getScopeData()
                                  .transactionName,
                                o = t
                                  ? t1(t.element)
                                  : "Largest contentful paint",
                                s = {
                                  [F.SEMANTIC_ATTRIBUTE_SENTRY_ORIGIN]:
                                    "auto.http.browser.lcp",
                                  [F.SEMANTIC_ATTRIBUTE_SENTRY_OP]:
                                    "ui.webvital.lcp",
                                  [F.SEMANTIC_ATTRIBUTE_EXCLUSIVE_TIME]: 0,
                                  "sentry.pageload.span_id": r,
                                  "sentry.report_event": n,
                                };
                              t &&
                                (t.element &&
                                  (s["lcp.element"] = t1(t.element)),
                                t.id && (s["lcp.id"] = t.id),
                                t.url && (s["lcp.url"] = t.url),
                                null != t.loadTime &&
                                  (s["lcp.loadTime"] = t.loadTime),
                                null != t.renderTime &&
                                  (s["lcp.renderTime"] = t.renderTime),
                                null != t.size && (s["lcp.size"] = t.size));
                              let l = nJ({
                                name: o,
                                transaction: i,
                                attributes: s,
                                startTime: a,
                              });
                              l &&
                                (l.addEvent("lcp", {
                                  [F.SEMANTIC_ATTRIBUTE_SENTRY_MEASUREMENT_UNIT]:
                                    "millisecond",
                                  [F.SEMANTIC_ATTRIBUTE_SENTRY_MEASUREMENT_VALUE]:
                                    e,
                                }),
                                l.end(a));
                            })(r, t, a, e),
                              n());
                          });
                        })(r)
                      : !1 === t
                        ? nM(({ metric: e }) => {
                            let t = e.entries[e.entries.length - 1];
                            t &&
                              n1(e.value) &&
                              ((n4.lcp = {
                                value: e.value,
                                unit: "millisecond",
                              }),
                              (d = t));
                          }, !0)
                        : void 0,
                    i = e
                      ? (function (e) {
                          let t,
                            r = 0;
                          if (!nQ("layout-shift")) return;
                          let n = nL(({ metric: e }) => {
                            let n = e.entries[e.entries.length - 1];
                            n && ((r = e.value), (t = n));
                          }, !0);
                          n0(e, (e, a) => {
                            var i, o, s, l;
                            let u, c, p, d, f;
                            ((i = r),
                              (o = t),
                              (s = a),
                              (l = e),
                              rk && _.debug.log(`Sending CLS span (${i})`),
                              (u = o
                                ? nK(
                                    ((0, el.browserPerformanceTimeOrigin)() ||
                                      0) + o.startTime,
                                  )
                                : (0, el.timestampInSeconds)()),
                              (c = (0, S.getCurrentScope)().getScopeData()
                                .transactionName),
                              (p = o ? t1(o.sources[0]?.node) : "Layout shift"),
                              (d = {
                                [F.SEMANTIC_ATTRIBUTE_SENTRY_ORIGIN]:
                                  "auto.http.browser.cls",
                                [F.SEMANTIC_ATTRIBUTE_SENTRY_OP]:
                                  "ui.webvital.cls",
                                [F.SEMANTIC_ATTRIBUTE_EXCLUSIVE_TIME]: 0,
                                "sentry.pageload.span_id": s,
                                "sentry.report_event": l,
                              }),
                              o?.sources &&
                                o.sources.forEach((e, t) => {
                                  d[`cls.source.${t + 1}`] = t1(e.node);
                                }),
                              (f = nJ({
                                name: p,
                                transaction: c,
                                attributes: d,
                                startTime: u,
                              })) &&
                                (f.addEvent("cls", {
                                  [F.SEMANTIC_ATTRIBUTE_SENTRY_MEASUREMENT_UNIT]:
                                    "",
                                  [F.SEMANTIC_ATTRIBUTE_SENTRY_MEASUREMENT_VALUE]:
                                    i,
                                }),
                                f.end(u)),
                              n());
                          });
                        })(r)
                      : !1 === e
                        ? nL(({ metric: e }) => {
                            let t = e.entries[e.entries.length - 1];
                            t &&
                              ((n4.cls = { value: e.value, unit: "" }),
                              (f = t));
                          }, !0)
                        : void 0,
                    o = nU(({ metric: e }) => {
                      e.entries[e.entries.length - 1] &&
                        (n4.ttfb = { value: e.value, unit: "millisecond" });
                    }),
                    s = nD("paint", ({ entries: e }) => {
                      let t = nl();
                      for (let r of e) {
                        let e = r.startTime < t.firstHiddenTime;
                        ("first-paint" === r.name &&
                          e &&
                          (n4.fp = { value: r.startTime, unit: "millisecond" }),
                          "first-contentful-paint" === r.name &&
                            e &&
                            (n4.fcp = {
                              value: r.startTime,
                              unit: "millisecond",
                            }));
                      }
                    });
                  return () => {
                    (o(), s(), a?.(), i?.());
                  };
                }
                return () => void 0;
              })({
                recordClsStandaloneSpans: o,
                recordLcpStandaloneSpans: s,
                client: r,
              }),
              u = new WeakSet();
            (r.on("afterStartPageLoadSpan", (e) => {
              u.add(e);
            }),
              r.on("spanEnd", (e) => {
                u.delete(e) &&
                  (l(),
                  (function (e, t) {
                    let r = (0, el.browserPerformanceTimeOrigin)();
                    if (!nV()?.getEntries || !r) return n8();
                    let {
                        spanStreamingEnabled: n,
                        recordClsOnPageloadSpan: a,
                        recordLcpOnPageloadSpan: i,
                      } = t,
                      o = nK(r);
                    if ("pageload" === (0, H.spanToJSON)(e).op) {
                      if (
                        ((function (e) {
                          let t = nt(!1);
                          if (!t) return;
                          let { responseStart: r, requestStart: n } = t;
                          n <= r &&
                            (e["ttfb.requestTime"] = {
                              value: r - n,
                              unit: "millisecond",
                            });
                        })(n4),
                        n)
                      ) {
                        let t = (t, r, n) => {
                          let a = n ?? `browser.web_vital.${t}.value`;
                          (e.setAttribute(a, r),
                            rk &&
                              _.debug.log(
                                "Setting web vital attribute",
                                { [a]: r },
                                "on pageload span",
                              ));
                        };
                        (["ttfb", "fp", "fcp"].forEach((e) => {
                          n4[e] && t(e, n4[e].value);
                        }),
                          n4["ttfb.requestTime"] &&
                            t(
                              "ttfb.requestTime",
                              n4["ttfb.requestTime"].value,
                              "browser.web_vital.ttfb.request_time",
                            ));
                      } else {
                        var s, l;
                        (a || delete n4.cls,
                          i || delete n4.lcp,
                          Object.entries(n4).forEach(([t, r]) => {
                            (0, r9.setMeasurement)(t, r.value, r.unit, e);
                          }),
                          (s = e),
                          (l = t),
                          d &&
                            l.recordLcpOnPageloadSpan &&
                            (d.element &&
                              s.setAttribute("lcp.element", t1(d.element)),
                            d.id && s.setAttribute("lcp.id", d.id),
                            d.url &&
                              s.setAttribute(
                                "lcp.url",
                                d.url.trim().slice(0, 200),
                              ),
                            null != d.loadTime &&
                              s.setAttribute("lcp.loadTime", d.loadTime),
                            null != d.renderTime &&
                              s.setAttribute("lcp.renderTime", d.renderTime),
                            s.setAttribute("lcp.size", d.size)),
                          f?.sources &&
                            l.recordClsOnPageloadSpan &&
                            f.sources.forEach((e, t) =>
                              s.setAttribute(`cls.source.${t + 1}`, t1(e.node)),
                            ));
                      }
                      (e.setAttribute(
                        n
                          ? "browser.performance.time_origin"
                          : "performance.timeOrigin",
                        o,
                      ),
                        e.setAttribute(
                          n
                            ? "browser.performance.navigation.activation_start"
                            : "performance.activationStart",
                          nr(),
                        ));
                    }
                    n8();
                  })(e, {
                    recordClsOnPageloadSpan: !1 === o,
                    recordLcpOnPageloadSpan: !1 === s,
                    spanStreamingEnabled: n,
                  }));
              }),
              n
                ? (t.has("lcp") ||
                    (function (e) {
                      let t,
                        r = 0;
                      if (!nQ("largest-contentful-paint")) return;
                      let n = nM(({ metric: e }) => {
                        let n = e.entries[e.entries.length - 1];
                        n && n1(e.value) && ((r = e.value), (t = n));
                      }, !0);
                      n0(e, (e, a, i) => {
                        ((function (e, t, r, n) {
                          if (!n1(e)) return;
                          rk && _.debug.log(`Sending LCP span (${e})`);
                          let a = (0, el.browserPerformanceTimeOrigin)() || 0,
                            i = nK(a),
                            o = nK(a + (t?.startTime || 0)),
                            s = t ? t1(t.element) : "Largest contentful paint",
                            l = {};
                          (t?.element &&
                            (l["browser.web_vital.lcp.element"] = t1(
                              t.element,
                            )),
                            t?.id && (l["browser.web_vital.lcp.id"] = t.id),
                            t?.url && (l["browser.web_vital.lcp.url"] = t.url),
                            t?.loadTime != null &&
                              (l["browser.web_vital.lcp.load_time"] =
                                t.loadTime),
                            t?.renderTime != null &&
                              (l["browser.web_vital.lcp.render_time"] =
                                t.renderTime),
                            t?.size != null &&
                              (l["browser.web_vital.lcp.size"] = t.size),
                            as({
                              name: s,
                              op: "ui.webvital.lcp",
                              origin: "auto.http.browser.lcp",
                              metricName: "lcp",
                              value: e,
                              attributes: l,
                              parentSpan: r,
                              reportEvent: n,
                              startTime: i,
                              endTime: o,
                            }));
                        })(r, t, i, e),
                          n());
                      });
                    })(r),
                  t.has("cls") ||
                    (function (e) {
                      let t,
                        r = 0;
                      if (!nQ("layout-shift")) return;
                      let n = nL(({ metric: e }) => {
                        let n = e.entries[e.entries.length - 1];
                        n && ((r = e.value), (t = n));
                      }, !0);
                      n0(e, (e, a, i) => {
                        var o, s, l, u;
                        let c, p, d;
                        ((o = r),
                          (s = t),
                          (l = i),
                          (u = e),
                          rk && _.debug.log(`Sending CLS span (${o})`),
                          (c = s
                            ? nK(
                                ((0, el.browserPerformanceTimeOrigin)() || 0) +
                                  s.startTime,
                              )
                            : (0, el.timestampInSeconds)()),
                          (p = s ? t1(s.sources[0]?.node) : "Layout shift"),
                          (d = {}),
                          s?.sources &&
                            s.sources.forEach((e, t) => {
                              d[`browser.web_vital.cls.source.${t + 1}`] = t1(
                                e.node,
                              );
                            }),
                          as({
                            name: p,
                            op: "ui.webvital.cls",
                            origin: "auto.http.browser.cls",
                            metricName: "cls",
                            value: o,
                            attributes: d,
                            parentSpan: l,
                            reportEvent: u,
                            startTime: c,
                          }),
                          n());
                      });
                    })(r),
                  !t.has("inp") &&
                    nV() &&
                    (0, el.browserPerformanceTimeOrigin)() &&
                    nB(({ metric: e }) => {
                      var t, r, n;
                      let a, i, o, s, l, u, c, p;
                      if (null == e.value || nK(e.value) > 60) return;
                      let d = e.entries.find(
                        (t) => t.duration === e.value && ai[t.name],
                      );
                      d &&
                        ((t = e.value),
                        (r = d),
                        rk && _.debug.log(`Sending INP span (${t})`),
                        (a = nK(
                          (0, el.browserPerformanceTimeOrigin)() + r.startTime,
                        )),
                        (i = nK(t)),
                        (o = ai[r.name]),
                        (s =
                          null != (n = r.interactionId) ? an.get(n) : void 0),
                        (u = (l = (0, H.getActiveSpan)())
                          ? (0, H.getRootSpan)(l)
                          : void 0),
                        (p = (c = s?.span || u)
                          ? (0, H.spanToStreamedSpanJSON)(c).name
                          : (0, S.getCurrentScope)().getScopeData()
                              .transactionName),
                        as({
                          name: s?.elementName || t1(r.target),
                          op: `ui.interaction.${o}`,
                          origin: "auto.http.browser.inp",
                          metricName: "inp",
                          value: t,
                          attributes: {
                            [F.SEMANTIC_ATTRIBUTE_EXCLUSIVE_TIME]: r.duration,
                            "sentry.transaction": p,
                          },
                          startTime: a,
                          endTime: a + i,
                          parentSpan: c,
                        }));
                    }))
                : t.has("inp") ||
                  (function () {
                    if (nV() && (0, el.browserPerformanceTimeOrigin)()) {
                      let e = nB(ao);
                      () => {
                        e();
                      };
                    }
                  })());
          },
          afterAllSetup() {
            t.has("inp") ||
              (function () {
                let e = Object.keys(ai);
                function t(e) {
                  let t = e.target;
                  if (!t) return;
                  let r = t1(t),
                    n = Math.round(e.timeStamp);
                  if ((aa.set(n, r), aa.size > 50)) {
                    let e = aa.keys().next().value;
                    void 0 !== e && aa.delete(e);
                  }
                }
                em() &&
                  e.forEach((e) => {
                    tY.addEventListener(e, t, { capture: !0, passive: !0 });
                  });
                let r = ({ entries: e }) => {
                  let t = (0, H.getActiveSpan)(),
                    r = t && (0, H.getRootSpan)(t);
                  e.forEach((e) => {
                    if (!nY(e)) return;
                    let t = e.interactionId;
                    if (null == t || an.has(t)) return;
                    let n = e.target
                      ? t1(e.target)
                      : (function (e) {
                          let t = Math.round(e.startTime),
                            r = aa.get(t);
                          if (!r)
                            for (let e = -5; e <= 5; e++) {
                              let n = aa.get(t + e);
                              if (n) {
                                r = n;
                                break;
                              }
                            }
                          return r || "<unknown>";
                        })(e);
                    if (ar.length > 10) {
                      let e = ar.shift();
                      an.delete(e);
                    }
                    (ar.push(t), an.set(t, { span: r, elementName: n }));
                  });
                };
                (nD("event", r), nD("first-input", r));
              })();
          },
        };
      });
    e.s(
      ["WEB_VITALS_INTEGRATION_NAME", 0, al, "webVitalsIntegration", 0, au],
      765548,
    );
    let ac = "sentry_previous_trace";
    function ap(e) {
      return 1 === e.traceFlags;
    }
    var ad = e.i(602309),
      af = e.i(301263);
    function ah(e = {}) {
      let t = e.client || (0, S.getClient)();
      if (!(0, T.isEnabled)() || !t) return {};
      let r = (0, ea.getMainCarrier)(),
        n = (0, af.getAsyncContextStrategy)(r);
      if (n.getTraceData) return n.getTraceData(e);
      let a = e.scope || (0, S.getCurrentScope)(),
        i = e.span || (0, H.getActiveSpan)();
      if (!i && (0, S.hasExternalPropagationContext)()) return {};
      let o = i
          ? (0, H.spanToTraceHeader)(i)
          : (function (e) {
              let {
                traceId: t,
                sampled: r,
                propagationSpanId: n,
              } = e.getPropagationContext();
              return (0, r6.generateSentryTraceHeader)(t, n, r);
            })(a),
        s = i
          ? (0, ep.getDynamicSamplingContextFromSpan)(i)
          : (0, ep.getDynamicSamplingContextFromScope)(t, a),
        l = (0, ad.dynamicSamplingContextToSentryBaggageHeader)(s);
      if (!r6.TRACEPARENT_REGEXP.test(o))
        return (
          _.debug.warn("Invalid sentry-trace data. Cannot generate trace data"),
          {}
        );
      let u = { "sentry-trace": o, baggage: l };
      return (
        e.propagateTraceparent &&
          (u.traceparent = i
            ? (0, H.spanToTraceparentHeader)(i)
            : (function (e) {
                let {
                  traceId: t,
                  sampled: r,
                  propagationSpanId: n,
                } = e.getPropagationContext();
                return (0, r6.generateTraceparentHeader)(t, n, r);
              })(a)),
        u
      );
    }
    function am(e) {
      return (
        "string" == typeof e &&
        e
          .split(",")
          .some((e) => e.trim().startsWith(ad.SENTRY_BAGGAGE_KEY_PREFIX))
      );
    }
    function ag(e, t, r, n) {
      let a = {
        url: tq(e),
        type: "fetch",
        "http.method": r,
        [F.SEMANTIC_ATTRIBUTE_SENTRY_ORIGIN]: n,
        [F.SEMANTIC_ATTRIBUTE_SENTRY_OP]: "http.client",
      };
      return (
        t &&
          (t$(t) ||
            ((a["http.url"] = tq(t.href)), (a["server.address"] = t.host)),
          t.search && (a["http.query"] = t.search),
          t.hash && (a["http.fragment"] = t.hash)),
        a
      );
    }
    e.s(["getTraceData", 0, ah], 563406);
    let a_ = Symbol.for("sentry__originalRequestBody");
    function aE(e) {
      return new URLSearchParams(e).toString();
    }
    function ay(e) {
      let t;
      try {
        t = e.getAllResponseHeaders();
      } catch (t) {
        return (
          rk && _.debug.error(t, "Failed to get xhr response headers", e),
          {}
        );
      }
      return t
        ? t.split("\r\n").reduce((e, t) => {
            let [r, n] = t.split(": ");
            return (n && (e[r.toLowerCase()] = n), e);
          }, {})
        : {};
    }
    function av(e) {
      try {
        return new URL(e, tp.location.origin).href;
      } catch {
        return;
      }
    }
    function aT(e) {
      try {
        return new Headers(e);
      } catch {
        return;
      }
    }
    e.s(
      [
        "getBodyString",
        0,
        function (e, t = _.debug) {
          try {
            if ("string" == typeof e) return [e];
            if (e instanceof URLSearchParams) return [e.toString()];
            if (e instanceof FormData) return [aE(e)];
            if (!e) return [void 0];
          } catch (r) {
            return (
              rk && t.error(r, "Failed to serialize body", e),
              [void 0, "BODY_PARSE_ERROR"]
            );
          }
          return (
            rk && t.log("Skipping network body because of body type", e),
            [void 0, "UNPARSEABLE_BODY_TYPE"]
          );
        },
        "getFetchRequestArgBody",
        0,
        function (e = []) {
          if (
            e.length >= 2 &&
            e[1] &&
            "object" == typeof e[1] &&
            "body" in e[1]
          )
            return e[1].body;
          if (e.length >= 1 && e[0] instanceof Request) {
            let t = e[0][a_];
            if (void 0 !== t) return t;
          }
        },
        "parseXhrResponseHeaders",
        0,
        ay,
        "serializeFormData",
        0,
        aE,
      ],
      333778,
    );
    let aS = {
      traceFetch: !0,
      traceXHR: !0,
      enableHTTPTimings: !0,
      trackFetchStreamPerformance: !1,
    };
    function ab(e, t) {
      let {
          traceFetch: r,
          traceXHR: n,
          shouldCreateSpanForRequest: a,
          enableHTTPTimings: i,
          tracePropagationTargets: o,
          onRequestSpanStart: s,
          onRequestSpanEnd: l,
        } = { ...aS, ...t },
        u = "function" == typeof a ? a : (e) => !0,
        c = (e) =>
          (function (e, t) {
            let r = tu();
            if (r) {
              let n, a;
              try {
                ((n = new URL(e, r)), (a = new URL(r).origin));
              } catch {
                return !1;
              }
              let i = n.origin === a;
              return t
                ? (0, x.stringMatchesSomePattern)(n.toString(), t) ||
                    (i && (0, x.stringMatchesSomePattern)(n.pathname, t))
                : i;
            }
            {
              let r = !!e.match(/^\/(?!\/)/);
              return t ? (0, x.stringMatchesSomePattern)(e, t) : r;
            }
          })(e, o),
        p = {},
        d = e.getOptions().propagateTraceparent;
      (r &&
        tw((t) => {
          let r = (function (e, t, r, n, a) {
            if (!e.fetchData) return;
            let { method: i, url: o } = e.fetchData,
              s = (0, rZ.hasSpansEnabled)() && t(o);
            if (e.endTimestamp) {
              var l, u, c;
              let t,
                r = e.fetchData.__span;
              if (!r) return;
              let i = n[r];
              i &&
                (s &&
                  ((function (e, t) {
                    if (t.response) {
                      (0, r1.setHttpStatus)(e, t.response.status);
                      let r = t.response?.headers?.get("content-length");
                      if (r) {
                        let t = parseInt(r);
                        t > 0 &&
                          e.setAttribute("http.response_content_length", t);
                      }
                    } else
                      t.error &&
                        e.setStatus({
                          code: r1.SPAN_STATUS_ERROR,
                          message: "internal_error",
                        });
                    e.end();
                  })(i, e),
                  (l = i),
                  (u = e),
                  (t =
                    "object" == typeof (c = a) && null !== c
                      ? c.onRequestSpanEnd
                      : void 0),
                  t?.(l, { headers: u.response?.headers, error: u.error })),
                delete n[r]);
              return;
            }
            let {
                spanOrigin: p = "auto.http.browser",
                propagateTraceparent: d = !1,
              } = "object" == typeof a ? a : { spanOrigin: a },
              f = (0, S.getClient)(),
              h =
                !!(0, H.getActiveSpan)() ||
                (!!f && (0, eN.hasSpanStreamingEnabled)(f)),
              m =
                s && h
                  ? (0, r5.startInactiveSpan)(
                      (function (e, t, r) {
                        if (e.startsWith("data:")) {
                          let n = tq(e);
                          return {
                            name: `${t} ${n}`,
                            attributes: ag(e, void 0, t, r),
                          };
                        }
                        let n = tj(e),
                          a = n ? tF(n) : e;
                        return {
                          name: `${t} ${a}`,
                          attributes: ag(e, n, t, r),
                        };
                      })(o, i, p),
                    )
                  : new rQ.SentryNonRecordingSpan();
            if (
              (s && !h && f?.recordDroppedEvent("no_parent_span", "span"),
              (e.fetchData.__span = m.spanContext().spanId),
              (n[m.spanContext().spanId] = m),
              r(e.fetchData.url))
            ) {
              let t = e.args[0],
                r = { ...(e.args[1] || {}) },
                n = (function (e, t, r, n) {
                  var a, i;
                  let o = ah({ span: r, propagateTraceparent: n }),
                    s = o["sentry-trace"],
                    l = o.baggage,
                    u = o.traceparent;
                  if (!s) return;
                  let c =
                    t.headers || ((0, ei.isRequest)(e) ? e.headers : void 0);
                  if (!c) return { ...o };
                  if (
                    ((a = c),
                    "u" > typeof Headers && (0, ei.isInstanceOf)(a, Headers))
                  ) {
                    let e = new Headers(c);
                    if (
                      (e.get("sentry-trace") || e.set("sentry-trace", s),
                      n &&
                        u &&
                        !e.get("traceparent") &&
                        e.set("traceparent", u),
                      l)
                    ) {
                      let t = e.get("baggage");
                      t
                        ? am(t) || e.set("baggage", `${t},${l}`)
                        : e.set("baggage", l);
                    }
                    return e;
                  }
                  if (
                    Array.isArray((i = c)) &&
                    i.every(
                      (e) =>
                        Array.isArray(e) &&
                        2 === e.length &&
                        "string" == typeof e[0],
                    )
                  ) {
                    let e = [...c];
                    (e.find((e) => "sentry-trace" === e[0]) ||
                      e.push(["sentry-trace", s]),
                      n &&
                        u &&
                        !e.find((e) => "traceparent" === e[0]) &&
                        e.push(["traceparent", u]));
                    let t = c.find(
                      (e) =>
                        "baggage" === e[0] &&
                        "string" == typeof e[1] &&
                        am(e[1]),
                    );
                    return (l && !t && e.push(["baggage", l]), e);
                  }
                  {
                    let e = "sentry-trace" in c ? c["sentry-trace"] : void 0,
                      t = "traceparent" in c ? c.traceparent : void 0,
                      r = "baggage" in c ? c.baggage : void 0,
                      a = r ? (Array.isArray(r) ? [...r] : [r]) : [],
                      i =
                        r && (Array.isArray(r) ? r.find((e) => am(e)) : am(r));
                    l && !i && a.push(l);
                    let o = Object.assign({}, c, {
                      "sentry-trace": e ?? s,
                      baggage: a.length > 0 ? a.join(",") : void 0,
                    });
                    return (n && u && !t && (o.traceparent = u), o);
                  }
                })(t, r, (0, rZ.hasSpansEnabled)() && h ? m : void 0, d);
              n && ((e.args[1] = r), (r.headers = n));
            }
            if (f) {
              let t = {
                input: e.args,
                response: e.response,
                startTimestamp: e.startTimestamp,
                endTimestamp: e.endTimestamp,
              };
              f.emit("beforeOutgoingRequestSpan", m, t);
            }
            return m;
          })(t, u, c, p, { propagateTraceparent: d, onRequestSpanEnd: l });
          if (r) {
            let n = av(t.fetchData.url),
              a = n ? tH(n).host : void 0;
            (r.setAttributes({
              "http.url": n ? tq(n) : void 0,
              "server.address": a,
            }),
              i && aR(r, e),
              s?.(r, { headers: t.headers }));
          }
        }),
        n &&
          tK((t) => {
            let r = (function (e, t, r, n, a, i) {
              let o = e.xhr,
                s = o?.[tV];
              if (!o || o.__sentry_own_request__ || !s) return;
              let { url: l, method: u } = s,
                c = (0, rZ.hasSpansEnabled)() && t(l);
              if (e.endTimestamp) {
                let t = o.__sentry_xhr_span_id__;
                if (!t) return;
                let r = n[t];
                r &&
                  (c &&
                    void 0 !== s.status_code &&
                    ((0, r1.setHttpStatus)(r, s.status_code),
                    r.end(),
                    i?.(r, { headers: aT(ay(o)), error: e.error })),
                  delete n[t]);
                return;
              }
              let p = av(l),
                d = p ? tH(p) : tH(l),
                f = tq(tW(l)),
                h = (0, S.getClient)(),
                m =
                  !!(0, H.getActiveSpan)() ||
                  (!!h && (0, eN.hasSpanStreamingEnabled)(h)),
                g =
                  c && m
                    ? (0, r5.startInactiveSpan)({
                        name: `${u} ${f}`,
                        attributes: {
                          url: tq(l),
                          type: "xhr",
                          "http.method": u,
                          "http.url": p ? tq(p) : void 0,
                          "server.address": d?.host,
                          [F.SEMANTIC_ATTRIBUTE_SENTRY_ORIGIN]:
                            "auto.http.browser",
                          [F.SEMANTIC_ATTRIBUTE_SENTRY_OP]: "http.client",
                          ...(d?.search && { "http.query": d?.search }),
                          ...(d?.hash && { "http.fragment": d?.hash }),
                        },
                      })
                    : new rQ.SentryNonRecordingSpan();
              return (
                c && !m && h?.recordDroppedEvent("no_parent_span", "span"),
                (o.__sentry_xhr_span_id__ = g.spanContext().spanId),
                (n[o.__sentry_xhr_span_id__] = g),
                r(l) &&
                  (function (e, t, r) {
                    let {
                      "sentry-trace": n,
                      baggage: a,
                      traceparent: i,
                    } = ah({ span: t, propagateTraceparent: r });
                    n &&
                      (function (e, t, r, n) {
                        let a = e.__sentry_xhr_v3__?.request_headers;
                        if (!a?.["sentry-trace"] && e.setRequestHeader)
                          try {
                            if (
                              (e.setRequestHeader("sentry-trace", t),
                              n &&
                                !a?.traceparent &&
                                e.setRequestHeader("traceparent", n),
                              r)
                            ) {
                              let t = a?.baggage;
                              (t &&
                                t
                                  .split(",")
                                  .some((e) =>
                                    e.trim().startsWith("sentry-"),
                                  )) ||
                                e.setRequestHeader("baggage", r);
                            }
                          } catch {}
                      })(e, n, a, i);
                  })(o, (0, rZ.hasSpansEnabled)() && m ? g : void 0, a),
                h && h.emit("beforeOutgoingRequestSpan", g, e),
                g
              );
            })(t, u, c, p, d, l);
            r &&
              (i && aR(r, e),
              s?.(r, {
                headers: aT(t.xhr.__sentry_xhr_v3__?.request_headers),
              }));
          }));
    }
    function aR(e, t) {
      let { url: r } = (0, H.spanToJSON)(e).data;
      if (!r || "string" != typeof r) return;
      let n = () => void setTimeout(a);
      if ((0, eN.hasSpanStreamingEnabled)(t)) {
        let t = e.end.bind(e);
        e.end = (e) => {
          let r = e ?? (0, el.timestampInSeconds)(),
            i = !1,
            o = () => {
              i || ((i = !0), setTimeout(a), t(r), clearTimeout(s));
            };
          n = o;
          let s = setTimeout(o, 300);
        };
      }
      let a = nD("resource", ({ entries: t }) => {
        t.forEach((t) => {
          "resource" === t.entryType &&
            "initiatorType" in t &&
            "string" == typeof t.nextHopProtocol &&
            ("fetch" === t.initiatorType ||
              "xmlhttprequest" === t.initiatorType) &&
            t.name.endsWith(r) &&
            (e.setAttributes(n2(t)), n());
        });
      });
    }
    e.s(
      [
        "defaultRequestInstrumentationOptions",
        0,
        aS,
        "instrumentOutgoingRequests",
        0,
        ab,
      ],
      525902,
    );
    let aI =
      /Googlebot|Google-InspectionTool|Storebot-Google|Bingbot|Slurp|DuckDuckBot|Baiduspider|YandexBot|Facebot|facebookexternalhit|LinkedInBot|Twitterbot|Applebot/i;
    function aP() {
      let e = tp.navigator;
      return !!e?.userAgent && aI.test(e.userAgent);
    }
    let aN = {
        ...r2,
        instrumentNavigation: !0,
        instrumentPageLoad: !0,
        markBackgroundSpan: !0,
        enableLongTask: !0,
        enableLongAnimationFrame: !0,
        enableInp: !0,
        ignoreResourceSpans: [],
        ignorePerformanceApiSpans: [],
        detectRedirects: !0,
        linkPreviousTrace: "in-memory",
        consistentTraceSampling: !1,
        enableReportPageLoaded: !1,
        _experiments: {},
        ...aS,
      },
      aO = (e = {}) => {
        let t, r;
        "enableElementTiming" in e &&
          (0, _.consoleSandbox)(() => {
            console.warn(
              "[Sentry] `enableElementTiming` is deprecated and no longer has any effect. Use the standalone `elementTimingIntegration` instead.",
            );
          });
        let n = { name: void 0, source: void 0 },
          a = tp.document,
          {
            enableInp: i,
            enableLongTask: o,
            enableLongAnimationFrame: s,
            _experiments: {
              enableInteractions: l,
              enableStandaloneClsSpans: u,
              enableStandaloneLcpSpans: c,
            },
            beforeStartSpan: p,
            idleTimeout: d,
            finalTimeout: f,
            childSpanTimeout: h,
            markBackgroundSpan: m,
            traceFetch: g,
            traceXHR: y,
            trackFetchStreamPerformance: v,
            shouldCreateSpanForRequest: T,
            enableHTTPTimings: b,
            ignoreResourceSpans: R,
            ignorePerformanceApiSpans: I,
            instrumentPageLoad: P,
            instrumentNavigation: N,
            detectRedirects: O,
            linkPreviousTrace: w,
            consistentTraceSampling: A,
            enableReportPageLoaded: C,
            onRequestSpanStart: L,
            onRequestSpanEnd: M,
          } = { ...aN, ...e },
          U = aP();
        function B(e, t, i = !0) {
          let o = "pageload" === t.op,
            s = t.name,
            l = p ? p(t) : t,
            u = l.attributes || {};
          if (
            (s !== l.name &&
              ((u[F.SEMANTIC_ATTRIBUTE_SENTRY_SOURCE] = "custom"),
              (l.attributes = u)),
            !i)
          ) {
            let e = (0, el.dateTimestampInSeconds)();
            (0, r5.startInactiveSpan)({ ...l, startTime: e }).end(e);
            return;
          }
          ((n.name = l.name),
            (n.source = u[F.SEMANTIC_ATTRIBUTE_SENTRY_SOURCE]));
          let c = r3(l, {
            idleTimeout: d,
            finalTimeout: f,
            childSpanTimeout: h,
            disableAutoFinish: o,
            beforeSpanEnd: (t) => {
              (!(function (e, t) {
                let r = nV(),
                  n = (0, el.browserPerformanceTimeOrigin)();
                if (!r?.getEntries || !n) return;
                let {
                    spanStreamingEnabled: a,
                    ignorePerformanceApiSpans: i,
                    ignoreResourceSpans: o,
                  } = t,
                  s = nK(n),
                  l = r.getEntries(),
                  { op: u, start_timestamp: c } = (0, H.spanToJSON)(e);
                (l.slice(n3).forEach((t) => {
                  let r = nK(t.startTime),
                    n = nK(Math.max(0, t.duration));
                  if ("navigation" !== u || !c || !(s + r < c))
                    switch (t.entryType) {
                      case "navigation":
                        var a, l, p, d, f, h;
                        let m, g, _;
                        ((a = e),
                          (l = t),
                          (p = s),
                          [
                            "unloadEvent",
                            "redirect",
                            "domContentLoadedEvent",
                            "loadEvent",
                            "connect",
                          ].forEach((e) => {
                            n7(a, l, e, p);
                          }),
                          n7(a, l, "secureConnection", p, "TLS/SSL"),
                          n7(a, l, "fetch", p, "cache"),
                          n7(a, l, "domainLookup", p, "DNS"),
                          (d = a),
                          (f = l),
                          (m = (h = p) + nK(f.requestStart)),
                          (g = h + nK(f.responseEnd)),
                          (_ = h + nK(f.responseStart)),
                          f.responseEnd &&
                            (nX(d, m, g, {
                              op: "browser.request",
                              name: f.name,
                              attributes: {
                                [F.SEMANTIC_ATTRIBUTE_SENTRY_ORIGIN]:
                                  "auto.ui.browser.metrics",
                              },
                            }),
                            nX(d, _, g, {
                              op: "browser.response",
                              name: f.name,
                              attributes: {
                                [F.SEMANTIC_ATTRIBUTE_SENTRY_ORIGIN]:
                                  "auto.ui.browser.metrics",
                              },
                            })));
                        break;
                      case "mark":
                      case "paint":
                      case "measure":
                        !(function (e, t, r, n, a, i) {
                          if (
                            (function (e) {
                              if (e?.entryType === "measure")
                                try {
                                  return (
                                    "Components ⚛" === e.detail.devtools.track
                                  );
                                } catch {
                                  return;
                                }
                            })(t) ||
                            (["mark", "measure"].includes(t.entryType) &&
                              (0, x.stringMatchesSomePattern)(t.name, i))
                          )
                            return;
                          let o = nt(!1),
                            s = a + Math.max(r, nK(o ? o.requestStart : 0)),
                            l = a + r,
                            u = l + n,
                            c = {
                              [F.SEMANTIC_ATTRIBUTE_SENTRY_ORIGIN]:
                                "auto.resource.browser.metrics",
                            };
                          (s !== l &&
                            ((c[
                              "sentry.browser.measure_happened_before_request"
                            ] = !0),
                            (c["sentry.browser.measure_start_time"] = s)),
                            (function (e, t) {
                              try {
                                let r = t.detail;
                                if (!r) return;
                                if ("object" == typeof r) {
                                  for (let [t, n] of Object.entries(r))
                                    if (n && (0, ei.isPrimitive)(n))
                                      e[`sentry.browser.measure.detail.${t}`] =
                                        n;
                                    else if (void 0 !== n)
                                      try {
                                        e[
                                          `sentry.browser.measure.detail.${t}`
                                        ] = JSON.stringify(n);
                                      } catch {}
                                  return;
                                }
                                if ((0, ei.isPrimitive)(r)) {
                                  e["sentry.browser.measure.detail"] = r;
                                  return;
                                }
                                try {
                                  e["sentry.browser.measure.detail"] =
                                    JSON.stringify(r);
                                } catch {}
                              } catch {}
                            })(c, t),
                            s <= u &&
                              nX(e, s, u, {
                                name: t.name,
                                op: t.entryType,
                                attributes: c,
                              }));
                        })(e, t, r, n, s, i);
                        break;
                      case "resource":
                        !(function (e, t, r, n, a, i, o) {
                          var s, l;
                          if (
                            "xmlhttprequest" === t.initiatorType ||
                            "fetch" === t.initiatorType
                          )
                            return;
                          let u = t.initiatorType
                            ? `resource.${t.initiatorType}`
                            : "resource.other";
                          if (o?.includes(u)) return;
                          let c = {
                              [F.SEMANTIC_ATTRIBUTE_SENTRY_ORIGIN]:
                                "auto.resource.browser.metrics",
                            },
                            p = tH(r);
                          (p.protocol &&
                            (c["url.scheme"] = p.protocol.split(":").pop()),
                            p.host && (c["server.address"] = p.host),
                            (c["url.same_origin"] = r.includes(
                              tY.location.origin,
                            )),
                            (s = t),
                            (l = c),
                            [
                              ["responseStatus", "http.response.status_code"],
                              ["transferSize", "http.response_transfer_size"],
                              [
                                "encodedBodySize",
                                "http.response_content_length",
                              ],
                              [
                                "decodedBodySize",
                                "http.decoded_response_content_length",
                              ],
                              [
                                "renderBlockingStatus",
                                "resource.render_blocking_status",
                              ],
                              ["deliveryType", "http.response_delivery_type"],
                            ].forEach(([e, t]) => {
                              let r = s[e];
                              null != r &&
                                (("number" == typeof r && r < 0x7fffffff) ||
                                  "string" == typeof r) &&
                                (l[t] = r);
                            }));
                          let d = { ...c, ...n2(t) },
                            f = i + n;
                          nX(e, f, f + a, {
                            name: r.replace(tY.location.origin, ""),
                            op: u,
                            attributes: d,
                          });
                        })(e, t, t.name, r, n, s, o);
                    }
                }),
                  (n3 = Math.max(l.length - 1, 0)),
                  (function (e, t) {
                    let r = tY.navigator;
                    if (!r) return;
                    let n = r.connection;
                    (n &&
                      (n.effectiveType &&
                        e.setAttribute(
                          t
                            ? "network.connection.effective_type"
                            : "effectiveConnectionType",
                          n.effectiveType,
                        ),
                      n.type &&
                        e.setAttribute(
                          t ? "network.connection.type" : "connectionType",
                          n.type,
                        ),
                      nz(n.rtt) &&
                        (t
                          ? e.setAttribute("network.connection.rtt", n.rtt)
                          : "pageload" === (0, H.spanToJSON)(e).op &&
                            (0, r9.setMeasurement)(
                              "connection.rtt",
                              n.rtt,
                              "millisecond",
                            ))),
                      nz(r.deviceMemory) &&
                        (t
                          ? e.setAttribute(
                              "device.memory.estimated_capacity",
                              r.deviceMemory,
                            )
                          : e.setAttribute(
                              "deviceMemory",
                              `${r.deviceMemory} GB`,
                            )),
                      nz(r.hardwareConcurrency) &&
                        (t
                          ? e.setAttribute(
                              "device.processor_count",
                              r.hardwareConcurrency,
                            )
                          : e.setAttribute(
                              "hardwareConcurrency",
                              String(r.hardwareConcurrency),
                            )));
                  })(e, a));
              })(t, {
                ignoreResourceSpans: R,
                ignorePerformanceApiSpans: I,
                spanStreamingEnabled: (0, eN.hasSpanStreamingEnabled)(e),
              }),
                aM(e, void 0));
              let n = (0, S.getCurrentScope)(),
                a = n.getPropagationContext();
              (n.setPropagationContext({
                ...a,
                traceId: c.spanContext().traceId,
                sampled: (0, H.spanIsSampled)(c),
                dsc: (0, ep.getDynamicSamplingContextFromSpan)(t),
              }),
                o && (r = void 0));
            },
            trimIdleSpanEndTimestamp: !C,
          });
          function m() {
            a &&
              ["interactive", "complete"].includes(a.readyState) &&
              e.emit("idleSpanEnableAutoFinish", c);
          }
          (o && C && (r = c),
            aM(e, c),
            o &&
              !C &&
              a &&
              (a.addEventListener("readystatechange", () => {
                m();
              }),
              m()));
        }
        return {
          name: "BrowserTracing",
          setup(e) {
            if (U) {
              t5 &&
                _.debug.log(
                  "[Tracing] Skipping browserTracingIntegration setup for bot user agent.",
                );
              return;
            }
            if (
              (r8(),
              s &&
              E.GLOBAL_OBJ.PerformanceObserver &&
              PerformanceObserver.supportedEntryTypes?.includes(
                "long-animation-frame",
              )
                ? new PerformanceObserver((e) => {
                    let t = (0, H.getActiveSpan)();
                    if (t)
                      for (let r of e.getEntries()) {
                        if (!r.scripts[0]) continue;
                        let e = nK(
                            (0, el.browserPerformanceTimeOrigin)() +
                              r.startTime,
                          ),
                          { start_timestamp: n, op: a } = (0, H.spanToJSON)(t);
                        if ("navigation" === a && n && e < n) continue;
                        let i = nK(r.duration),
                          o = {
                            [F.SEMANTIC_ATTRIBUTE_SENTRY_ORIGIN]:
                              "auto.ui.browser.metrics",
                          },
                          {
                            invoker: s,
                            invokerType: l,
                            sourceURL: u,
                            sourceFunctionName: c,
                            sourceCharPosition: p,
                          } = r.scripts[0];
                        ((o["browser.script.invoker"] = s),
                          (o["browser.script.invoker_type"] = l),
                          u && (o["code.filepath"] = u),
                          c && (o["code.function"] = c),
                          -1 !== p &&
                            (o["browser.script.source_char_position"] = p),
                          nX(t, e, e + i, {
                            name: "Main UI thread blocked",
                            op: "ui.long-animation-frame",
                            attributes: o,
                          }));
                      }
                  }).observe({ type: "long-animation-frame", buffered: !0 })
                : o &&
                  nD("longtask", ({ entries: e }) => {
                    let t = (0, H.getActiveSpan)();
                    if (!t) return;
                    let { op: r, start_timestamp: n } = (0, H.spanToJSON)(t);
                    for (let a of e) {
                      let e = nK(
                          (0, el.browserPerformanceTimeOrigin)() + a.startTime,
                        ),
                        i = nK(a.duration);
                      ("navigation" === r && n && e < n) ||
                        nX(t, e, e + i, {
                          name: "Main UI thread blocked",
                          op: "ui.long-task",
                          attributes: {
                            [F.SEMANTIC_ATTRIBUTE_SENTRY_ORIGIN]:
                              "auto.ui.browser.metrics",
                          },
                        });
                    }
                  }),
              l &&
                nD("event", ({ entries: e }) => {
                  let t = (0, H.getActiveSpan)();
                  if (t) {
                    for (let r of e)
                      if ("click" === r.name) {
                        let e = nK(
                            (0, el.browserPerformanceTimeOrigin)() +
                              r.startTime,
                          ),
                          n = nK(r.duration),
                          a = {
                            name: t1(r.target),
                            op: `ui.interaction.${r.name}`,
                            startTime: e,
                            attributes: {
                              [F.SEMANTIC_ATTRIBUTE_SENTRY_ORIGIN]:
                                "auto.ui.browser.metrics",
                            },
                          },
                          i = tc(r.target);
                        (i && (a.attributes["ui.component_name"] = i),
                          nX(t, e, e + n, a));
                      }
                  }
                }),
              O && a)
            ) {
              let e = () => {
                t = (0, el.timestampInSeconds)();
              };
              (addEventListener("click", e, { capture: !0 }),
                addEventListener("keydown", e, { capture: !0, passive: !0 }));
            }
            function n() {
              let t = e[aL];
              t &&
                !(0, H.spanToJSON)(t).timestamp &&
                (t5 &&
                  _.debug.log(
                    `[Tracing] Finishing current active span with op: ${(0, H.spanToJSON)(t).op}`,
                  ),
                t.setAttribute(
                  F.SEMANTIC_ATTRIBUTE_SENTRY_IDLE_SPAN_FINISH_REASON,
                  "cancelled",
                ),
                t.end());
            }
            (e.on("startNavigationSpan", (r, a) => {
              if ((0, S.getClient)() !== e) return;
              if (a?.isRedirect) {
                (t5 &&
                  _.debug.warn(
                    "[Tracing] Detected redirect, navigation span will not be the root span, but a child span.",
                  ),
                  B(e, { op: "navigation.redirect", ...r }, !1));
                return;
              }
              ((t = void 0),
                n(),
                (0, S.getIsolationScope)().setPropagationContext({
                  traceId: (0, r7.generateTraceId)(),
                  sampleRand: Math.random(),
                  propagationSpanId: (0, rZ.hasSpansEnabled)()
                    ? void 0
                    : (0, r7.generateSpanId)(),
                }));
              let i = (0, S.getCurrentScope)();
              (i.setPropagationContext({
                traceId: (0, r7.generateTraceId)(),
                sampleRand: Math.random(),
                propagationSpanId: (0, rZ.hasSpansEnabled)()
                  ? void 0
                  : (0, r7.generateSpanId)(),
              }),
                i.setSDKProcessingMetadata({ normalizedRequest: void 0 }),
                B(e, {
                  op: "navigation",
                  ...r,
                  parentSpan: null,
                  forceTransaction: !0,
                }));
            }),
              e.on("startPageLoadSpan", (t, r = {}) => {
                if ((0, S.getClient)() !== e) return;
                n();
                let a =
                    r.sentryTrace || aC("sentry-trace") || ax("sentry-trace"),
                  i = r.baggage || aC("baggage") || ax("baggage"),
                  o = (0, r6.propagationContextFromHeaders)(a, i),
                  s = (0, S.getCurrentScope)();
                (s.setPropagationContext(o),
                  (0, rZ.hasSpansEnabled)() ||
                    (s.getPropagationContext().propagationSpanId = (0,
                    r7.generateSpanId)()),
                  s.setSDKProcessingMetadata({ normalizedRequest: tm() }),
                  B(e, { op: "pageload", ...t }));
              }),
              e.on("endPageloadSpan", () => {
                C &&
                  r &&
                  (r.setAttribute(
                    F.SEMANTIC_ATTRIBUTE_SENTRY_IDLE_SPAN_FINISH_REASON,
                    "reportPageLoaded",
                  ),
                  r.end());
              }));
          },
          afterAllSetup(e) {
            var r, a, o, s, p;
            let E;
            if (U) return;
            e.addIntegration &&
              !e.getIntegrationByName?.(al) &&
              e.addIntegration(
                au({
                  ignore: i ? [] : ["inp"],
                  _experiments: {
                    enableStandaloneClsSpans: u,
                    enableStandaloneLcpSpans: c,
                  },
                }),
              );
            let R = tu();
            if (
              ("off" !== w &&
                (function (
                  e,
                  { linkPreviousTrace: t, consistentTraceSampling: r },
                ) {
                  let n = "session-storage" === t,
                    a = n
                      ? (function () {
                          try {
                            let e = tp.sessionStorage?.getItem(ac);
                            return JSON.parse(e);
                          } catch {
                            return;
                          }
                        })()
                      : void 0;
                  e.on("spanStart", (e) => {
                    if ((0, H.getRootSpan)(e) !== e) return;
                    let t = (0, S.getCurrentScope)().getPropagationContext();
                    ((a = (function (e, t, r) {
                      let n = (0, H.spanToJSON)(t),
                        a = {
                          spanContext: t.spanContext(),
                          startTimestamp: n.start_timestamp,
                          sampleRate: (function () {
                            try {
                              let e = Number(
                                n.data?.[
                                  F.SEMANTIC_ATTRIBUTE_SENTRY_SAMPLE_RATE
                                ] ?? r.dsc?.sample_rate,
                              );
                              return Number.isNaN(e) ? 0 : e;
                            } catch {
                              return 0;
                            }
                          })(),
                          sampleRand: r.sampleRand,
                        };
                      if (!e) return a;
                      let i = e.spanContext;
                      return i.traceId === n.trace_id
                        ? e
                        : (Date.now() / 1e3 - e.startTimestamp <= 3600 &&
                            (t5 &&
                              _.debug.log(
                                `Adding previous_trace \`${JSON.stringify(i)}\` link to span \`${JSON.stringify({ op: n.op, ...t.spanContext() })}\``,
                              ),
                            t.addLink({
                              context: i,
                              attributes: {
                                [F.SEMANTIC_LINK_ATTRIBUTE_LINK_TYPE]:
                                  "previous_trace",
                              },
                            }),
                            t.setAttribute(
                              "sentry.previous_trace",
                              `${i.traceId}-${i.spanId}-${+!!ap(i)}`,
                            )),
                          a);
                    })(a, e, t)),
                      n &&
                        (function (e) {
                          try {
                            tp.sessionStorage.setItem(ac, JSON.stringify(e));
                          } catch (e) {
                            t5 &&
                              _.debug.warn(
                                "Could not store previous trace in sessionStorage",
                                e,
                              );
                          }
                        })(a));
                  });
                  let i = !0;
                  r &&
                    e.on("beforeSampling", (e) => {
                      if (!a) return;
                      let t = (0, S.getCurrentScope)(),
                        r = t.getPropagationContext();
                      if (i && r.parentSpanId) {
                        i = !1;
                        return;
                      }
                      (t.setPropagationContext({
                        ...r,
                        dsc: {
                          ...r.dsc,
                          sample_rate: String(a.sampleRate),
                          sampled: String(ap(a.spanContext)),
                        },
                        sampleRand: a.sampleRand,
                      }),
                        (e.parentSampled = ap(a.spanContext)),
                        (e.parentSampleRate = a.sampleRate),
                        (e.spanAttributes = {
                          ...e.spanAttributes,
                          [F.SEMANTIC_ATTRIBUTE_SENTRY_PREVIOUS_TRACE_SAMPLE_RATE]:
                            a.sampleRate,
                        }));
                    });
                })(e, { linkPreviousTrace: w, consistentTraceSampling: A }),
              tp.location)
            ) {
              if (P) {
                let t = (0, el.browserPerformanceTimeOrigin)();
                aw(e, {
                  name: tp.location.pathname,
                  startTime: t ? t / 1e3 : void 0,
                  attributes: {
                    [F.SEMANTIC_ATTRIBUTE_SENTRY_SOURCE]: "url",
                    [F.SEMANTIC_ATTRIBUTE_SENTRY_ORIGIN]:
                      "auto.pageload.browser",
                  },
                });
              }
              N &&
                tQ(({ to: r, from: n }) => {
                  var a, i;
                  let o, s;
                  if (void 0 === n && R?.indexOf(r) !== -1) {
                    R = void 0;
                    return;
                  }
                  R = void 0;
                  let l = tj(r),
                    u = e[aL],
                    c =
                      u &&
                      O &&
                      ((a = u),
                      (i = t),
                      (o = (0, H.spanToJSON)(a)),
                      !(
                        (s = (0, el.dateTimestampInSeconds)()) -
                          o.start_timestamp >
                        1.5
                      ) &&
                        (!i || !(s - i <= 1.5)));
                  aA(
                    e,
                    {
                      name: l?.pathname || tp.location.pathname,
                      attributes: {
                        [F.SEMANTIC_ATTRIBUTE_SENTRY_SOURCE]: "url",
                        [F.SEMANTIC_ATTRIBUTE_SENTRY_ORIGIN]:
                          "auto.navigation.browser",
                      },
                    },
                    { url: r, isRedirect: c },
                  );
                });
            }
            (m &&
              (tp.document
                ? tp.document.addEventListener("visibilitychange", () => {
                    let e = (0, H.getActiveSpan)();
                    if (!e) return;
                    let t = (0, H.getRootSpan)(e);
                    if (tp.document.hidden && t) {
                      let e = "cancelled",
                        { op: r, status: n } = (0, H.spanToJSON)(t);
                      (t5 &&
                        _.debug.log(
                          `[Tracing] Transaction: ${e} -> since tab moved to the background, op: ${r}`,
                        ),
                        n ||
                          t.setStatus({
                            code: r1.SPAN_STATUS_ERROR,
                            message: e,
                          }),
                        t.setAttribute(
                          "sentry.cancellation_reason",
                          "document.hidden",
                        ),
                        t.end());
                    }
                  })
                : t5 &&
                  _.debug.warn(
                    "[Tracing] Could not set up background tab detection due to lack of global document",
                  )),
              l &&
                ((r = e),
                (a = d),
                (o = f),
                (s = h),
                (p = n),
                tp.document &&
                  addEventListener(
                    "click",
                    () => {
                      let e = "ui.action.click",
                        t = (function (e) {
                          return e[aL];
                        })(r);
                      if (
                        t &&
                        ["navigation", "pageload"].includes(
                          (0, H.spanToJSON)(t).op,
                        )
                      ) {
                        t5 &&
                          _.debug.warn(
                            `[Tracing] Did not create ${e} span because a pageload or navigation span is in progress.`,
                          );
                        return;
                      }
                      if (
                        (E &&
                          (E.setAttribute(
                            F.SEMANTIC_ATTRIBUTE_SENTRY_IDLE_SPAN_FINISH_REASON,
                            "interactionInterrupted",
                          ),
                          E.end(),
                          (E = void 0)),
                        !p.name)
                      ) {
                        t5 &&
                          _.debug.warn(
                            `[Tracing] Did not create ${e} transaction because _latestRouteName is missing.`,
                          );
                        return;
                      }
                      E = r3(
                        {
                          name: p.name,
                          op: e,
                          attributes: {
                            [F.SEMANTIC_ATTRIBUTE_SENTRY_SOURCE]:
                              p.source || "url",
                          },
                        },
                        {
                          idleTimeout: a,
                          finalTimeout: o,
                          childSpanTimeout: s,
                        },
                      );
                    },
                    { capture: !0 },
                  )),
              ab(e, {
                traceFetch: g,
                traceXHR: y,
                tracePropagationTargets: e.getOptions().tracePropagationTargets,
                shouldCreateSpanForRequest: T,
                enableHTTPTimings: b,
                onRequestSpanStart: L,
                onRequestSpanEnd: M,
              }),
              v && e.addIntegration(at()));
          },
        };
      };
    function aw(e, t, r) {
      (e.emit("startPageLoadSpan", t, r),
        (0, S.getCurrentScope)().setTransactionName(t.name));
      let n = e[aL];
      return (n && e.emit("afterStartPageLoadSpan", n), n);
    }
    function aA(e, t, r) {
      let { url: n, isRedirect: a } = r || {};
      (e.emit("beforeStartNavigationSpan", t, { isRedirect: a }),
        e.emit("startNavigationSpan", t, { isRedirect: a }));
      let i = (0, S.getCurrentScope)();
      return (
        i.setTransactionName(t.name),
        n &&
          !a &&
          i.setSDKProcessingMetadata({
            normalizedRequest: { ...tm(), url: n },
          }),
        e[aL]
      );
    }
    function aC(e) {
      let t = tp.document,
        r = t?.querySelector(`meta[name=${e}]`);
      return r?.getAttribute("content") || void 0;
    }
    function ax(e) {
      let t = tp.performance?.getEntriesByType?.("navigation")[0],
        r = t?.serverTiming?.find((t) => t.name === e);
      return r?.description;
    }
    let aL = "_sentry_idleSpan";
    function aM(e, t) {
      (0, k.addNonEnumerableProperty)(e, aL, t);
    }
    e.s(
      [
        "browserTracingIntegration",
        0,
        aO,
        "isBotUserAgent",
        0,
        aP,
        "startBrowserTracingNavigationSpan",
        0,
        aA,
        "startBrowserTracingPageLoadSpan",
        0,
        aw,
      ],
      650150,
    );
    let aU = E.GLOBAL_OBJ,
      aB = null,
      aD = new Map(),
      ak = new Map();
    function a$(e) {
      let t = e.split("/").filter(Boolean),
        r = 0;
      for (let e of t)
        if (e.startsWith(":")) {
          let t = e.substring(1);
          t.endsWith("*?")
            ? (r += 1e3)
            : t.endsWith("*")
              ? (r += 100)
              : (r += 10);
        }
      return (t.length > 0 && (r += 1 / t.length), r);
    }
    function aj(e) {
      if (aD.has(e)) return aD.get(e) ?? null;
      try {
        let t = new RegExp(e);
        return (aD.set(e, t), t);
      } catch (t) {
        return (
          rV &&
            _.debug.warn("Could not compile regex", {
              regexString: e,
              error: t,
            }),
          null
        );
      }
    }
    function aF() {
      if (
        !aU?._sentryRouteManifest ||
        "string" != typeof aU._sentryRouteManifest
      )
        return null;
      let e = aU._sentryRouteManifest;
      if (aB && h === e) return aB;
      (aD.clear(), ak.clear());
      let t = { staticRoutes: [], dynamicRoutes: [], isrRoutes: [] };
      try {
        if (
          ((t = JSON.parse(e)),
          !Array.isArray(t.staticRoutes) || !Array.isArray(t.dynamicRoutes))
        )
          return null;
        return ((aB = t), (h = e), t);
      } catch {
        return (rV && _.debug.warn("Could not extract route manifest"), null);
      }
    }
    let aH = (e) => {
      let t = aF();
      if (!t) return;
      let r = e.length > 1 && e.endsWith("/") ? e.slice(0, -1) : e;
      if (ak.has(r)) return ak.get(r);
      let { staticRoutes: n, dynamicRoutes: a } = t;
      if (!Array.isArray(n) || !Array.isArray(a)) return;
      let i = (function (e, t, r) {
        let n = [];
        if (t.some((t) => t.path === e)) return n;
        for (let t of r)
          if (t.regex) {
            let r = aj(t.regex);
            r?.test(e) && n.push(t.path);
          }
        if (!e.startsWith("/:")) {
          for (let t of r)
            if (t.hasOptionalPrefix && t.regex) {
              let r =
                  "/" === e
                    ? "/SENTRY_OPTIONAL_PREFIX"
                    : `/SENTRY_OPTIONAL_PREFIX${e}`,
                a = aj(t.regex);
              a?.test(r) && n.push(t.path);
            }
        }
        return n;
      })(r, n, a).sort((e, t) => a$(e) - a$(t))[0];
      return (ak.set(r, i), i);
    };
    function aW(e) {
      return e.length > 1 && e.endsWith("/") ? e.slice(0, -1) : e;
    }
    let aG = "incomplete-app-router-transaction",
      aq = "router-patch",
      aY = { current: void 0 };
    function az(e) {
      let t = aW(tp.location.pathname),
        r = aH(t),
        n = (0, el.browserPerformanceTimeOrigin)();
      aw(e, {
        name: r ?? t,
        startTime: n ? n / 1e3 : void 0,
        attributes: {
          [F.SEMANTIC_ATTRIBUTE_SENTRY_OP]: "pageload",
          [F.SEMANTIC_ATTRIBUTE_SENTRY_ORIGIN]:
            "auto.pageload.nextjs.app_router_instrumentation",
          [F.SEMANTIC_ATTRIBUTE_SENTRY_SOURCE]: r ? "route" : "url",
        },
      });
    }
    let aX = E.GLOBAL_OBJ,
      aJ = E.GLOBAL_OBJ;
    function aV(e) {
      ((m = (t, r) => {
        let n = g.default.env._sentryBasePath ?? aJ._sentryBasePath,
          a = aW(
            new URL(n && !t.startsWith(n) ? `${n}${t}` : t, tp.location.href)
              .pathname,
          ),
          i = aH(a),
          o = i ?? a;
        "router-patch" === aq && (aq = "transition-start-hook");
        let s = aY.current;
        s
          ? (s.updateName(o),
            s.setAttributes({
              "navigation.type": `router.${r}`,
              [F.SEMANTIC_ATTRIBUTE_SENTRY_SOURCE]: i ? "route" : "url",
            }),
            (aY.current = void 0))
          : aA(e, {
              name: o,
              attributes: {
                [F.SEMANTIC_ATTRIBUTE_SENTRY_OP]: "navigation",
                [F.SEMANTIC_ATTRIBUTE_SENTRY_ORIGIN]:
                  "auto.navigation.nextjs.app_router_instrumentation",
                [F.SEMANTIC_ATTRIBUTE_SENTRY_SOURCE]: i ? "route" : "url",
                "navigation.type": `router.${r}`,
              },
            });
      }),
        tp.addEventListener("popstate", () => {
          let t = aW(tp.location.pathname),
            r = aH(t);
          aY.current?.isRecording()
            ? (aY.current.updateName(r ?? t),
              aY.current.setAttribute(
                F.SEMANTIC_ATTRIBUTE_SENTRY_SOURCE,
                r ? "route" : "url",
              ))
            : (aY.current = aA(e, {
                name: r ?? t,
                attributes: {
                  [F.SEMANTIC_ATTRIBUTE_SENTRY_ORIGIN]:
                    "auto.navigation.nextjs.app_router_instrumentation",
                  [F.SEMANTIC_ATTRIBUTE_SENTRY_SOURCE]: r ? "route" : "url",
                  "navigation.type": "browser.popstate",
                },
              }));
        }));
      let t = !1,
        r = 0,
        n = setInterval(() => {
          r++;
          let a = aX?.next?.router ?? aX?.nd?.router;
          t || r > 500
            ? clearInterval(n)
            : a &&
              (clearInterval(n),
              (t = !0),
              aQ(e, a, aY),
              ["nd", "next"].forEach((t) => {
                let r = aX[t];
                r &&
                  (aX[t] = new Proxy(r, {
                    set: (t, r, n) => (
                      "router" === r &&
                        "object" == typeof n &&
                        null !== n &&
                        aQ(e, n, aY),
                      (t[r] = n),
                      !0
                    ),
                  }));
              }));
        }, 20);
    }
    function aK(e) {
      try {
        return new URL(e, "http://example.com/").pathname;
      } catch {
        return "/";
      }
    }
    let aZ = new WeakSet();
    function aQ(e, t, r) {
      aZ.has(t) ||
        (aZ.add(t),
        ["back", "forward", "push", "replace"].forEach((n) => {
          t?.[n] &&
            (t[n] = new Proxy(t[n], {
              apply(t, a, i) {
                if ("router-patch" !== aq) return t.apply(a, i);
                let o = aG,
                  s = {
                    [F.SEMANTIC_ATTRIBUTE_SENTRY_OP]: "navigation",
                    [F.SEMANTIC_ATTRIBUTE_SENTRY_ORIGIN]:
                      "auto.navigation.nextjs.app_router_instrumentation",
                    [F.SEMANTIC_ATTRIBUTE_SENTRY_SOURCE]: "url",
                  },
                  l = i[0],
                  u = g.default.env._sentryBasePath ?? aJ._sentryBasePath,
                  c =
                    u && "string" == typeof l && !l.startsWith(u)
                      ? `${u}${l}`
                      : l;
                "push" === n
                  ? ((o = aW(aK(c))), (s["navigation.type"] = "router.push"))
                  : "replace" === n
                    ? ((o = aW(aK(c))),
                      (s["navigation.type"] = "router.replace"))
                    : "back" === n
                      ? (s["navigation.type"] = "router.back")
                      : "forward" === n &&
                        (s["navigation.type"] = "router.forward");
                let p = aH(o);
                return (
                  (r.current = aA(e, {
                    name: p ?? o,
                    attributes: {
                      ...s,
                      [F.SEMANTIC_ATTRIBUTE_SENTRY_SOURCE]: p ? "route" : "url",
                    },
                  })),
                  t.apply(a, i)
                );
              },
            }));
        }));
    }
    e.s(
      [
        "INCOMPLETE_APP_ROUTER_INSTRUMENTATION_TRANSACTION_NAME",
        0,
        aG,
        "appRouterInstrumentNavigation",
        0,
        aV,
        "appRouterInstrumentPageLoad",
        0,
        az,
        "captureRouterTransitionStart",
        0,
        function (e, t) {
          m && m(e, t);
        },
      ],
      292052,
    );
    var a0 = e.i(565909);
    let a1 = a0.default.events ? a0.default : a0.default.default;
    function a5(e = {}) {
      let t = aO({
          ...e,
          instrumentNavigation: !1,
          instrumentPageLoad: !1,
          onRequestSpanStart(...t) {
            let [r, { headers: n }] = t;
            return (
              n?.get("next-router-prefetch") &&
                r?.setAttribute("http.request.prefetch", !0),
              e.onRequestSpanStart?.(...t)
            );
          },
        }),
        { instrumentPageLoad: r = !0, instrumentNavigation: n = !0 } = e;
      return {
        ...t,
        afterAllSetup(e) {
          !aP() &&
            (n &&
              (function (e) {
                if (tp.document.getElementById("__NEXT_DATA__"))
                  a1.events.on("routeChangeStart", (t) => {
                    let r,
                      n,
                      a = tW(t),
                      i = (function (e) {
                        let t = tp.__BUILD_MANIFEST?.sortedPages;
                        if (t)
                          return t.find((t) => {
                            let r,
                              n,
                              a,
                              i =
                                ((r = t.split("/")),
                                (n = ""),
                                r[r.length - 1]?.match(/^\[\[\.\.\..+\]\]$/) &&
                                  (r.pop(), (n = "(?:/(.+?))?")),
                                (a = r
                                  .map((e) =>
                                    e
                                      .replace(/^\[\.\.\..+\]$/, "(.+?)")
                                      .replace(/^\[.*\]$/, "([^/]+?)"),
                                  )
                                  .join("/")),
                                RegExp(`^${a}${n}(?:/)?$`));
                            return e.match(i);
                          });
                      })(a);
                    (i ? ((r = i), (n = "route")) : ((r = a), (n = "url")),
                      aA(e, {
                        name: r,
                        attributes: {
                          [F.SEMANTIC_ATTRIBUTE_SENTRY_OP]: "navigation",
                          [F.SEMANTIC_ATTRIBUTE_SENTRY_ORIGIN]:
                            "auto.navigation.nextjs.pages_router_instrumentation",
                          [F.SEMANTIC_ATTRIBUTE_SENTRY_SOURCE]: n,
                        },
                      }));
                  });
                else aV(e);
              })(e),
            t.afterAllSetup(e),
            r &&
              (tp.document.getElementById("__NEXT_DATA__")
                ? (function (e) {
                    let {
                        route: t,
                        params: r,
                        sentryTrace: n,
                        baggage: a,
                      } = (function () {
                        let e,
                          t = tp.document.getElementById("__NEXT_DATA__");
                        if (t?.innerHTML)
                          try {
                            e = JSON.parse(t.innerHTML);
                          } catch {
                            rV &&
                              _.debug.warn("Could not extract __NEXT_DATA__");
                          }
                        if (!e) return {};
                        let r = {},
                          { page: n, query: a, props: i } = e;
                        return (
                          (r.route = n),
                          (r.params = a),
                          i?.pageProps &&
                            ((r.sentryTrace = i.pageProps._sentryTraceData),
                            (r.baggage = i.pageProps._sentryBaggage)),
                          r
                        );
                      })(),
                      i = (0, ad.parseBaggageHeader)(a),
                      o = t || tp.location.pathname;
                    i?.["sentry-transaction"] &&
                      "/_error" === o &&
                      (o = (o = i["sentry-transaction"]).replace(
                        /^(GET|POST|PUT|DELETE|PATCH|HEAD|OPTIONS|TRACE|CONNECT)\s+/i,
                        "",
                      ));
                    let s = (0, el.browserPerformanceTimeOrigin)();
                    aw(
                      e,
                      {
                        name: o,
                        startTime: s ? s / 1e3 : void 0,
                        attributes: {
                          [F.SEMANTIC_ATTRIBUTE_SENTRY_OP]: "pageload",
                          [F.SEMANTIC_ATTRIBUTE_SENTRY_ORIGIN]:
                            "auto.pageload.nextjs.pages_router_instrumentation",
                          [F.SEMANTIC_ATTRIBUTE_SENTRY_SOURCE]: t
                            ? "route"
                            : "url",
                          ...(r && { ...r }),
                        },
                      },
                      { sentryTrace: n, baggage: a },
                    );
                  })(e)
                : az(e)));
        },
      };
    }
    e.s(["browserTracingIntegration", 0, a5], 750253);
    let a2 =
      /^(\S+:\\|\/?)([\s\S]*?)((?:\.{1,2}|[^/\\]+?|)(\.[^./\\]*|))(?:[/\\]*)$/;
    function a3(...e) {
      let t = "",
        r = !1;
      for (let n = e.length - 1; n >= -1 && !r; n--) {
        let a = n >= 0 ? e[n] : "/";
        a && ((t = `${a}/${t}`), (r = "/" === a.charAt(0)));
      }
      return (
        (t = (function (e, t) {
          let r = 0;
          for (let t = e.length - 1; t >= 0; t--) {
            let n = e[t];
            "." === n
              ? e.splice(t, 1)
              : ".." === n
                ? (e.splice(t, 1), r++)
                : r && (e.splice(t, 1), r--);
          }
          if (t) for (; r--;) e.unshift("..");
          return e;
        })(
          t.split("/").filter((e) => !!e),
          !r,
        ).join("/")),
        (r ? "/" : "") + t || "."
      );
    }
    function a4(e) {
      let t = 0;
      for (; t < e.length && "" === e[t]; t++);
      let r = e.length - 1;
      for (; r >= 0 && "" === e[r]; r--);
      return t > r ? [] : e.slice(t, r - t + 1);
    }
    let a8 = w((e = {}) => {
      let t = e.root,
        r = e.prefix || "app:///",
        n = "window" in E.GLOBAL_OBJ && !!E.GLOBAL_OBJ.window,
        a =
          e.iteratee ||
          (function ({ isBrowser: e, root: t, prefix: r }) {
            return (n) => {
              if (!n.filename) return n;
              let a =
                  /^[a-zA-Z]:\\/.test(n.filename) ||
                  (n.filename.includes("\\") && !n.filename.includes("/")),
                i = /^\//.test(n.filename);
              if (e) {
                if (t) {
                  let e = n.filename;
                  0 === e.indexOf(t) && (n.filename = e.replace(t, r));
                }
              } else if (a || i) {
                let e,
                  i,
                  o = a
                    ? n.filename.replace(/^[a-zA-Z]:/, "").replace(/\\/g, "/")
                    : n.filename,
                  s = t
                    ? (function (e, t) {
                        ((e = a3(e).slice(1)), (t = a3(t).slice(1)));
                        let r = a4(e.split("/")),
                          n = a4(t.split("/")),
                          a = Math.min(r.length, n.length),
                          i = a;
                        for (let e = 0; e < a; e++)
                          if (r[e] !== n[e]) {
                            i = e;
                            break;
                          }
                        let o = [];
                        for (let e = i; e < r.length; e++) o.push("..");
                        return (o = o.concat(n.slice(i))).join("/");
                      })(t, o)
                    : ((e =
                        o.length > 1024 ? `<truncated>${o.slice(-1024)}` : o),
                      (i = a2.exec(e)) ? i.slice(1) : [])[2] || "";
                n.filename = `${r}${s}`;
              }
              return n;
            };
          })({ isBrowser: n, root: t, prefix: r });
      return {
        name: "RewriteFrames",
        processEvent(e) {
          let t = e;
          return (
            e.exception &&
              Array.isArray(e.exception.values) &&
              (t = (function (e) {
                try {
                  return {
                    ...e,
                    exception: {
                      ...e.exception,
                      values: e.exception.values.map((e) => {
                        var t;
                        return {
                          ...e,
                          ...(e.stacktrace && {
                            stacktrace: {
                              ...(t = e.stacktrace),
                              frames: t?.frames?.map((e) => a(e)),
                            },
                          }),
                        };
                      }),
                    },
                  };
                } catch {
                  return e;
                }
              })(t)),
            t
          );
        },
      };
    });
    e.s(["rewriteFramesIntegration", 0, a8], 693346);
    let a7 = w(
        ({
          assetPrefix: e,
          basePath: t,
          rewriteFramesAssetPrefixPath: r,
          experimentalThirdPartyOriginStackFrames: n,
        }) => ({
          ...a8({
            iteratee: (a) => {
              if (n) {
                let r =
                  "u" > typeof window && window.location
                    ? window.location.origin
                    : "";
                if (a.filename?.startsWith(r) && !a.filename.endsWith(".js"))
                  return a;
                if (e)
                  a.filename?.startsWith(e) &&
                    (a.filename = a.filename.replace(e, "app://"));
                else if (t)
                  try {
                    let { origin: e } = new URL(a.filename);
                    e === r &&
                      (a.filename = a.filename
                        ?.replace(e, "app://")
                        .replace(t, ""));
                  } catch {}
              } else
                try {
                  let { origin: e } = new URL(a.filename);
                  a.filename = a.filename?.replace(e, "app://").replace(r, "");
                } catch {}
              return (
                n
                  ? (a.filename?.includes("/_next") &&
                      (a.filename = decodeURI(a.filename)),
                    a.filename?.match(
                      /\/_next\/static\/chunks\/(main-|main-app-|polyfills-|webpack-|framework-|framework\.)[0-9a-f]+\.js$/,
                    ) && (a.in_app = !1))
                  : (a.filename?.startsWith("app:///_next") &&
                      (a.filename = decodeURI(a.filename)),
                    a.filename?.match(
                      /^app:\/\/\/_next\/static\/chunks\/(main-|main-app-|polyfills-|webpack-|framework-|framework\.)[0-9a-f]+\.js$/,
                    ) && (a.in_app = !1)),
                a
              );
            },
          }),
          name: "NextjsClientStackFrameNormalization",
        }),
      ),
      a6 = new (class {
        constructor(e) {
          ((this._maxSize = e), (this._cache = new Map()));
        }
        get size() {
          return this._cache.size;
        }
        get(e) {
          let t = this._cache.get(e);
          if (void 0 !== t)
            return (this._cache.delete(e), this._cache.set(e, t), t);
        }
        set(e, t) {
          if (this._cache.size >= this._maxSize) {
            let e = this._cache.keys().next().value;
            this._cache.delete(e);
          }
          this._cache.set(e, t);
        }
        remove(e) {
          let t = this._cache.get(e);
          return (t && this._cache.delete(e), t);
        }
        clear() {
          this._cache.clear();
        }
        keys() {
          return Array.from(this._cache.keys());
        }
        values() {
          let e = [];
          return (this._cache.forEach((t) => e.push(t)), e);
        }
      })(100),
      a9 = E.GLOBAL_OBJ,
      ie = !1,
      it = E.GLOBAL_OBJ;
    e.s(
      [
        "init",
        0,
        function (e) {
          let t, r, n, a, i, o;
          (ie &&
            (0, _.consoleSandbox)(() => {
              console.warn(
                "[@sentry/nextjs] You are calling `Sentry.init()` more than once on the client. This can happen if you have both a `sentry.client.config.ts` and a `instrumentation-client.ts` file with `Sentry.init()` calls. It is recommended to call `Sentry.init()` once in `instrumentation-client.ts`.",
              );
            }),
            (ie = !0),
            !rV &&
              e.debug &&
              (0, _.consoleSandbox)(() => {
                console.warn(
                  "[@sentry/nextjs] You have enabled `debug: true`, but Sentry debug logging was removed from your bundle (likely via `withSentryConfig({ disableLogger: true })` / `webpack.treeshake.removeDebugLogging: true`). Set that option to `false` to see Sentry debug output.",
                );
              }),
            ("u" < typeof __SENTRY_TRACING__ || __SENTRY_TRACING__) &&
              (function () {
                tp.document &&
                  (function (e) {
                    let t = aH(e) || e,
                      r = a6.get(t);
                    if (void 0 !== r) return r;
                    let n = aF();
                    if (
                      !n?.isrRoutes ||
                      !Array.isArray(n.isrRoutes) ||
                      0 === n.isrRoutes.length
                    )
                      return (a6.set(t, !1), !1);
                    let a = n.isrRoutes.includes(t);
                    return (a6.set(t, a), a);
                  })(tp.location.pathname) &&
                  (e("sentry-trace"), e("baggage"));
                function e(e) {
                  try {
                    let t = tp.document.querySelector(`meta[name="${e}"]`);
                    t && t.remove();
                  } catch {}
                }
              })());
          let s = {
            environment:
              e.environment ||
              g.default.env.SENTRY_ENVIRONMENT ||
              ((t = "production"), `vercel-${t}`) ||
              "production",
            defaultIntegrations:
              ((r = rq(e)),
              ("u" < typeof __SENTRY_TRACING__ || __SENTRY_TRACING__) &&
                r.push(a5()),
              (n = it._sentryRewriteFramesAssetPrefixPath || ""),
              (a = g.default.env._sentryAssetPrefix || it._sentryAssetPrefix),
              (i = g.default.env._sentryBasePath || it._sentryBasePath),
              (o =
                "true" ===
                  g.default.env._experimentalThirdPartyOriginStackFrames ||
                "true" === it._experimentalThirdPartyOriginStackFrames),
              r.push(
                a7({
                  assetPrefix: a,
                  basePath: i,
                  rewriteFramesAssetPrefixPath: n,
                  experimentalThirdPartyOriginStackFrames: o,
                }),
              ),
              r),
            release: "98139a012625cd67e75aeec7e1c38ffc54f5717c",
            ...e,
          };
          (!(function (e) {
            let t =
              g.default.env._sentryRewritesTunnelPath ||
              a9._sentryRewritesTunnelPath;
            if (t && e.dsn) {
              let r = (0, Z.dsnFromString)(e.dsn);
              if (!r) return;
              let n = r.host.match(
                /^o(\d+)\.ingest(?:\.([a-z]{2}))?\.sentry\.io$/,
              );
              if (n) {
                let a = n[1],
                  i = n[2],
                  o = `${t}?o=${a}&p=${r.projectId}`;
                (i && (o += `&r=${i}`),
                  (e.tunnel = o),
                  rV && _.debug.log(`Tunneling events to "${o}"`));
              } else
                rV &&
                  _.debug.warn(
                    "Provided DSN is not a Sentry SaaS DSN. Will not tunnel events.",
                  );
            }
          })(s),
            v(s, "nextjs", ["nextjs", "react"]),
            (s.ignoreSpans = [
              ...(s.ignoreSpans || []),
              /^\/404$/,
              RegExp(`^${aG}$`),
            ]));
          let l = rX(s),
            u = (e, t) =>
              rK(t?.originalException) ||
              e.exception?.values?.[0]?.value === "NEXT_REDIRECT"
                ? null
                : e;
          ((u.id = "NextRedirectErrorFilter"), (0, T.addEventProcessor)(u));
          try {
            (0, S.getGlobalScope)().setTag("turbopack", !0);
          } catch {}
          return l;
        },
        "withSentryConfig",
        0,
        function (e) {
          return e;
        },
      ],
      501061,
    );
  },
  535192,
  (e, t, r) => {
    "use strict";
    (e.i(247167),
      Object.defineProperty(r, "__esModule", { value: !0 }),
      Object.defineProperty(r, "addLocale", {
        enumerable: !0,
        get: function () {
          return n;
        },
      }),
      e.r(82823));
    let n = (e, ...t) => e;
    ("function" == typeof r.default ||
      ("object" == typeof r.default && null !== r.default)) &&
      void 0 === r.default.__esModule &&
      (Object.defineProperty(r.default, "__esModule", { value: !0 }),
      Object.assign(r.default, r),
      (t.exports = r.default));
  },
  827018,
  (e, t, r) => {
    "use strict";
    function n(e, t) {
      return e;
    }
    (e.i(247167),
      Object.defineProperty(r, "__esModule", { value: !0 }),
      Object.defineProperty(r, "removeLocale", {
        enumerable: !0,
        get: function () {
          return n;
        },
      }),
      e.r(572463),
      ("function" == typeof r.default ||
        ("object" == typeof r.default && null !== r.default)) &&
        void 0 === r.default.__esModule &&
        (Object.defineProperty(r.default, "__esModule", { value: !0 }),
        Object.assign(r.default, r),
        (t.exports = r.default)));
  },
  885305,
  (e, t, r) => {
    "use strict";
    (e.i(247167),
      Object.defineProperty(r, "__esModule", { value: !0 }),
      Object.defineProperty(r, "detectDomainLocale", {
        enumerable: !0,
        get: function () {
          return n;
        },
      }));
    let n = (...e) => {};
    ("function" == typeof r.default ||
      ("object" == typeof r.default && null !== r.default)) &&
      void 0 === r.default.__esModule &&
      (Object.defineProperty(r.default, "__esModule", { value: !0 }),
      Object.assign(r.default, r),
      (t.exports = r.default));
  },
  741961,
  (e, t, r) => {
    "use strict";
    (e.i(247167),
      Object.defineProperty(r, "__esModule", { value: !0 }),
      Object.defineProperty(r, "resolvePromiseWithTimeout", {
        enumerable: !0,
        get: function () {
          return a;
        },
      }));
    let n = e.r(985886);
    function a(e, t, r) {
      return new Promise((r, a) => {
        let i = !1;
        (e
          .then((e) => {
            ((i = !0), r(e));
          })
          .catch(a),
          (0, n.requestIdleCallback)(() =>
            setTimeout(() => {
              i || a(t);
            }, 3800),
          ));
      });
    }
    ("function" == typeof r.default ||
      ("object" == typeof r.default && null !== r.default)) &&
      void 0 === r.default.__esModule &&
      (Object.defineProperty(r.default, "__esModule", { value: !0 }),
      Object.assign(r.default, r),
      (t.exports = r.default));
  },
  490758,
  (e, t, r) => {
    "use strict";
    let n;
    (e.i(247167), Object.defineProperty(r, "__esModule", { value: !0 }));
    var a = {
      createRouteLoader: function () {
        return E;
      },
      getClientBuildManifest: function () {
        return g;
      },
      isAssetError: function () {
        return h;
      },
      markAssetError: function () {
        return f;
      },
    };
    for (var i in a) Object.defineProperty(r, i, { enumerable: !0, get: a[i] });
    (e.r(555682), e.r(957473));
    let o = e.r(87831),
      s = e.r(985886),
      l = e.r(543369),
      u = e.r(309885),
      c = e.r(741961);
    function p(e, t, r) {
      let n,
        a = t.get(e);
      if (a) return "future" in a ? a.future : Promise.resolve(a);
      let i = new Promise((e) => {
        n = e;
      });
      return (
        t.set(e, { resolve: n, future: i }),
        r
          ? r()
              .then((e) => (n(e), e))
              .catch((r) => {
                throw (t.delete(e), r);
              })
          : i
      );
    }
    let d = Symbol("ASSET_LOAD_ERROR");
    function f(e) {
      return Object.defineProperty(e, d, {});
    }
    function h(e) {
      return e && d in e;
    }
    let m = (function (e) {
      try {
        return (
          (e = document.createElement("link")),
          (!!window.MSInputMethodContext && !!document.documentMode) ||
            e.relList.supports("prefetch")
        );
      } catch {
        return !1;
      }
    })();
    function g() {
      if (self.__BUILD_MANIFEST) return Promise.resolve(self.__BUILD_MANIFEST);
      let e = new Promise((e) => {
        let t = self.__BUILD_MANIFEST_CB;
        self.__BUILD_MANIFEST_CB = () => {
          (e(self.__BUILD_MANIFEST), t && t());
        };
      });
      return (0, c.resolvePromiseWithTimeout)(
        e,
        f(
          Object.defineProperty(
            Error("Failed to load client build manifest"),
            "__NEXT_ERROR_CODE",
            { value: "E273", enumerable: !1, configurable: !0 },
          ),
        ),
        n,
      );
    }
    function _(e, t) {
      return g().then((r) => {
        if (!(t in r))
          throw f(
            Object.defineProperty(
              Error(`Failed to lookup route: ${t}`),
              "__NEXT_ERROR_CODE",
              { value: "E446", enumerable: !1, configurable: !0 },
            ),
          );
        let n = r[t].map((t) => e + "/_next/" + (0, u.encodeURIPath)(t));
        return {
          scripts: n
            .filter((e) => e.endsWith(".js"))
            .map(
              (e) =>
                (0, o.__unsafeCreateTrustedScriptURL)(e) +
                (0, l.getAssetTokenQuery)(),
            ),
          css: n
            .filter((e) => e.endsWith(".css"))
            .map((e) => e + (0, l.getAssetTokenQuery)()),
        };
      });
    }
    function E(e) {
      let t = new Map(),
        r = new Map(),
        a = new Map(),
        i = new Map();
      function o(e) {
        {
          var t;
          let n = r.get(e.toString());
          return n
            ? n
            : document.querySelector(`script[src^="${e}"]`)
              ? Promise.resolve()
              : (r.set(
                  e.toString(),
                  (n = new Promise((r, n) => {
                    (((t = document.createElement("script")).onload = r),
                      (t.onerror = () =>
                        n(
                          f(
                            Object.defineProperty(
                              Error(`Failed to load script: ${e}`),
                              "__NEXT_ERROR_CODE",
                              {
                                value: "E74",
                                enumerable: !1,
                                configurable: !0,
                              },
                            ),
                          ),
                        )),
                      (t.crossOrigin = void 0),
                      (t.src = e),
                      document.body.appendChild(t));
                  })),
                ),
                n);
        }
      }
      function l(e) {
        let t = a.get(e);
        return (
          t ||
            a.set(
              e,
              (t = fetch(e, { credentials: "same-origin" })
                .then((t) => {
                  if (!t.ok)
                    throw Object.defineProperty(
                      Error(`Failed to load stylesheet: ${e}`),
                      "__NEXT_ERROR_CODE",
                      { value: "E189", enumerable: !1, configurable: !0 },
                    );
                  return t.text().then((t) => ({ href: e, content: t }));
                })
                .catch((e) => {
                  throw f(e);
                })),
            ),
          t
        );
      }
      return {
        whenEntrypoint: (e) => p(e, t),
        onEntrypoint(e, r) {
          (r
            ? Promise.resolve()
                .then(() => r())
                .then(
                  (e) => ({ component: (e && e.default) || e, exports: e }),
                  (e) => ({ error: e }),
                )
            : Promise.resolve(void 0)
          ).then((r) => {
            let n = t.get(e);
            n && "resolve" in n
              ? r && (t.set(e, r), n.resolve(r))
              : (r ? t.set(e, r) : t.delete(e), i.delete(e));
          });
        },
        loadRoute(r, a) {
          return p(r, i, () => {
            let i;
            return (0, c.resolvePromiseWithTimeout)(
              _(e, r)
                .then(({ scripts: e, css: n }) =>
                  Promise.all([
                    t.has(r) ? [] : Promise.all(e.map(o)).then((e) => e),
                    Promise.all(n.map(l)),
                  ]),
                )
                .then((e) =>
                  this.whenEntrypoint(r).then((t) => ({
                    entrypoint: t,
                    styles: e[1],
                  })),
                ),
              f(
                Object.defineProperty(
                  Error(`Route did not complete loading: ${r}`),
                  "__NEXT_ERROR_CODE",
                  { value: "E12", enumerable: !1, configurable: !0 },
                ),
              ),
              n,
            )
              .then(({ entrypoint: e, styles: t }) => {
                let r = Object.assign({ styles: t }, e);
                return "error" in e ? e : r;
              })
              .catch((e) => {
                if (a) throw e;
                return { error: e };
              })
              .finally(() => i?.());
          });
        },
        prefetch(t) {
          let r;
          return (r = navigator.connection) &&
            (r.saveData || /2g/.test(r.effectiveType))
            ? Promise.resolve()
            : _(e, t)
                .then((e) =>
                  Promise.all(
                    m
                      ? e.scripts.map((e) => {
                          var t, r, n;
                          return (
                            (t = e.toString()),
                            (r = "script"),
                            new Promise((e, a) => {
                              let i = `
      link[rel="prefetch"][href^="${t}"],
      link[rel="preload"][href^="${t}"],
      script[src^="${t}"]`;
                              if (document.querySelector(i)) return e();
                              ((n = document.createElement("link")),
                                r && (n.as = r),
                                (n.rel = "prefetch"),
                                (n.crossOrigin = void 0),
                                (n.onload = e),
                                (n.onerror = () =>
                                  a(
                                    f(
                                      Object.defineProperty(
                                        Error(`Failed to prefetch: ${t}`),
                                        "__NEXT_ERROR_CODE",
                                        {
                                          value: "E268",
                                          enumerable: !1,
                                          configurable: !0,
                                        },
                                      ),
                                    ),
                                  )),
                                (n.href = t),
                                document.head.appendChild(n));
                            })
                          );
                        })
                      : [],
                  ),
                )
                .then(() => {
                  (0, s.requestIdleCallback)(() =>
                    this.loadRoute(t, !0).catch(() => {}),
                  );
                })
                .catch(() => {});
        },
      };
    }
    ("function" == typeof r.default ||
      ("object" == typeof r.default && null !== r.default)) &&
      void 0 === r.default.__esModule &&
      (Object.defineProperty(r.default, "__esModule", { value: !0 }),
      Object.assign(r.default, r),
      (t.exports = r.default));
  },
  767978,
  (e, t, r) => {
    "use strict";
    (e.i(247167),
      Object.defineProperty(r, "__esModule", { value: !0 }),
      Object.defineProperty(r, "default", {
        enumerable: !0,
        get: function () {
          return i;
        },
      }),
      e.r(555682));
    let n = e.r(843476);
    e.r(271645);
    let a = e.r(90558);
    function i(e) {
      function t(t) {
        return (0, n.jsx)(e, { router: (0, a.useRouter)(), ...t });
      }
      return (
        (t.getInitialProps = e.getInitialProps),
        (t.origGetInitialProps = e.origGetInitialProps),
        t
      );
    }
    ("function" == typeof r.default ||
      ("object" == typeof r.default && null !== r.default)) &&
      void 0 === r.default.__esModule &&
      (Object.defineProperty(r.default, "__esModule", { value: !0 }),
      Object.assign(r.default, r),
      (t.exports = r.default));
  },
  90558,
  (e, t, r) => {
    "use strict";
    Object.defineProperty(r, "__esModule", { value: !0 });
    var n = {
      Router: function () {
        return s.default;
      },
      createRouter: function () {
        return _;
      },
      default: function () {
        return m;
      },
      makePublicRouterInstance: function () {
        return E;
      },
      useRouter: function () {
        return g;
      },
      withRouter: function () {
        return c.default;
      },
    };
    for (var a in n) Object.defineProperty(r, a, { enumerable: !0, get: n[a] });
    let i = e.r(555682),
      o = i._(e.r(271645)),
      s = i._(e.r(509793)),
      l = e.r(65856),
      u = i._(e.r(302023)),
      c = i._(e.r(767978)),
      p = {
        router: null,
        readyCallbacks: [],
        ready(e) {
          if (this.router) return e();
          "u" > typeof window && this.readyCallbacks.push(e);
        },
      },
      d = [
        "pathname",
        "route",
        "query",
        "asPath",
        "components",
        "isFallback",
        "basePath",
        "locale",
        "locales",
        "defaultLocale",
        "isReady",
        "isPreview",
        "isLocaleDomain",
        "domainLocales",
      ],
      f = ["push", "replace", "reload", "back", "prefetch", "beforePopState"];
    function h() {
      if (!p.router)
        throw Object.defineProperty(
          Error(
            'No router instance found.\nYou should only use "next/router" on the client side of your app.\n',
          ),
          "__NEXT_ERROR_CODE",
          { value: "E1044", enumerable: !1, configurable: !0 },
        );
      return p.router;
    }
    (Object.defineProperty(p, "events", { get: () => s.default.events }),
      d.forEach((e) => {
        Object.defineProperty(p, e, { get: () => h()[e] });
      }),
      f.forEach((e) => {
        p[e] = (...t) => h()[e](...t);
      }),
      [
        "routeChangeStart",
        "beforeHistoryChange",
        "routeChangeComplete",
        "routeChangeError",
        "hashChangeStart",
        "hashChangeComplete",
      ].forEach((e) => {
        p.ready(() => {
          s.default.events.on(e, (...t) => {
            let r = `on${e.charAt(0).toUpperCase()}${e.substring(1)}`;
            if (p[r])
              try {
                p[r](...t);
              } catch (e) {
                (console.error(`Error when running the Router event: ${r}`),
                  console.error(
                    (0, u.default)(e)
                      ? `${e.message}
${e.stack}`
                      : e + "",
                  ));
              }
          });
        });
      }));
    let m = p;
    function g() {
      let e = o.default.useContext(l.RouterContext);
      if (!e)
        throw Object.defineProperty(
          Error(
            "NextRouter was not mounted. https://nextjs.org/docs/messages/next-router-not-mounted",
          ),
          "__NEXT_ERROR_CODE",
          { value: "E509", enumerable: !1, configurable: !0 },
        );
      return e;
    }
    function _(...e) {
      return (
        (p.router = new s.default(...e)),
        p.readyCallbacks.forEach((e) => e()),
        (p.readyCallbacks = []),
        p.router
      );
    }
    function E(e) {
      let t = {};
      for (let r of d) {
        if ("object" == typeof e[r]) {
          t[r] = Object.assign(Array.isArray(e[r]) ? [] : {}, e[r]);
          continue;
        }
        t[r] = e[r];
      }
      return (
        (t.events = s.default.events),
        f.forEach((r) => {
          t[r] = (...t) => e[r](...t);
        }),
        t
      );
    }
    ("function" == typeof r.default ||
      ("object" == typeof r.default && null !== r.default)) &&
      void 0 === r.default.__esModule &&
      (Object.defineProperty(r.default, "__esModule", { value: !0 }),
      Object.assign(r.default, r),
      (t.exports = r.default));
  },
  565909,
  (e, t, r) => {
    t.exports = e.r(90558);
  },
  849575,
  (e, t, r) => {
    "use strict";
    (e.i(247167),
      Object.defineProperty(r, "__esModule", { value: !0 }),
      Object.defineProperty(r, "BloomFilter", {
        enumerable: !0,
        get: function () {
          return n;
        },
      }));
    class n {
      constructor(e, t = 1e-4) {
        ((this.numItems = e),
          (this.errorRate = t),
          (this.numBits = Math.ceil(
            -(e * Math.log(t)) / (Math.log(2) * Math.log(2)),
          )),
          (this.numHashes = Math.ceil((this.numBits / e) * Math.log(2))),
          (this.bitArray = Array(this.numBits).fill(0)));
      }
      static from(e, t = 1e-4) {
        let r = new n(e.length, t);
        for (let t of e) r.add(t);
        return r;
      }
      export() {
        return {
          numItems: this.numItems,
          errorRate: this.errorRate,
          numBits: this.numBits,
          numHashes: this.numHashes,
          bitArray: this.bitArray,
        };
      }
      import(e) {
        ((this.numItems = e.numItems),
          (this.errorRate = e.errorRate),
          (this.numBits = e.numBits),
          (this.numHashes = e.numHashes),
          (this.bitArray = e.bitArray));
      }
      add(e) {
        this.getHashValues(e).forEach((e) => {
          this.bitArray[e] = 1;
        });
      }
      contains(e) {
        return this.getHashValues(e).every((e) => this.bitArray[e]);
      }
      getHashValues(e) {
        let t = [];
        for (let r = 1; r <= this.numHashes; r++) {
          let n =
            (function (e) {
              let t = 0;
              for (let r = 0; r < e.length; r++)
                ((t = Math.imul(t ^ e.charCodeAt(r), 0x5bd1e995)),
                  (t ^= t >>> 13),
                  (t = Math.imul(t, 0x5bd1e995)));
              return t >>> 0;
            })(`${e}${r}`) % this.numBits;
          t.push(n);
        }
        return t;
      }
    }
  },
  2160,
  (e, t, r) => {
    "use strict";
    (Object.defineProperty(r, "__esModule", { value: !0 }),
      Object.defineProperty(r, "escapeStringRegexp", {
        enumerable: !0,
        get: function () {
          return i;
        },
      }));
    let n = /[|\\{}()[\]^$+*?.-]/,
      a = /[|\\{}()[\]^$+*?.-]/g;
    function i(e) {
      return n.test(e) ? e.replace(a, "\\$&") : e;
    }
  },
  816565,
  (e, t, r) => {
    "use strict";
    Object.defineProperty(r, "__esModule", { value: !0 });
    var n = {
      getObjectClassLabel: function () {
        return i;
      },
      isPlainObject: function () {
        return o;
      },
    };
    for (var a in n) Object.defineProperty(r, a, { enumerable: !0, get: n[a] });
    function i(e) {
      return Object.prototype.toString.call(e);
    }
    function o(e) {
      if ("[object Object]" !== i(e)) return !1;
      let t = Object.getPrototypeOf(e);
      return null === t || t.hasOwnProperty("isPrototypeOf");
    }
  },
  302023,
  (e, t, r) => {
    "use strict";
    (e.i(247167), Object.defineProperty(r, "__esModule", { value: !0 }));
    var n = {
      default: function () {
        return o;
      },
      getProperError: function () {
        return s;
      },
    };
    for (var a in n) Object.defineProperty(r, a, { enumerable: !0, get: n[a] });
    let i = e.r(816565);
    function o(e) {
      return (
        "object" == typeof e && null !== e && "name" in e && "message" in e
      );
    }
    function s(e) {
      let t;
      return o(e)
        ? e
        : Object.defineProperty(
            Error(
              (0, i.isPlainObject)(e)
                ? ((t = new WeakSet()),
                  JSON.stringify(e, (e, r) => {
                    if ("object" == typeof r && null !== r) {
                      if (t.has(r)) return "[Circular]";
                      t.add(r);
                    }
                    return r;
                  }))
                : e + "",
            ),
            "__NEXT_ERROR_CODE",
            { value: "E394", enumerable: !1, configurable: !0 },
          );
    }
  },
  509793,
  (e, t, r) => {
    "use strict";
    (e.i(247167), Object.defineProperty(r, "__esModule", { value: !0 }));
    var n = {
      createKey: function () {
        return J;
      },
      default: function () {
        return Z;
      },
      matchesMiddleware: function () {
        return F;
      },
    };
    for (var a in n) Object.defineProperty(r, a, { enumerable: !0, get: n[a] });
    let i = e.r(555682),
      o = e.r(190809),
      s = e.r(938281),
      l = e.r(490758),
      u = e.r(479520),
      c = o._(e.r(302023)),
      p = e.r(881672),
      d = e.r(927711),
      f = i._(e.r(226098)),
      h = e.r(718967),
      m = e.r(285777),
      g = e.r(722783),
      _ = e.r(841820),
      E = e.r(862735),
      y = e.r(795640),
      v = e.r(195057);
    e.r(885305);
    let T = e.r(572463),
      S = e.r(535192),
      b = e.r(827018),
      R = e.r(387250),
      I = e.r(405550),
      P = e.r(652817),
      N = e.r(57192),
      O = e.r(210648),
      w = e.r(283605),
      A = e.r(230283),
      C = e.r(865941),
      x = e.r(573668),
      L = e.r(82604),
      M = e.r(18556),
      U = e.r(51506),
      B = e.r(491915),
      D = e.r(663416),
      k = e.r(543369),
      $ = e.r(948277);
    function j() {
      return Object.assign(
        Object.defineProperty(Error("Route Cancelled"), "__NEXT_ERROR_CODE", {
          value: "E315",
          enumerable: !1,
          configurable: !0,
        }),
        { cancelled: !0 },
      );
    }
    async function F(e) {
      let t = await Promise.resolve(e.router.pageLoader.getMiddleware());
      if (!t) return !1;
      let { pathname: r } = (0, T.parsePath)(e.asPath),
        n = (0, P.hasBasePath)(r) ? (0, R.removeBasePath)(r) : r,
        a = (0, I.addBasePath)((0, S.addLocale)(n, e.locale));
      return t.some((e) => new RegExp(e.regexp).test(a));
    }
    function H(e) {
      let t = (0, h.getLocationOrigin)();
      return e.startsWith(t) ? e.substring(t.length) : e;
    }
    function W(e, t, r) {
      let [n, a] = (0, N.resolveHref)(e, t, !0),
        i = (0, h.getLocationOrigin)(),
        o = n.startsWith(i),
        s = a && a.startsWith(i);
      ((n = H(n)), (a = a ? H(a) : a));
      let l = o ? n : (0, I.addBasePath)(n),
        u = r ? H((0, N.resolveHref)(e, r)) : a || n;
      return { url: l, as: s ? u : (0, I.addBasePath)(u) };
    }
    function G(e, t) {
      let r = (0, s.removeTrailingSlash)((0, p.denormalizePagePath)(e));
      return "/404" === r || "/_error" === r
        ? e
        : (t.includes(r) ||
            t.some((t) => {
              if (
                (0, m.isDynamicRoute)(t) &&
                (0, E.getRouteRegex)(t).re.test(r)
              )
                return ((e = t), !0);
            }),
          (0, s.removeTrailingSlash)(e));
    }
    async function q(e) {
      if (!(await F(e)) || !e.fetchData) return null;
      let t = await e.fetchData(),
        r = await (function (e, t, r) {
          let n = {
              basePath: r.router.basePath,
              i18n: { locales: r.router.locales },
              trailingSlash: !1,
            },
            a = t.headers.get("x-nextjs-rewrite"),
            i = a || t.headers.get("x-nextjs-matched-path"),
            o = t.headers.get(D.MATCHED_PATH_HEADER);
          if (
            (!o ||
              i ||
              o.includes("__next_data_catchall") ||
              o.includes("/_error") ||
              o.includes("/404") ||
              (i = o),
            i)
          ) {
            if (i.startsWith("/")) {
              let t = (0, g.parseRelativeUrl)(i),
                o = (0, w.getNextPathnameInfo)(t.pathname, {
                  nextConfig: n,
                  parseData: !0,
                }),
                u = (0, s.removeTrailingSlash)(o.pathname);
              return Promise.all([
                r.router.pageLoader.getPageList(),
                (0, l.getClientBuildManifest)(),
              ]).then(([i, { __rewrites: s }]) => {
                let l = (0, S.addLocale)(o.pathname, o.locale);
                if (
                  (0, m.isDynamicRoute)(l) ||
                  (!a &&
                    i.includes(
                      (0, d.normalizeLocalePath)(
                        (0, R.removeBasePath)(l),
                        r.router.locales,
                      ).pathname,
                    ))
                ) {
                  let r = (0, w.getNextPathnameInfo)(
                    (0, g.parseRelativeUrl)(e).pathname,
                    {
                      nextConfig: {
                        basePath: n.basePath,
                        trailingSlash: n.trailingSlash,
                      },
                      parseData: !0,
                    },
                  );
                  t.pathname = l = (0, I.addBasePath)(r.pathname);
                }
                if (!i.includes(u)) {
                  let e = G(u, i);
                  e !== u && (u = e);
                }
                let c = i.includes(u)
                  ? u
                  : G(
                      (0, d.normalizeLocalePath)(
                        (0, R.removeBasePath)(t.pathname),
                        r.router.locales,
                      ).pathname,
                      i,
                    );
                if ((0, m.isDynamicRoute)(c)) {
                  let e = (0, _.getRouteMatcher)((0, E.getRouteRegex)(c))(l);
                  Object.assign(t.query, e || {});
                }
                return { type: "rewrite", parsedAs: t, resolvedHref: c };
              });
            }
            let t = (0, T.parsePath)(e),
              o = (0, A.formatNextPathnameInfo)({
                ...(0, w.getNextPathnameInfo)(t.pathname, {
                  nextConfig: n,
                  parseData: !0,
                }),
                defaultLocale: r.router.defaultLocale,
                buildId: "",
              });
            return Promise.resolve({
              type: "redirect-external",
              destination: `${o}${t.query}${t.hash}`,
            });
          }
          let u = t.headers.get("x-nextjs-redirect");
          if (u) {
            if (u.startsWith("/")) {
              let e = (0, T.parsePath)(u),
                t = (0, A.formatNextPathnameInfo)({
                  ...(0, w.getNextPathnameInfo)(e.pathname, {
                    nextConfig: n,
                    parseData: !0,
                  }),
                  defaultLocale: r.router.defaultLocale,
                  buildId: "",
                });
              return Promise.resolve({
                type: "redirect-internal",
                newAs: `${t}${e.query}${e.hash}`,
                newUrl: `${t}${e.query}${e.hash}`,
              });
            }
            return Promise.resolve({
              type: "redirect-external",
              destination: u,
            });
          }
          return Promise.resolve({ type: "next" });
        })(t.dataHref, t.response, e);
      return {
        dataHref: t.dataHref,
        json: t.json,
        response: t.response,
        text: t.text,
        cacheKey: t.cacheKey,
        effect: r,
      };
    }
    let Y = Symbol("SSG_DATA_NOT_FOUND");
    function z(e) {
      try {
        return JSON.parse(e);
      } catch (e) {
        return null;
      }
    }
    function X({
      dataHref: e,
      inflightCache: t,
      isPrefetch: r,
      hasMiddleware: n,
      isServerRender: a,
      parseJSON: i,
      persistCache: o,
      isBackground: s,
      unstable_skipClientCache: u,
    }) {
      let { href: c } = new URL(e, window.location.href),
        p = (0, k.getDeploymentId)(),
        d = (s) =>
          (function e(t, r, n) {
            return fetch(t, {
              credentials: "same-origin",
              method: n.method || "GET",
              headers: Object.assign({}, n.headers, { "x-nextjs-data": "1" }),
            }).then((a) =>
              !a.ok && r > 1 && a.status >= 500 ? e(t, r - 1, n) : a,
            );
          })(e, a ? 3 : 1, {
            headers: Object.assign(
              {},
              r ? { purpose: "prefetch" } : {},
              r && n ? { "x-middleware-prefetch": "1" } : {},
              p ? { "x-deployment-id": p } : {},
            ),
            method: s?.method ?? "GET",
          })
            .then((t) =>
              t.ok && s?.method === "HEAD"
                ? { dataHref: e, response: t, text: "", json: {}, cacheKey: c }
                : t.text().then((r) => {
                    if (!t.ok) {
                      if (n && [301, 302, 307, 308].includes(t.status))
                        return {
                          dataHref: e,
                          response: t,
                          text: r,
                          json: {},
                          cacheKey: c,
                        };
                      if (404 === t.status && z(r)?.notFound)
                        return {
                          dataHref: e,
                          json: { notFound: Y },
                          response: t,
                          text: r,
                          cacheKey: c,
                        };
                      let i = Object.defineProperty(
                        Error("Failed to load static props"),
                        "__NEXT_ERROR_CODE",
                        { value: "E124", enumerable: !1, configurable: !0 },
                      );
                      throw (a || (0, l.markAssetError)(i), i);
                    }
                    let o = t.headers.get(D.NEXT_NAV_DEPLOYMENT_ID_HEADER);
                    if (null != o && o !== p) {
                      let e = Object.defineProperty(
                        Error(
                          "Loaded static props were from an outdated deployment, forcing a hard reload",
                        ),
                        "__NEXT_ERROR_CODE",
                        { value: "E989", enumerable: !1, configurable: !0 },
                      );
                      throw (a || (0, l.markAssetError)(e), e);
                    }
                    return {
                      dataHref: e,
                      json: i ? z(r) : null,
                      response: t,
                      text: r,
                      cacheKey: c,
                    };
                  }),
            )
            .then(
              (e) => (
                (o &&
                  "no-cache" !==
                    e.response.headers.get("x-middleware-cache")) ||
                  delete t[c],
                e
              ),
            )
            .catch((e) => {
              throw (
                u || delete t[c],
                ("Failed to fetch" === e.message ||
                  "NetworkError when attempting to fetch resource." ===
                    e.message ||
                  "Load failed" === e.message) &&
                  (0, l.markAssetError)(e),
                e
              );
            });
      return u && o
        ? d({}).then(
            (e) => (
              "no-cache" !== e.response.headers.get("x-middleware-cache") &&
                (t[c] = Promise.resolve(e)),
              e
            ),
          )
        : void 0 !== t[c]
          ? t[c]
          : (t[c] = d(s ? { method: "HEAD" } : {}));
    }
    function J() {
      return Math.random().toString(36).slice(2, 10);
    }
    function V({ url: e, router: t }) {
      if (e === (0, I.addBasePath)((0, S.addLocale)(t.asPath, t.locale)))
        throw Object.defineProperty(
          Error(
            `Invariant: attempted to hard navigate to the same URL ${e} ${location.href}`,
          ),
          "__NEXT_ERROR_CODE",
          { value: "E282", enumerable: !1, configurable: !0 },
        );
      window.location.href = e;
    }
    let K = ({ route: e, router: t }) => {
      let r = !1,
        n = (t.clc = () => {
          r = !0;
        });
      return () => {
        if (r) {
          let t = Object.defineProperty(
            Error(`Abort fetching component for route: "${e}"`),
            "__NEXT_ERROR_CODE",
            { value: "E483", enumerable: !1, configurable: !0 },
          );
          throw ((t.cancelled = !0), t);
        }
        n === t.clc && (t.clc = null);
      };
    };
    class Z {
      static {
        this.events = (0, f.default)();
      }
      constructor(
        e,
        t,
        r,
        {
          initialProps: n,
          pageLoader: a,
          App: i,
          wrapApp: o,
          Component: l,
          err: u,
          subscription: c,
          isFallback: p,
          locale: d,
          locales: f,
          defaultLocale: _,
          domainLocales: E,
          isPreview: y,
        },
      ) {
        ((this.sdc = {}),
          (this.sbc = {}),
          (this.isFirstPopStateEvent = !0),
          (this._key = J()),
          (this.onPopState = (e) => {
            let t,
              { isFirstPopStateEvent: r } = this;
            this.isFirstPopStateEvent = !1;
            let n = e.state;
            if (!n) {
              let { pathname: e, query: t } = this;
              this.changeState(
                "replaceState",
                (0, v.formatWithValidation)({
                  pathname: (0, I.addBasePath)(e),
                  query: t,
                }),
                (0, h.getURL)(),
              );
              return;
            }
            if (n.__NA) return void window.location.reload();
            if (
              !n.__N ||
              (r && this.locale === n.options.locale && n.as === this.asPath)
            )
              return;
            let { url: a, as: i, options: o, key: s } = n;
            this._key = s;
            let { pathname: l } = (0, g.parseRelativeUrl)(a);
            (this.isSsr &&
              i === (0, I.addBasePath)(this.asPath) &&
              l === (0, I.addBasePath)(this.pathname)) ||
              ((!this._bps || this._bps(n)) &&
                this.change(
                  "replaceState",
                  a,
                  i,
                  Object.assign({}, o, {
                    shallow: o.shallow && this._shallow,
                    locale: o.locale || this.defaultLocale,
                    _h: 0,
                  }),
                  t,
                ));
          }));
        const T = (0, s.removeTrailingSlash)(e);
        ((this.components = {}),
          "/_error" !== e &&
            (this.components[T] = {
              Component: l,
              initial: !0,
              props: n,
              err: u,
              __N_SSG: n && n.__N_SSG,
              __N_SSP: n && n.__N_SSP,
            }),
          (this.components["/_app"] = { Component: i, styleSheets: [] }),
          (this.events = Z.events),
          (this.pageLoader = a));
        const S = (0, m.isDynamicRoute)(e) && self.__NEXT_DATA__.autoExport;
        if (
          ((this.basePath = ""),
          (this.sub = c),
          (this.clc = null),
          (this._wrapApp = o),
          (this.isSsr = !0),
          (this.isLocaleDomain = !1),
          (this.isReady = !!(
            self.__NEXT_DATA__.gssp ||
            self.__NEXT_DATA__.gip ||
            self.__NEXT_DATA__.isExperimentalCompile ||
            (self.__NEXT_DATA__.appGip && !self.__NEXT_DATA__.gsp) ||
            (!S && !self.location.search)
          )),
          (this.state = {
            route: T,
            pathname: e,
            query: t,
            asPath: S ? e : r,
            isPreview: !!y,
            locale: void 0,
            isFallback: p,
          }),
          (this._initialMatchesMiddlewarePromise = Promise.resolve(!1)),
          "u" > typeof window)
        ) {
          if (!r.startsWith("//")) {
            const n = { locale: d },
              a = (0, h.getURL)();
            this._initialMatchesMiddlewarePromise = F({
              router: this,
              locale: d,
              asPath: a,
            }).then(
              (i) => (
                (n._shouldResolveHref = r !== e),
                this.changeState(
                  "replaceState",
                  i
                    ? a
                    : (0, v.formatWithValidation)({
                        pathname: (0, I.addBasePath)(e),
                        query: t,
                      }),
                  a,
                  n,
                ),
                i
              ),
            );
          }
          window.addEventListener("popstate", this.onPopState);
        }
      }
      reload() {
        window.location.reload();
      }
      back() {
        window.history.back();
      }
      forward() {
        window.history.forward();
      }
      push(e, t, r = {}) {
        if (
          (0, $.isJavaScriptURLString)(e.toString()) ||
          (t && (0, $.isJavaScriptURLString)(t.toString()))
        )
          throw Object.defineProperty(
            Error(
              "Next.js has blocked a javascript: URL as a security precaution.",
            ),
            "__NEXT_ERROR_CODE",
            { value: "E978", enumerable: !1, configurable: !0 },
          );
        return (
          ({ url: e, as: t } = W(this, e, t)),
          this.change("pushState", e, t, r)
        );
      }
      replace(e, t, r = {}) {
        if (
          (0, $.isJavaScriptURLString)(e.toString()) ||
          (t && (0, $.isJavaScriptURLString)(t.toString()))
        )
          throw Object.defineProperty(
            Error(
              "Next.js has blocked a javascript: URL as a security precaution.",
            ),
            "__NEXT_ERROR_CODE",
            { value: "E978", enumerable: !1, configurable: !0 },
          );
        return (
          ({ url: e, as: t } = W(this, e, t)),
          this.change("replaceState", e, t, r)
        );
      }
      async _bfl(t, r, n, a) {
        {
          if (!this._bfl_s && !this._bfl_d) {
            let r,
              i,
              { BloomFilter: o } = e.r(849575);
            try {
              ({ __routerFilterStatic: r, __routerFilterDynamic: i } = await (0,
              l.getClientBuildManifest)());
            } catch (e) {
              if ((console.error(e), a)) return !0;
              return (
                V({
                  url: (0, I.addBasePath)(
                    (0, S.addLocale)(t, n || this.locale, this.defaultLocale),
                  ),
                  router: this,
                }),
                new Promise(() => {})
              );
            }
            let s = {
              numItems: 203,
              errorRate: 1e-4,
              numBits: 3892,
              numHashes: 14,
              bitArray: [
                0, 1, 0, 1, 0, 1, 0, 1, 1, 0, 0, 0, 0, 0, 0, 1, 1, 1, 1, 1, 1,
                1, 1, 0, 1, 1, 0, 0, 0, 1, 0, 1, 1, 1, 1, 0, 1, 1, 1, 1, 1, 0,
                0, 1, 1, 1, 0, 0, 1, 1, 1, 1, 1, 1, 1, 0, 1, 0, 0, 0, 0, 0, 1,
                1, 1, 0, 1, 1, 1, 0, 0, 1, 0, 0, 1, 1, 0, 1, 1, 0, 1, 0, 0, 0,
                0, 1, 1, 0, 1, 1, 1, 1, 0, 0, 1, 1, 1, 0, 1, 0, 0, 1, 1, 1, 0,
                0, 0, 1, 0, 1, 0, 0, 1, 0, 0, 0, 0, 0, 0, 1, 0, 0, 1, 0, 0, 0,
                1, 1, 0, 1, 1, 0, 1, 1, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 1, 1, 0,
                0, 1, 1, 1, 0, 0, 0, 1, 1, 0, 1, 1, 1, 1, 1, 0, 0, 1, 1, 1, 1,
                0, 1, 1, 0, 1, 0, 0, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 0, 0, 1, 1,
                0, 1, 0, 0, 1, 1, 0, 0, 0, 0, 1, 0, 1, 1, 0, 0, 1, 1, 1, 1, 0,
                1, 1, 1, 1, 1, 1, 1, 1, 0, 0, 0, 1, 0, 1, 0, 0, 0, 0, 0, 0, 0,
                1, 1, 0, 0, 1, 1, 1, 0, 0, 0, 1, 0, 1, 0, 0, 1, 0, 1, 1, 1, 0,
                1, 0, 0, 0, 0, 1, 0, 0, 1, 0, 1, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0,
                1, 1, 1, 0, 1, 1, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 1, 1, 0, 0, 1,
                0, 0, 1, 1, 1, 0, 1, 0, 0, 0, 0, 1, 0, 1, 0, 0, 0, 1, 0, 1, 0,
                1, 0, 0, 1, 1, 1, 1, 0, 0, 1, 1, 1, 0, 1, 1, 0, 1, 1, 1, 1, 1,
                1, 1, 1, 0, 0, 0, 1, 1, 0, 0, 0, 1, 0, 1, 1, 1, 1, 1, 1, 1, 0,
                1, 0, 0, 1, 1, 0, 1, 0, 1, 0, 0, 0, 1, 0, 1, 1, 1, 1, 0, 0, 1,
                1, 1, 0, 0, 1, 1, 1, 0, 1, 1, 1, 1, 1, 0, 0, 0, 1, 1, 0, 0, 0,
                0, 0, 0, 1, 0, 0, 0, 1, 0, 1, 1, 0, 1, 1, 1, 1, 1, 1, 0, 0, 0,
                1, 0, 0, 1, 1, 1, 0, 1, 1, 1, 1, 0, 1, 1, 1, 1, 1, 0, 1, 0, 0,
                1, 0, 1, 0, 0, 1, 1, 0, 1, 0, 0, 0, 0, 1, 0, 1, 0, 0, 0, 0, 1,
                1, 0, 1, 1, 1, 0, 0, 1, 0, 0, 1, 1, 1, 1, 1, 0, 0, 1, 0, 0, 0,
                0, 1, 1, 0, 1, 1, 0, 1, 0, 1, 1, 1, 1, 0, 1, 1, 0, 0, 0, 1, 1,
                0, 1, 1, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 1, 0, 0, 0, 1, 1, 1, 1,
                1, 1, 1, 1, 1, 0, 0, 0, 0, 1, 0, 0, 0, 1, 1, 1, 0, 0, 1, 0, 0,
                0, 1, 1, 1, 0, 1, 1, 0, 0, 1, 1, 0, 1, 0, 0, 1, 0, 0, 0, 0, 1,
                1, 0, 0, 1, 0, 1, 0, 1, 1, 1, 0, 0, 1, 0, 0, 1, 0, 0, 0, 1, 1,
                1, 0, 1, 0, 0, 1, 0, 0, 0, 1, 1, 1, 1, 0, 0, 0, 0, 1, 1, 0, 1,
                1, 1, 0, 0, 0, 1, 0, 1, 0, 1, 1, 1, 0, 0, 1, 1, 0, 1, 0, 1, 1,
                0, 1, 1, 1, 1, 0, 1, 1, 0, 0, 0, 1, 0, 0, 1, 0, 0, 0, 1, 1, 1,
                1, 1, 1, 0, 0, 1, 0, 1, 1, 0, 1, 1, 1, 1, 1, 0, 1, 1, 0, 1, 1,
                1, 0, 0, 0, 1, 0, 1, 0, 1, 1, 1, 0, 0, 0, 0, 1, 1, 1, 0, 1, 0,
                0, 1, 0, 0, 0, 1, 1, 0, 1, 1, 0, 1, 1, 1, 0, 1, 0, 0, 0, 0, 0,
                0, 0, 1, 1, 1, 1, 0, 0, 0, 0, 0, 1, 0, 0, 0, 1, 1, 0, 0, 1, 0,
                0, 0, 1, 0, 1, 1, 0, 0, 0, 1, 0, 0, 1, 0, 1, 0, 1, 1, 1, 1, 0,
                0, 0, 0, 0, 0, 1, 1, 1, 0, 1, 1, 1, 1, 1, 1, 0, 1, 0, 0, 0, 1,
                1, 1, 1, 1, 0, 0, 0, 0, 1, 1, 1, 1, 0, 1, 1, 1, 1, 0, 1, 1, 0,
                1, 1, 0, 1, 1, 0, 0, 0, 1, 0, 0, 1, 0, 0, 1, 1, 0, 0, 0, 0, 0,
                1, 1, 0, 1, 0, 1, 1, 1, 0, 1, 1, 0, 1, 0, 1, 1, 0, 0, 1, 0, 0,
                1, 1, 0, 0, 0, 0, 1, 1, 1, 0, 1, 1, 1, 0, 1, 1, 1, 1, 1, 1, 1,
                0, 1, 1, 0, 0, 0, 1, 0, 1, 1, 0, 1, 1, 1, 0, 1, 0, 0, 0, 0, 0,
                0, 1, 1, 0, 1, 1, 0, 1, 0, 1, 0, 1, 0, 0, 1, 1, 0, 0, 1, 0, 1,
                1, 1, 1, 1, 0, 1, 1, 0, 1, 0, 1, 1, 1, 1, 0, 0, 1, 0, 1, 0, 0,
                1, 1, 1, 1, 1, 1, 0, 1, 0, 0, 1, 1, 0, 1, 0, 1, 0, 0, 1, 1, 1,
                1, 1, 1, 1, 1, 1, 1, 0, 0, 1, 1, 1, 0, 1, 0, 1, 0, 0, 0, 0, 1,
                1, 1, 1, 1, 1, 1, 1, 1, 0, 1, 0, 1, 1, 1, 1, 0, 0, 0, 0, 0, 0,
                1, 0, 0, 0, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 1, 1, 0, 0, 1, 0, 0,
                0, 1, 1, 0, 0, 0, 1, 0, 1, 1, 1, 0, 0, 1, 0, 1, 0, 0, 1, 1, 0,
                0, 1, 1, 1, 1, 0, 1, 1, 1, 0, 1, 1, 1, 1, 1, 0, 0, 0, 1, 0, 0,
                1, 0, 1, 1, 0, 0, 1, 1, 0, 0, 1, 1, 0, 1, 0, 0, 0, 0, 0, 0, 0,
                1, 0, 0, 1, 0, 1, 1, 1, 1, 0, 1, 0, 1, 1, 1, 0, 0, 0, 0, 1, 1,
                1, 0, 0, 0, 1, 0, 1, 1, 1, 0, 1, 1, 0, 1, 1, 1, 0, 1, 0, 1, 0,
                0, 0, 0, 0, 0, 0, 0, 1, 0, 1, 1, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0,
                0, 0, 1, 0, 0, 1, 1, 0, 1, 1, 1, 1, 1, 0, 1, 0, 1, 1, 1, 1, 1,
                1, 1, 1, 1, 1, 1, 0, 0, 0, 0, 0, 1, 0, 1, 1, 1, 1, 1, 0, 1, 1,
                1, 1, 1, 1, 1, 0, 1, 1, 0, 1, 1, 1, 0, 0, 0, 0, 0, 1, 0, 1, 1,
                0, 1, 0, 1, 0, 0, 0, 0, 0, 1, 1, 1, 1, 1, 0, 1, 1, 1, 0, 1, 1,
                1, 1, 0, 0, 0, 1, 1, 1, 0, 0, 0, 1, 1, 1, 0, 1, 1, 0, 0, 1, 1,
                0, 0, 0, 1, 1, 1, 0, 1, 0, 0, 0, 1, 1, 1, 0, 0, 1, 1, 1, 1, 0,
                1, 1, 1, 1, 0, 0, 1, 1, 1, 0, 1, 0, 0, 1, 1, 1, 1, 0, 1, 0, 1,
                0, 0, 1, 0, 1, 1, 0, 1, 1, 1, 1, 0, 0, 1, 1, 1, 1, 1, 0, 1, 0,
                0, 1, 0, 1, 1, 0, 1, 1, 0, 0, 1, 0, 0, 0, 1, 1, 1, 1, 1, 1, 1,
                1, 1, 0, 0, 1, 0, 0, 1, 1, 1, 0, 1, 0, 0, 0, 1, 1, 1, 1, 0, 0,
                1, 1, 1, 1, 1, 1, 1, 0, 1, 1, 0, 1, 0, 0, 1, 1, 1, 1, 1, 0, 1,
                1, 1, 0, 1, 0, 0, 1, 0, 1, 1, 1, 1, 1, 0, 1, 0, 1, 1, 1, 1, 0,
                0, 0, 1, 0, 0, 0, 0, 1, 0, 1, 1, 0, 0, 1, 1, 1, 0, 0, 1, 0, 1,
                1, 1, 1, 1, 1, 1, 1, 0, 1, 1, 0, 0, 1, 1, 1, 0, 1, 0, 0, 1, 0,
                1, 1, 1, 1, 1, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 1, 1, 0, 1, 0,
                1, 1, 0, 1, 0, 1, 0, 1, 1, 1, 0, 0, 0, 1, 1, 1, 1, 1, 1, 0, 1,
                0, 1, 0, 0, 1, 1, 0, 1, 1, 1, 0, 0, 1, 1, 1, 0, 1, 1, 1, 0, 0,
                0, 1, 1, 0, 1, 1, 0, 1, 1, 0, 1, 1, 1, 0, 0, 0, 0, 0, 1, 0, 0,
                0, 0, 1, 0, 1, 1, 0, 1, 0, 1, 0, 1, 0, 0, 1, 0, 0, 0, 1, 0, 0,
                0, 0, 1, 1, 0, 0, 0, 1, 1, 0, 0, 0, 1, 1, 1, 0, 0, 0, 0, 0, 1,
                1, 0, 1, 1, 0, 0, 0, 0, 1, 1, 0, 0, 0, 0, 1, 0, 0, 0, 1, 1, 0,
                0, 0, 0, 0, 0, 0, 1, 1, 0, 1, 1, 0, 1, 0, 1, 1, 0, 0, 0, 1, 1,
                1, 0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 1, 0, 1, 0, 0, 0, 0, 1, 1, 1,
                1, 1, 1, 1, 1, 1, 0, 1, 1, 0, 0, 1, 1, 1, 0, 1, 1, 0, 0, 1, 1,
                0, 1, 0, 0, 0, 1, 1, 1, 1, 0, 1, 1, 0, 1, 0, 0, 1, 0, 1, 1, 1,
                0, 1, 1, 1, 0, 1, 0, 1, 0, 1, 1, 1, 0, 1, 1, 1, 0, 0, 1, 0, 0,
                1, 1, 0, 1, 0, 1, 1, 1, 1, 1, 0, 1, 1, 1, 1, 1, 0, 0, 1, 0, 1,
                0, 1, 0, 1, 1, 1, 1, 0, 0, 1, 0, 0, 1, 1, 1, 1, 1, 1, 1, 1, 1,
                0, 1, 0, 0, 0, 0, 1, 1, 0, 0, 1, 0, 1, 0, 0, 0, 0, 0, 1, 0, 1,
                1, 1, 0, 1, 0, 0, 1, 1, 1, 1, 1, 0, 1, 0, 1, 0, 0, 1, 0, 0, 0,
                1, 1, 0, 1, 1, 1, 0, 0, 0, 0, 0, 0, 0, 1, 1, 0, 1, 1, 1, 1, 1,
                1, 0, 1, 1, 0, 0, 1, 1, 1, 1, 0, 0, 0, 0, 1, 1, 1, 0, 1, 0, 0,
                1, 1, 0, 0, 0, 1, 1, 1, 0, 1, 0, 1, 1, 1, 1, 1, 0, 1, 0, 1, 1,
                0, 0, 1, 1, 1, 1, 0, 0, 1, 0, 0, 1, 1, 1, 1, 0, 1, 1, 0, 0, 0,
                1, 0, 0, 0, 1, 0, 1, 1, 1, 0, 1, 1, 0, 0, 0, 0, 1, 0, 0, 1, 1,
                1, 0, 0, 0, 0, 1, 1, 1, 1, 1, 1, 0, 0, 1, 0, 0, 1, 1, 0, 0, 0,
                1, 0, 0, 1, 0, 0, 1, 1, 0, 0, 0, 0, 1, 0, 1, 0, 0, 1, 0, 1, 0,
                1, 1, 0, 1, 1, 1, 0, 1, 1, 0, 0, 1, 1, 0, 1, 1, 1, 0, 0, 0, 0,
                0, 1, 0, 1, 0, 1, 1, 0, 0, 1, 1, 1, 0, 0, 1, 1, 0, 1, 1, 0, 0,
                0, 1, 0, 0, 0, 1, 1, 1, 1, 1, 0, 1, 0, 1, 0, 0, 0, 1, 0, 0, 1,
                1, 1, 0, 1, 1, 0, 1, 0, 1, 0, 0, 0, 0, 0, 1, 1, 1, 1, 1, 1, 0,
                0, 0, 1, 1, 0, 1, 1, 1, 1, 1, 1, 1, 1, 1, 0, 0, 0, 0, 1, 1, 0,
                1, 0, 0, 0, 1, 1, 1, 0, 0, 0, 1, 0, 1, 0, 1, 1, 1, 1, 1, 0, 1,
                0, 1, 1, 0, 0, 1, 0, 1, 1, 0, 0, 1, 1, 0, 0, 1, 0, 0, 1, 0, 1,
                0, 1, 0, 0, 0, 0, 0, 1, 1, 0, 0, 0, 1, 1, 0, 0, 0, 0, 1, 1, 1,
                0, 1, 1, 1, 1, 0, 0, 0, 0, 0, 1, 0, 0, 0, 1, 1, 1, 0, 1, 0, 1,
                0, 0, 1, 1, 0, 0, 0, 0, 0, 0, 0, 1, 1, 1, 1, 0, 0, 0, 0, 0, 1,
                1, 0, 0, 1, 1, 0, 1, 1, 0, 1, 0, 0, 1, 1, 0, 0, 0, 1, 1, 1, 0,
                0, 0, 0, 1, 1, 1, 1, 0, 0, 1, 1, 1, 1, 1, 0, 0, 1, 0, 0, 0, 1,
                1, 0, 0, 0, 0, 1, 1, 1, 0, 1, 0, 1, 0, 0, 0, 1, 1, 1, 1, 0, 1,
                0, 1, 1, 1, 1, 0, 0, 0, 0, 1, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0,
                1, 1, 1, 1, 0, 0, 0, 0, 1, 0, 1, 1, 0, 1, 1, 1, 0, 1, 0, 0, 0,
                1, 1, 0, 0, 1, 1, 0, 1, 1, 1, 1, 1, 0, 0, 1, 1, 1, 0, 0, 1, 0,
                0, 0, 1, 1, 0, 0, 1, 1, 1, 0, 1, 1, 1, 0, 0, 0, 1, 0, 0, 1, 0,
                0, 0, 1, 1, 1, 0, 0, 0, 1, 1, 1, 0, 0, 0, 0, 1, 1, 0, 1, 0, 0,
                1, 0, 1, 1, 1, 1, 0, 1, 0, 1, 1, 1, 0, 0, 1, 1, 0, 0, 1, 1, 1,
                0, 1, 1, 1, 1, 0, 0, 1, 1, 1, 0, 1, 0, 0, 0, 1, 0, 1, 0, 0, 0,
                0, 1, 0, 0, 0, 1, 0, 1, 1, 0, 0, 0, 1, 1, 0, 1, 1, 0, 1, 0, 0,
                1, 0, 0, 1, 1, 1, 0, 0, 1, 0, 0, 1, 1, 1, 1, 0, 0, 1, 0, 0, 1,
                1, 1, 0, 0, 1, 0, 1, 0, 1, 1, 1, 1, 1, 0, 0, 1, 1, 1, 1, 0, 1,
                1, 1, 0, 1, 0, 0, 1, 1, 1, 0, 1, 1, 1, 0, 1, 1, 0, 0, 0, 1, 0,
                1, 1, 0, 0, 0, 1, 0, 1, 0, 0, 0, 0, 0, 1, 0, 0, 0, 1, 1, 1, 0,
                1, 0, 1, 1, 1, 0, 1, 0, 1, 0, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 0,
                0, 0, 0, 0, 0, 0, 1, 0, 1, 0, 0, 1, 0, 1, 1, 0, 0, 0, 0, 0, 0,
                0, 1, 1, 1, 0, 0, 1, 0, 1, 0, 0, 0, 0, 1, 0, 1, 1, 0, 0, 1, 1,
                1, 0, 0, 1, 0, 0, 1, 0, 0, 0, 1, 1, 0, 0, 0, 1, 1, 0, 1, 0, 1,
                0, 1, 1, 1, 0, 1, 1, 0, 0, 1, 1, 1, 1, 0, 1, 1, 1, 0, 1, 1, 0,
                0, 1, 1, 0, 1, 0, 0, 1, 0, 0, 1, 1, 1, 0, 0, 1, 1, 1, 0, 0, 0,
                0, 1, 0, 1, 1, 0, 1, 1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 1, 0, 0,
                0, 1, 0, 0, 1, 0, 1, 1, 0, 0, 1, 0, 0, 0, 0, 0, 1, 1, 1, 1, 1,
                0, 0, 1, 1, 1, 0, 1, 1, 0, 0, 1, 0, 0, 0, 0, 1, 1, 0, 0, 1, 0,
                1, 0, 0, 0, 1, 0, 0, 1, 1, 1, 0, 0, 0, 1, 0, 1, 0, 0, 1, 0, 1,
                1, 0, 1, 0, 1, 0, 0, 0, 1, 0, 0, 1, 0, 0, 0, 1, 1, 0, 1, 0, 1,
                0, 0, 1, 0, 1, 1, 1, 1, 1, 0, 1, 0, 0, 0, 1, 0, 1, 1, 1, 1, 0,
                1, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 1, 0, 1, 0, 1,
                1, 0, 0, 0, 1, 0, 1, 1, 0, 1, 0, 0, 1, 0, 0, 1, 1, 1, 0, 1, 1,
                0, 0, 1, 0, 0, 0, 1, 1, 0, 0, 0, 0, 0, 1, 1, 0, 0, 1, 0, 0, 0,
                0, 0, 1, 1, 0, 0, 1, 0, 0, 0, 1, 0, 0, 1, 1, 0, 0, 1, 0, 0, 0,
                0, 1, 1, 0, 0, 0, 0, 0, 0, 1, 1, 0, 1, 1, 1, 1, 0, 0, 1, 1, 0,
                0, 1, 0, 0, 1, 0, 0, 1, 0, 1, 0, 0, 0, 0, 1, 1, 1, 1, 1, 0, 1,
                0, 1, 1, 1, 1, 1, 0, 0, 0, 0, 0, 1, 1, 0, 0, 0, 1, 0, 0, 1, 1,
                1, 1, 0, 0, 1, 0, 1, 0, 1, 1, 0, 1, 0, 1, 1, 1, 1, 1, 0, 1, 0,
                1, 0, 0, 1, 1, 1, 1, 1, 0, 0, 1, 1, 1, 1, 1, 0, 0, 1, 1, 1, 1,
                0, 0, 0, 1, 1, 1, 0, 1, 0, 0, 1, 1, 1, 1, 1, 0, 0, 0, 0, 1, 0,
                0, 0, 0, 0, 0, 0, 0, 1, 0, 1, 1, 0, 1, 1, 0, 1, 1, 1, 1, 1, 0,
                1, 1, 1, 1, 1, 1, 1, 0, 0, 0, 0, 1, 0, 1, 1, 1, 1, 0, 1, 1, 1,
                1, 0, 0, 1, 1, 0, 0, 1, 1, 1, 1, 1, 1, 0, 1, 1, 1, 1, 0, 0, 1,
                0, 1, 0, 0, 1, 1, 1, 0, 0, 1, 1, 0, 1, 0, 1, 1, 1, 1, 0, 0, 1,
                1, 0, 0, 0, 0, 1, 0, 0, 1, 1, 1, 0, 0, 0, 1, 1, 0, 0, 0, 1, 0,
                1, 1, 1, 1, 1, 0, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 1, 1, 1, 1, 1,
                0, 0, 1, 0, 1, 0, 0, 1, 0, 1, 1, 1, 1, 1, 0, 0, 0, 1, 0, 1, 1,
                0, 0, 0, 1, 1, 0, 0, 1, 0, 1, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 1,
                1, 1, 0, 1, 1, 0, 1, 1, 1, 1, 1, 0, 0, 0, 1, 1, 1, 0, 1, 1, 0,
                1, 0, 0, 0, 1, 1, 0, 1, 1, 1, 0, 1, 1, 0, 1, 0, 0, 0, 0, 0, 1,
                1, 0, 0, 1, 1, 0, 0, 0, 1, 0, 0, 1, 0, 1, 1, 1, 0, 0, 1, 1, 0,
                1, 0, 1, 1, 1, 0, 1, 0, 0, 1, 0, 1, 0, 1, 1, 1, 0, 1, 1, 0, 0,
                1, 1, 1, 1, 0, 0, 0, 1, 1, 1, 1, 1, 1, 1, 1, 1, 0, 1, 1, 1, 1,
                1, 1, 0, 1, 0, 1, 0, 0, 1, 1, 0, 1, 0, 1, 1, 0, 1, 1, 1, 1, 0,
                1, 1, 1, 0, 0, 0, 1, 1, 0, 1, 1, 1, 0, 0, 1, 0, 0, 0, 1, 0, 0,
                0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 0, 1, 1, 0, 1, 0, 0, 0, 1, 0, 1,
                1, 0, 1, 1, 0, 0, 0, 0, 0, 1, 1, 1, 0, 0, 1, 1, 1, 1, 1, 1, 0,
                1, 0, 0, 1, 1, 0, 1, 0, 1, 1, 1, 1, 0, 0, 1, 0, 1, 0, 0, 0, 0,
                1, 0, 0, 1, 1, 0, 1, 1, 0, 0, 0, 0, 0, 0, 1, 1, 0, 0, 0, 0, 0,
                1, 1, 1, 1, 0, 0, 0, 0, 1, 1, 1, 1, 0, 0, 1, 1, 1, 1, 0, 0, 0,
                1, 0, 0, 0, 1, 1, 1, 0, 0, 1, 1, 1, 1, 0, 1, 0, 0, 0, 0, 1, 1,
                0, 1, 1, 1, 0, 1, 0, 0, 0, 1, 1, 0, 0, 1, 1, 1, 1, 1, 1, 1, 0,
                1, 0, 0, 1, 0, 1, 1, 1, 1, 0, 1, 0, 0, 1, 1, 0, 0, 1, 1, 0, 1,
                0, 0, 1, 1, 0, 1, 1, 0, 1, 0, 0, 1, 1, 1, 0, 0, 0, 1, 1, 1, 0,
                0, 1, 0, 0, 1, 0, 0, 0, 0, 1, 1, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1,
                0, 1, 0, 0, 1, 0, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 0, 1, 1,
                0, 0, 0, 0, 0, 1, 0, 1, 0, 1, 0, 0, 1, 1, 1, 0, 0, 0, 1, 1, 1,
                1, 0, 1, 0, 0, 1, 1, 0, 1, 1, 0, 1, 0, 0, 1, 0, 0, 0, 1, 1, 1,
                1, 1, 0, 1, 1, 0, 1, 1, 0, 1, 1, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0,
                1, 1, 0, 0, 0, 0, 1, 1, 1, 1, 1, 0, 1, 1, 0, 1, 1, 1, 1, 1, 1,
                1, 0, 1, 1, 0, 1, 0, 1, 1, 0, 0, 0, 0, 1, 0, 1, 0, 1, 1, 0, 1,
                1, 0, 1, 1, 1, 1, 0, 0, 1, 0, 0, 1, 1, 1, 0, 1, 0, 0, 1, 1, 1,
                1, 0, 0, 0, 0, 1, 0, 1, 0, 0, 1, 1, 1, 1, 0, 1, 0, 0, 1, 1, 0,
                0, 1, 0, 1, 1, 0, 0, 1, 0, 1, 1, 0, 0, 0, 0, 0, 1, 0, 1, 1, 1,
                1, 1, 1, 1, 0, 0, 0, 0, 1, 1, 0, 0, 0, 0, 1, 0, 1, 0, 1, 0, 1,
                0, 0, 1, 0, 0, 0, 1, 1, 1, 1, 0, 0, 1, 0, 0, 0, 1, 1, 1, 1, 1,
                1, 1, 0, 1, 1, 0, 0, 0, 0, 0, 0, 1, 1, 1, 0, 1, 0, 1, 0, 1, 0,
                0, 1, 1, 1, 0, 0, 1, 0, 0, 0, 1, 1, 1, 1, 0, 0, 0, 1, 1, 0, 0,
                1, 1, 0, 1, 0, 1, 0, 1, 0, 0, 1, 1, 0, 1, 1, 1, 0, 1, 0, 0, 0,
                0, 0, 1, 0, 0, 0, 1, 1, 0, 0, 0, 0, 0, 0, 1, 1, 0, 1, 0, 0, 1,
                1, 1, 1, 1, 0, 1, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 1, 1, 1, 0, 0,
                1, 0, 1, 0, 0, 0, 1, 1, 0, 0, 1, 1, 0, 1, 0, 0, 0, 1, 1, 1, 1,
                0, 0, 0, 1, 0, 0, 0, 0, 1, 1, 0, 0, 0, 1, 0, 1, 1, 1, 1, 1, 1,
                1, 0, 1, 1, 0, 1, 1, 0, 1, 1, 1, 1, 1, 1, 1, 0, 0, 0, 1, 0, 1,
                0, 0, 1, 0, 1, 0, 1, 1, 1, 1, 1, 0, 1, 0, 1, 1, 1, 0, 0, 0, 1,
                0, 0, 0, 0, 1, 1, 1, 1, 0, 1, 1, 0, 0, 1, 1, 0, 0, 0, 0, 1, 1,
                1, 0, 0, 0, 0, 0, 1, 1, 0, 0, 0, 1, 1, 1, 1, 1, 1, 0, 0, 1, 1,
                1, 0, 1, 0, 0, 0, 0,
              ],
            };
            !r && s && (r = s || void 0);
            let u = {
              numItems: 23,
              errorRate: 1e-4,
              numBits: 441,
              numHashes: 14,
              bitArray: [
                0, 0, 0, 1, 1, 0, 1, 0, 0, 0, 0, 1, 0, 0, 1, 1, 1, 0, 1, 0, 1,
                0, 1, 0, 1, 0, 1, 0, 1, 1, 0, 0, 0, 1, 0, 0, 1, 1, 0, 1, 0, 1,
                1, 0, 1, 0, 0, 0, 0, 1, 0, 1, 1, 1, 1, 0, 0, 1, 1, 0, 1, 0, 0,
                0, 1, 1, 1, 1, 1, 0, 0, 1, 1, 1, 1, 0, 0, 1, 1, 1, 1, 1, 1, 1,
                0, 0, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 0, 1, 1, 1, 0, 0, 0, 1, 0,
                1, 0, 1, 1, 0, 1, 0, 0, 1, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 0, 1,
                0, 1, 0, 0, 1, 1, 1, 0, 0, 1, 0, 0, 0, 1, 0, 1, 1, 1, 1, 0, 0,
                1, 1, 1, 1, 1, 1, 1, 0, 1, 1, 0, 1, 1, 0, 1, 1, 1, 1, 0, 0, 1,
                0, 0, 0, 1, 1, 1, 1, 0, 0, 0, 0, 1, 0, 0, 1, 1, 0, 0, 0, 1, 1,
                0, 0, 0, 0, 1, 1, 1, 1, 1, 1, 1, 1, 0, 1, 0, 1, 1, 1, 0, 0, 0,
                0, 1, 1, 0, 1, 1, 1, 1, 1, 0, 0, 1, 0, 0, 1, 1, 0, 1, 1, 0, 1,
                1, 0, 0, 1, 1, 1, 1, 0, 0, 0, 0, 0, 0, 1, 1, 1, 0, 0, 1, 0, 0,
                1, 0, 1, 0, 1, 1, 1, 0, 0, 1, 0, 1, 0, 0, 0, 0, 1, 0, 0, 1, 1,
                0, 1, 0, 1, 1, 0, 0, 0, 1, 0, 1, 1, 1, 0, 0, 0, 1, 1, 0, 1, 0,
                1, 1, 1, 0, 0, 1, 0, 1, 0, 0, 0, 1, 0, 1, 0, 1, 1, 0, 0, 1, 1,
                0, 1, 1, 0, 0, 0, 0, 0, 1, 0, 1, 0, 1, 1, 1, 0, 0, 1, 0, 1, 1,
                1, 1, 1, 1, 1, 1, 1, 0, 0, 1, 1, 1, 1, 1, 1, 0, 1, 1, 0, 1, 1,
                0, 1, 0, 0, 0, 1, 1, 1, 1, 1, 0, 1, 0, 1, 0, 1, 1, 0, 0, 0, 1,
                1, 0, 0, 0, 1, 1, 0, 1, 1, 1, 1, 0, 0, 1, 0, 0, 1, 1, 1, 0, 1,
                1, 1, 1, 0, 0, 1, 1, 1, 0, 0, 0, 0, 1, 1, 1, 1, 1, 1, 0, 0, 1,
                0, 1, 1, 1, 1, 1, 0, 1, 0, 1, 0, 1, 0, 1, 1, 1, 0, 1, 0, 0, 0,
              ],
            };
            (!i && u && (i = u || void 0),
              r?.numHashes &&
                ((this._bfl_s = new o(r.numItems, r.errorRate)),
                this._bfl_s.import(r)),
              i?.numHashes &&
                ((this._bfl_d = new o(i.numItems, i.errorRate)),
                this._bfl_d.import(i)));
          }
          let i = !1,
            o = !1;
          for (let { as: e, allowMatchCurrent: l } of [{ as: t }, { as: r }])
            if (e) {
              let r = (0, s.removeTrailingSlash)(
                  new URL(e, "http://n").pathname,
                ),
                u = (0, I.addBasePath)((0, S.addLocale)(r, n || this.locale));
              if (
                l ||
                r !==
                  (0, s.removeTrailingSlash)(
                    new URL(this.asPath, "http://n").pathname,
                  )
              ) {
                for (let e of ((i =
                  i ||
                  !!this._bfl_s?.contains(r) ||
                  !!this._bfl_s?.contains(u)),
                [r, u])) {
                  let t = e.split("/");
                  for (let e = 0; !o && e < t.length + 1; e++) {
                    let r = t.slice(0, e).join("/");
                    if (r && this._bfl_d?.contains(r)) {
                      o = !0;
                      break;
                    }
                  }
                }
                if (i || o) {
                  if (a) return !0;
                  return (
                    V({
                      url: (0, I.addBasePath)(
                        (0, S.addLocale)(
                          t,
                          n || this.locale,
                          this.defaultLocale,
                        ),
                      ),
                      router: this,
                    }),
                    new Promise(() => {})
                  );
                }
              }
            }
        }
        return !1;
      }
      async change(e, t, r, n, a) {
        let i, o;
        if (!(0, x.isLocalURL)(t)) return (V({ url: t, router: this }), !1);
        let p = 1 === n._h;
        p || n.shallow || (await this._bfl(r, void 0, n.locale));
        let d =
            p ||
            n._shouldResolveHref ||
            (0, T.parsePath)(t).pathname === (0, T.parsePath)(r).pathname,
          f = { ...this.state },
          N = !0 !== this.isReady;
        this.isReady = !0;
        let O = this.isSsr;
        if ((p || (this.isSsr = !1), p && this.clc)) return !1;
        let w = f.locale;
        h.ST && performance.mark("routeChange");
        let { shallow: A = !1, scroll: L = !0 } = n,
          B = { shallow: A };
        (this._inFlightRoute &&
          this.clc &&
          (O || Z.events.emit("routeChangeError", j(), this._inFlightRoute, B),
          this.clc(),
          (this.clc = null)),
          (r = (0, I.addBasePath)(
            (0, S.addLocale)(
              (0, P.hasBasePath)(r) ? (0, R.removeBasePath)(r) : r,
              n.locale,
              this.defaultLocale,
            ),
          )));
        let D = (0, b.removeLocale)(
          (0, P.hasBasePath)(r) ? (0, R.removeBasePath)(r) : r,
          f.locale,
        );
        this._inFlightRoute = r;
        let k = w !== f.locale;
        if (!p && this.onlyAHashChange(D) && !k) {
          ((f.asPath = D),
            Z.events.emit("hashChangeStart", r, B),
            this.changeState(e, t, r, { ...n, scroll: !1 }),
            L && this.scrollToHash(D));
          try {
            await this.set(f, this.components[f.route], null);
          } catch (e) {
            throw (
              (0, c.default)(e) &&
                e.cancelled &&
                Z.events.emit("routeChangeError", e, D, B),
              e
            );
          }
          return (Z.events.emit("hashChangeComplete", r, B), !0);
        }
        let $ = (0, g.parseRelativeUrl)(t),
          { pathname: H, query: q } = $;
        try {
          [i, { __rewrites: o }] = await Promise.all([
            this.pageLoader.getPageList(),
            (0, l.getClientBuildManifest)(),
            this.pageLoader.getMiddleware(),
          ]);
        } catch (e) {
          return (V({ url: r, router: this }), !1);
        }
        this.urlIsNew(D) || k || (e = "replaceState");
        let z = r;
        H = H ? (0, s.removeTrailingSlash)((0, R.removeBasePath)(H)) : H;
        let X = (0, s.removeTrailingSlash)(H),
          J = r.startsWith("/") && (0, g.parseRelativeUrl)(r).pathname;
        if (this.components[H]?.__appRouter)
          return (V({ url: r, router: this }), new Promise(() => {}));
        let K = !!(
            J &&
            X !== J &&
            (!(0, m.isDynamicRoute)(X) ||
              !(0, _.getRouteMatcher)((0, E.getRouteRegex)(X))(J))
          ),
          Q =
            !n.shallow &&
            (await F({ asPath: r, locale: f.locale, router: this }));
        if (
          (p && Q && (d = !1),
          d &&
            "/_error" !== H &&
            ((n._shouldResolveHref = !0),
            ($.pathname = G(H, i)),
            $.pathname !== H &&
              ((H = $.pathname),
              ($.pathname = (0, I.addBasePath)(H)),
              Q || (t = (0, v.formatWithValidation)($)))),
          !p && !n.shallow && this._bfl_d && (0, m.isDynamicRoute)(H))
        ) {
          let e = (0, s.removeTrailingSlash)(
            (0, g.parseRelativeUrl)(D).pathname,
          );
          if (
            (0, y.hasDynamicFilterCandidate)(
              H,
              e,
              (e) => !!this._bfl_d?.contains(e),
            )
          )
            return (V({ url: r, router: this }), new Promise(() => {}));
        }
        if (!(0, x.isLocalURL)(r)) return (V({ url: r, router: this }), !1);
        ((z = (0, b.removeLocale)((0, R.removeBasePath)(z), f.locale)),
          (X = (0, s.removeTrailingSlash)(H)));
        let ee = !1;
        if ((0, m.isDynamicRoute)(X)) {
          let e = (0, g.parseRelativeUrl)(z),
            n = e.pathname,
            a = (0, E.getRouteRegex)(X);
          ee = (0, _.getRouteMatcher)(a)(n);
          let i = X === n,
            o = i ? (0, U.interpolateAs)(X, n, q) : {};
          if (ee && (!i || o.result))
            i
              ? (r = (0, v.formatWithValidation)(
                  Object.assign({}, e, {
                    pathname: o.result,
                    query: (0, M.omit)(q, o.params),
                  }),
                ))
              : Object.assign(q, ee);
          else {
            let e = Object.keys(a.groups).filter(
              (e) => !q[e] && !a.groups[e].optional,
            );
            if (e.length > 0 && !Q)
              throw Object.defineProperty(
                Error(
                  (i
                    ? `The provided \`href\` (${t}) value is missing query values (${e.join(", ")}) to be interpolated properly. `
                    : `The provided \`as\` value (${n}) is incompatible with the \`href\` value (${X}). `) +
                    `Read more: https://nextjs.org/docs/messages/${i ? "href-interpolation-failed" : "incompatible-href-as"}`,
                ),
                "__NEXT_ERROR_CODE",
                { value: "E344", enumerable: !1, configurable: !0 },
              );
          }
        }
        p || Z.events.emit("routeChangeStart", r, B);
        let et = "/404" === this.pathname || "/_error" === this.pathname;
        try {
          let o = await this.getRouteInfo({
            route: X,
            pathname: H,
            query: q,
            as: r,
            resolvedAs: z,
            routeProps: B,
            locale: f.locale,
            isPreview: f.isPreview,
            hasMiddleware: Q,
            unstable_skipClientCache: n.unstable_skipClientCache,
            isQueryUpdating: p && !this.isFallback,
            isMiddlewareRewrite: K,
          });
          if (
            (p ||
              n.shallow ||
              (await this._bfl(
                r,
                "resolvedAs" in o ? o.resolvedAs : void 0,
                f.locale,
              )),
            "route" in o && Q)
          ) {
            ((X = H = o.route || X),
              B.shallow || (q = Object.assign({}, o.query || {}, q)));
            let e = (0, P.hasBasePath)($.pathname)
              ? (0, R.removeBasePath)($.pathname)
              : $.pathname;
            if (
              (ee &&
                H !== e &&
                Object.keys(ee).forEach((e) => {
                  ee && q[e] === ee[e] && delete q[e];
                }),
              (0, m.isDynamicRoute)(H))
            ) {
              let e =
                !B.shallow && o.resolvedAs
                  ? o.resolvedAs
                  : (0, I.addBasePath)(
                      (0, S.addLocale)(
                        new URL(r, location.href).pathname,
                        f.locale,
                      ),
                      !0,
                    );
              (0, P.hasBasePath)(e) && (e = (0, R.removeBasePath)(e));
              let t = (0, E.getRouteRegex)(H),
                n = (0, _.getRouteMatcher)(t)(
                  new URL(e, location.href).pathname,
                );
              n && Object.assign(q, n);
            }
          }
          if ("type" in o)
            if ("redirect-internal" === o.type)
              return this.change(e, o.newUrl, o.newAs, n);
            else
              return (
                V({ url: o.destination, router: this }),
                new Promise(() => {})
              );
          let s = o.Component;
          if (
            (s &&
              s.unstable_scriptLoader &&
              [].concat(s.unstable_scriptLoader()).forEach((e) => {
                (0, u.handleClientScriptLoad)(e.props);
              }),
            (o.__N_SSG || o.__N_SSP) && o.props)
          ) {
            if (o.props.pageProps && o.props.pageProps.__N_REDIRECT) {
              n.locale = !1;
              let t = o.props.pageProps.__N_REDIRECT;
              if (
                t.startsWith("/") &&
                !1 !== o.props.pageProps.__N_REDIRECT_BASE_PATH
              ) {
                let r = (0, g.parseRelativeUrl)(t);
                r.pathname = G(r.pathname, i);
                let { url: a, as: o } = W(this, t, t);
                return this.change(e, a, o, n);
              }
              return (V({ url: t, router: this }), new Promise(() => {}));
            }
            if (
              ((f.isPreview = !!o.props.__N_PREVIEW), o.props.notFound === Y)
            ) {
              let e;
              try {
                (await this.fetchComponent("/404"), (e = "/404"));
              } catch (t) {
                e = "/_error";
              }
              if (
                ((o = await this.getRouteInfo({
                  route: e,
                  pathname: e,
                  query: q,
                  as: r,
                  resolvedAs: z,
                  routeProps: { shallow: !1 },
                  locale: f.locale,
                  isPreview: f.isPreview,
                  isNotFound: !0,
                })),
                "type" in o)
              )
                throw Object.defineProperty(
                  Error("Unexpected middleware effect on /404"),
                  "__NEXT_ERROR_CODE",
                  { value: "E158", enumerable: !1, configurable: !0 },
                );
            }
          }
          p &&
            "/_error" === this.pathname &&
            self.__NEXT_DATA__.props?.pageProps?.statusCode === 500 &&
            o.props?.pageProps &&
            (o.props.pageProps.statusCode = 500);
          let l = n.shallow && f.route === (o.route ?? X),
            d = n.scroll ?? (!p && !l),
            h = a ?? (d ? { x: 0, y: 0 } : null),
            y = {
              ...f,
              route: X,
              pathname: H,
              query: q,
              asPath: D,
              isFallback: !1,
            };
          if (p && et) {
            if (
              ((o = await this.getRouteInfo({
                route: this.pathname,
                pathname: this.pathname,
                query: q,
                as: r,
                resolvedAs: z,
                routeProps: { shallow: !1 },
                locale: f.locale,
                isPreview: f.isPreview,
                isQueryUpdating: p && !this.isFallback,
              })),
              "type" in o)
            )
              throw Object.defineProperty(
                Error(`Unexpected middleware effect on ${this.pathname}`),
                "__NEXT_ERROR_CODE",
                { value: "E225", enumerable: !1, configurable: !0 },
              );
            "/_error" === this.pathname &&
              self.__NEXT_DATA__.props?.pageProps?.statusCode === 500 &&
              o.props?.pageProps &&
              (o.props.pageProps.statusCode = 500);
            try {
              await this.set(y, o, h);
            } catch (e) {
              throw (
                (0, c.default)(e) &&
                  e.cancelled &&
                  Z.events.emit("routeChangeError", e, D, B),
                e
              );
            }
            return !0;
          }
          if (
            (Z.events.emit("beforeHistoryChange", r, B),
            this.changeState(e, t, r, n),
            !(p && !h && !N && !k && (0, C.compareRouterStates)(y, this.state)))
          ) {
            try {
              await this.set(y, o, h);
            } catch (e) {
              if (e.cancelled) o.error = o.error || e;
              else throw e;
            }
            if (o.error)
              throw (
                p || Z.events.emit("routeChangeError", o.error, D, B),
                o.error
              );
            (p || Z.events.emit("routeChangeComplete", r, B),
              d && /#.+$/.test(r) && this.scrollToHash(r));
          }
          return !0;
        } catch (e) {
          if ((0, c.default)(e) && e.cancelled) return !1;
          throw e;
        }
      }
      changeState(e, t, r, n = {}) {
        ("pushState" !== e || (0, h.getURL)() !== r) &&
          ((this._shallow = n.shallow),
          window.history[e](
            {
              url: t,
              as: r,
              options: n,
              __N: !0,
              key: (this._key = "pushState" !== e ? this._key : J()),
            },
            "",
            r,
          ));
      }
      async handleRouteInfoError(e, t, r, n, a, i) {
        if (e.cancelled) throw e;
        if ((0, l.isAssetError)(e) || i)
          throw (
            Z.events.emit("routeChangeError", e, n, a),
            V({ url: n, router: this }),
            j()
          );
        console.error(e);
        try {
          let n,
            { page: a, styleSheets: i } = await this.fetchComponent("/_error"),
            o = { props: n, Component: a, styleSheets: i, err: e, error: e };
          if (!o.props)
            try {
              o.props = await this.getInitialProps(a, {
                err: e,
                pathname: t,
                query: r,
              });
            } catch (e) {
              (console.error("Error in error page `getInitialProps`: ", e),
                (o.props = {}));
            }
          return o;
        } catch (e) {
          return this.handleRouteInfoError(
            (0, c.default)(e)
              ? e
              : Object.defineProperty(Error(e + ""), "__NEXT_ERROR_CODE", {
                  value: "E394",
                  enumerable: !1,
                  configurable: !0,
                }),
            t,
            r,
            n,
            a,
            !0,
          );
        }
      }
      async getRouteInfo({
        route: e,
        pathname: t,
        query: r,
        as: n,
        resolvedAs: a,
        routeProps: i,
        locale: o,
        hasMiddleware: l,
        isPreview: u,
        unstable_skipClientCache: p,
        isQueryUpdating: f,
        isMiddlewareRewrite: h,
        isNotFound: m,
      }) {
        let g = e;
        try {
          let e = this.components[g];
          if (i.shallow && e && this.route === g) return e;
          let c = K({ route: g, router: this });
          l && (e = void 0);
          let _ = !e || "initial" in e ? void 0 : e,
            E = {
              dataHref: this.pageLoader.getDataHref({
                href: (0, v.formatWithValidation)({ pathname: t, query: r }),
                skipInterpolation: !0,
                asPath: m ? "/404" : a,
                locale: o,
              }),
              hasMiddleware: !0,
              isServerRender: this.isSsr,
              parseJSON: !0,
              inflightCache: f ? this.sbc : this.sdc,
              persistCache: !u,
              isPrefetch: !1,
              unstable_skipClientCache: p,
              isBackground: f,
            },
            y =
              f && !h
                ? null
                : await q({
                    fetchData: () => X(E),
                    asPath: m ? "/404" : a,
                    locale: o,
                    router: this,
                  }).catch((e) => {
                    if (f) return null;
                    throw e;
                  });
          if (
            (y && ("/_error" === t || "/404" === t) && (y.effect = void 0),
            f &&
              (y
                ? (y.json = self.__NEXT_DATA__.props)
                : (y = { json: self.__NEXT_DATA__.props })),
            c(),
            y?.effect?.type === "redirect-internal" ||
              y?.effect?.type === "redirect-external")
          )
            return y.effect;
          if (y?.effect?.type === "rewrite") {
            let n = (0, s.removeTrailingSlash)(y.effect.resolvedHref),
              o = await this.pageLoader.getPageList();
            if (
              (!f || o.includes(n)) &&
              ((g = n),
              (t = y.effect.resolvedHref),
              (r = { ...r, ...y.effect.parsedAs.query }),
              (a = (0, R.removeBasePath)(
                (0, d.normalizeLocalePath)(
                  y.effect.parsedAs.pathname,
                  this.locales,
                ).pathname,
              )),
              (e = this.components[g]),
              i.shallow && e && this.route === g && !l)
            )
              return { ...e, route: g };
          }
          if ((0, O.isAPIRoute)(g))
            return (V({ url: n, router: this }), new Promise(() => {}));
          let T =
              _ ||
              (await this.fetchComponent(g).then((e) => ({
                Component: e.page,
                styleSheets: e.styleSheets,
                __N_SSG: e.mod.__N_SSG,
                __N_SSP: e.mod.__N_SSP,
              }))),
            S = y?.response?.headers.get("x-middleware-skip"),
            b = T.__N_SSG || T.__N_SSP;
          S && y?.dataHref && delete this.sdc[y.dataHref];
          let { props: I, cacheKey: P } = await this._getData(async () => {
            if (b) {
              if (y?.json && !S) return { cacheKey: y.cacheKey, props: y.json };
              let e = y?.dataHref
                  ? y.dataHref
                  : this.pageLoader.getDataHref({
                      href: (0, v.formatWithValidation)({
                        pathname: t,
                        query: r,
                      }),
                      asPath: a,
                      locale: o,
                    }),
                n = await X({
                  dataHref: e,
                  isServerRender: this.isSsr,
                  parseJSON: !0,
                  inflightCache: S ? {} : this.sdc,
                  persistCache: !u,
                  isPrefetch: !1,
                  unstable_skipClientCache: p,
                });
              return { cacheKey: n.cacheKey, props: n.json || {} };
            }
            return {
              headers: {},
              props: await this.getInitialProps(T.Component, {
                pathname: t,
                query: r,
                asPath: n,
                locale: o,
                locales: this.locales,
                defaultLocale: this.defaultLocale,
              }),
            };
          });
          return (
            T.__N_SSP && E.dataHref && P && delete this.sdc[P],
            this.isPreview ||
              !T.__N_SSG ||
              f ||
              X(
                Object.assign({}, E, {
                  isBackground: !0,
                  persistCache: !1,
                  inflightCache: this.sbc,
                }),
              ).catch(() => {}),
            (I.pageProps = Object.assign({}, I.pageProps)),
            (T.props = I),
            (T.route = g),
            (T.query = r),
            (T.resolvedAs = a),
            (this.components[g] = T),
            T
          );
        } catch (e) {
          return this.handleRouteInfoError(
            (0, c.getProperError)(e),
            t,
            r,
            n,
            i,
          );
        }
      }
      set(e, t, r) {
        return (
          (this.state = e),
          this.sub(t, this.components["/_app"].Component, r)
        );
      }
      beforePopState(e) {
        this._bps = e;
      }
      onlyAHashChange(e) {
        if (!this.asPath) return !1;
        let [t, r] = this.asPath.split("#", 2),
          [n, a] = e.split("#", 2);
        return (!!a && t === n && r === a) || (t === n && r !== a);
      }
      scrollToHash(e) {
        let [, t = ""] = e.split("#", 2);
        (0, B.disableSmoothScrollDuringRouteTransition)(
          () => {
            if ("" === t || "top" === t) return void window.scrollTo(0, 0);
            let e = decodeURIComponent(t),
              r = document.getElementById(e);
            if (r) return void r.scrollIntoView();
            let n = document.getElementsByName(e)[0];
            n && n.scrollIntoView();
          },
          { onlyHashChange: this.onlyAHashChange(e) },
        );
      }
      urlIsNew(e) {
        return this.asPath !== e;
      }
      async prefetch(e, t = e, r = {}) {
        if ("u" > typeof window && (0, L.isBot)(window.navigator.userAgent))
          return;
        let n = (0, g.parseRelativeUrl)(e),
          a = n.pathname,
          { pathname: i, query: o } = n,
          l = i,
          u = await this.pageLoader.getPageList(),
          c = t,
          p = void 0 !== r.locale ? r.locale || void 0 : this.locale,
          d = await F({ asPath: t, locale: p, router: this });
        ((n.pathname = G(n.pathname, u)),
          (0, m.isDynamicRoute)(n.pathname) &&
            ((i = n.pathname),
            (n.pathname = i),
            Object.assign(
              o,
              (0, _.getRouteMatcher)((0, E.getRouteRegex)(n.pathname))(
                (0, T.parsePath)(t).pathname,
              ) || {},
            ),
            d || (e = (0, v.formatWithValidation)(n))));
        let f = await q({
          fetchData: () =>
            X({
              dataHref: this.pageLoader.getDataHref({
                href: (0, v.formatWithValidation)({ pathname: l, query: o }),
                skipInterpolation: !0,
                asPath: c,
                locale: p,
              }),
              hasMiddleware: !0,
              isServerRender: !1,
              parseJSON: !0,
              inflightCache: this.sdc,
              persistCache: !this.isPreview,
              isPrefetch: !0,
            }),
          asPath: t,
          locale: p,
          router: this,
        });
        if (
          (f?.effect.type === "rewrite" &&
            ((n.pathname = f.effect.resolvedHref),
            (i = f.effect.resolvedHref),
            (o = { ...o, ...f.effect.parsedAs.query }),
            (c = f.effect.parsedAs.pathname),
            (e = (0, v.formatWithValidation)(n))),
          f?.effect.type === "redirect-external")
        )
          return;
        let h = (0, s.removeTrailingSlash)(i);
        ((await this._bfl(t, c, r.locale, !0)) &&
          (this.components[a] = { __appRouter: !0 }),
          await Promise.all([
            this.pageLoader._isSsg(h).then(
              (t) =>
                !!t &&
                X({
                  dataHref: f?.json
                    ? f?.dataHref
                    : this.pageLoader.getDataHref({
                        href: e,
                        asPath: c,
                        locale: p,
                      }),
                  isServerRender: !1,
                  parseJSON: !0,
                  inflightCache: this.sdc,
                  persistCache: !this.isPreview,
                  isPrefetch: !0,
                  unstable_skipClientCache:
                    r.unstable_skipClientCache || (r.priority && !0),
                })
                  .then(() => !1)
                  .catch(() => !1),
            ),
            this.pageLoader[r.priority ? "loadPage" : "prefetch"](h),
          ]));
      }
      async fetchComponent(e) {
        let t = K({ route: e, router: this });
        try {
          let r = await this.pageLoader.loadPage(e);
          return (t(), r);
        } catch (e) {
          throw (t(), e);
        }
      }
      _getData(e) {
        let t = !1,
          r = () => {
            t = !0;
          };
        return (
          (this.clc = r),
          e().then((e) => {
            if ((r === this.clc && (this.clc = null), t)) {
              let e = Object.defineProperty(
                Error("Loading initial props cancelled"),
                "__NEXT_ERROR_CODE",
                { value: "E405", enumerable: !1, configurable: !0 },
              );
              throw ((e.cancelled = !0), e);
            }
            return e;
          })
        );
      }
      getInitialProps(e, t) {
        let { Component: r } = this.components["/_app"],
          n = this._wrapApp(r);
        return (
          (t.AppTree = n),
          (0, h.loadGetInitialProps)(r, {
            AppTree: n,
            Component: e,
            router: this,
            ctx: t,
          })
        );
      }
      get route() {
        return this.state.route;
      }
      get pathname() {
        return this.state.pathname;
      }
      get query() {
        return this.state.query;
      }
      get asPath() {
        return this.state.asPath;
      }
      get locale() {
        return this.state.locale;
      }
      get isFallback() {
        return this.state.isFallback;
      }
      get isPreview() {
        return this.state.isPreview;
      }
    }
  },
  152539,
  (e, t, r) => {
    "use strict";
    (Object.defineProperty(r, "__esModule", { value: !0 }),
      Object.defineProperty(r, "addPathSuffix", {
        enumerable: !0,
        get: function () {
          return a;
        },
      }));
    let n = e.r(572463);
    function a(e, t) {
      if (!e.startsWith("/") || !t) return e;
      let { pathname: r, query: a, hash: i } = (0, n.parsePath)(e);
      return `${r}${t}${a}${i}`;
    }
  },
  95524,
  (e, t, r) => {
    "use strict";
    (Object.defineProperty(r, "__esModule", { value: !0 }),
      Object.defineProperty(r, "addLocale", {
        enumerable: !0,
        get: function () {
          return i;
        },
      }));
    let n = e.r(541858),
      a = e.r(59084);
    function i(e, t, r, i) {
      if (!t || t === r) return e;
      let o = e.toLowerCase();
      return !i &&
        ((0, a.pathHasPrefix)(o, "/api") ||
          (0, a.pathHasPrefix)(o, `/${t.toLowerCase()}`))
        ? e
        : (0, n.addPathPrefix)(e, `/${t}`);
    }
  },
  230283,
  (e, t, r) => {
    "use strict";
    (Object.defineProperty(r, "__esModule", { value: !0 }),
      Object.defineProperty(r, "formatNextPathnameInfo", {
        enumerable: !0,
        get: function () {
          return s;
        },
      }));
    let n = e.r(938281),
      a = e.r(541858),
      i = e.r(152539),
      o = e.r(95524);
    function s(e) {
      let t = (0, o.addLocale)(
        e.pathname,
        e.locale,
        e.buildId ? void 0 : e.defaultLocale,
        e.ignorePrefix,
      );
      return (
        (e.buildId || !e.trailingSlash) && (t = (0, n.removeTrailingSlash)(t)),
        e.buildId &&
          (t = (0, i.addPathSuffix)(
            (0, a.addPathPrefix)(t, `/_next/data/${e.buildId}`),
            "/" === e.pathname ? "index.json" : ".json",
          )),
        (t = (0, a.addPathPrefix)(t, e.basePath)),
        !e.buildId && e.trailingSlash
          ? t.endsWith("/")
            ? t
            : (0, i.addPathSuffix)(t, "/")
          : (0, n.removeTrailingSlash)(t)
      );
    }
  },
  865941,
  (e, t, r) => {
    "use strict";
    function n(e, t) {
      let r = Object.keys(e);
      if (r.length !== Object.keys(t).length) return !1;
      for (let n = r.length; n--;) {
        let a = r[n];
        if ("query" === a) {
          let r = Object.keys(e.query);
          if (r.length !== Object.keys(t.query).length) return !1;
          for (let n = r.length; n--;) {
            let a = r[n];
            if (!t.query.hasOwnProperty(a) || e.query[a] !== t.query[a])
              return !1;
          }
        } else if (!t.hasOwnProperty(a) || e[a] !== t[a]) return !1;
      }
      return !0;
    }
    (Object.defineProperty(r, "__esModule", { value: !0 }),
      Object.defineProperty(r, "compareRouterStates", {
        enumerable: !0,
        get: function () {
          return n;
        },
      }));
  },
  957473,
  (e, t, r) => {
    "use strict";
    function n(e, t = "") {
      return (
        ("/" === e ? "/index" : /^\/index(\/|$)/.test(e) ? `/index${e}` : e) + t
      );
    }
    (Object.defineProperty(r, "__esModule", { value: !0 }),
      Object.defineProperty(r, "default", {
        enumerable: !0,
        get: function () {
          return n;
        },
      }));
  },
  87831,
  (e, t, r) => {
    "use strict";
    let n;
    function a(e) {
      return (
        (void 0 === n &&
          "u" > typeof window &&
          (n =
            window.trustedTypes?.createPolicy("nextjs", {
              createHTML: (e) => e,
              createScript: (e) => e,
              createScriptURL: (e) => e,
            }) || null),
        n)?.createScriptURL(e) || e
      );
    }
    (Object.defineProperty(r, "__esModule", { value: !0 }),
      Object.defineProperty(r, "__unsafeCreateTrustedScriptURL", {
        enumerable: !0,
        get: function () {
          return a;
        },
      }),
      ("function" == typeof r.default ||
        ("object" == typeof r.default && null !== r.default)) &&
        void 0 === r.default.__esModule &&
        (Object.defineProperty(r.default, "__esModule", { value: !0 }),
        Object.assign(r.default, r),
        (t.exports = r.default)));
  },
  51506,
  (e, t, r) => {
    "use strict";
    (Object.defineProperty(r, "__esModule", { value: !0 }),
      Object.defineProperty(r, "interpolateAs", {
        enumerable: !0,
        get: function () {
          return i;
        },
      }));
    let n = e.r(841820),
      a = e.r(862735);
    function i(e, t, r) {
      let i = "",
        o = (0, a.getRouteRegex)(e),
        s = o.groups,
        l = (t !== e ? (0, n.getRouteMatcher)(o)(t) : "") || r;
      i = e;
      let u = Object.keys(s);
      return (
        u.every((e) => {
          let t = l[e] || "",
            { repeat: r, optional: n } = s[e],
            a = `[${r ? "..." : ""}${e}]`;
          return (
            n && (a = `${!t ? "/" : ""}[${a}]`),
            r && !Array.isArray(t) && (t = [t]),
            (n || e in l) &&
              (i =
                i.replace(
                  a,
                  r
                    ? t.map((e) => encodeURIComponent(e)).join("/")
                    : encodeURIComponent(t),
                ) || "/")
          );
        }) || (i = ""),
        { params: u, result: i }
      );
    }
  },
  57192,
  (e, t, r) => {
    "use strict";
    (Object.defineProperty(r, "__esModule", { value: !0 }),
      Object.defineProperty(r, "resolveHref", {
        enumerable: !0,
        get: function () {
          return f;
        },
      }));
    let n = e.r(998183),
      a = e.r(195057),
      i = e.r(18556),
      o = e.r(718967),
      s = e.r(82823),
      l = e.r(573668),
      u = e.r(660180),
      c = e.r(51506),
      p = e.r(862735),
      d = e.r(841820);
    function f(e, t, r) {
      let f,
        h = "string" == typeof t ? t : (0, a.formatWithValidation)(t),
        m = h.match(/^[a-z][a-z0-9+.-]*:\/\//i),
        g = m ? h.slice(m[0].length) : h;
      if ((g.split("?", 1)[0] || "").match(/(\/\/|\\)/)) {
        console.error(
          `Invalid href '${h}' passed to next/router in page: '${e.pathname}'. Repeated forward-slashes (//) or backslashes \\ are not valid in the href.`,
        );
        let t = (0, o.normalizeRepeatedSlashes)(g);
        h = (m ? m[0] : "") + t;
      }
      if (!(0, l.isLocalURL)(h)) return r ? [h] : h;
      try {
        let t = h.startsWith("#") ? e.asPath : e.pathname;
        if (
          h.startsWith("?") &&
          ((t = e.asPath), (0, u.isDynamicRoute)(e.pathname))
        ) {
          t = e.pathname;
          let r = (0, p.getRouteRegex)(e.pathname);
          (0, d.getRouteMatcher)(r)(e.asPath) || (t = e.asPath);
        }
        f = new URL(t, "http://n");
      } catch (e) {
        f = new URL("/", "http://n");
      }
      try {
        let e = new URL(h, f);
        e.pathname = (0, s.normalizePathTrailingSlash)(e.pathname);
        let t = "";
        if ((0, u.isDynamicRoute)(e.pathname) && e.searchParams && r) {
          let r = (0, n.searchParamsToUrlQuery)(e.searchParams),
            { result: o, params: s } = (0, c.interpolateAs)(
              e.pathname,
              e.pathname,
              r,
            );
          o &&
            (t = (0, a.formatWithValidation)({
              pathname: o,
              hash: e.hash,
              query: (0, i.omit)(r, s),
            }));
        }
        let o = e.origin === f.origin ? e.href.slice(e.origin.length) : e.href;
        return r ? [o, t || o] : o;
      } catch (e) {
        return r ? [h] : h;
      }
    }
    ("function" == typeof r.default ||
      ("object" == typeof r.default && null !== r.default)) &&
      void 0 === r.default.__esModule &&
      (Object.defineProperty(r.default, "__esModule", { value: !0 }),
      Object.assign(r.default, r),
      (t.exports = r.default));
  },
  210648,
  (e, t, r) => {
    "use strict";
    function n(e) {
      return "/api" === e || !!(null == e ? void 0 : e.startsWith("/api/"));
    }
    (Object.defineProperty(r, "__esModule", { value: !0 }),
      Object.defineProperty(r, "isAPIRoute", {
        enumerable: !0,
        get: function () {
          return n;
        },
      }));
  },
  285777,
  (e, t, r) => {
    "use strict";
    (Object.defineProperty(r, "__esModule", { value: !0 }),
      Object.defineProperty(r, "isDynamicRoute", {
        enumerable: !0,
        get: function () {
          return o;
        },
      }));
    let n = e.r(591463),
      a = /\/[^/]*\[[^/]+\][^/]*(?=\/|$)/,
      i = /\/\[[^/]+\](?=\/|$)/;
    function o(e, t = !0) {
      return ((0, n.isInterceptionRouteAppPath)(e) &&
        (e = (0, n.extractInterceptionRouteInformation)(e).interceptedRoute),
      t)
        ? i.test(e)
        : a.test(e);
    }
  },
  660180,
  (e, t, r) => {
    "use strict";
    Object.defineProperty(r, "__esModule", { value: !0 });
    var n = {
      getSortedRouteObjects: function () {
        return i.getSortedRouteObjects;
      },
      getSortedRoutes: function () {
        return i.getSortedRoutes;
      },
      isDynamicRoute: function () {
        return o.isDynamicRoute;
      },
    };
    for (var a in n) Object.defineProperty(r, a, { enumerable: !0, get: n[a] });
    let i = e.r(95284),
      o = e.r(285777);
  },
  572263,
  (e, t, r) => {
    "use strict";
    function n(e) {
      return e.replace(/\\/g, "/");
    }
    (Object.defineProperty(r, "__esModule", { value: !0 }),
      Object.defineProperty(r, "normalizePathSep", {
        enumerable: !0,
        get: function () {
          return n;
        },
      }));
  },
  881672,
  (e, t, r) => {
    "use strict";
    (Object.defineProperty(r, "__esModule", { value: !0 }),
      Object.defineProperty(r, "denormalizePagePath", {
        enumerable: !0,
        get: function () {
          return i;
        },
      }));
    let n = e.r(660180),
      a = e.r(572263);
    function i(e) {
      let t = (0, a.normalizePathSep)(e);
      return t.startsWith("/index/") && !(0, n.isDynamicRoute)(t)
        ? t.slice(6)
        : "/index" !== t
          ? t
          : "/";
    }
  },
  927711,
  (e, t, r) => {
    "use strict";
    (Object.defineProperty(r, "__esModule", { value: !0 }),
      Object.defineProperty(r, "normalizeLocalePath", {
        enumerable: !0,
        get: function () {
          return a;
        },
      }));
    let n = new WeakMap();
    function a(e, t) {
      let r;
      if (!t) return { pathname: e };
      let a = n.get(t);
      a || ((a = t.map((e) => e.toLowerCase())), n.set(t, a));
      let i = e.split("/", 2);
      if (!i[1]) return { pathname: e };
      let o = i[1].toLowerCase(),
        s = a.indexOf(o);
      return s < 0
        ? { pathname: e }
        : ((r = t[s]),
          { pathname: (e = e.slice(r.length + 1) || "/"), detectedLocale: r });
    }
  },
  226098,
  (e, t, r) => {
    "use strict";
    function n() {
      let e = Object.create(null);
      return {
        on(t, r) {
          (e[t] || (e[t] = [])).push(r);
        },
        off(t, r) {
          e[t] && e[t].splice(e[t].indexOf(r) >>> 0, 1);
        },
        emit(t, ...r) {
          (e[t] || []).slice().map((e) => {
            e(...r);
          });
        },
      };
    }
    (Object.defineProperty(r, "__esModule", { value: !0 }),
      Object.defineProperty(r, "default", {
        enumerable: !0,
        get: function () {
          return n;
        },
      }));
  },
  18556,
  (e, t, r) => {
    "use strict";
    function n(e, t) {
      let r = {};
      return (
        Object.keys(e).forEach((n) => {
          t.includes(n) || (r[n] = e[n]);
        }),
        r
      );
    }
    (Object.defineProperty(r, "__esModule", { value: !0 }),
      Object.defineProperty(r, "omit", {
        enumerable: !0,
        get: function () {
          return n;
        },
      }));
  },
  370422,
  (e, t, r) => {
    "use strict";
    (Object.defineProperty(r, "__esModule", { value: !0 }),
      Object.defineProperty(r, "parseLoaderTree", {
        enumerable: !0,
        get: function () {
          return a;
        },
      }));
    let n = e.r(813258);
    function a(e) {
      let [t, r, a, i] = e,
        { layout: o, template: s } = a,
        { page: l } = a;
      l = t === n.DEFAULT_SEGMENT_KEY ? a.defaultPage : l;
      let u = o?.[1] || s?.[1] || l?.[1];
      return {
        page: l,
        segment: t,
        modules: a,
        conventionPath: u,
        parallelRoutes: r,
        staticSiblings: i,
      };
    }
  },
  401643,
  (e, t, r) => {
    "use strict";
    Object.defineProperty(r, "__esModule", { value: !0 });
    var n = {
      getParamProperties: function () {
        return l;
      },
      getSegmentParam: function () {
        return o;
      },
      isCatchAll: function () {
        return s;
      },
    };
    for (var a in n) Object.defineProperty(r, a, { enumerable: !0, get: n[a] });
    let i = e.r(591463);
    function o(e) {
      let t = i.INTERCEPTION_ROUTE_MARKERS.find((t) => e.startsWith(t));
      return (t && (e = e.slice(t.length)),
      e.startsWith("[[...") && e.endsWith("]]"))
        ? { paramType: "optional-catchall", paramName: e.slice(5, -2) }
        : e.startsWith("[...") && e.endsWith("]")
          ? {
              paramType: t ? `catchall-intercepted-${t}` : "catchall",
              paramName: e.slice(4, -1),
            }
          : e.startsWith("[") && e.endsWith("]")
            ? {
                paramType: t ? `dynamic-intercepted-${t}` : "dynamic",
                paramName: e.slice(1, -1),
              }
            : null;
    }
    function s(e) {
      return (
        "catchall" === e ||
        "catchall-intercepted-(..)(..)" === e ||
        "catchall-intercepted-(.)" === e ||
        "catchall-intercepted-(..)" === e ||
        "catchall-intercepted-(...)" === e ||
        "optional-catchall" === e
      );
    }
    function l(e) {
      let t = !1,
        r = !1;
      switch (e) {
        case "catchall":
        case "catchall-intercepted-(..)(..)":
        case "catchall-intercepted-(.)":
        case "catchall-intercepted-(..)":
        case "catchall-intercepted-(...)":
          t = !0;
          break;
        case "optional-catchall":
          ((t = !0), (r = !0));
      }
      return { repeat: t, optional: r };
    }
  },
  31027,
  (e, t, r) => {
    "use strict";
    Object.defineProperty(r, "__esModule", { value: !0 });
    var n = {
      isInterceptionAppRoute: function () {
        return c;
      },
      isNormalizedAppRoute: function () {
        return u;
      },
      parseAppRouteSegment: function () {
        return l;
      },
      parseAppRouteWithSlots: function () {
        return f;
      },
      parseNormalizedAppRoute: function () {
        return d;
      },
    };
    for (var a in n) Object.defineProperty(r, a, { enumerable: !0, get: n[a] });
    let i = e.r(312718),
      o = e.r(401643),
      s = e.r(591463);
    function l(e) {
      if ("" === e) return null;
      let t = s.INTERCEPTION_ROUTE_MARKERS.find((t) => e.startsWith(t)),
        r = (0, o.getSegmentParam)(e);
      return r
        ? { type: "dynamic", name: e, param: r, interceptionMarker: t }
        : e.startsWith("(") && e.endsWith(")")
          ? { type: "route-group", name: e, interceptionMarker: t }
          : e.startsWith("@")
            ? { type: "parallel-route", name: e, interceptionMarker: t }
            : { type: "static", name: e, interceptionMarker: t };
    }
    function u(e) {
      return e.normalized;
    }
    function c(e) {
      return (
        void 0 !== e.interceptionMarker &&
        void 0 !== e.interceptingRoute &&
        void 0 !== e.interceptedRoute
      );
    }
    function p(e, t) {
      let r,
        n,
        a,
        s = e.split("/").filter(Boolean),
        u = [];
      for (let c of s) {
        let s = l(
          (function (e) {
            if (!/%5b|%5d/i.test(e)) return e;
            try {
              let t = decodeURIComponent(e);
              return (0, o.getSegmentParam)(t) ? t : e;
            } catch {
              return e;
            }
          })(c),
        );
        if (s) {
          if ("route-group" === s.type && !(2 & t))
            throw Object.defineProperty(
              new i.InvariantError(
                `${e} is being parsed as a normalized route, but it has a route group segment.`,
              ),
              "__NEXT_ERROR_CODE",
              { value: "E1151", enumerable: !1, configurable: !0 },
            );
          if ("parallel-route" === s.type && !(1 & t))
            throw Object.defineProperty(
              new i.InvariantError(
                `${e} is being parsed as a normalized route, but it has a parallel route segment.`,
              ),
              "__NEXT_ERROR_CODE",
              { value: "E1152", enumerable: !1, configurable: !0 },
            );
          if ((u.push(s), s.interceptionMarker)) {
            let i = e.split(s.interceptionMarker);
            if (2 !== i.length)
              throw Object.defineProperty(
                Error(`Invalid interception route: ${e}`),
                "__NEXT_ERROR_CODE",
                { value: "E924", enumerable: !1, configurable: !0 },
              );
            ((n = p(i[0], t)), (a = p(i[1], t)), (r = s.interceptionMarker));
          }
        }
      }
      let c = u.filter((e) => "dynamic" === e.type);
      return {
        normalized: 0 === t,
        pathname: e,
        segments: u,
        dynamicSegments: c,
        interceptionMarker: r,
        interceptingRoute: n,
        interceptedRoute: a,
      };
    }
    function d(e) {
      return p(e, 0);
    }
    function f(e) {
      return p(e, 1);
    }
  },
  254395,
  (e, t, r) => {
    "use strict";
    function n(e) {
      switch (e) {
        case "catchall-intercepted-(..)(..)":
        case "dynamic-intercepted-(..)(..)":
          return "(..)(..)";
        case "catchall-intercepted-(.)":
        case "dynamic-intercepted-(.)":
          return "(.)";
        case "catchall-intercepted-(..)":
        case "dynamic-intercepted-(..)":
          return "(..)";
        case "catchall-intercepted-(...)":
        case "dynamic-intercepted-(...)":
          return "(...)";
        default:
          return null;
      }
    }
    (Object.defineProperty(r, "__esModule", { value: !0 }),
      Object.defineProperty(r, "interceptionPrefixFromParamType", {
        enumerable: !0,
        get: function () {
          return n;
        },
      }));
  },
  746857,
  (e, t, r) => {
    "use strict";
    (Object.defineProperty(r, "__esModule", { value: !0 }),
      Object.defineProperty(r, "resolveParamValue", {
        enumerable: !0,
        get: function () {
          return i;
        },
      }));
    let n = e.r(312718),
      a = e.r(254395);
    function i(e, t, r, i, o) {
      switch (t) {
        case "catchall":
        case "optional-catchall":
        case "catchall-intercepted-(..)(..)":
        case "catchall-intercepted-(.)":
        case "catchall-intercepted-(..)":
        case "catchall-intercepted-(...)":
          let s = [];
          for (let e = r; e < i.segments.length; e++) {
            let n = i.segments[e];
            if ("static" === n.type) {
              let i = n.name,
                o = (0, a.interceptionPrefixFromParamType)(t);
              (o &&
                e === r &&
                o === n.interceptionMarker &&
                (i = i.replace(n.interceptionMarker, "")),
                s.push(i));
            } else {
              if (!o.hasOwnProperty(n.param.paramName)) {
                if ("optional-catchall" === n.param.paramType) break;
                return;
              }
              let e = o[n.param.paramName];
              Array.isArray(e) ? s.push(...e) : s.push(e);
            }
          }
          if (s.length > 0) return s;
          if ("optional-catchall" === t) return;
          throw Object.defineProperty(
            new n.InvariantError(
              `Unexpected empty path segments match for a route "${i.pathname}" with param "${e}" of type "${t}"`,
            ),
            "__NEXT_ERROR_CODE",
            { value: "E931", enumerable: !1, configurable: !0 },
          );
        case "dynamic":
        case "dynamic-intercepted-(..)(..)":
        case "dynamic-intercepted-(.)":
        case "dynamic-intercepted-(..)":
        case "dynamic-intercepted-(...)":
          if (r < i.segments.length) {
            let e = i.segments[r];
            if ("dynamic" === e.type && !o.hasOwnProperty(e.param.paramName))
              return;
            return "dynamic" === e.type
              ? o[e.param.paramName]
              : (0, a.interceptionPrefixFromParamType)(t) ===
                  e.interceptionMarker
                ? e.name.replace(e.interceptionMarker, "")
                : e.name;
          }
          return;
      }
    }
  },
  753015,
  (e, t, r) => {
    "use strict";
    Object.defineProperty(r, "__esModule", { value: !0 });
    var n = {
      PARAMETER_PATTERN: function () {
        return p;
      },
      getDynamicParam: function () {
        return c;
      },
      interpolateParallelRouteParams: function () {
        return u;
      },
      parseMatchedParameter: function () {
        return f;
      },
      parseParameter: function () {
        return d;
      },
    };
    for (var a in n) Object.defineProperty(r, a, { enumerable: !0, get: n[a] });
    let i = e.r(312718),
      o = e.r(370422),
      s = e.r(31027),
      l = e.r(746857);
    function u(e, t, r, n) {
      let a = structuredClone(t),
        u = [{ tree: e, depth: 0 }],
        c = (0, s.parseNormalizedAppRoute)(r);
      for (; u.length > 0;) {
        let { tree: e, depth: t } = u.pop(),
          { segment: r, parallelRoutes: p } = (0, o.parseLoaderTree)(e),
          d = (0, s.parseAppRouteSegment)(r);
        if (
          d?.type === "dynamic" &&
          !a.hasOwnProperty(d.param.paramName) &&
          !n?.has(d.param.paramName)
        ) {
          let { paramName: e, paramType: r } = d.param,
            n = (0, l.resolveParamValue)(e, r, t, c, a);
          if (void 0 !== n) a[e] = n;
          else if ("optional-catchall" !== r)
            throw Object.defineProperty(
              new i.InvariantError(
                `Could not resolve param value for segment: ${e}`,
              ),
              "__NEXT_ERROR_CODE",
              { value: "E932", enumerable: !1, configurable: !0 },
            );
        }
        let f = t;
        for (let e of (d &&
          "route-group" !== d.type &&
          "parallel-route" !== d.type &&
          f++,
        Object.values(p)))
          u.push({ tree: e, depth: f });
      }
      return a;
    }
    function c(e, t, r, n, a) {
      let o = (function (e, t, r) {
        let n = e[t];
        if (r?.has(t)) {
          let [e] = r.get(t);
          n = e;
        } else
          Array.isArray(n)
            ? (n = n.map((e) => encodeURIComponent(e)))
            : "string" == typeof n && (n = encodeURIComponent(n));
        return n;
      })(e, t, n);
      if (!o || 0 === o.length) {
        if ("oc" === r)
          return { param: t, value: null, type: r, treeSegment: [t, "", r, a] };
        throw Object.defineProperty(
          new i.InvariantError(
            `Missing value for segment key: "${t}" with dynamic param type: ${r}`,
          ),
          "__NEXT_ERROR_CODE",
          { value: "E864", enumerable: !1, configurable: !0 },
        );
      }
      let s = Array.isArray(o) ? o.join("/") : o;
      return { param: t, value: o, treeSegment: [t, s, r, a], type: r };
    }
    let p = /^([^[]*)\[((?:\[[^\]]*\])|[^\]]+)\](.*)$/;
    function d(e) {
      let t = e.match(p);
      return t ? f(t[2]) : f(e);
    }
    function f(e) {
      let t = e.startsWith("[") && e.endsWith("]");
      t && (e = e.slice(1, -1));
      let r = e.startsWith("...");
      return (r && (e = e.slice(3)), { key: e, repeat: r, optional: t });
    }
  },
  862735,
  (e, t, r) => {
    "use strict";
    Object.defineProperty(r, "__esModule", { value: !0 });
    var n = {
      getNamedMiddlewareRegex: function () {
        return m;
      },
      getNamedRouteRegex: function () {
        return h;
      },
      getRouteRegex: function () {
        return p;
      },
    };
    for (var a in n) Object.defineProperty(r, a, { enumerable: !0, get: n[a] });
    let i = e.r(663416),
      o = e.r(591463),
      s = e.r(2160),
      l = e.r(938281),
      u = e.r(753015);
    function c(e, t, r) {
      let n = {},
        a = 1,
        i = [];
      for (let c of (0, l.removeTrailingSlash)(e).slice(1).split("/")) {
        let e = o.INTERCEPTION_ROUTE_MARKERS.find((e) => c.startsWith(e)),
          l = c.match(u.PARAMETER_PATTERN);
        if (e && l && l[2]) {
          let {
            key: t,
            optional: r,
            repeat: o,
          } = (0, u.parseMatchedParameter)(l[2]);
          ((n[t] = { pos: a++, repeat: o, optional: r }),
            i.push(`/${(0, s.escapeStringRegexp)(e)}([^/]+?)`));
        } else if (l && l[2]) {
          let {
            key: e,
            repeat: t,
            optional: o,
          } = (0, u.parseMatchedParameter)(l[2]);
          ((n[e] = { pos: a++, repeat: t, optional: o }),
            r && l[1] && i.push(`/${(0, s.escapeStringRegexp)(l[1])}`));
          let c = t ? (o ? "(?:/(.+?))?" : "/(.+?)") : "/([^/]+?)";
          (r && l[1] && (c = c.substring(1)), i.push(c));
        } else i.push(`/${(0, s.escapeStringRegexp)(c)}`);
        t && l && l[3] && i.push((0, s.escapeStringRegexp)(l[3]));
      }
      return { parameterizedRoute: i.join(""), groups: n };
    }
    function p(
      e,
      {
        includeSuffix: t = !1,
        includePrefix: r = !1,
        excludeOptionalTrailingSlash: n = !1,
      } = {},
    ) {
      let { parameterizedRoute: a, groups: i } = c(e, t, r),
        o = a;
      return (n || (o += "(?:/)?"), { re: RegExp(`^${o}$`), groups: i });
    }
    function d({
      interceptionMarker: e,
      getSafeRouteKey: t,
      segment: r,
      routeKeys: n,
      keyPrefix: a,
      backreferenceDuplicateKeys: i,
    }) {
      let o,
        { key: l, optional: c, repeat: p } = (0, u.parseMatchedParameter)(r),
        f = l.replace(/\W/g, "");
      a && (f = `${a}${f}`);
      let h = !1;
      ((0 === f.length || f.length > 30) && (h = !0),
        isNaN(parseInt(f.slice(0, 1))) || (h = !0),
        h && (f = t()));
      let m = f in n;
      a ? (n[f] = `${a}${l}`) : (n[f] = l);
      let g = e ? (0, s.escapeStringRegexp)(e) : "";
      return (
        (o = m && i ? `\\k<${f}>` : p ? `(?<${f}>.+?)` : `(?<${f}>[^/]+?)`),
        {
          key: l,
          pattern: c ? `(?:/${g}${o})?` : `/${g}${o}`,
          cleanedKey: f,
          optional: c,
          repeat: p,
        }
      );
    }
    function f(e, t, r, n, a, c = { names: {}, intercepted: {} }) {
      let p,
        h =
          ((p = 0),
          () => {
            let e = "",
              t = ++p;
            for (; t > 0;)
              ((e += String.fromCharCode(97 + ((t - 1) % 26))),
                (t = Math.floor((t - 1) / 26)));
            return e;
          }),
        m = {},
        g = [],
        _ = [];
      for (let p of ((c = structuredClone(c)),
      (0, l.removeTrailingSlash)(e).slice(1).split("/"))) {
        let e,
          l = o.INTERCEPTION_ROUTE_MARKERS.some((e) => p.startsWith(e)),
          f = p.match(u.PARAMETER_PATTERN),
          E = l ? f?.[1] : void 0;
        if (
          (E && f?.[2]
            ? ((e = t ? i.NEXT_INTERCEPTION_MARKER_PREFIX : void 0),
              (c.intercepted[f[2]] = E))
            : (e =
                f?.[2] && c.intercepted[f[2]]
                  ? t
                    ? i.NEXT_INTERCEPTION_MARKER_PREFIX
                    : void 0
                  : t
                    ? i.NEXT_QUERY_PARAM_PREFIX
                    : void 0),
          E && f && f[2])
        ) {
          let {
            key: t,
            pattern: r,
            cleanedKey: n,
            repeat: i,
            optional: o,
          } = d({
            getSafeRouteKey: h,
            interceptionMarker: E,
            segment: f[2],
            routeKeys: m,
            keyPrefix: e,
            backreferenceDuplicateKeys: a,
          });
          (g.push(r),
            _.push(`/${f[1]}:${c.names[t] ?? n}${i ? (o ? "*" : "+") : ""}`),
            (c.names[t] ??= n));
        } else if (f && f[2]) {
          n &&
            f[1] &&
            (g.push(`/${(0, s.escapeStringRegexp)(f[1])}`), _.push(`/${f[1]}`));
          let {
              key: t,
              pattern: r,
              cleanedKey: i,
              repeat: o,
              optional: l,
            } = d({
              getSafeRouteKey: h,
              segment: f[2],
              routeKeys: m,
              keyPrefix: e,
              backreferenceDuplicateKeys: a,
            }),
            u = r;
          (n && f[1] && (u = u.substring(1)),
            g.push(u),
            _.push(`/:${c.names[t] ?? i}${o ? (l ? "*" : "+") : ""}`),
            (c.names[t] ??= i));
        } else (g.push(`/${(0, s.escapeStringRegexp)(p)}`), _.push(`/${p}`));
        r &&
          f &&
          f[3] &&
          (g.push((0, s.escapeStringRegexp)(f[3])), _.push(f[3]));
      }
      return {
        namedParameterizedRoute: g.join(""),
        routeKeys: m,
        pathToRegexpPattern: _.join(""),
        reference: c,
      };
    }
    function h(e, t) {
      let r = f(
          e,
          t.prefixRouteKeys,
          t.includeSuffix ?? !1,
          t.includePrefix ?? !1,
          t.backreferenceDuplicateKeys ?? !1,
          t.reference,
        ),
        n = r.namedParameterizedRoute;
      return (
        t.excludeOptionalTrailingSlash || (n += "(?:/)?"),
        {
          ...p(e, t),
          namedRegex: `^${n}$`,
          routeKeys: r.routeKeys,
          pathToRegexpPattern: r.pathToRegexpPattern,
          reference: r.reference,
        }
      );
    }
    function m(e, t) {
      let { parameterizedRoute: r } = c(e, !1, !1),
        { catchAll: n = !0 } = t;
      if ("/" === r) return { namedRegex: `^/${n ? ".*" : ""}$` };
      let { namedParameterizedRoute: a } = f(e, !1, !1, !1, !1, void 0);
      return { namedRegex: `^${a}${n ? "(?:(/.*)?)" : ""}$` };
    }
  },
  795640,
  (e, t, r) => {
    "use strict";
    Object.defineProperty(r, "__esModule", { value: !0 });
    var n = {
      DYNAMIC_FILTER_PLACEHOLDER: function () {
        return i;
      },
      hasDynamicFilterCandidate: function () {
        return o;
      },
    };
    for (var a in n) Object.defineProperty(r, a, { enumerable: !0, get: n[a] });
    let i = "[]";
    function o(e, t, r) {
      let n = e.split("/"),
        a = t.split("/"),
        o = n[n.length - 1] ?? "";
      if (
        !(o.startsWith("[...") || o.startsWith("[[...")) &&
        n.length !== a.length
      )
        return !1;
      let s = [];
      for (let e = 1; e < a.length; e++) {
        if ("" === a[e]) continue;
        let t = n[e];
        (void 0 === t || t.startsWith("[")) && s.push(e);
      }
      if (0 === s.length || s.length > 8) return !1;
      let l = (1 << s.length) - 1;
      for (let e = 0; e < l; e++) {
        let t = a.slice();
        for (let r = 0; r < s.length; r++) (e & (1 << r)) == 0 && (t[s[r]] = i);
        if (r(t.join("/"))) return !0;
      }
      return !1;
    }
  },
  722783,
  (e, t, r) => {
    "use strict";
    (Object.defineProperty(r, "__esModule", { value: !0 }),
      Object.defineProperty(r, "parseRelativeUrl", {
        enumerable: !0,
        get: function () {
          return i;
        },
      }));
    let n = e.r(718967),
      a = e.r(998183);
    function i(e, t, r = !0) {
      let o = new URL(
          "u" < typeof window ? "http://n" : (0, n.getLocationOrigin)(),
        ),
        s = t
          ? new URL(t, o)
          : e.startsWith(".")
            ? new URL("u" < typeof window ? "http://n" : window.location.href)
            : o,
        {
          pathname: l,
          searchParams: u,
          search: c,
          hash: p,
          href: d,
          origin: f,
        } = e.startsWith("/")
          ? new URL(`${s.protocol}//${s.host}${e}`)
          : new URL(e, s);
      if (f !== o.origin)
        throw Object.defineProperty(
          Error(`invariant: invalid relative URL, router received ${e}`),
          "__NEXT_ERROR_CODE",
          { value: "E159", enumerable: !1, configurable: !0 },
        );
      return {
        auth: null,
        host: null,
        hostname: null,
        pathname: l,
        port: null,
        protocol: null,
        query: r ? (0, a.searchParamsToUrlQuery)(u) : void 0,
        search: c,
        hash: p,
        href: d.slice(f.length),
        slashes: null,
      };
    }
  },
  873423,
  (e, t, r) => {
    (() => {
      "use strict";
      "u" > typeof __nccwpck_require__ &&
        (__nccwpck_require__.ab =
          "/ROOT/node_modules/next/dist/compiled/path-to-regexp/");
      var e = {};
      ((() => {
        function t(e, t) {
          void 0 === t && (t = {});
          for (
            var r = (function (e) {
                for (var t = [], r = 0; r < e.length;) {
                  var n = e[r];
                  if ("*" === n || "+" === n || "?" === n) {
                    t.push({ type: "MODIFIER", index: r, value: e[r++] });
                    continue;
                  }
                  if ("\\" === n) {
                    t.push({ type: "ESCAPED_CHAR", index: r++, value: e[r++] });
                    continue;
                  }
                  if ("{" === n) {
                    t.push({ type: "OPEN", index: r, value: e[r++] });
                    continue;
                  }
                  if ("}" === n) {
                    t.push({ type: "CLOSE", index: r, value: e[r++] });
                    continue;
                  }
                  if (":" === n) {
                    for (var a = "", i = r + 1; i < e.length;) {
                      var o = e.charCodeAt(i);
                      if (
                        (o >= 48 && o <= 57) ||
                        (o >= 65 && o <= 90) ||
                        (o >= 97 && o <= 122) ||
                        95 === o
                      ) {
                        a += e[i++];
                        continue;
                      }
                      break;
                    }
                    if (!a)
                      throw TypeError("Missing parameter name at ".concat(r));
                    (t.push({ type: "NAME", index: r, value: a }), (r = i));
                    continue;
                  }
                  if ("(" === n) {
                    var s = 1,
                      l = "",
                      i = r + 1;
                    if ("?" === e[i])
                      throw TypeError(
                        'Pattern cannot start with "?" at '.concat(i),
                      );
                    for (; i < e.length;) {
                      if ("\\" === e[i]) {
                        l += e[i++] + e[i++];
                        continue;
                      }
                      if (")" === e[i]) {
                        if (0 == --s) {
                          i++;
                          break;
                        }
                      } else if ("(" === e[i] && (s++, "?" !== e[i + 1]))
                        throw TypeError(
                          "Capturing groups are not allowed at ".concat(i),
                        );
                      l += e[i++];
                    }
                    if (s) throw TypeError("Unbalanced pattern at ".concat(r));
                    if (!l) throw TypeError("Missing pattern at ".concat(r));
                    (t.push({ type: "PATTERN", index: r, value: l }), (r = i));
                    continue;
                  }
                  t.push({ type: "CHAR", index: r, value: e[r++] });
                }
                return (t.push({ type: "END", index: r, value: "" }), t);
              })(e),
              n = t.prefixes,
              i = void 0 === n ? "./" : n,
              o = t.delimiter,
              s = void 0 === o ? "/#?" : o,
              l = [],
              u = 0,
              c = 0,
              p = "",
              d = function (e) {
                if (c < r.length && r[c].type === e) return r[c++].value;
              },
              f = function (e) {
                var t = d(e);
                if (void 0 !== t) return t;
                var n = r[c],
                  a = n.type,
                  i = n.index;
                throw TypeError(
                  "Unexpected "
                    .concat(a, " at ")
                    .concat(i, ", expected ")
                    .concat(e),
                );
              },
              h = function () {
                for (var e, t = ""; (e = d("CHAR") || d("ESCAPED_CHAR"));)
                  t += e;
                return t;
              },
              m = function (e) {
                for (var t = 0; t < s.length; t++) {
                  var r = s[t];
                  if (e.indexOf(r) > -1) return !0;
                }
                return !1;
              },
              g = function (e) {
                var t = l[l.length - 1],
                  r = e || (t && "string" == typeof t ? t : "");
                if (t && !r)
                  throw TypeError(
                    'Must have text between two parameters, missing text after "'.concat(
                      t.name,
                      '"',
                    ),
                  );
                return !r || m(r)
                  ? "[^".concat(a(s), "]+?")
                  : "(?:(?!".concat(a(r), ")[^").concat(a(s), "])+?");
              };
            c < r.length;
          ) {
            var _ = d("CHAR"),
              E = d("NAME"),
              y = d("PATTERN");
            if (E || y) {
              var v = _ || "";
              (-1 === i.indexOf(v) && ((p += v), (v = "")),
                p && (l.push(p), (p = "")),
                l.push({
                  name: E || u++,
                  prefix: v,
                  suffix: "",
                  pattern: y || g(v),
                  modifier: d("MODIFIER") || "",
                }));
              continue;
            }
            var T = _ || d("ESCAPED_CHAR");
            if (T) {
              p += T;
              continue;
            }
            if ((p && (l.push(p), (p = "")), d("OPEN"))) {
              var v = h(),
                S = d("NAME") || "",
                b = d("PATTERN") || "",
                R = h();
              (f("CLOSE"),
                l.push({
                  name: S || (b ? u++ : ""),
                  pattern: S && !b ? g(v) : b,
                  prefix: v,
                  suffix: R,
                  modifier: d("MODIFIER") || "",
                }));
              continue;
            }
            f("END");
          }
          return l;
        }
        function r(e, t) {
          void 0 === t && (t = {});
          var r = i(t),
            n = t.encode,
            a =
              void 0 === n
                ? function (e) {
                    return e;
                  }
                : n,
            o = t.validate,
            s = void 0 === o || o,
            l = e.map(function (e) {
              if ("object" == typeof e)
                return new RegExp("^(?:".concat(e.pattern, ")$"), r);
            });
          return function (t) {
            for (var r = "", n = 0; n < e.length; n++) {
              var i = e[n];
              if ("string" == typeof i) {
                r += i;
                continue;
              }
              var o = t ? t[i.name] : void 0,
                u = "?" === i.modifier || "*" === i.modifier,
                c = "*" === i.modifier || "+" === i.modifier;
              if (Array.isArray(o)) {
                if (!c)
                  throw TypeError(
                    'Expected "'.concat(
                      i.name,
                      '" to not repeat, but got an array',
                    ),
                  );
                if (0 === o.length) {
                  if (u) continue;
                  throw TypeError(
                    'Expected "'.concat(i.name, '" to not be empty'),
                  );
                }
                for (var p = 0; p < o.length; p++) {
                  var d = a(o[p], i);
                  if (s && !l[n].test(d))
                    throw TypeError(
                      'Expected all "'
                        .concat(i.name, '" to match "')
                        .concat(i.pattern, '", but got "')
                        .concat(d, '"'),
                    );
                  r += i.prefix + d + i.suffix;
                }
                continue;
              }
              if ("string" == typeof o || "number" == typeof o) {
                var d = a(String(o), i);
                if (s && !l[n].test(d))
                  throw TypeError(
                    'Expected "'
                      .concat(i.name, '" to match "')
                      .concat(i.pattern, '", but got "')
                      .concat(d, '"'),
                  );
                r += i.prefix + d + i.suffix;
                continue;
              }
              if (!u) {
                var f = c ? "an array" : "a string";
                throw TypeError(
                  'Expected "'.concat(i.name, '" to be ').concat(f),
                );
              }
            }
            return r;
          };
        }
        function n(e, t, r) {
          void 0 === r && (r = {});
          var n = r.decode,
            a =
              void 0 === n
                ? function (e) {
                    return e;
                  }
                : n;
          return function (r) {
            var n = e.exec(r);
            if (!n) return !1;
            for (
              var i = n[0], o = n.index, s = Object.create(null), l = 1;
              l < n.length;
              l++
            )
              !(function (e) {
                if (void 0 !== n[e]) {
                  var r = t[e - 1];
                  "*" === r.modifier || "+" === r.modifier
                    ? (s[r.name] = n[e]
                        .split(r.prefix + r.suffix)
                        .map(function (e) {
                          return a(e, r);
                        }))
                    : (s[r.name] = a(n[e], r));
                }
              })(l);
            return { path: i, index: o, params: s };
          };
        }
        function a(e) {
          return e.replace(/([.+*?=^!:${}()[\]|/\\])/g, "\\$1");
        }
        function i(e) {
          return e && e.sensitive ? "" : "i";
        }
        function o(e, t, r) {
          void 0 === r && (r = {});
          for (
            var n = r.strict,
              o = void 0 !== n && n,
              s = r.start,
              l = r.end,
              u = r.encode,
              c =
                void 0 === u
                  ? function (e) {
                      return e;
                    }
                  : u,
              p = r.delimiter,
              d = r.endsWith,
              f = "[".concat(a(void 0 === d ? "" : d), "]|$"),
              h = "[".concat(a(void 0 === p ? "/#?" : p), "]"),
              m = void 0 === s || s ? "^" : "",
              g = 0;
            g < e.length;
            g++
          ) {
            var _ = e[g];
            if ("string" == typeof _) m += a(c(_));
            else {
              var E = a(c(_.prefix)),
                y = a(c(_.suffix));
              if (_.pattern)
                if ((t && t.push(_), E || y))
                  if ("+" === _.modifier || "*" === _.modifier) {
                    var v = "*" === _.modifier ? "?" : "";
                    m += "(?:"
                      .concat(E, "((?:")
                      .concat(_.pattern, ")(?:")
                      .concat(y)
                      .concat(E, "(?:")
                      .concat(_.pattern, "))*)")
                      .concat(y, ")")
                      .concat(v);
                  } else
                    m += "(?:"
                      .concat(E, "(")
                      .concat(_.pattern, ")")
                      .concat(y, ")")
                      .concat(_.modifier);
                else {
                  if ("+" === _.modifier || "*" === _.modifier)
                    throw TypeError(
                      'Can not repeat "'.concat(
                        _.name,
                        '" without a prefix and suffix',
                      ),
                    );
                  m += "(".concat(_.pattern, ")").concat(_.modifier);
                }
              else m += "(?:".concat(E).concat(y, ")").concat(_.modifier);
            }
          }
          if (void 0 === l || l)
            (o || (m += "".concat(h, "?")),
              (m += r.endsWith ? "(?=".concat(f, ")") : "$"));
          else {
            var T = e[e.length - 1],
              S =
                "string" == typeof T
                  ? h.indexOf(T[T.length - 1]) > -1
                  : void 0 === T;
            (o || (m += "(?:".concat(h, "(?=").concat(f, "))?")),
              S || (m += "(?=".concat(h, "|").concat(f, ")")));
          }
          return new RegExp(m, i(r));
        }
        function s(e, r, n) {
          if (e instanceof RegExp) {
            var a;
            if (!r) return e;
            for (
              var l = /\((?:\?<(.*?)>)?(?!\?)/g, u = 0, c = l.exec(e.source);
              c;
            )
              (r.push({
                name: c[1] || u++,
                prefix: "",
                suffix: "",
                modifier: "",
                pattern: "",
              }),
                (c = l.exec(e.source)));
            return e;
          }
          return Array.isArray(e)
            ? ((a = e.map(function (e) {
                return s(e, r, n).source;
              })),
              new RegExp("(?:".concat(a.join("|"), ")"), i(n)))
            : o(t(e, n), r, n);
        }
        (Object.defineProperty(e, "__esModule", { value: !0 }),
          (e.pathToRegexp =
            e.tokensToRegexp =
            e.regexpToFunction =
            e.match =
            e.tokensToFunction =
            e.compile =
            e.parse =
              void 0),
          (e.parse = t),
          (e.compile = function (e, n) {
            return r(t(e, n), n);
          }),
          (e.tokensToFunction = r),
          (e.match = function (e, t) {
            var r = [];
            return n(s(e, r, t), r, t);
          }),
          (e.regexpToFunction = n),
          (e.tokensToRegexp = o),
          (e.pathToRegexp = s));
      })(),
        (t.exports = e));
    })();
  },
  268280,
  (e, t, r) => {
    "use strict";
    Object.defineProperty(r, "__esModule", { value: !0 });
    var n = {
      PARAM_SEPARATOR: function () {
        return i;
      },
      hasAdjacentParameterIssues: function () {
        return o;
      },
      normalizeAdjacentParameters: function () {
        return s;
      },
      normalizeTokensForRegexp: function () {
        return l;
      },
      stripNormalizedSeparators: function () {
        return u;
      },
      stripParameterSeparators: function () {
        return c;
      },
    };
    for (var a in n) Object.defineProperty(r, a, { enumerable: !0, get: n[a] });
    let i = "_NEXTSEP_";
    function o(e) {
      return (
        "string" == typeof e &&
        !!(
          /\/\(\.{1,3}\):[^/\s]+/.test(e) ||
          /:[a-zA-Z_][a-zA-Z0-9_]*:[a-zA-Z_][a-zA-Z0-9_]*/.test(e)
        )
      );
    }
    function s(e) {
      let t = e;
      return (t = t.replace(/(\([^)]*\)):([^/\s]+)/g, `$1${i}:$2`)).replace(
        /:([^:/\s)]+)(?=:)/g,
        `:$1${i}`,
      );
    }
    function l(e) {
      return e.map((e) =>
        "object" == typeof e &&
        null !== e &&
        "modifier" in e &&
        ("*" === e.modifier || "+" === e.modifier) &&
        "prefix" in e &&
        "suffix" in e &&
        "" === e.prefix &&
        "" === e.suffix
          ? { ...e, prefix: "/" }
          : e,
      );
    }
    function u(e) {
      return e.replace(RegExp(`\\)${i}`, "g"), ")");
    }
    function c(e) {
      let t = {};
      for (let [r, n] of Object.entries(e))
        "string" == typeof n
          ? (t[r] = n.replace(RegExp(`^${i}`), ""))
          : Array.isArray(n)
            ? (t[r] = n.map((e) =>
                "string" == typeof e ? e.replace(RegExp(`^${i}`), "") : e,
              ))
            : (t[r] = n);
      return t;
    }
  },
  475957,
  (e, t, r) => {
    "use strict";
    Object.defineProperty(r, "__esModule", { value: !0 });
    var n = {
      safeCompile: function () {
        return l;
      },
      safePathToRegexp: function () {
        return s;
      },
      safeRegexpToFunction: function () {
        return u;
      },
      safeRouteMatcher: function () {
        return c;
      },
    };
    for (var a in n) Object.defineProperty(r, a, { enumerable: !0, get: n[a] });
    let i = e.r(873423),
      o = e.r(268280);
    function s(e, t, r) {
      if ("string" != typeof e) return (0, i.pathToRegexp)(e, t, r);
      let n = (0, o.hasAdjacentParameterIssues)(e),
        a = n ? (0, o.normalizeAdjacentParameters)(e) : e;
      try {
        return (0, i.pathToRegexp)(a, t, r);
      } catch (a) {
        if (!n)
          try {
            let n = (0, o.normalizeAdjacentParameters)(e);
            return (0, i.pathToRegexp)(n, t, r);
          } catch (e) {}
        throw a;
      }
    }
    function l(e, t) {
      let r = (0, o.hasAdjacentParameterIssues)(e),
        n = r ? (0, o.normalizeAdjacentParameters)(e) : e;
      try {
        let e = (0, i.compile)(n, t);
        if (r) return (t) => (0, o.stripNormalizedSeparators)(e(t));
        return e;
      } catch (n) {
        if (!r)
          try {
            let r = (0, o.normalizeAdjacentParameters)(e),
              n = (0, i.compile)(r, t);
            return (e) => (0, o.stripNormalizedSeparators)(n(e));
          } catch (e) {}
        throw n;
      }
    }
    function u(e, t) {
      let r = (0, i.regexpToFunction)(e, t || []);
      return (e) => {
        let t = r(e);
        return (
          !!t && { ...t, params: (0, o.stripParameterSeparators)(t.params) }
        );
      };
    }
    function c(e) {
      return (t) => {
        let r = e(t);
        return !!r && (0, o.stripParameterSeparators)(r);
      };
    }
  },
  841820,
  (e, t, r) => {
    "use strict";
    (Object.defineProperty(r, "__esModule", { value: !0 }),
      Object.defineProperty(r, "getRouteMatcher", {
        enumerable: !0,
        get: function () {
          return i;
        },
      }));
    let n = e.r(718967),
      a = e.r(475957);
    function i({ re: e, groups: t }) {
      return (0, a.safeRouteMatcher)((r) => {
        let a = e.exec(r);
        if (!a) return !1;
        let i = (e) => {
            try {
              return decodeURIComponent(e);
            } catch {
              throw Object.defineProperty(
                new n.DecodeError("failed to decode param"),
                "__NEXT_ERROR_CODE",
                { value: "E528", enumerable: !1, configurable: !0 },
              );
            }
          },
          o = {};
        for (let [e, r] of Object.entries(t)) {
          let t = a[r.pos];
          void 0 !== t &&
            (r.repeat ? (o[e] = t.split("/").map((e) => i(e))) : (o[e] = i(t)));
        }
        return o;
      });
    }
  },
  657979,
  (e, t, r) => {
    "use strict";
    (Object.defineProperty(r, "__esModule", { value: !0 }),
      Object.defineProperty(r, "removePathPrefix", {
        enumerable: !0,
        get: function () {
          return a;
        },
      }));
    let n = e.r(59084);
    function a(e, t) {
      if (!(0, n.pathHasPrefix)(e, t)) return e;
      let r = e.slice(t.length);
      return r.startsWith("/") ? r : `/${r}`;
    }
  },
  283605,
  (e, t, r) => {
    "use strict";
    (Object.defineProperty(r, "__esModule", { value: !0 }),
      Object.defineProperty(r, "getNextPathnameInfo", {
        enumerable: !0,
        get: function () {
          return o;
        },
      }));
    let n = e.r(927711),
      a = e.r(657979),
      i = e.r(59084);
    function o(e, t) {
      let { basePath: r, i18n: o, trailingSlash: s } = t.nextConfig ?? {},
        l = { pathname: e, trailingSlash: "/" !== e ? e.endsWith("/") : s };
      r &&
        (0, i.pathHasPrefix)(l.pathname, r) &&
        ((l.pathname = (0, a.removePathPrefix)(l.pathname, r)),
        (l.basePath = r));
      let u = l.pathname;
      if (
        l.pathname.startsWith("/_next/data/") &&
        l.pathname.endsWith(".json")
      ) {
        let e = l.pathname
          .replace(/^\/_next\/data\//, "")
          .replace(/\.json$/, "")
          .split("/");
        ((l.buildId = e[0]),
          (u = "index" !== e[1] ? `/${e.slice(1).join("/")}` : "/"),
          !0 === t.parseData && (l.pathname = u));
      }
      if (o) {
        let e = t.i18nProvider
          ? t.i18nProvider.analyze(l.pathname)
          : (0, n.normalizeLocalePath)(l.pathname, o.locales);
        ((l.locale = e.detectedLocale),
          (l.pathname = e.pathname ?? l.pathname),
          !e.detectedLocale &&
            l.buildId &&
            (e = t.i18nProvider
              ? t.i18nProvider.analyze(u)
              : (0, n.normalizeLocalePath)(u, o.locales)).detectedLocale &&
            (l.locale = e.detectedLocale));
      }
      return l;
    }
  },
  95284,
  (e, t, r) => {
    "use strict";
    Object.defineProperty(r, "__esModule", { value: !0 });
    var n = {
      getSortedRouteObjects: function () {
        return s;
      },
      getSortedRoutes: function () {
        return o;
      },
    };
    for (var a in n) Object.defineProperty(r, a, { enumerable: !0, get: n[a] });
    class i {
      insert(e) {
        this._insert(e.split("/").filter(Boolean), [], !1);
      }
      smoosh() {
        return this._smoosh();
      }
      _smoosh(e = "/") {
        let t = [...this.children.keys()].sort();
        (null !== this.slugName && t.splice(t.indexOf("[]"), 1),
          null !== this.restSlugName && t.splice(t.indexOf("[...]"), 1),
          null !== this.optionalRestSlugName &&
            t.splice(t.indexOf("[[...]]"), 1));
        let r = t
          .map((t) => this.children.get(t)._smoosh(`${e}${t}/`))
          .reduce((e, t) => [...e, ...t], []);
        if (
          (null !== this.slugName &&
            r.push(
              ...this.children.get("[]")._smoosh(`${e}[${this.slugName}]/`),
            ),
          !this.placeholder)
        ) {
          let t = "/" === e ? "/" : e.slice(0, -1);
          if (null != this.optionalRestSlugName)
            throw Object.defineProperty(
              Error(
                `You cannot define a route with the same specificity as a optional catch-all route ("${t}" and "${t}[[...${this.optionalRestSlugName}]]").`,
              ),
              "__NEXT_ERROR_CODE",
              { value: "E458", enumerable: !1, configurable: !0 },
            );
          r.unshift(t);
        }
        return (
          null !== this.restSlugName &&
            r.push(
              ...this.children
                .get("[...]")
                ._smoosh(`${e}[...${this.restSlugName}]/`),
            ),
          null !== this.optionalRestSlugName &&
            r.push(
              ...this.children
                .get("[[...]]")
                ._smoosh(`${e}[[...${this.optionalRestSlugName}]]/`),
            ),
          r
        );
      }
      _insert(e, t, r) {
        if (0 === e.length) {
          this.placeholder = !1;
          return;
        }
        if (r)
          throw Object.defineProperty(
            Error("Catch-all must be the last part of the URL."),
            "__NEXT_ERROR_CODE",
            { value: "E392", enumerable: !1, configurable: !0 },
          );
        let n = e[0];
        if (n.startsWith("[") && n.endsWith("]")) {
          let i = n.slice(1, -1),
            o = !1;
          if (
            (i.startsWith("[") &&
              i.endsWith("]") &&
              ((i = i.slice(1, -1)), (o = !0)),
            i.startsWith("…"))
          )
            throw Object.defineProperty(
              Error(
                `Detected a three-dot character ('…') at ('${i}'). Did you mean ('...')?`,
              ),
              "__NEXT_ERROR_CODE",
              { value: "E147", enumerable: !1, configurable: !0 },
            );
          if (
            (i.startsWith("...") && ((i = i.substring(3)), (r = !0)),
            i.startsWith("[") || i.endsWith("]"))
          )
            throw Object.defineProperty(
              Error(
                `Segment names may not start or end with extra brackets ('${i}').`,
              ),
              "__NEXT_ERROR_CODE",
              { value: "E421", enumerable: !1, configurable: !0 },
            );
          if (i.startsWith("."))
            throw Object.defineProperty(
              Error(
                `Segment names may not start with erroneous periods ('${i}').`,
              ),
              "__NEXT_ERROR_CODE",
              { value: "E288", enumerable: !1, configurable: !0 },
            );
          function a(e, r) {
            if (null !== e && e !== r)
              throw Object.defineProperty(
                Error(
                  `You cannot use different slug names for the same dynamic path ('${e}' !== '${r}').`,
                ),
                "__NEXT_ERROR_CODE",
                { value: "E337", enumerable: !1, configurable: !0 },
              );
            (t.forEach((e) => {
              if (e === r)
                throw Object.defineProperty(
                  Error(
                    `You cannot have the same slug name "${r}" repeat within a single dynamic path`,
                  ),
                  "__NEXT_ERROR_CODE",
                  { value: "E247", enumerable: !1, configurable: !0 },
                );
              if (e.replace(/\W/g, "") === n.replace(/\W/g, ""))
                throw Object.defineProperty(
                  Error(
                    `You cannot have the slug names "${e}" and "${r}" differ only by non-word symbols within a single dynamic path`,
                  ),
                  "__NEXT_ERROR_CODE",
                  { value: "E499", enumerable: !1, configurable: !0 },
                );
            }),
              t.push(r));
          }
          if (r)
            if (o) {
              if (null != this.restSlugName)
                throw Object.defineProperty(
                  Error(
                    `You cannot use both an required and optional catch-all route at the same level ("[...${this.restSlugName}]" and "${e[0]}" ).`,
                  ),
                  "__NEXT_ERROR_CODE",
                  { value: "E299", enumerable: !1, configurable: !0 },
                );
              (a(this.optionalRestSlugName, i),
                (this.optionalRestSlugName = i),
                (n = "[[...]]"));
            } else {
              if (null != this.optionalRestSlugName)
                throw Object.defineProperty(
                  Error(
                    `You cannot use both an optional and required catch-all route at the same level ("[[...${this.optionalRestSlugName}]]" and "${e[0]}").`,
                  ),
                  "__NEXT_ERROR_CODE",
                  { value: "E300", enumerable: !1, configurable: !0 },
                );
              (a(this.restSlugName, i), (this.restSlugName = i), (n = "[...]"));
            }
          else {
            if (o)
              throw Object.defineProperty(
                Error(
                  `Optional route parameters are not yet supported ("${e[0]}").`,
                ),
                "__NEXT_ERROR_CODE",
                { value: "E435", enumerable: !1, configurable: !0 },
              );
            (a(this.slugName, i), (this.slugName = i), (n = "[]"));
          }
        }
        (this.children.has(n) || this.children.set(n, new i()),
          this.children.get(n)._insert(e.slice(1), t, r));
      }
      constructor() {
        ((this.placeholder = !0),
          (this.children = new Map()),
          (this.slugName = null),
          (this.restSlugName = null),
          (this.optionalRestSlugName = null));
      }
    }
    function o(e) {
      let t = new i();
      return (e.forEach((e) => t.insert(e)), t.smoosh());
    }
    function s(e, t) {
      let r = {},
        n = [];
      for (let a = 0; a < e.length; a++) {
        let i = t(e[a]);
        ((r[i] = a), (n[a] = i));
      }
      return o(n).map((t) => e[r[t]]);
    }
  },
]);
