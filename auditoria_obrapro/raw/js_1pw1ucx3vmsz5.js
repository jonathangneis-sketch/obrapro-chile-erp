(globalThis.TURBOPACK || (globalThis.TURBOPACK = [])).push([
  "object" == typeof document ? document.currentScript : void 0,
  752383,
  (e, t, r) => {
    t.exports = (function t(r, n, o) {
      function a(c, u) {
        if (!n[c]) {
          if (!r[c]) {
            var s = e.t;
            return !u && s ? s(c, !0) : i(c, !0);
          }
          var l = (n[c] = { exports: {} });
          r[c][0].call(
            l.exports,
            function (e) {
              return a(r[c][1][e] || e);
            },
            l,
            l.exports,
            t,
            r,
            n,
            o,
          );
        }
        return n[c].exports;
      }
      for (var i = e.t, c = 0; c < o.length; c++) a(o[c]);
      return a;
    })(
      {
        1: [
          function (t, r, n) {
            (function (e) {
              "use strict";
              var t,
                n,
                o = e.MutationObserver || e.WebKitMutationObserver;
              if (o) {
                var a = 0,
                  i = new o(l),
                  c = e.document.createTextNode("");
                (i.observe(c, { characterData: !0 }),
                  (t = function () {
                    c.data = a = ++a % 2;
                  }));
              } else if (e.setImmediate || void 0 === e.MessageChannel)
                t =
                  "document" in e &&
                  "onreadystatechange" in e.document.createElement("script")
                    ? function () {
                        var t = e.document.createElement("script");
                        ((t.onreadystatechange = function () {
                          (l(),
                            (t.onreadystatechange = null),
                            t.parentNode.removeChild(t),
                            (t = null));
                        }),
                          e.document.documentElement.appendChild(t));
                      }
                    : function () {
                        setTimeout(l, 0);
                      };
              else {
                var u = new e.MessageChannel();
                ((u.port1.onmessage = l),
                  (t = function () {
                    u.port2.postMessage(0);
                  }));
              }
              var s = [];
              function l() {
                n = !0;
                for (var e, t, r = s.length; r;) {
                  for (t = s, s = [], e = -1; ++e < r;) t[e]();
                  r = s.length;
                }
                n = !1;
              }
              r.exports = function (e) {
                1 !== s.push(e) || n || t();
              };
            }).call(this, e.g);
          },
          {},
        ],
        2: [
          function (e, t, r) {
            "use strict";
            var n = e(1);
            function o() {}
            var a = {},
              i = ["REJECTED"],
              c = ["FULFILLED"],
              u = ["PENDING"];
            function s(e) {
              if ("function" != typeof e)
                throw TypeError("resolver must be a function");
              ((this.state = u),
                (this.queue = []),
                (this.outcome = void 0),
                e !== o && h(this, e));
            }
            function l(e, t, r) {
              ((this.promise = e),
                "function" == typeof t &&
                  ((this.onFulfilled = t),
                  (this.callFulfilled = this.otherCallFulfilled)),
                "function" == typeof r &&
                  ((this.onRejected = r),
                  (this.callRejected = this.otherCallRejected)));
            }
            function f(e, t, r) {
              n(function () {
                var n;
                try {
                  n = t(r);
                } catch (t) {
                  return a.reject(e, t);
                }
                n === e
                  ? a.reject(e, TypeError("Cannot resolve promise with itself"))
                  : a.resolve(e, n);
              });
            }
            function d(e) {
              var t = e && e.then;
              if (
                e &&
                ("object" == typeof e || "function" == typeof e) &&
                "function" == typeof t
              )
                return function () {
                  t.apply(e, arguments);
                };
            }
            function h(e, t) {
              var r = !1;
              function n(t) {
                r || ((r = !0), a.reject(e, t));
              }
              function o(t) {
                r || ((r = !0), a.resolve(e, t));
              }
              var i = v(function () {
                t(o, n);
              });
              "error" === i.status && n(i.value);
            }
            function v(e, t) {
              var r = {};
              try {
                ((r.value = e(t)), (r.status = "success"));
              } catch (e) {
                ((r.status = "error"), (r.value = e));
              }
              return r;
            }
            ((t.exports = s),
              (s.prototype.catch = function (e) {
                return this.then(null, e);
              }),
              (s.prototype.then = function (e, t) {
                if (
                  ("function" != typeof e && this.state === c) ||
                  ("function" != typeof t && this.state === i)
                )
                  return this;
                var r = new this.constructor(o);
                return (
                  this.state !== u
                    ? f(r, this.state === c ? e : t, this.outcome)
                    : this.queue.push(new l(r, e, t)),
                  r
                );
              }),
              (l.prototype.callFulfilled = function (e) {
                a.resolve(this.promise, e);
              }),
              (l.prototype.otherCallFulfilled = function (e) {
                f(this.promise, this.onFulfilled, e);
              }),
              (l.prototype.callRejected = function (e) {
                a.reject(this.promise, e);
              }),
              (l.prototype.otherCallRejected = function (e) {
                f(this.promise, this.onRejected, e);
              }),
              (a.resolve = function (e, t) {
                var r = v(d, t);
                if ("error" === r.status) return a.reject(e, r.value);
                var n = r.value;
                if (n) h(e, n);
                else {
                  ((e.state = c), (e.outcome = t));
                  for (var o = -1, i = e.queue.length; ++o < i;)
                    e.queue[o].callFulfilled(t);
                }
                return e;
              }),
              (a.reject = function (e, t) {
                ((e.state = i), (e.outcome = t));
                for (var r = -1, n = e.queue.length; ++r < n;)
                  e.queue[r].callRejected(t);
                return e;
              }),
              (s.resolve = function (e) {
                return e instanceof this ? e : a.resolve(new this(o), e);
              }),
              (s.reject = function (e) {
                var t = new this(o);
                return a.reject(t, e);
              }),
              (s.all = function (e) {
                var t = this;
                if ("[object Array]" !== Object.prototype.toString.call(e))
                  return this.reject(TypeError("must be an array"));
                var r = e.length,
                  n = !1;
                if (!r) return this.resolve([]);
                for (var i = Array(r), c = 0, u = -1, s = new this(o); ++u < r;)
                  !(function (e, o) {
                    t.resolve(e).then(
                      function (e) {
                        ((i[o] = e),
                          ++c !== r || n || ((n = !0), a.resolve(s, i)));
                      },
                      function (e) {
                        n || ((n = !0), a.reject(s, e));
                      },
                    );
                  })(e[u], u);
                return s;
              }),
              (s.race = function (e) {
                var t,
                  r = this;
                if ("[object Array]" !== Object.prototype.toString.call(e))
                  return this.reject(TypeError("must be an array"));
                var n = e.length,
                  i = !1;
                if (!n) return this.resolve([]);
                for (var c = -1, u = new this(o); ++c < n;) {
                  ((t = e[c]),
                    r.resolve(t).then(
                      function (e) {
                        i || ((i = !0), a.resolve(u, e));
                      },
                      function (e) {
                        i || ((i = !0), a.reject(u, e));
                      },
                    ));
                }
                return u;
              }));
          },
          { 1: 1 },
        ],
        3: [
          function (t, r, n) {
            (function (e) {
              "use strict";
              "function" != typeof e.Promise && (e.Promise = t(2));
            }).call(this, e.g);
          },
          { 2: 2 },
        ],
        4: [
          function (e, t, r) {
            "use strict";
            var n =
                "function" == typeof Symbol &&
                "symbol" == typeof Symbol.iterator
                  ? function (e) {
                      return typeof e;
                    }
                  : function (e) {
                      return e &&
                        "function" == typeof Symbol &&
                        e.constructor === Symbol &&
                        e !== Symbol.prototype
                        ? "symbol"
                        : typeof e;
                    },
              o = (function () {
                try {
                  if ("u" > typeof indexedDB) return indexedDB;
                  if ("u" > typeof webkitIndexedDB) return webkitIndexedDB;
                  if ("u" > typeof mozIndexedDB) return mozIndexedDB;
                  if ("u" > typeof OIndexedDB) return OIndexedDB;
                  if ("u" > typeof msIndexedDB) return msIndexedDB;
                } catch (e) {
                  return;
                }
              })();
            function a(e, t) {
              ((e = e || []), (t = t || {}));
              try {
                return new Blob(e, t);
              } catch (o) {
                if ("TypeError" !== o.name) throw o;
                for (
                  var r = new (
                      "u" > typeof BlobBuilder
                        ? BlobBuilder
                        : "u" > typeof MSBlobBuilder
                          ? MSBlobBuilder
                          : "u" > typeof MozBlobBuilder
                            ? MozBlobBuilder
                            : WebKitBlobBuilder
                    )(),
                    n = 0;
                  n < e.length;
                  n += 1
                )
                  r.append(e[n]);
                return r.getBlob(t.type);
              }
            }
            "u" < typeof Promise && e(3);
            var i = Promise;
            function c(e, t) {
              t &&
                e.then(
                  function (e) {
                    t(null, e);
                  },
                  function (e) {
                    t(e);
                  },
                );
            }
            function u(e, t, r) {
              ("function" == typeof t && e.then(t),
                "function" == typeof r && e.catch(r));
            }
            function s(e) {
              return (
                "string" != typeof e &&
                  (console.warn(e + " used as a key, but it is not a string."),
                  (e = String(e))),
                e
              );
            }
            function l() {
              if (
                arguments.length &&
                "function" == typeof arguments[arguments.length - 1]
              )
                return arguments[arguments.length - 1];
            }
            var f = "local-forage-detect-blob-support",
              d = void 0,
              h = {},
              v = Object.prototype.toString,
              p = "readonly",
              y = "readwrite";
            function m(e) {
              var t = h[e.name],
                r = {};
              ((r.promise = new i(function (e, t) {
                ((r.resolve = e), (r.reject = t));
              })),
                t.deferredOperations.push(r),
                t.dbReady
                  ? (t.dbReady = t.dbReady.then(function () {
                      return r.promise;
                    }))
                  : (t.dbReady = r.promise));
            }
            function b(e) {
              var t = h[e.name].deferredOperations.pop();
              if (t) return (t.resolve(), t.promise);
            }
            function g(e, t) {
              var r = h[e.name].deferredOperations.pop();
              if (r) return (r.reject(t), r.promise);
            }
            function _(e, t) {
              return new i(function (r, n) {
                if (((h[e.name] = h[e.name] || N()), e.db))
                  if (!t) return r(e.db);
                  else (m(e), e.db.close());
                var a = [e.name];
                t && a.push(e.version);
                var i = o.open.apply(o, a);
                (t &&
                  (i.onupgradeneeded = function (t) {
                    var r = i.result;
                    try {
                      (r.createObjectStore(e.storeName),
                        t.oldVersion <= 1 && r.createObjectStore(f));
                    } catch (r) {
                      if ("ConstraintError" === r.name)
                        console.warn(
                          'The database "' +
                            e.name +
                            '" has been upgraded from version ' +
                            t.oldVersion +
                            " to version " +
                            t.newVersion +
                            ', but the storage "' +
                            e.storeName +
                            '" already exists.',
                        );
                      else throw r;
                    }
                  }),
                  (i.onerror = function (e) {
                    (e.preventDefault(), n(i.error));
                  }),
                  (i.onsuccess = function () {
                    var t = i.result;
                    ((t.onversionchange = function (e) {
                      e.target.close();
                    }),
                      r(t),
                      b(e));
                  }));
              });
            }
            function w(e, t) {
              if (!e.db) return !0;
              var r = !e.db.objectStoreNames.contains(e.storeName),
                n = e.version < e.db.version,
                o = e.version > e.db.version;
              if (
                (n &&
                  (e.version !== t &&
                    console.warn(
                      'The database "' +
                        e.name +
                        "\" can't be downgraded from version " +
                        e.db.version +
                        " to version " +
                        e.version +
                        ".",
                    ),
                  (e.version = e.db.version)),
                o || r)
              ) {
                if (r) {
                  var a = e.db.version + 1;
                  a > e.version && (e.version = a);
                }
                return !0;
              }
              return !1;
            }
            function I(e) {
              return a(
                [
                  (function (e) {
                    for (
                      var t = e.length,
                        r = new ArrayBuffer(t),
                        n = new Uint8Array(r),
                        o = 0;
                      o < t;
                      o++
                    )
                      n[o] = e.charCodeAt(o);
                    return r;
                  })(atob(e.data)),
                ],
                { type: e.type },
              );
            }
            function S(e) {
              return e && e.__local_forage_encoded_blob;
            }
            function E(e) {
              var t = this,
                r = t._initReady().then(function () {
                  var e = h[t._dbInfo.name];
                  if (e && e.dbReady) return e.dbReady;
                });
              return (u(r, e, e), r);
            }
            function A(e, t, r, n) {
              void 0 === n && (n = 1);
              try {
                var o = e.db.transaction(e.storeName, t);
                r(null, o);
              } catch (o) {
                if (
                  n > 0 &&
                  (!e.db ||
                    "InvalidStateError" === o.name ||
                    "NotFoundError" === o.name)
                )
                  return i
                    .resolve()
                    .then(function () {
                      if (
                        !e.db ||
                        ("NotFoundError" === o.name &&
                          !e.db.objectStoreNames.contains(e.storeName) &&
                          e.version <= e.db.version)
                      )
                        return (
                          e.db && (e.version = e.db.version + 1),
                          _(e, !0)
                        );
                    })
                    .then(function () {
                      return (function (e) {
                        m(e);
                        for (
                          var t = h[e.name], r = t.forages, n = 0;
                          n < r.length;
                          n++
                        ) {
                          var o = r[n];
                          o._dbInfo.db &&
                            (o._dbInfo.db.close(), (o._dbInfo.db = null));
                        }
                        return (
                          (e.db = null),
                          _(e, !1)
                            .then(function (t) {
                              return ((e.db = t), w(e)) ? _(e, !0) : t;
                            })
                            .then(function (n) {
                              e.db = t.db = n;
                              for (var o = 0; o < r.length; o++)
                                r[o]._dbInfo.db = n;
                            })
                            .catch(function (t) {
                              throw (g(e, t), t);
                            })
                        );
                      })(e).then(function () {
                        A(e, t, r, n - 1);
                      });
                    })
                    .catch(r);
                r(o);
              }
            }
            function N() {
              return {
                forages: [],
                db: null,
                dbReady: null,
                deferredOperations: [],
              };
            }
            var x = {
                _driver: "asyncStorage",
                _initStorage: function (e) {
                  var t = this,
                    r = { db: null };
                  if (e) for (var n in e) r[n] = e[n];
                  var o = h[r.name];
                  (o || ((o = N()), (h[r.name] = o)),
                    o.forages.push(t),
                    t._initReady || ((t._initReady = t.ready), (t.ready = E)));
                  var a = [];
                  function c() {
                    return i.resolve();
                  }
                  for (var u = 0; u < o.forages.length; u++) {
                    var s = o.forages[u];
                    s !== t && a.push(s._initReady().catch(c));
                  }
                  var l = o.forages.slice(0);
                  return i
                    .all(a)
                    .then(function () {
                      return ((r.db = o.db), _(r, !1));
                    })
                    .then(function (e) {
                      return ((r.db = e), w(r, t._defaultConfig.version))
                        ? _(r, !0)
                        : e;
                    })
                    .then(function (e) {
                      ((r.db = o.db = e), (t._dbInfo = r));
                      for (var n = 0; n < l.length; n++) {
                        var a = l[n];
                        a !== t &&
                          ((a._dbInfo.db = r.db),
                          (a._dbInfo.version = r.version));
                      }
                    });
                },
                _support: (function () {
                  try {
                    if (!o || !o.open) return !1;
                    var e =
                        "u" > typeof openDatabase &&
                        /(Safari|iPhone|iPad|iPod)/.test(navigator.userAgent) &&
                        !/Chrome/.test(navigator.userAgent) &&
                        !/BlackBerry/.test(navigator.platform),
                      t =
                        "function" == typeof fetch &&
                        -1 !== fetch.toString().indexOf("[native code");
                    return (
                      (!e || t) &&
                      "u" > typeof indexedDB &&
                      "u" > typeof IDBKeyRange
                    );
                  } catch (e) {
                    return !1;
                  }
                })(),
                iterate: function (e, t) {
                  var r = this,
                    n = new i(function (t, n) {
                      r.ready()
                        .then(function () {
                          A(r._dbInfo, p, function (o, a) {
                            if (o) return n(o);
                            try {
                              var i = a
                                  .objectStore(r._dbInfo.storeName)
                                  .openCursor(),
                                c = 1;
                              ((i.onsuccess = function () {
                                var r = i.result;
                                if (r) {
                                  var n = r.value;
                                  S(n) && (n = I(n));
                                  var o = e(n, r.key, c++);
                                  void 0 !== o ? t(o) : r.continue();
                                } else t();
                              }),
                                (i.onerror = function () {
                                  n(i.error);
                                }));
                            } catch (e) {
                              n(e);
                            }
                          });
                        })
                        .catch(n);
                    });
                  return (c(n, t), n);
                },
                getItem: function (e, t) {
                  var r = this;
                  e = s(e);
                  var n = new i(function (t, n) {
                    r.ready()
                      .then(function () {
                        A(r._dbInfo, p, function (o, a) {
                          if (o) return n(o);
                          try {
                            var i = a.objectStore(r._dbInfo.storeName).get(e);
                            ((i.onsuccess = function () {
                              var e = i.result;
                              (void 0 === e && (e = null),
                                S(e) && (e = I(e)),
                                t(e));
                            }),
                              (i.onerror = function () {
                                n(i.error);
                              }));
                          } catch (e) {
                            n(e);
                          }
                        });
                      })
                      .catch(n);
                  });
                  return (c(n, t), n);
                },
                setItem: function (e, t, r) {
                  var n = this;
                  e = s(e);
                  var o = new i(function (r, o) {
                    var c;
                    n.ready()
                      .then(function () {
                        return ((c = n._dbInfo), "[object Blob]" === v.call(t))
                          ? (function (e) {
                              return "boolean" == typeof d
                                ? i.resolve(d)
                                : new i(function (t) {
                                    var r = e.transaction(f, y),
                                      n = a([""]);
                                    (r.objectStore(f).put(n, "key"),
                                      (r.onabort = function (e) {
                                        (e.preventDefault(),
                                          e.stopPropagation(),
                                          t(!1));
                                      }),
                                      (r.oncomplete = function () {
                                        var e =
                                          navigator.userAgent.match(
                                            /Chrome\/(\d+)/,
                                          );
                                        t(
                                          navigator.userAgent.match(/Edge\//) ||
                                            !e ||
                                            parseInt(e[1], 10) >= 43,
                                        );
                                      }));
                                  })
                                    .catch(function () {
                                      return !1;
                                    })
                                    .then(function (e) {
                                      return (d = e);
                                    });
                            })(c.db).then(function (e) {
                              return e
                                ? t
                                : new i(function (e, r) {
                                    var n = new FileReader();
                                    ((n.onerror = r),
                                      (n.onloadend = function (r) {
                                        e({
                                          __local_forage_encoded_blob: !0,
                                          data: btoa(r.target.result || ""),
                                          type: t.type,
                                        });
                                      }),
                                      n.readAsBinaryString(t));
                                  });
                            })
                          : t;
                      })
                      .then(function (t) {
                        A(n._dbInfo, y, function (a, i) {
                          if (a) return o(a);
                          try {
                            var c = i.objectStore(n._dbInfo.storeName);
                            null === t && (t = void 0);
                            var u = c.put(t, e);
                            ((i.oncomplete = function () {
                              (void 0 === t && (t = null), r(t));
                            }),
                              (i.onabort = i.onerror =
                                function () {
                                  var e = u.error
                                    ? u.error
                                    : u.transaction.error;
                                  o(e);
                                }));
                          } catch (e) {
                            o(e);
                          }
                        });
                      })
                      .catch(o);
                  });
                  return (c(o, r), o);
                },
                removeItem: function (e, t) {
                  var r = this;
                  e = s(e);
                  var n = new i(function (t, n) {
                    r.ready()
                      .then(function () {
                        A(r._dbInfo, y, function (o, a) {
                          if (o) return n(o);
                          try {
                            var i = a
                              .objectStore(r._dbInfo.storeName)
                              .delete(e);
                            ((a.oncomplete = function () {
                              t();
                            }),
                              (a.onerror = function () {
                                n(i.error);
                              }),
                              (a.onabort = function () {
                                var e = i.error ? i.error : i.transaction.error;
                                n(e);
                              }));
                          } catch (e) {
                            n(e);
                          }
                        });
                      })
                      .catch(n);
                  });
                  return (c(n, t), n);
                },
                clear: function (e) {
                  var t = this,
                    r = new i(function (e, r) {
                      t.ready()
                        .then(function () {
                          A(t._dbInfo, y, function (n, o) {
                            if (n) return r(n);
                            try {
                              var a = o
                                .objectStore(t._dbInfo.storeName)
                                .clear();
                              ((o.oncomplete = function () {
                                e();
                              }),
                                (o.onabort = o.onerror =
                                  function () {
                                    var e = a.error
                                      ? a.error
                                      : a.transaction.error;
                                    r(e);
                                  }));
                            } catch (e) {
                              r(e);
                            }
                          });
                        })
                        .catch(r);
                    });
                  return (c(r, e), r);
                },
                length: function (e) {
                  var t = this,
                    r = new i(function (e, r) {
                      t.ready()
                        .then(function () {
                          A(t._dbInfo, p, function (n, o) {
                            if (n) return r(n);
                            try {
                              var a = o
                                .objectStore(t._dbInfo.storeName)
                                .count();
                              ((a.onsuccess = function () {
                                e(a.result);
                              }),
                                (a.onerror = function () {
                                  r(a.error);
                                }));
                            } catch (e) {
                              r(e);
                            }
                          });
                        })
                        .catch(r);
                    });
                  return (c(r, e), r);
                },
                key: function (e, t) {
                  var r = this,
                    n = new i(function (t, n) {
                      e < 0
                        ? t(null)
                        : r
                            .ready()
                            .then(function () {
                              A(r._dbInfo, p, function (o, a) {
                                if (o) return n(o);
                                try {
                                  var i = a.objectStore(r._dbInfo.storeName),
                                    c = !1,
                                    u = i.openKeyCursor();
                                  ((u.onsuccess = function () {
                                    var r = u.result;
                                    r
                                      ? 0 === e || c
                                        ? t(r.key)
                                        : ((c = !0), r.advance(e))
                                      : t(null);
                                  }),
                                    (u.onerror = function () {
                                      n(u.error);
                                    }));
                                } catch (e) {
                                  n(e);
                                }
                              });
                            })
                            .catch(n);
                    });
                  return (c(n, t), n);
                },
                keys: function (e) {
                  var t = this,
                    r = new i(function (e, r) {
                      t.ready()
                        .then(function () {
                          A(t._dbInfo, p, function (n, o) {
                            if (n) return r(n);
                            try {
                              var a = o
                                  .objectStore(t._dbInfo.storeName)
                                  .openKeyCursor(),
                                i = [];
                              ((a.onsuccess = function () {
                                var t = a.result;
                                t ? (i.push(t.key), t.continue()) : e(i);
                              }),
                                (a.onerror = function () {
                                  r(a.error);
                                }));
                            } catch (e) {
                              r(e);
                            }
                          });
                        })
                        .catch(r);
                    });
                  return (c(r, e), r);
                },
                dropInstance: function (e, t) {
                  t = l.apply(this, arguments);
                  var r,
                    n = this.config();
                  if (
                    ((e = ("function" != typeof e && e) || {}).name ||
                      ((e.name = e.name || n.name),
                      (e.storeName = e.storeName || n.storeName)),
                    e.name)
                  ) {
                    var a =
                      e.name === n.name && this._dbInfo.db
                        ? i.resolve(this._dbInfo.db)
                        : _(e, !1).then(function (t) {
                            var r = h[e.name],
                              n = r.forages;
                            r.db = t;
                            for (var o = 0; o < n.length; o++)
                              n[o]._dbInfo.db = t;
                            return t;
                          });
                    r = e.storeName
                      ? a.then(function (t) {
                          if (t.objectStoreNames.contains(e.storeName)) {
                            var r = t.version + 1;
                            m(e);
                            var n = h[e.name],
                              a = n.forages;
                            t.close();
                            for (var c = 0; c < a.length; c++) {
                              var u = a[c];
                              ((u._dbInfo.db = null), (u._dbInfo.version = r));
                            }
                            return new i(function (t, n) {
                              var a = o.open(e.name, r);
                              ((a.onerror = function (e) {
                                (a.result.close(), n(e));
                              }),
                                (a.onupgradeneeded = function () {
                                  a.result.deleteObjectStore(e.storeName);
                                }),
                                (a.onsuccess = function () {
                                  var e = a.result;
                                  (e.close(), t(e));
                                }));
                            })
                              .then(function (e) {
                                n.db = e;
                                for (var t = 0; t < a.length; t++) {
                                  var r = a[t];
                                  ((r._dbInfo.db = e), b(r._dbInfo));
                                }
                              })
                              .catch(function (t) {
                                throw (
                                  (g(e, t) || i.resolve()).catch(
                                    function () {},
                                  ),
                                  t
                                );
                              });
                          }
                        })
                      : a.then(function (t) {
                          m(e);
                          var r = h[e.name],
                            n = r.forages;
                          t.close();
                          for (var a = 0; a < n.length; a++)
                            n[a]._dbInfo.db = null;
                          return new i(function (t, r) {
                            var n = o.deleteDatabase(e.name);
                            ((n.onerror = function () {
                              var e = n.result;
                              (e && e.close(), r(n.error));
                            }),
                              (n.onblocked = function () {
                                console.warn(
                                  'dropInstance blocked for database "' +
                                    e.name +
                                    '" until all open connections are closed',
                                );
                              }),
                              (n.onsuccess = function () {
                                var e = n.result;
                                (e && e.close(), t(e));
                              }));
                          })
                            .then(function (e) {
                              r.db = e;
                              for (var t = 0; t < n.length; t++)
                                b(n[t]._dbInfo);
                            })
                            .catch(function (t) {
                              throw (
                                (g(e, t) || i.resolve()).catch(function () {}),
                                t
                              );
                            });
                        });
                  } else r = i.reject("Invalid arguments");
                  return (c(r, t), r);
                },
              },
              j =
                "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/",
              R = /^~~local_forage_type~([^~]+)~/,
              D = "__lfsc__:",
              O = D.length,
              T = "arbf",
              k = "blob",
              C = "si08",
              B = "ui08",
              P = "uic8",
              z = "si16",
              F = "si32",
              M = "ur16",
              L = "ui32",
              U = "fl32",
              q = "fl64",
              W = O + T.length,
              Q = Object.prototype.toString;
            function $(e) {
              var t,
                r,
                n,
                o,
                a,
                i = 0.75 * e.length,
                c = e.length,
                u = 0;
              "=" === e[e.length - 1] && (i--, "=" === e[e.length - 2] && i--);
              var s = new ArrayBuffer(i),
                l = new Uint8Array(s);
              for (t = 0; t < c; t += 4)
                ((r = j.indexOf(e[t])),
                  (n = j.indexOf(e[t + 1])),
                  (o = j.indexOf(e[t + 2])),
                  (a = j.indexOf(e[t + 3])),
                  (l[u++] = (r << 2) | (n >> 4)),
                  (l[u++] = ((15 & n) << 4) | (o >> 2)),
                  (l[u++] = ((3 & o) << 6) | (63 & a)));
              return s;
            }
            function G(e) {
              var t,
                r = new Uint8Array(e),
                n = "";
              for (t = 0; t < r.length; t += 3)
                ((n += j[r[t] >> 2]),
                  (n += j[((3 & r[t]) << 4) | (r[t + 1] >> 4)]),
                  (n += j[((15 & r[t + 1]) << 2) | (r[t + 2] >> 6)]),
                  (n += j[63 & r[t + 2]]));
              return (
                r.length % 3 == 2
                  ? (n = n.substring(0, n.length - 1) + "=")
                  : r.length % 3 == 1 &&
                    (n = n.substring(0, n.length - 2) + "=="),
                n
              );
            }
            var J = {
              serialize: function (e, t) {
                var r = "";
                if (
                  (e && (r = Q.call(e)),
                  e &&
                    ("[object ArrayBuffer]" === r ||
                      (e.buffer &&
                        "[object ArrayBuffer]" === Q.call(e.buffer))))
                ) {
                  var n,
                    o = D;
                  (e instanceof ArrayBuffer
                    ? ((n = e), (o += T))
                    : ((n = e.buffer),
                      "[object Int8Array]" === r
                        ? (o += C)
                        : "[object Uint8Array]" === r
                          ? (o += B)
                          : "[object Uint8ClampedArray]" === r
                            ? (o += P)
                            : "[object Int16Array]" === r
                              ? (o += z)
                              : "[object Uint16Array]" === r
                                ? (o += M)
                                : "[object Int32Array]" === r
                                  ? (o += F)
                                  : "[object Uint32Array]" === r
                                    ? (o += L)
                                    : "[object Float32Array]" === r
                                      ? (o += U)
                                      : "[object Float64Array]" === r
                                        ? (o += q)
                                        : t(
                                            Error(
                                              "Failed to get type for BinaryArray",
                                            ),
                                          )),
                    t(o + G(n)));
                } else if ("[object Blob]" === r) {
                  var a = new FileReader();
                  ((a.onload = function () {
                    t(
                      D +
                        k +
                        ("~~local_forage_type~" + e.type + "~") +
                        G(this.result),
                    );
                  }),
                    a.readAsArrayBuffer(e));
                } else
                  try {
                    t(JSON.stringify(e));
                  } catch (r) {
                    (console.error(
                      "Couldn't convert value into a JSON string: ",
                      e,
                    ),
                      t(null, r));
                  }
              },
              deserialize: function (e) {
                if (e.substring(0, O) !== D) return JSON.parse(e);
                var t,
                  r = e.substring(W),
                  n = e.substring(O, W);
                if (n === k && R.test(r)) {
                  var o = r.match(R);
                  ((t = o[1]), (r = r.substring(o[0].length)));
                }
                var i = $(r);
                switch (n) {
                  case T:
                    return i;
                  case k:
                    return a([i], { type: t });
                  case C:
                    return new Int8Array(i);
                  case B:
                    return new Uint8Array(i);
                  case P:
                    return new Uint8ClampedArray(i);
                  case z:
                    return new Int16Array(i);
                  case M:
                    return new Uint16Array(i);
                  case F:
                    return new Int32Array(i);
                  case L:
                    return new Uint32Array(i);
                  case U:
                    return new Float32Array(i);
                  case q:
                    return new Float64Array(i);
                  default:
                    throw Error("Unkown type: " + n);
                }
              },
              stringToBuffer: $,
              bufferToString: G,
            };
            function K(e, t, r, n) {
              e.executeSql(
                "CREATE TABLE IF NOT EXISTS " +
                  t.storeName +
                  " (id INTEGER PRIMARY KEY, key unique, value)",
                [],
                r,
                n,
              );
            }
            function H(e, t, r, n, o, a) {
              e.executeSql(
                r,
                n,
                o,
                function (e, i) {
                  i.code === i.SYNTAX_ERR
                    ? e.executeSql(
                        "SELECT name FROM sqlite_master WHERE type='table' AND name = ?",
                        [t.storeName],
                        function (e, c) {
                          c.rows.length
                            ? a(e, i)
                            : K(
                                e,
                                t,
                                function () {
                                  e.executeSql(r, n, o, a);
                                },
                                a,
                              );
                        },
                        a,
                      )
                    : a(e, i);
                },
                a,
              );
            }
            function V(e, t, r, n) {
              var o = this;
              e = s(e);
              var a = new i(function (a, i) {
                o.ready()
                  .then(function () {
                    void 0 === t && (t = null);
                    var c = t,
                      u = o._dbInfo;
                    u.serializer.serialize(t, function (t, s) {
                      s
                        ? i(s)
                        : u.db.transaction(
                            function (r) {
                              H(
                                r,
                                u,
                                "INSERT OR REPLACE INTO " +
                                  u.storeName +
                                  " (key, value) VALUES (?, ?)",
                                [e, t],
                                function () {
                                  a(c);
                                },
                                function (e, t) {
                                  i(t);
                                },
                              );
                            },
                            function (t) {
                              if (t.code === t.QUOTA_ERR) {
                                if (n > 0)
                                  return void a(V.apply(o, [e, c, r, n - 1]));
                                i(t);
                              }
                            },
                          );
                    });
                  })
                  .catch(i);
              });
              return (c(a, r), a);
            }
            var X = {
              _driver: "webSQLStorage",
              _initStorage: function (e) {
                var t = this,
                  r = { db: null };
                if (e)
                  for (var n in e)
                    r[n] = "string" != typeof e[n] ? e[n].toString() : e[n];
                var o = new i(function (e, n) {
                  try {
                    r.db = openDatabase(
                      r.name,
                      String(r.version),
                      r.description,
                      r.size,
                    );
                  } catch (e) {
                    return n(e);
                  }
                  r.db.transaction(function (o) {
                    K(
                      o,
                      r,
                      function () {
                        ((t._dbInfo = r), e());
                      },
                      function (e, t) {
                        n(t);
                      },
                    );
                  }, n);
                });
                return ((r.serializer = J), o);
              },
              _support: "function" == typeof openDatabase,
              iterate: function (e, t) {
                var r = this,
                  n = new i(function (t, n) {
                    r.ready()
                      .then(function () {
                        var o = r._dbInfo;
                        o.db.transaction(function (r) {
                          H(
                            r,
                            o,
                            "SELECT * FROM " + o.storeName,
                            [],
                            function (r, n) {
                              for (
                                var a = n.rows, i = a.length, c = 0;
                                c < i;
                                c++
                              ) {
                                var u = a.item(c),
                                  s = u.value;
                                if (
                                  (s && (s = o.serializer.deserialize(s)),
                                  void 0 !== (s = e(s, u.key, c + 1)))
                                )
                                  return void t(s);
                              }
                              t();
                            },
                            function (e, t) {
                              n(t);
                            },
                          );
                        });
                      })
                      .catch(n);
                  });
                return (c(n, t), n);
              },
              getItem: function (e, t) {
                var r = this;
                e = s(e);
                var n = new i(function (t, n) {
                  r.ready()
                    .then(function () {
                      var o = r._dbInfo;
                      o.db.transaction(function (r) {
                        H(
                          r,
                          o,
                          "SELECT * FROM " +
                            o.storeName +
                            " WHERE key = ? LIMIT 1",
                          [e],
                          function (e, r) {
                            var n = r.rows.length ? r.rows.item(0).value : null;
                            (n && (n = o.serializer.deserialize(n)), t(n));
                          },
                          function (e, t) {
                            n(t);
                          },
                        );
                      });
                    })
                    .catch(n);
                });
                return (c(n, t), n);
              },
              setItem: function (e, t, r) {
                return V.apply(this, [e, t, r, 1]);
              },
              removeItem: function (e, t) {
                var r = this;
                e = s(e);
                var n = new i(function (t, n) {
                  r.ready()
                    .then(function () {
                      var o = r._dbInfo;
                      o.db.transaction(function (r) {
                        H(
                          r,
                          o,
                          "DELETE FROM " + o.storeName + " WHERE key = ?",
                          [e],
                          function () {
                            t();
                          },
                          function (e, t) {
                            n(t);
                          },
                        );
                      });
                    })
                    .catch(n);
                });
                return (c(n, t), n);
              },
              clear: function (e) {
                var t = this,
                  r = new i(function (e, r) {
                    t.ready()
                      .then(function () {
                        var n = t._dbInfo;
                        n.db.transaction(function (t) {
                          H(
                            t,
                            n,
                            "DELETE FROM " + n.storeName,
                            [],
                            function () {
                              e();
                            },
                            function (e, t) {
                              r(t);
                            },
                          );
                        });
                      })
                      .catch(r);
                  });
                return (c(r, e), r);
              },
              length: function (e) {
                var t = this,
                  r = new i(function (e, r) {
                    t.ready()
                      .then(function () {
                        var n = t._dbInfo;
                        n.db.transaction(function (t) {
                          H(
                            t,
                            n,
                            "SELECT COUNT(key) as c FROM " + n.storeName,
                            [],
                            function (t, r) {
                              e(r.rows.item(0).c);
                            },
                            function (e, t) {
                              r(t);
                            },
                          );
                        });
                      })
                      .catch(r);
                  });
                return (c(r, e), r);
              },
              key: function (e, t) {
                var r = this,
                  n = new i(function (t, n) {
                    r.ready()
                      .then(function () {
                        var o = r._dbInfo;
                        o.db.transaction(function (r) {
                          H(
                            r,
                            o,
                            "SELECT key FROM " +
                              o.storeName +
                              " WHERE id = ? LIMIT 1",
                            [e + 1],
                            function (e, r) {
                              t(r.rows.length ? r.rows.item(0).key : null);
                            },
                            function (e, t) {
                              n(t);
                            },
                          );
                        });
                      })
                      .catch(n);
                  });
                return (c(n, t), n);
              },
              keys: function (e) {
                var t = this,
                  r = new i(function (e, r) {
                    t.ready()
                      .then(function () {
                        var n = t._dbInfo;
                        n.db.transaction(function (t) {
                          H(
                            t,
                            n,
                            "SELECT key FROM " + n.storeName,
                            [],
                            function (t, r) {
                              for (var n = [], o = 0; o < r.rows.length; o++)
                                n.push(r.rows.item(o).key);
                              e(n);
                            },
                            function (e, t) {
                              r(t);
                            },
                          );
                        });
                      })
                      .catch(r);
                  });
                return (c(r, e), r);
              },
              dropInstance: function (e, t) {
                t = l.apply(this, arguments);
                var r,
                  n = this.config();
                (e = ("function" != typeof e && e) || {}).name ||
                  ((e.name = e.name || n.name),
                  (e.storeName = e.storeName || n.storeName));
                var o = this;
                return (
                  c(
                    (r = e.name
                      ? new i(function (t) {
                          var r;
                          ((r =
                            e.name === n.name
                              ? o._dbInfo.db
                              : openDatabase(e.name, "", "", 0)),
                          e.storeName)
                            ? t({ db: r, storeNames: [e.storeName] })
                            : t(
                                new i(function (e, t) {
                                  r.transaction(
                                    function (n) {
                                      n.executeSql(
                                        "SELECT name FROM sqlite_master WHERE type='table' AND name <> '__WebKitDatabaseInfoTable__'",
                                        [],
                                        function (t, n) {
                                          for (
                                            var o = [], a = 0;
                                            a < n.rows.length;
                                            a++
                                          )
                                            o.push(n.rows.item(a).name);
                                          e({ db: r, storeNames: o });
                                        },
                                        function (e, r) {
                                          t(r);
                                        },
                                      );
                                    },
                                    function (e) {
                                      t(e);
                                    },
                                  );
                                }),
                              );
                        }).then(function (e) {
                          return new i(function (t, r) {
                            e.db.transaction(
                              function (n) {
                                for (
                                  var o = [], a = 0, c = e.storeNames.length;
                                  a < c;
                                  a++
                                )
                                  o.push(
                                    (function (e) {
                                      return new i(function (t, r) {
                                        n.executeSql(
                                          "DROP TABLE IF EXISTS " + e,
                                          [],
                                          function () {
                                            t();
                                          },
                                          function (e, t) {
                                            r(t);
                                          },
                                        );
                                      });
                                    })(e.storeNames[a]),
                                  );
                                i.all(o)
                                  .then(function () {
                                    t();
                                  })
                                  .catch(function (e) {
                                    r(e);
                                  });
                              },
                              function (e) {
                                r(e);
                              },
                            );
                          });
                        })
                      : i.reject("Invalid arguments")),
                    t,
                  ),
                  r
                );
              },
            };
            function Y(e, t) {
              var r = e.name + "/";
              return (
                e.storeName !== t.storeName && (r += e.storeName + "/"),
                r
              );
            }
            var Z = {
                _driver: "localStorageWrapper",
                _initStorage: function (e) {
                  var t = {};
                  if (e) for (var r in e) t[r] = e[r];
                  return ((t.keyPrefix = Y(e, this._defaultConfig)),
                  !(function () {
                    var e = "_localforage_support_test";
                    try {
                      return (
                        localStorage.setItem(e, !0),
                        localStorage.removeItem(e),
                        !1
                      );
                    } catch (e) {
                      return !0;
                    }
                  })() || localStorage.length > 0)
                    ? ((this._dbInfo = t), (t.serializer = J), i.resolve())
                    : i.reject();
                },
                _support: (function () {
                  try {
                    return (
                      "u" > typeof localStorage &&
                      "setItem" in localStorage &&
                      !!localStorage.setItem
                    );
                  } catch (e) {
                    return !1;
                  }
                })(),
                iterate: function (e, t) {
                  var r = this,
                    n = r.ready().then(function () {
                      for (
                        var t = r._dbInfo,
                          n = t.keyPrefix,
                          o = n.length,
                          a = localStorage.length,
                          i = 1,
                          c = 0;
                        c < a;
                        c++
                      ) {
                        var u = localStorage.key(c);
                        if (0 === u.indexOf(n)) {
                          var s = localStorage.getItem(u);
                          if (
                            (s && (s = t.serializer.deserialize(s)),
                            void 0 !== (s = e(s, u.substring(o), i++)))
                          )
                            return s;
                        }
                      }
                    });
                  return (c(n, t), n);
                },
                getItem: function (e, t) {
                  var r = this;
                  e = s(e);
                  var n = r.ready().then(function () {
                    var t = r._dbInfo,
                      n = localStorage.getItem(t.keyPrefix + e);
                    return (n && (n = t.serializer.deserialize(n)), n);
                  });
                  return (c(n, t), n);
                },
                setItem: function (e, t, r) {
                  var n = this;
                  e = s(e);
                  var o = n.ready().then(function () {
                    void 0 === t && (t = null);
                    var r = t;
                    return new i(function (o, a) {
                      var i = n._dbInfo;
                      i.serializer.serialize(t, function (t, n) {
                        if (n) a(n);
                        else
                          try {
                            (localStorage.setItem(i.keyPrefix + e, t), o(r));
                          } catch (e) {
                            (("QuotaExceededError" === e.name ||
                              "NS_ERROR_DOM_QUOTA_REACHED" === e.name) &&
                              a(e),
                              a(e));
                          }
                      });
                    });
                  });
                  return (c(o, r), o);
                },
                removeItem: function (e, t) {
                  var r = this;
                  e = s(e);
                  var n = r.ready().then(function () {
                    var t = r._dbInfo;
                    localStorage.removeItem(t.keyPrefix + e);
                  });
                  return (c(n, t), n);
                },
                clear: function (e) {
                  var t = this,
                    r = t.ready().then(function () {
                      for (
                        var e = t._dbInfo.keyPrefix,
                          r = localStorage.length - 1;
                        r >= 0;
                        r--
                      ) {
                        var n = localStorage.key(r);
                        0 === n.indexOf(e) && localStorage.removeItem(n);
                      }
                    });
                  return (c(r, e), r);
                },
                length: function (e) {
                  var t = this.keys().then(function (e) {
                    return e.length;
                  });
                  return (c(t, e), t);
                },
                key: function (e, t) {
                  var r = this,
                    n = r.ready().then(function () {
                      var t,
                        n = r._dbInfo;
                      try {
                        t = localStorage.key(e);
                      } catch (e) {
                        t = null;
                      }
                      return (t && (t = t.substring(n.keyPrefix.length)), t);
                    });
                  return (c(n, t), n);
                },
                keys: function (e) {
                  var t = this,
                    r = t.ready().then(function () {
                      for (
                        var e = t._dbInfo,
                          r = localStorage.length,
                          n = [],
                          o = 0;
                        o < r;
                        o++
                      ) {
                        var a = localStorage.key(o);
                        0 === a.indexOf(e.keyPrefix) &&
                          n.push(a.substring(e.keyPrefix.length));
                      }
                      return n;
                    });
                  return (c(r, e), r);
                },
                dropInstance: function (e, t) {
                  if (
                    ((t = l.apply(this, arguments)),
                    !(e = ("function" != typeof e && e) || {}).name)
                  ) {
                    var r,
                      n = this.config();
                    ((e.name = e.name || n.name),
                      (e.storeName = e.storeName || n.storeName));
                  }
                  var o = this;
                  return (
                    c(
                      (r = e.name
                        ? new i(function (t) {
                            t(
                              e.storeName
                                ? Y(e, o._defaultConfig)
                                : e.name + "/",
                            );
                          }).then(function (e) {
                            for (var t = localStorage.length - 1; t >= 0; t--) {
                              var r = localStorage.key(t);
                              0 === r.indexOf(e) && localStorage.removeItem(r);
                            }
                          })
                        : i.reject("Invalid arguments")),
                      t,
                    ),
                    r
                  );
                },
              },
              ee = function (e, t) {
                for (var r, n = e.length, o = 0; o < n;) {
                  if (
                    (r = e[o]) === t ||
                    ("number" == typeof r &&
                      "number" == typeof t &&
                      isNaN(r) &&
                      isNaN(t))
                  )
                    return !0;
                  o++;
                }
                return !1;
              },
              et =
                Array.isArray ||
                function (e) {
                  return "[object Array]" === Object.prototype.toString.call(e);
                },
              er = {},
              en = {},
              eo = { INDEXEDDB: x, WEBSQL: X, LOCALSTORAGE: Z },
              ea = [
                eo.INDEXEDDB._driver,
                eo.WEBSQL._driver,
                eo.LOCALSTORAGE._driver,
              ],
              ei = ["dropInstance"],
              ec = [
                "clear",
                "getItem",
                "iterate",
                "key",
                "keys",
                "length",
                "removeItem",
                "setItem",
              ].concat(ei),
              eu = {
                description: "",
                driver: ea.slice(),
                name: "localforage",
                size: 4980736,
                storeName: "keyvaluepairs",
                version: 1,
              };
            function es() {
              for (var e = 1; e < arguments.length; e++) {
                var t = arguments[e];
                if (t)
                  for (var r in t)
                    t.hasOwnProperty(r) &&
                      (et(t[r])
                        ? (arguments[0][r] = t[r].slice())
                        : (arguments[0][r] = t[r]));
              }
              return arguments[0];
            }
            t.exports = new ((function () {
              function e(t) {
                if (!(this instanceof e))
                  throw TypeError("Cannot call a class as a function");
                for (var r in eo)
                  if (eo.hasOwnProperty(r)) {
                    var n = eo[r],
                      o = n._driver;
                    ((this[r] = o), er[o] || this.defineDriver(n));
                  }
                ((this._defaultConfig = es({}, eu)),
                  (this._config = es({}, this._defaultConfig, t)),
                  (this._driverSet = null),
                  (this._initDriver = null),
                  (this._ready = !1),
                  (this._dbInfo = null),
                  this._wrapLibraryMethodsWithReady(),
                  this.setDriver(this._config.driver).catch(function () {}));
              }
              return (
                (e.prototype.config = function (e) {
                  if ((void 0 === e ? "undefined" : n(e)) === "object") {
                    if (this._ready)
                      return Error(
                        "Can't call config() after localforage has been used.",
                      );
                    for (var t in e) {
                      if (
                        ("storeName" === t && (e[t] = e[t].replace(/\W/g, "_")),
                        "version" === t && "number" != typeof e[t])
                      )
                        return Error("Database version must be a number.");
                      this._config[t] = e[t];
                    }
                    return (
                      !("driver" in e) ||
                      !e.driver ||
                      this.setDriver(this._config.driver)
                    );
                  }
                  return "string" == typeof e ? this._config[e] : this._config;
                }),
                (e.prototype.defineDriver = function (e, t, r) {
                  var n = new i(function (t, r) {
                    try {
                      var n = e._driver,
                        o = Error(
                          "Custom driver not compliant; see https://mozilla.github.io/localForage/#definedriver",
                        );
                      if (!e._driver) return void r(o);
                      for (
                        var a = ec.concat("_initStorage"), u = 0, s = a.length;
                        u < s;
                        u++
                      ) {
                        var l = a[u];
                        if ((!ee(ei, l) || e[l]) && "function" != typeof e[l])
                          return void r(o);
                      }
                      for (
                        var f = function (e) {
                            return function () {
                              var t = Error(
                                  "Method " +
                                    e +
                                    " is not implemented by the current driver",
                                ),
                                r = i.reject(t);
                              return (c(r, arguments[arguments.length - 1]), r);
                            };
                          },
                          d = 0,
                          h = ei.length;
                        d < h;
                        d++
                      ) {
                        var v = ei[d];
                        e[v] || (e[v] = f(v));
                      }
                      var p = function (r) {
                        (er[n] &&
                          console.info("Redefining LocalForage driver: " + n),
                          (er[n] = e),
                          (en[n] = r),
                          t());
                      };
                      "_support" in e
                        ? e._support && "function" == typeof e._support
                          ? e._support().then(p, r)
                          : p(!!e._support)
                        : p(!0);
                    } catch (e) {
                      r(e);
                    }
                  });
                  return (u(n, t, r), n);
                }),
                (e.prototype.driver = function () {
                  return this._driver || null;
                }),
                (e.prototype.getDriver = function (e, t, r) {
                  var n = er[e]
                    ? i.resolve(er[e])
                    : i.reject(Error("Driver not found."));
                  return (u(n, t, r), n);
                }),
                (e.prototype.getSerializer = function (e) {
                  var t = i.resolve(J);
                  return (u(t, e), t);
                }),
                (e.prototype.ready = function (e) {
                  var t = this,
                    r = t._driverSet.then(function () {
                      return (
                        null === t._ready && (t._ready = t._initDriver()),
                        t._ready
                      );
                    });
                  return (u(r, e, e), r);
                }),
                (e.prototype.setDriver = function (e, t, r) {
                  var n = this;
                  et(e) || (e = [e]);
                  var o = this._getSupportedDrivers(e);
                  function a() {
                    n._config.driver = n.driver();
                  }
                  function c(e) {
                    return (
                      n._extend(e),
                      a(),
                      (n._ready = n._initStorage(n._config)),
                      n._ready
                    );
                  }
                  var s =
                    null !== this._driverSet
                      ? this._driverSet.catch(function () {
                          return i.resolve();
                        })
                      : i.resolve();
                  return (
                    (this._driverSet = s
                      .then(function () {
                        var e = o[0];
                        return (
                          (n._dbInfo = null),
                          (n._ready = null),
                          n.getDriver(e).then(function (e) {
                            ((n._driver = e._driver),
                              a(),
                              n._wrapLibraryMethodsWithReady(),
                              (n._initDriver = function () {
                                var e = 0;
                                return (function t() {
                                  for (; e < o.length;) {
                                    var r = o[e];
                                    return (
                                      e++,
                                      (n._dbInfo = null),
                                      (n._ready = null),
                                      n.getDriver(r).then(c).catch(t)
                                    );
                                  }
                                  a();
                                  var u = Error(
                                    "No available storage method found.",
                                  );
                                  return (
                                    (n._driverSet = i.reject(u)),
                                    n._driverSet
                                  );
                                })();
                              }));
                          })
                        );
                      })
                      .catch(function () {
                        a();
                        var e = Error("No available storage method found.");
                        return ((n._driverSet = i.reject(e)), n._driverSet);
                      })),
                    u(this._driverSet, t, r),
                    this._driverSet
                  );
                }),
                (e.prototype.supports = function (e) {
                  return !!en[e];
                }),
                (e.prototype._extend = function (e) {
                  es(this, e);
                }),
                (e.prototype._getSupportedDrivers = function (e) {
                  for (var t = [], r = 0, n = e.length; r < n; r++) {
                    var o = e[r];
                    this.supports(o) && t.push(o);
                  }
                  return t;
                }),
                (e.prototype._wrapLibraryMethodsWithReady = function () {
                  for (var e = 0, t = ec.length; e < t; e++)
                    !(function (e, t) {
                      e[t] = function () {
                        var r = arguments;
                        return e.ready().then(function () {
                          return e[t].apply(e, r);
                        });
                      };
                    })(this, ec[e]);
                }),
                (e.prototype.createInstance = function (t) {
                  return new e(t);
                }),
                e
              );
            })())();
          },
          { 3: 3 },
        ],
      },
      {},
      [4],
    )(4);
  },
  557951,
  281054,
  326868,
  416959,
  (e) => {
    "use strict";
    var t = e.i(843476),
      r = e.i(271645);
    e.i(151718);
    var n = e.i(892668),
      o = e.i(464104),
      o = o,
      a = e.i(201076),
      i = e.i(257694),
      c = e.i(856756),
      u = o,
      s = o;
    e.s(["sendEmailVerification", () => s.ah], 281054);
    var s = o,
      l = o,
      f = e.i(959141);
    e.i(436180);
    var d = e.i(386205),
      h = e.i(263802),
      v = e.i(594896),
      p = e.i(746939),
      y = e.i(491493),
      m = e.i(79451);
    let b = (e) => `obrapro_org_${e}`,
      g = {
        async asegurarOrgPersonal(e) {
          let t = {
              id: (0, y.orgPersonalId)(e.uid),
              tipo: "personal",
              nombre: e.displayName
                ? `${e.displayName} (Personal)`
                : "Mi Espacio Personal",
              members: { [e.uid]: "owner" },
              creadoEn: new Date().toISOString(),
              creadoPor: e.uid,
              ...(e.isAnonymous ? { esInvitado: !0 } : {}),
            },
            r = {
              uid: e.uid,
              organizationId: t.id,
              rolTenancy: "owner",
              rolAplicacion: "SUPER_ADMIN",
              rol: "owner",
            };
          if (!f.isFirebaseReady || e.uid.startsWith("demo-") || e.isAnonymous)
            return ((0, m.safeSetItem)(b(e.uid), t), r);
          try {
            let r = (0, d.doc)(f.db, "organizaciones", t.id),
              n = await (0, h.getDoc)(r);
            (n.exists() ||
              (await (0, h.setDoc)(r, { ...t, _ts: (0, v.serverTimestamp)() })),
              (0, m.safeSetItem)(b(e.uid), n.exists() ? n.data() : t));
          } catch (e) {
            console.warn(
              "[organizacionService] No se pudo asegurar la organización personal. Se continúa con sesión local; el proxy revalidará.",
              e,
            );
          }
          return r;
        },
        async obtener(e) {
          if (!f.isFirebaseReady) return (0, m.safeGetItem)(b(e), null);
          try {
            let t = await (0, h.getDoc)((0, d.doc)(f.db, "organizaciones", e));
            if (!t.exists()) return null;
            let r = t.data();
            return ((0, m.safeSetItem)(b(e), r), r);
          } catch {
            return (0, m.safeGetItem)(b(e), null);
          }
        },
        async listarWorkspacesDeUsuario(e, t) {
          let r = (0, y.orgPersonalId)(e),
            n = {
              id: r,
              tipo: "personal",
              nombre: t ? `${t} (Personal)` : "Mi Espacio Personal",
              members: { [e]: "owner" },
              creadoEn: new Date().toISOString(),
              creadoPor: e,
            };
          if (!f.isFirebaseReady) return [n];
          try {
            let t = (0, h.query)(
                (0, p.collection)(f.db, "organizaciones"),
                (0, h.where)(`members.${e}`, "!=", null),
              ),
              o = (await (0, h.getDocs)(t)).docs
                .map((e) => ({ ...e.data(), id: e.id }))
                .sort((e, t) =>
                  e.id === r
                    ? -1
                    : t.id === r
                      ? 1
                      : e.nombre.localeCompare(t.nombre),
                );
            return (o.find((e) => e.id === r) || o.unshift(n), o);
          } catch {
            return [n];
          }
        },
        async crearEmpresa(e, t) {
          let r = `empresa_${e}_${Date.now()}`,
            n = {
              id: r,
              tipo: "empresa",
              nombre: t.nombre,
              members: { [e]: "owner" },
              creadoEn: new Date().toISOString(),
              creadoPor: e,
              ...(t.rut ? { rut: t.rut } : {}),
              ...(t.razonSocial ? { razonSocial: t.razonSocial } : {}),
              ...(t.giro ? { giro: t.giro } : {}),
            };
          return (
            f.isFirebaseReady &&
              (await (0, h.setDoc)((0, d.doc)(f.db, "organizaciones", r), {
                ...n,
                _ts: (0, v.serverTimestamp)(),
              })),
            (0, m.safeSetItem)(b(r), n),
            n
          );
        },
      };
    e.s(["organizacionService", 0, g], 326868);
    var _ = e.i(752383);
    async function w(e) {
      let t = await (0, h.getDoc)((0, d.doc)(f.db, "usuarios", e)),
        r = t.data()?.organizationId;
      if (!r) throw Error("Sin organizacion - completa el onboarding primero.");
      return r;
    }
    function I(e, t) {
      switch (e) {
        case "parte_diario":
          return (0, p.collection)(f.db, "proyectos", t, "partes_diarios");
        case "avance_partida":
          return (0, p.collection)(f.db, "proyectos", t, "avances_partida");
        case "material_consumido":
          return (0, p.collection)(f.db, "proyectos", t, "movimientos_bodega");
        case "nc_obra":
          return (0, p.collection)(f.db, "proyectos", t, "no_conformidades");
      }
    }
    async function S(e, t) {
      let r = e.payload,
        n = I("avance_partida", e.projectId);
      await (0, h.addDoc)(n, {
        ...e.payload,
        organizationId: t,
        projectId: e.projectId,
        syncedAt: (0, v.serverTimestamp)(),
        wasOffline: !0,
      });
      let o = (0, d.doc)(
        f.db,
        "proyectos",
        e.projectId,
        "partidas",
        r.partidaId,
      );
      await (0, h.runTransaction)(f.db, async (e) => {
        let t = await e.get(o);
        if (!t.exists()) return;
        let n = t.data(),
          a = n._version ?? 0;
        if (a > (r._version ?? 0)) {
          let t = Math.max(n.avanceReal ?? 0, r.avanceReal);
          e.update(o, {
            avanceReal: t,
            _version: a + 1,
            _updatedAt: (0, v.serverTimestamp)(),
            _conflictResolved: !0,
            _conflictResolutionStrategy: "max_progress",
            _conflictAt: new Date().toISOString(),
          });
        } else
          e.update(o, {
            avanceReal: r.avanceReal,
            _version: a + 1,
            _updatedAt: (0, v.serverTimestamp)(),
          });
      });
    }
    async function E() {
      let e,
        t = await _.default.keys();
      if (0 === t.length) return { synced: 0, failed: 0, abandoned: 0 };
      let r = f.auth.currentUser;
      if (!r) return { synced: 0, failed: 0, abandoned: 0 };
      try {
        e = await w(r.uid);
      } catch {
        return { synced: 0, failed: 0, abandoned: 0 };
      }
      let n = 0,
        o = 0,
        a = 0;
      for (let r of t) {
        let t = await _.default.getItem(r);
        if (t) {
          if ((t.retries ?? 0) >= 3) {
            (a++,
              console.warn(
                `[offlineQueue] Acci\xf3n ${t.id} (${t.type}) super\xf3 3 reintentos.`,
                "Requiere resolución manual.",
              ));
            continue;
          }
          try {
            let o = I(t.type, t.projectId);
            ("avance_partida" === t.type
              ? await S(t, e)
              : await (0, h.addDoc)(o, {
                  ...t.payload,
                  organizationId: e,
                  projectId: t.projectId,
                  syncedAt: (0, v.serverTimestamp)(),
                  wasOffline: !0,
                }),
              await _.default.removeItem(r),
              n++);
          } catch {
            let e = { ...t, retries: (t.retries ?? 0) + 1 };
            (await _.default.setItem(r, e), o++);
          }
        }
      }
      return { synced: n, failed: o, abandoned: a };
    }
    async function A() {
      return (await _.default.keys()).length;
    }
    async function N() {
      if (0 === (await A())) return { flushed: 0, discarded: 0 };
      let e = 0;
      if ("u" > typeof navigator && navigator.onLine)
        try {
          let { synced: t } = await E();
          e = t;
        } catch {}
      let t = await A();
      return (
        t > 0 &&
          console.warn(
            `[offlineQueue] clearOfflineQueue: ${t} acci\xf3n(es) sin sincronizar se descartar\xe1n del dispositivo al cerrar sesi\xf3n.`,
          ),
        await _.default.clear(),
        { flushed: e, discarded: t }
      );
    }
    (_.default.config({
      name: "ObraProOfflineDB",
      storeName: "sync_queue",
      driver: _.default.INDEXEDDB,
    }),
      e.s(
        [
          "clearOfflineQueue",
          0,
          N,
          "getQueueLength",
          0,
          A,
          "processOfflineQueue",
          0,
          E,
        ],
        416959,
      ));
    var x = e.i(838415);
    let j = (0, r.createContext)({});
    async function R(e) {
      try {
        if (null === e) await fetch("/api/auth/session", { method: "DELETE" });
        else {
          let t = await e.getIdToken();
          if (!t) return;
          await fetch("/api/auth/session", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ idToken: t }),
          });
        }
      } catch {}
    }
    async function D(e, t) {
      try {
        if ((await e.getIdTokenResult()).claims.organizationId === t) return;
        let r = await e.getIdToken();
        if (!r) return;
        (
          await fetch("/api/auth/claims", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ idToken: r, organizationId: t }),
          })
        ).ok && (await e.getIdToken(!0));
      } catch {}
    }
    e.s(
      [
        "AuthProvider",
        0,
        function ({ children: d }) {
          let [h, v] = (0, r.useState)(null),
            [p, b] = (0, r.useState)(null),
            [_, w] = (0, r.useState)(null),
            I = !!f.auth.app,
            [S, E] = (0, r.useState)(I);
          ((0, r.useEffect)(() => {
            p
              ? e.A(45990).then((e) => {
                  e.setUser({
                    id: p.uid,
                    empresaId: p.organizationId,
                    rol: p.rolTenancy,
                  });
                })
              : e.A(45990).then((e) => {
                  e.setUser(null);
                });
          }, [p]),
            (0, r.useEffect)(() => {
              if (!I) {
                (console.warn(
                  "[AuthContext] Firebase no configurado — modo degradado sin sesión.",
                ),
                  E(!1));
                return;
              }
              let t = setTimeout(() => {
                  (console.warn(
                    "[AuthContext] Firebase auth timeout — desbloqueando UI.",
                  ),
                    E(!1));
                }, 5e3),
                r = (0, n.onAuthStateChanged)(f.auth, (r) => {
                  (clearTimeout(t),
                    v((e) =>
                      e?.uid?.startsWith("demo-") && null === r ? e : r,
                    ),
                    R(r),
                    r
                      ? (E(!0),
                        r.isAnonymous || r.uid.startsWith("demo-")
                          ? g
                              .asegurarOrgPersonal(r)
                              .then(async (e) => {
                                (await D(r, e.organizationId), b(e), E(!1));
                              })
                              .catch(() => {
                                (b(null), E(!1));
                              })
                          : e.A(627510).then(({ doc: e, getDoc: t }) => {
                              (async () => {
                                let n = await t(e(f.db, "usuarios", r.uid));
                                return n.exists()
                                  ? n
                                  : t(e(f.db, "users", r.uid));
                              })()
                                .then(async (n) => {
                                  let o = (e, t) =>
                                    (0, x.esRolValido)(e)
                                      ? e
                                      : (e &&
                                            console.warn(
                                              `[AuthContext] rolAplicacion "${e}" no es un rol v\xe1lido; se usa el derivado de la tenencia ("${t}").`,
                                            ),
                                          "owner" === t)
                                        ? "SUPER_ADMIN"
                                        : "editor" === t
                                          ? "ADMIN"
                                          : "CLIENTE";
                                  if (n.exists() && n.data()?.organizationId) {
                                    let a = n.data().organizationId;
                                    await D(r, a);
                                    let i = "owner";
                                    try {
                                      let n = await t(
                                        e(f.db, "organizaciones", a),
                                      );
                                      i = ((e, t) => {
                                        if (!t) return "owner";
                                        let r = t.members,
                                          n = r?.[e];
                                        return "owner" === n ||
                                          "editor" === n ||
                                          "lector" === n
                                          ? n
                                          : "owner";
                                      })(r.uid, n.data());
                                    } catch {}
                                    let c = o(n.data().rolAplicacion, i);
                                    b({
                                      uid: r.uid,
                                      organizationId: a,
                                      rolTenancy: i,
                                      rolAplicacion: c,
                                      rol: i,
                                    });
                                  } else if (n.exists()) {
                                    let e = (0, y.orgPersonalId)(r.uid);
                                    await D(r, e);
                                    let t = o(n.data().rolAplicacion, "owner");
                                    b({
                                      uid: r.uid,
                                      organizationId: e,
                                      rolTenancy: "owner",
                                      rolAplicacion: t,
                                      rol: "owner",
                                    });
                                  } else b(null);
                                  E(!1);
                                })
                                .catch(() => {
                                  (console.warn(
                                    "[AuthContext] No se pudo leer la ficha de usuario. No se crea sesión.",
                                  ),
                                    b(null),
                                    E(!1));
                                });
                            }))
                      : (b(null), E(!1)));
                });
              return () => {
                (clearTimeout(t), r());
              };
            }, []));
          let A = async () => {
              w(null);
              try {
                let e = await (0, o.d)(f.auth, f.googleProvider);
                e.user && (await e.user.getIdToken(!0));
              } catch (t) {
                let e =
                  t instanceof Error
                    ? t.message
                    : "Error al iniciar sesión con Google";
                if (
                  "object" == typeof t &&
                  null !== t &&
                  "code" in t &&
                  "auth/popup-closed-by-user" === t.code
                )
                  return;
                throw (
                  console.error("[AuthContext] Error en Google Sign-In:", t),
                  w(
                    "No se pudo iniciar sesión con Google. Intenta nuevamente.",
                  ),
                  Error(e)
                );
              }
            },
            O = async () => {
              w(null);
              let e = new Set([
                  "auth/api-key-not-valid.-please-pass-a-valid-api-key.",
                  "auth/api-key-not-valid",
                  "auth/invalid-api-key",
                  "auth/app-not-authorized",
                  "auth/operation-not-allowed",
                  "auth/admin-restricted-operation",
                  "auth/quota-exceeded",
                  "auth/network-request-failed",
                ]),
                t = (e) => {
                  let t = `demo-${Date.now()}`;
                  (console.warn(
                    `[AuthContext] Modo demo activado (${e}). Firebase no disponible. El dashboard no estar\xe1 accesible.`,
                  ),
                    v({
                      uid: t,
                      isAnonymous: !0,
                      displayName: "Invitado",
                      email: null,
                      getIdToken: async () => "",
                    }),
                    g
                      .asegurarOrgPersonal({
                        uid: t,
                        displayName: "Invitado",
                        isAnonymous: !0,
                      })
                      .then((e) => b(e)),
                    (document.cookie = "guest_session=true; path=/"));
                };
              try {
                if (!I) return void t("Firebase no configurado");
                await (0, a.signInAnonymously)(f.auth);
              } catch (n) {
                let r = n?.code ?? "";
                e.has(r)
                  ? t(r)
                  : (console.error(
                      "[AuthContext] Error inesperado en modo invitado:",
                      n,
                    ),
                    t("error inesperado"));
              }
            },
            T = async (e, t) => {
              w(null);
              try {
                await (0, c.signInWithEmailAndPassword)(f.auth, e, t);
              } catch (r) {
                console.warn(
                  "[AuthContext] Error en Email Sign-In:",
                  r?.message || r,
                );
                let e = r?.code ?? "",
                  t = "Correo o contraseña incorrectos.";
                throw (
                  "auth/too-many-requests" === e &&
                    (t =
                      "Demasiados intentos. Espera unos minutos antes de volver a intentar."),
                  "auth/user-disabled" === e &&
                    (t =
                      "Esta cuenta ha sido deshabilitada. Contacta a soporte."),
                  w(t),
                  Error(t)
                );
              }
            },
            k = async (e, t, r) => {
              w(null);
              try {
                let n = await (0, u.ab)(f.auth, e, t);
                n.user &&
                  (await (0, l.al)(n.user, { displayName: r }),
                  await (0, s.ah)(n.user).catch((e) =>
                    console.warn(
                      "[AuthContext] No se pudo enviar el correo de verificación:",
                      e,
                    ),
                  ));
              } catch (r) {
                console.warn(
                  "[AuthContext] Error en Email Sign-Up:",
                  r?.message || r,
                );
                let e = r?.code ?? "",
                  t = "No se pudo registrar el usuario.";
                throw (
                  "auth/email-already-in-use" === e &&
                    (t = "El correo ya está en uso."),
                  "auth/weak-password" === e &&
                    (t = "La contraseña es muy débil (mínimo 6 caracteres)."),
                  w(t),
                  Error(t)
                );
              }
            },
            C = async (e) => {
              w(null);
              try {
                if (!I)
                  throw Error(
                    "Modo local activo: No se puede enviar correo de recuperación.",
                  );
                let t = await fetch("/api/auth/reset-password", {
                  method: "POST",
                  headers: { "Content-Type": "application/json" },
                  body: JSON.stringify({ email: e }),
                });
                if (!t.ok) {
                  let e = await t.json().catch(() => ({}));
                  throw Error(
                    e.error || "No se pudo enviar el correo de recuperación.",
                  );
                }
              } catch (t) {
                console.warn(
                  "[AuthContext] Error en Password Reset:",
                  t?.message || t,
                );
                let e =
                  t instanceof Error && t.message
                    ? t.message
                    : "No se pudo enviar el correo de recuperación.";
                throw (w(e), Error(e));
              }
            },
            B = async () => {
              try {
                (f.auth.currentUser && (await N()),
                  (0, m.clearActiveProject)(),
                  v(null),
                  b(null),
                  (document.cookie =
                    "guest_session=; path=/; expires=Thu, 01 Jan 1970 00:00:00 GMT"),
                  (document.cookie =
                    "session_active=; path=/; expires=Thu, 01 Jan 1970 00:00:00 GMT"),
                  await R(null),
                  I && (await (0, i.signOut)(f.auth)));
              } catch (e) {
                (console.error("[AuthContext] Error al cerrar sesión:", e),
                  v(null),
                  R(null));
              }
            };
          return (0, t.jsx)(j.Provider, {
            value: {
              user: h,
              sesion: p,
              loading: S,
              error: _,
              isAnonymous: h?.isAnonymous ?? !1,
              signInWithGoogle: A,
              signInAsGuest: O,
              signInWithEmail: T,
              signUpWithEmail: k,
              resetPassword: C,
              signOut: B,
              clearError: () => w(null),
            },
            children: d,
          });
        },
        "useAuth",
        0,
        function () {
          return (0, r.useContext)(j);
        },
      ],
      557951,
    );
  },
]);
