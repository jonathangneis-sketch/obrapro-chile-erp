(globalThis.TURBOPACK || (globalThis.TURBOPACK = [])).push([
  "object" == typeof document ? document.currentScript : void 0,
  959141,
  527215,
  961086,
  (e) => {
    "use strict";
    let t, r, n, i;
    var s,
      o,
      a,
      l,
      h = e.i(247167);
    e.i(214539);
    var c = e.i(92953);
    e.i(151718);
    var u = e.i(45754),
      d = e.i(464104),
      d = d;
    e.i(436180);
    var p = e.i(727286),
      p = p,
      _ = p,
      f = e.i(263802),
      g = e.i(897427),
      m = e.i(308070);
    let b = "firebasestorage.googleapis.com",
      k = "storageBucket";
    class w extends g.FirebaseError {
      constructor(e, t, r = 0) {
        (super(v(e), `Firebase Storage: ${t} (${v(e)})`),
          (this.status_ = r),
          (this.customData = { serverResponse: null }),
          (this._baseMessage = this.message),
          Object.setPrototypeOf(this, w.prototype));
      }
      get status() {
        return this.status_;
      }
      set status(e) {
        this.status_ = e;
      }
      _codeEquals(e) {
        return v(e) === this.code;
      }
      get serverResponse() {
        return this.customData.serverResponse;
      }
      set serverResponse(e) {
        ((this.customData.serverResponse = e),
          this.customData.serverResponse
            ? (this.message = `${this._baseMessage}
${this.customData.serverResponse}`)
            : (this.message = this._baseMessage));
      }
    }
    function v(e) {
      return "storage/" + e;
    }
    function T() {
      return new w(
        a.UNKNOWN,
        "An unknown error occurred, please check the error payload for server response.",
      );
    }
    function E() {
      return new w(
        a.RETRY_LIMIT_EXCEEDED,
        "Max retry time for operation exceeded, please try again.",
      );
    }
    function y() {
      return new w(a.CANCELED, "User canceled the upload/download.");
    }
    function R() {
      return new w(
        a.CANNOT_SLICE_BLOB,
        "Cannot slice blob for upload. Please retry the upload.",
      );
    }
    function C(e) {
      return new w(a.INVALID_ARGUMENT, e);
    }
    function A() {
      return new w(a.APP_DELETED, "The Firebase app was deleted.");
    }
    function P(e, t) {
      return new w(
        a.INVALID_FORMAT,
        "String does not match format '" + e + "': " + t,
      );
    }
    function O(e) {
      throw new w(a.INTERNAL_ERROR, "Internal error: " + e);
    }
    (((s = a || (a = {})).UNKNOWN = "unknown"),
      (s.OBJECT_NOT_FOUND = "object-not-found"),
      (s.BUCKET_NOT_FOUND = "bucket-not-found"),
      (s.PROJECT_NOT_FOUND = "project-not-found"),
      (s.QUOTA_EXCEEDED = "quota-exceeded"),
      (s.UNAUTHENTICATED = "unauthenticated"),
      (s.UNAUTHORIZED = "unauthorized"),
      (s.UNAUTHORIZED_APP = "unauthorized-app"),
      (s.RETRY_LIMIT_EXCEEDED = "retry-limit-exceeded"),
      (s.INVALID_CHECKSUM = "invalid-checksum"),
      (s.CANCELED = "canceled"),
      (s.INVALID_EVENT_NAME = "invalid-event-name"),
      (s.INVALID_URL = "invalid-url"),
      (s.INVALID_DEFAULT_BUCKET = "invalid-default-bucket"),
      (s.NO_DEFAULT_BUCKET = "no-default-bucket"),
      (s.CANNOT_SLICE_BLOB = "cannot-slice-blob"),
      (s.SERVER_FILE_WRONG_SIZE = "server-file-wrong-size"),
      (s.NO_DOWNLOAD_URL = "no-download-url"),
      (s.INVALID_ARGUMENT = "invalid-argument"),
      (s.INVALID_ARGUMENT_COUNT = "invalid-argument-count"),
      (s.APP_DELETED = "app-deleted"),
      (s.INVALID_ROOT_OPERATION = "invalid-root-operation"),
      (s.INVALID_FORMAT = "invalid-format"),
      (s.INTERNAL_ERROR = "internal-error"),
      (s.UNSUPPORTED_ENVIRONMENT = "unsupported-environment"));
    class I {
      constructor(e, t) {
        ((this.bucket = e), (this.path_ = t));
      }
      get path() {
        return this.path_;
      }
      get isRoot() {
        return 0 === this.path.length;
      }
      fullServerUrl() {
        let e = encodeURIComponent;
        return "/b/" + e(this.bucket) + "/o/" + e(this.path);
      }
      bucketOnlyServerUrl() {
        return "/b/" + encodeURIComponent(this.bucket) + "/o";
      }
      static makeFromBucketSpec(e, t) {
        let r;
        try {
          r = I.makeFromUrl(e, t);
        } catch (t) {
          return new I(e, "");
        }
        if ("" === r.path) return r;
        throw new w(
          a.INVALID_DEFAULT_BUCKET,
          "Invalid default bucket '" + e + "'.",
        );
      }
      static makeFromUrl(e, t) {
        let r = null,
          n = "([A-Za-z0-9.\\-_]+)",
          i = RegExp("^gs://" + n + "(/(.*))?$", "i");
        function s(e) {
          e.path_ = decodeURIComponent(e.path);
        }
        let o = t.replace(/[.]/g, "\\."),
          l = RegExp(
            `^https?://${o}/v[A-Za-z0-9_]+/b/${n}/o(/([^?#]*).*)?$`,
            "i",
          ),
          h =
            t === b ? "(?:storage.googleapis.com|storage.cloud.google.com)" : t,
          c = [
            {
              regex: i,
              indices: { bucket: 1, path: 3 },
              postModify: function (e) {
                "/" === e.path.charAt(e.path.length - 1) &&
                  (e.path_ = e.path_.slice(0, -1));
              },
            },
            { regex: l, indices: { bucket: 1, path: 3 }, postModify: s },
            {
              regex: RegExp(`^https?://${h}/${n}/([^?#]*)`, "i"),
              indices: { bucket: 1, path: 2 },
              postModify: s,
            },
          ];
        for (let t = 0; t < c.length; t++) {
          let n = c[t],
            i = n.regex.exec(e);
          if (i) {
            let e = i[n.indices.bucket],
              t = i[n.indices.path];
            (t || (t = ""), (r = new I(e, t)), n.postModify(r));
            break;
          }
        }
        if (null == r) throw new w(a.INVALID_URL, "Invalid URL '" + e + "'.");
        return r;
      }
    }
    class U {
      constructor(e) {
        this.promise_ = Promise.reject(e);
      }
      getPromise() {
        return this.promise_;
      }
      cancel(e = !1) {}
    }
    function x(e) {
      return "string" == typeof e || e instanceof String;
    }
    function N(e) {
      return D() && e instanceof Blob;
    }
    function D() {
      return "u" > typeof Blob;
    }
    function S(e, t, r, n) {
      if (n < t) throw C(`Invalid value for '${e}'. Expected ${t} or greater.`);
      if (n > r) throw C(`Invalid value for '${e}'. Expected ${r} or less.`);
    }
    function M(e, t, r) {
      let n = t;
      return (null == r && (n = `https://${t}`), `${r}://${n}/v0${e}`);
    }
    function B(e) {
      let t = encodeURIComponent,
        r = "?";
      for (let n in e)
        e.hasOwnProperty(n) && (r = r + (t(n) + "=") + t(e[n]) + "&");
      return r.slice(0, -1);
    }
    function L(e, t) {
      let r = e >= 500 && e < 600,
        n = -1 !== [408, 429].indexOf(e),
        i = -1 !== t.indexOf(e);
      return r || n || i;
    }
    (((o = l || (l = {}))[(o.NO_ERROR = 0)] = "NO_ERROR"),
      (o[(o.NETWORK_ERROR = 1)] = "NETWORK_ERROR"),
      (o[(o.ABORT = 2)] = "ABORT"));
    class F {
      constructor(e, t, r, n, i, s, o, a, l, h, c, u = !0, d = !1) {
        ((this.url_ = e),
          (this.method_ = t),
          (this.headers_ = r),
          (this.body_ = n),
          (this.successCodes_ = i),
          (this.additionalRetryCodes_ = s),
          (this.callback_ = o),
          (this.errorCallback_ = a),
          (this.timeout_ = l),
          (this.progressCallback_ = h),
          (this.connectionFactory_ = c),
          (this.retry = u),
          (this.isUsingEmulator = d),
          (this.pendingConnection_ = null),
          (this.backoffId_ = null),
          (this.canceled_ = !1),
          (this.appDelete_ = !1),
          (this.promise_ = new Promise((e, t) => {
            ((this.resolve_ = e), (this.reject_ = t), this.start_());
          })));
      }
      start_() {
        let e = (e, t) => {
            if (t) return void e(!1, new z(!1, null, !0));
            let r = this.connectionFactory_();
            this.pendingConnection_ = r;
            let n = (e) => {
              let t = e.loaded,
                r = e.lengthComputable ? e.total : -1;
              null !== this.progressCallback_ && this.progressCallback_(t, r);
            };
            (null !== this.progressCallback_ && r.addUploadProgressListener(n),
              r
                .send(
                  this.url_,
                  this.method_,
                  this.isUsingEmulator,
                  this.body_,
                  this.headers_,
                )
                .then(() => {
                  (null !== this.progressCallback_ &&
                    r.removeUploadProgressListener(n),
                    (this.pendingConnection_ = null));
                  let t = r.getErrorCode() === l.NO_ERROR,
                    i = r.getStatus();
                  !t || (L(i, this.additionalRetryCodes_) && this.retry)
                    ? e(!1, new z(!1, null, r.getErrorCode() === l.ABORT))
                    : e(!0, new z(-1 !== this.successCodes_.indexOf(i), r));
                }));
          },
          t = (e, t) => {
            let r = this.resolve_,
              n = this.reject_,
              i = t.connection;
            if (t.wasSuccessCode)
              try {
                let e = this.callback_(i, i.getResponse());
                void 0 !== e ? r(e) : r();
              } catch (e) {
                n(e);
              }
            else if (null !== i) {
              let e = T();
              ((e.serverResponse = i.getErrorText()),
                n(this.errorCallback_ ? this.errorCallback_(i, e) : e));
            } else n(t.canceled ? (this.appDelete_ ? A() : y()) : E());
          };
        this.canceled_
          ? t(!1, new z(!1, null, !0))
          : (this.backoffId_ = (function (e, t, r) {
              let n = 1,
                i = null,
                s = null,
                o = !1,
                a = 0,
                l = !1;
              function h(...e) {
                l || ((l = !0), t.apply(null, e));
              }
              function c(t) {
                i = setTimeout(() => {
                  ((i = null), e(d, 2 === a));
                }, t);
              }
              function u() {
                s && clearTimeout(s);
              }
              function d(e, ...t) {
                let r;
                if (l) return void u();
                if (e || 2 === a || o) {
                  (u(), h.call(null, e, ...t));
                  return;
                }
                (n < 64 && (n *= 2),
                  1 === a
                    ? ((a = 2), (r = 0))
                    : (r = (n + Math.random()) * 1e3),
                  c(r));
              }
              let p = !1;
              function _(e) {
                p ||
                  ((p = !0),
                  u(),
                  !l &&
                    (null !== i
                      ? (e || (a = 2), clearTimeout(i), c(0))
                      : e || (a = 1)));
              }
              return (
                c(0),
                (s = setTimeout(() => {
                  ((o = !0), _(!0));
                }, r)),
                _
              );
            })(e, t, this.timeout_));
      }
      getPromise() {
        return this.promise_;
      }
      cancel(e) {
        ((this.canceled_ = !0),
          (this.appDelete_ = e || !1),
          null !== this.backoffId_ && (0, this.backoffId_)(!1),
          null !== this.pendingConnection_ && this.pendingConnection_.abort());
      }
    }
    class z {
      constructor(e, t, r) {
        ((this.wasSuccessCode = e),
          (this.connection = t),
          (this.canceled = !!r));
      }
    }
    function $(...e) {
      let t =
        "u" > typeof BlobBuilder
          ? BlobBuilder
          : "u" > typeof WebKitBlobBuilder
            ? WebKitBlobBuilder
            : void 0;
      if (void 0 !== t) {
        let r = new t();
        for (let t = 0; t < e.length; t++) r.append(e[t]);
        return r.getBlob();
      }
      if (D()) return new Blob(e);
      throw new w(
        a.UNSUPPORTED_ENVIRONMENT,
        "This browser doesn't seem to support creating Blobs",
      );
    }
    let H = "base64",
      q = "base64url",
      K = "data_url";
    class j {
      constructor(e, t) {
        ((this.data = e), (this.contentType = t || null));
      }
    }
    function V(e) {
      let t = [];
      for (let r = 0; r < e.length; r++) {
        let n = e.charCodeAt(r);
        n <= 127
          ? t.push(n)
          : n <= 2047
            ? t.push(192 | (n >> 6), 128 | (63 & n))
            : (64512 & n) == 55296
              ? r < e.length - 1 && (64512 & e.charCodeAt(r + 1)) == 56320
                ? ((n =
                    65536 | ((1023 & n) << 10) | (1023 & e.charCodeAt(++r))),
                  t.push(
                    240 | (n >> 18),
                    128 | ((n >> 12) & 63),
                    128 | ((n >> 6) & 63),
                    128 | (63 & n),
                  ))
                : t.push(239, 191, 189)
              : (64512 & n) == 56320
                ? t.push(239, 191, 189)
                : t.push(
                    224 | (n >> 12),
                    128 | ((n >> 6) & 63),
                    128 | (63 & n),
                  );
      }
      return new Uint8Array(t);
    }
    function W(e, t) {
      let r;
      switch (e) {
        case H: {
          let r = -1 !== t.indexOf("-"),
            n = -1 !== t.indexOf("_");
          if (r || n)
            throw P(
              e,
              "Invalid character '" +
                (r ? "-" : "_") +
                "' found: is it base64url encoded?",
            );
          break;
        }
        case q: {
          let r = -1 !== t.indexOf("+"),
            n = -1 !== t.indexOf("/");
          if (r || n)
            throw P(
              e,
              "Invalid character '" +
                (r ? "+" : "/") +
                "' found: is it base64 encoded?",
            );
          t = t.replace(/-/g, "+").replace(/_/g, "/");
        }
      }
      try {
        r = (function (e) {
          if ("u" < typeof atob)
            throw new w(
              a.UNSUPPORTED_ENVIRONMENT,
              "base-64 is missing. Make sure to install the required polyfills. See https://firebase.google.com/docs/web/environments-js-sdk#polyfills for more information.",
            );
          return atob(e);
        })(t);
      } catch (t) {
        if (t.message.includes("polyfill")) throw t;
        throw P(e, "Invalid character found");
      }
      let n = new Uint8Array(r.length);
      for (let e = 0; e < r.length; e++) n[e] = r.charCodeAt(e);
      return n;
    }
    class X {
      constructor(e) {
        ((this.base64 = !1), (this.contentType = null));
        const t = e.match(/^data:([^,]+)?,/);
        if (null === t)
          throw P(K, "Must be formatted 'data:[<mediatype>][;base64],<data>");
        const r = t[1] || null;
        (null != r &&
          ((this.base64 = (function (e, t) {
            return (
              e.length >= t.length && e.substring(e.length - t.length) === t
            );
          })(r, ";base64")),
          (this.contentType = this.base64 ? r.substring(0, r.length - 7) : r)),
          (this.rest = e.substring(e.indexOf(",") + 1)));
      }
    }
    class G {
      constructor(e, t) {
        let r = 0,
          n = "";
        (N(e)
          ? ((this.data_ = e), (r = e.size), (n = e.type))
          : e instanceof ArrayBuffer
            ? (t
                ? (this.data_ = new Uint8Array(e))
                : ((this.data_ = new Uint8Array(e.byteLength)),
                  this.data_.set(new Uint8Array(e))),
              (r = this.data_.length))
            : e instanceof Uint8Array &&
              (t
                ? (this.data_ = e)
                : ((this.data_ = new Uint8Array(e.length)), this.data_.set(e)),
              (r = e.length)),
          (this.size_ = r),
          (this.type_ = n));
      }
      size() {
        return this.size_;
      }
      type() {
        return this.type_;
      }
      slice(e, t) {
        if (!N(this.data_))
          return new G(new Uint8Array(this.data_.buffer, e, t - e), !0);
        {
          var r, n, i;
          let s =
            ((r = this.data_),
            (n = e),
            (i = t),
            r.webkitSlice
              ? r.webkitSlice(n, i)
              : r.mozSlice
                ? r.mozSlice(n, i)
                : r.slice
                  ? r.slice(n, i)
                  : null);
          return null === s ? null : new G(s);
        }
      }
      static getBlob(...e) {
        if (D()) {
          let t = e.map((e) => (e instanceof G ? e.data_ : e));
          return new G($.apply(null, t));
        }
        {
          let t = e.map((e) =>
              x(e)
                ? (function (e) {
                    return new j(V(e));
                  })(e).data
                : e.data_,
            ),
            r = 0;
          t.forEach((e) => {
            r += e.byteLength;
          });
          let n = new Uint8Array(r),
            i = 0;
          return (
            t.forEach((e) => {
              for (let t = 0; t < e.length; t++) n[i++] = e[t];
            }),
            new G(n, !0)
          );
        }
      }
      uploadData() {
        return this.data_;
      }
    }
    function Z(e) {
      var t;
      let r;
      try {
        r = JSON.parse(e);
      } catch (e) {
        return null;
      }
      return "object" != typeof (t = r) || Array.isArray(t) ? null : r;
    }
    function J(e) {
      let t = e.lastIndexOf("/", e.length - 2);
      return -1 === t ? e : e.slice(t + 1);
    }
    function Y(e, t) {
      return t;
    }
    class Q {
      constructor(e, t, r, n) {
        ((this.server = e),
          (this.local = t || e),
          (this.writable = !!r),
          (this.xform = n || Y));
      }
    }
    let ee = null;
    function et() {
      if (ee) return ee;
      let e = [];
      (e.push(new Q("bucket")),
        e.push(new Q("generation")),
        e.push(new Q("metageneration")),
        e.push(new Q("name", "fullPath", !0)));
      let t = new Q("name");
      ((t.xform = function (e, t) {
        return !x(t) || t.length < 2 ? t : J(t);
      }),
        e.push(t));
      let r = new Q("size");
      return (
        (r.xform = function (e, t) {
          return void 0 !== t ? Number(t) : t;
        }),
        e.push(r),
        e.push(new Q("timeCreated")),
        e.push(new Q("updated")),
        e.push(new Q("md5Hash", null, !0)),
        e.push(new Q("cacheControl", null, !0)),
        e.push(new Q("contentDisposition", null, !0)),
        e.push(new Q("contentEncoding", null, !0)),
        e.push(new Q("contentLanguage", null, !0)),
        e.push(new Q("contentType", null, !0)),
        e.push(new Q("metadata", "customMetadata", !0)),
        (ee = e)
      );
    }
    function er(e, t, r) {
      let n = Z(t);
      return null === n
        ? null
        : (function (e, t, r) {
            let n = {};
            n.type = "file";
            let i = r.length;
            for (let e = 0; e < i; e++) {
              let i = r[e];
              n[i.local] = i.xform(n, t[i.server]);
            }
            return (
              Object.defineProperty(n, "ref", {
                get: function () {
                  let t = new I(n.bucket, n.fullPath);
                  return e._makeStorageReference(t);
                },
              }),
              n
            );
          })(e, n, r);
    }
    function en(e, t) {
      let r = {},
        n = t.length;
      for (let i = 0; i < n; i++) {
        let n = t[i];
        n.writable && (r[n.server] = e[n.local]);
      }
      return JSON.stringify(r);
    }
    class ei {
      constructor(e, t, r, n) {
        ((this.url = e),
          (this.method = t),
          (this.handler = r),
          (this.timeout = n),
          (this.urlParams = {}),
          (this.headers = {}),
          (this.body = null),
          (this.errorHandler = null),
          (this.progressCallback = null),
          (this.successCodes = [200]),
          (this.additionalRetryCodes = []));
      }
    }
    function es(e) {
      if (!e) throw T();
    }
    function eo(e, t) {
      return function (r, n) {
        let i = er(e, n, t);
        return (es(null !== i), i);
      };
    }
    function ea(e) {
      return function (t, r) {
        var n, i;
        let s;
        return (
          401 === t.getStatus()
            ? (s = t
                .getErrorText()
                .includes("Firebase App Check token is invalid")
                ? new w(
                    a.UNAUTHORIZED_APP,
                    "This app does not have permission to access Firebase Storage on this project.",
                  )
                : new w(
                    a.UNAUTHENTICATED,
                    "User is not authenticated, please authenticate using Firebase Authentication and try again.",
                  ))
            : 402 === t.getStatus()
              ? ((n = e.bucket),
                (s = new w(
                  a.QUOTA_EXCEEDED,
                  "Quota for bucket '" +
                    n +
                    "' exceeded, please view quota on https://firebase.google.com/pricing/.",
                )))
              : 403 === t.getStatus()
                ? ((i = e.path),
                  (s = new w(
                    a.UNAUTHORIZED,
                    "User does not have permission to access '" + i + "'.",
                  )))
                : (s = r),
          (s.status = t.getStatus()),
          (s.serverResponse = r.serverResponse),
          s
        );
      };
    }
    function el(e) {
      let t = ea(e);
      return function (r, n) {
        var i;
        let s = t(r, n);
        return (
          404 === r.getStatus() &&
            ((i = e.path),
            (s = new w(
              a.OBJECT_NOT_FOUND,
              "Object '" + i + "' does not exist.",
            ))),
          (s.serverResponse = n.serverResponse),
          s
        );
      };
    }
    function eh(e, t, r) {
      let n = Object.assign({}, r);
      return (
        (n.fullPath = e.path),
        (n.size = t.size()),
        n.contentType ||
          (n.contentType = (t && t.type()) || "application/octet-stream"),
        n
      );
    }
    function ec(e, t, r, n, i) {
      let s = t.bucketOnlyServerUrl(),
        o = { "X-Goog-Upload-Protocol": "multipart" },
        a = (function () {
          let e = "";
          for (let t = 0; t < 2; t++) e += Math.random().toString().slice(2);
          return e;
        })();
      o["Content-Type"] = "multipart/related; boundary=" + a;
      let l = eh(t, n, i),
        h =
          "--" +
          a +
          "\r\nContent-Type: application/json; charset=utf-8\r\n\r\n" +
          en(l, r) +
          "\r\n--" +
          a +
          "\r\nContent-Type: " +
          l.contentType +
          "\r\n\r\n",
        c = G.getBlob(h, n, "\r\n--" + a + "--");
      if (null === c) throw R();
      let u = { name: l.fullPath },
        d = M(s, e.host, e._protocol),
        p = e.maxUploadRetryTime,
        _ = new ei(d, "POST", eo(e, r), p);
      return (
        (_.urlParams = u),
        (_.headers = o),
        (_.body = c.uploadData()),
        (_.errorHandler = ea(t)),
        _
      );
    }
    class eu {
      constructor(e, t, r, n) {
        ((this.current = e),
          (this.total = t),
          (this.finalized = !!r),
          (this.metadata = n || null));
      }
    }
    function ed(e, t) {
      let r = null;
      try {
        r = e.getResponseHeader("X-Goog-Upload-Status");
      } catch (e) {
        es(!1);
      }
      return (es(!!r && -1 !== (t || ["active"]).indexOf(r)), r);
    }
    let ep = "running",
      e_ = "paused",
      ef = "success",
      eg = "canceled",
      em = "error";
    function eb(e) {
      switch (e) {
        case "running":
        case "pausing":
        case "canceling":
          return ep;
        case "paused":
          return e_;
        case "success":
          return ef;
        case "canceled":
          return eg;
        default:
          return em;
      }
    }
    class ek {
      constructor(e, t, r) {
        (function (e) {
          return "function" == typeof e;
        })(e) ||
        null != t ||
        null != r
          ? ((this.next = e),
            (this.error = t ?? void 0),
            (this.complete = r ?? void 0))
          : ((this.next = e.next),
            (this.error = e.error),
            (this.complete = e.complete));
      }
    }
    function ew(e) {
      return (...t) => {
        Promise.resolve().then(() => e(...t));
      };
    }
    class ev {
      constructor() {
        ((this.sent_ = !1),
          (this.xhr_ = new XMLHttpRequest()),
          this.initXhr(),
          (this.errorCode_ = l.NO_ERROR),
          (this.sendPromise_ = new Promise((e) => {
            (this.xhr_.addEventListener("abort", () => {
              ((this.errorCode_ = l.ABORT), e());
            }),
              this.xhr_.addEventListener("error", () => {
                ((this.errorCode_ = l.NETWORK_ERROR), e());
              }),
              this.xhr_.addEventListener("load", () => {
                e();
              }));
          })));
      }
      send(e, t, r, n, i) {
        if (this.sent_) throw O("cannot .send() more than once");
        if (
          ((0, g.isCloudWorkstation)(e) &&
            r &&
            (this.xhr_.withCredentials = !0),
          (this.sent_ = !0),
          this.xhr_.open(t, e, !0),
          void 0 !== i)
        )
          for (let e in i)
            i.hasOwnProperty(e) &&
              this.xhr_.setRequestHeader(e, i[e].toString());
        return (
          void 0 !== n ? this.xhr_.send(n) : this.xhr_.send(),
          this.sendPromise_
        );
      }
      getErrorCode() {
        if (!this.sent_) throw O("cannot .getErrorCode() before sending");
        return this.errorCode_;
      }
      getStatus() {
        if (!this.sent_) throw O("cannot .getStatus() before sending");
        try {
          return this.xhr_.status;
        } catch (e) {
          return -1;
        }
      }
      getResponse() {
        if (!this.sent_) throw O("cannot .getResponse() before sending");
        return this.xhr_.response;
      }
      getErrorText() {
        if (!this.sent_) throw O("cannot .getErrorText() before sending");
        return this.xhr_.statusText;
      }
      abort() {
        this.xhr_.abort();
      }
      getResponseHeader(e) {
        return this.xhr_.getResponseHeader(e);
      }
      addUploadProgressListener(e) {
        null != this.xhr_.upload &&
          this.xhr_.upload.addEventListener("progress", e);
      }
      removeUploadProgressListener(e) {
        null != this.xhr_.upload &&
          this.xhr_.upload.removeEventListener("progress", e);
      }
    }
    class eT extends ev {
      initXhr() {
        this.xhr_.responseType = "text";
      }
    }
    function eE() {
      return new eT();
    }
    class ey {
      isExponentialBackoffExpired() {
        return this.sleepTime > this.maxSleepTime;
      }
      constructor(e, t, r = null) {
        ((this._transferred = 0),
          (this._needToFetchStatus = !1),
          (this._needToFetchMetadata = !1),
          (this._observers = []),
          (this._error = void 0),
          (this._uploadUrl = void 0),
          (this._request = void 0),
          (this._chunkMultiplier = 1),
          (this._resolve = void 0),
          (this._reject = void 0),
          (this._ref = e),
          (this._blob = t),
          (this._metadata = r),
          (this._mappings = et()),
          (this._resumable = this._shouldDoResumable(this._blob)),
          (this._state = "running"),
          (this._errorHandler = (e) => {
            if (
              ((this._request = void 0),
              (this._chunkMultiplier = 1),
              e._codeEquals(a.CANCELED))
            )
              ((this._needToFetchStatus = !0), this.completeTransitions_());
            else {
              let t = this.isExponentialBackoffExpired();
              if (L(e.status, []))
                if (t) e = E();
                else {
                  ((this.sleepTime = Math.max(2 * this.sleepTime, 1e3)),
                    (this._needToFetchStatus = !0),
                    this.completeTransitions_());
                  return;
                }
              ((this._error = e), this._transition("error"));
            }
          }),
          (this._metadataErrorHandler = (e) => {
            ((this._request = void 0),
              e._codeEquals(a.CANCELED)
                ? this.completeTransitions_()
                : ((this._error = e), this._transition("error")));
          }),
          (this.sleepTime = 0),
          (this.maxSleepTime = this._ref.storage.maxUploadRetryTime),
          (this._promise = new Promise((e, t) => {
            ((this._resolve = e), (this._reject = t), this._start());
          })),
          this._promise.then(null, () => {}));
      }
      _makeProgressCallback() {
        let e = this._transferred;
        return (t) => this._updateProgress(e + t);
      }
      _shouldDoResumable(e) {
        return e.size() > 262144;
      }
      _start() {
        "running" !== this._state ||
          (void 0 === this._request &&
            (this._resumable
              ? void 0 === this._uploadUrl
                ? this._createResumable()
                : this._needToFetchStatus
                  ? this._fetchStatus()
                  : this._needToFetchMetadata
                    ? this._fetchMetadata()
                    : (this.pendingTimeout = setTimeout(() => {
                        ((this.pendingTimeout = void 0),
                          this._continueUpload());
                      }, this.sleepTime))
              : this._oneShotUpload()));
      }
      _resolveToken(e) {
        Promise.all([
          this._ref.storage._getAuthToken(),
          this._ref.storage._getAppCheckToken(),
        ]).then(([t, r]) => {
          switch (this._state) {
            case "running":
              e(t, r);
              break;
            case "canceling":
              this._transition("canceled");
              break;
            case "pausing":
              this._transition("paused");
          }
        });
      }
      _createResumable() {
        this._resolveToken((e, t) => {
          var r, n, i, s, o;
          let a,
            l,
            h,
            c,
            u,
            d,
            p,
            _ =
              ((r = this._ref.storage),
              (n = this._ref._location),
              (i = this._mappings),
              (s = this._blob),
              (o = this._metadata),
              (a = n.bucketOnlyServerUrl()),
              (h = { name: (l = eh(n, s, o)).fullPath }),
              (c = M(a, r.host, r._protocol)),
              (u = {
                "X-Goog-Upload-Protocol": "resumable",
                "X-Goog-Upload-Command": "start",
                "X-Goog-Upload-Header-Content-Length": `${s.size()}`,
                "X-Goog-Upload-Header-Content-Type": l.contentType,
                "Content-Type": "application/json; charset=utf-8",
              }),
              (d = en(l, i)),
              ((p = new ei(
                c,
                "POST",
                function (e) {
                  let t;
                  ed(e);
                  try {
                    t = e.getResponseHeader("X-Goog-Upload-URL");
                  } catch (e) {
                    es(!1);
                  }
                  return (es(x(t)), t);
                },
                r.maxUploadRetryTime,
              )).urlParams = h),
              (p.headers = u),
              (p.body = d),
              (p.errorHandler = ea(n)),
              p),
            f = this._ref.storage._makeRequest(_, eE, e, t);
          ((this._request = f),
            f.getPromise().then((e) => {
              ((this._request = void 0),
                (this._uploadUrl = e),
                (this._needToFetchStatus = !1),
                this.completeTransitions_());
            }, this._errorHandler));
        });
      }
      _fetchStatus() {
        let e = this._uploadUrl;
        this._resolveToken((t, r) => {
          var n, i, s;
          let o,
            a =
              ((n = this._ref.storage),
              (i = this._ref._location),
              (s = this._blob),
              ((o = new ei(
                e,
                "POST",
                function (e) {
                  let t = ed(e, ["active", "final"]),
                    r = null;
                  try {
                    r = e.getResponseHeader("X-Goog-Upload-Size-Received");
                  } catch (e) {
                    es(!1);
                  }
                  r || es(!1);
                  let n = Number(r);
                  return (es(!isNaN(n)), new eu(n, s.size(), "final" === t));
                },
                n.maxUploadRetryTime,
              )).headers = { "X-Goog-Upload-Command": "query" }),
              (o.errorHandler = ea(i)),
              o),
            l = this._ref.storage._makeRequest(a, eE, t, r);
          ((this._request = l),
            l.getPromise().then((e) => {
              ((this._request = void 0),
                this._updateProgress(e.current),
                (this._needToFetchStatus = !1),
                e.finalized && (this._needToFetchMetadata = !0),
                this.completeTransitions_());
            }, this._errorHandler));
        });
      }
      _continueUpload() {
        let e = 262144 * this._chunkMultiplier,
          t = new eu(this._transferred, this._blob.size()),
          r = this._uploadUrl;
        this._resolveToken((n, i) => {
          let s;
          try {
            s = (function (e, t, r, n, i, s, o, l) {
              let h = new eu(0, 0);
              if (
                (o
                  ? ((h.current = o.current), (h.total = o.total))
                  : ((h.current = 0), (h.total = n.size())),
                n.size() !== h.total)
              )
                throw new w(
                  a.SERVER_FILE_WRONG_SIZE,
                  "Server recorded incorrect upload file size, please retry the upload.",
                );
              let c = h.total - h.current,
                u = c;
              i > 0 && (u = Math.min(u, i));
              let d = h.current,
                p = d + u,
                _ = {
                  "X-Goog-Upload-Command":
                    0 === u
                      ? "finalize"
                      : c === u
                        ? "upload, finalize"
                        : "upload",
                  "X-Goog-Upload-Offset": `${h.current}`,
                },
                f = n.slice(d, p);
              if (null === f) throw R();
              let g = new ei(
                r,
                "POST",
                function (e, r) {
                  let i,
                    o = ed(e, ["active", "final"]),
                    a = h.current + u,
                    l = n.size();
                  return (
                    (i = "final" === o ? eo(t, s)(e, r) : null),
                    new eu(a, l, "final" === o, i)
                  );
                },
                t.maxUploadRetryTime,
              );
              return (
                (g.headers = _),
                (g.body = f.uploadData()),
                (g.progressCallback = l || null),
                (g.errorHandler = ea(e)),
                g
              );
            })(
              this._ref._location,
              this._ref.storage,
              r,
              this._blob,
              e,
              this._mappings,
              t,
              this._makeProgressCallback(),
            );
          } catch (e) {
            ((this._error = e), this._transition("error"));
            return;
          }
          let o = this._ref.storage._makeRequest(s, eE, n, i, !1);
          ((this._request = o),
            o.getPromise().then((e) => {
              (this._increaseMultiplier(),
                (this._request = void 0),
                this._updateProgress(e.current),
                e.finalized
                  ? ((this._metadata = e.metadata), this._transition("success"))
                  : this.completeTransitions_());
            }, this._errorHandler));
        });
      }
      _increaseMultiplier() {
        2 * (262144 * this._chunkMultiplier) < 0x2000000 &&
          (this._chunkMultiplier *= 2);
      }
      _fetchMetadata() {
        this._resolveToken((e, t) => {
          var r, n, i;
          let s,
            o,
            a,
            l =
              ((r = this._ref.storage),
              (n = this._ref._location),
              (i = this._mappings),
              (s = M(n.fullServerUrl(), r.host, r._protocol)),
              (o = r.maxOperationRetryTime),
              ((a = new ei(s, "GET", eo(r, i), o)).errorHandler = el(n)),
              a),
            h = this._ref.storage._makeRequest(l, eE, e, t);
          ((this._request = h),
            h.getPromise().then((e) => {
              ((this._request = void 0),
                (this._metadata = e),
                this._transition("success"));
            }, this._metadataErrorHandler));
        });
      }
      _oneShotUpload() {
        this._resolveToken((e, t) => {
          let r = ec(
              this._ref.storage,
              this._ref._location,
              this._mappings,
              this._blob,
              this._metadata,
            ),
            n = this._ref.storage._makeRequest(r, eE, e, t);
          ((this._request = n),
            n.getPromise().then((e) => {
              ((this._request = void 0),
                (this._metadata = e),
                this._updateProgress(this._blob.size()),
                this._transition("success"));
            }, this._errorHandler));
        });
      }
      _updateProgress(e) {
        let t = this._transferred;
        ((this._transferred = e),
          this._transferred !== t && this._notifyObservers());
      }
      _transition(e) {
        if (this._state !== e)
          switch (e) {
            case "canceling":
            case "pausing":
              ((this._state = e),
                void 0 !== this._request
                  ? this._request.cancel()
                  : this.pendingTimeout &&
                    (clearTimeout(this.pendingTimeout),
                    (this.pendingTimeout = void 0),
                    this.completeTransitions_()));
              break;
            case "running":
              let t = "paused" === this._state;
              ((this._state = e),
                t && (this._notifyObservers(), this._start()));
              break;
            case "paused":
            case "error":
            case "success":
              ((this._state = e), this._notifyObservers());
              break;
            case "canceled":
              ((this._error = y()), (this._state = e), this._notifyObservers());
          }
      }
      completeTransitions_() {
        switch (this._state) {
          case "pausing":
            this._transition("paused");
            break;
          case "canceling":
            this._transition("canceled");
            break;
          case "running":
            this._start();
        }
      }
      get snapshot() {
        let e = eb(this._state);
        return {
          bytesTransferred: this._transferred,
          totalBytes: this._blob.size(),
          state: e,
          metadata: this._metadata,
          task: this,
          ref: this._ref,
        };
      }
      on(e, t, r, n) {
        let i = new ek(t || void 0, r || void 0, n || void 0);
        return (
          this._addObserver(i),
          () => {
            this._removeObserver(i);
          }
        );
      }
      then(e, t) {
        return this._promise.then(e, t);
      }
      catch(e) {
        return this.then(null, e);
      }
      _addObserver(e) {
        (this._observers.push(e), this._notifyObserver(e));
      }
      _removeObserver(e) {
        let t = this._observers.indexOf(e);
        -1 !== t && this._observers.splice(t, 1);
      }
      _notifyObservers() {
        (this._finishPromise(),
          this._observers.slice().forEach((e) => {
            this._notifyObserver(e);
          }));
      }
      _finishPromise() {
        if (void 0 !== this._resolve) {
          let e = !0;
          switch (eb(this._state)) {
            case ef:
              ew(this._resolve.bind(null, this.snapshot))();
              break;
            case eg:
            case em:
              ew(this._reject.bind(null, this._error))();
              break;
            default:
              e = !1;
          }
          e && ((this._resolve = void 0), (this._reject = void 0));
        }
      }
      _notifyObserver(e) {
        switch (eb(this._state)) {
          case ep:
          case e_:
            e.next && ew(e.next.bind(e, this.snapshot))();
            break;
          case ef:
            e.complete && ew(e.complete.bind(e))();
            break;
          default:
            e.error && ew(e.error.bind(e, this._error))();
        }
      }
      resume() {
        let e = "paused" === this._state || "pausing" === this._state;
        return (e && this._transition("running"), e);
      }
      pause() {
        let e = "running" === this._state;
        return (e && this._transition("pausing"), e);
      }
      cancel() {
        let e = "running" === this._state || "pausing" === this._state;
        return (e && this._transition("canceling"), e);
      }
    }
    class eR {
      constructor(e, t) {
        ((this._service = e),
          t instanceof I
            ? (this._location = t)
            : (this._location = I.makeFromUrl(t, e.host)));
      }
      toString() {
        return "gs://" + this._location.bucket + "/" + this._location.path;
      }
      _newRef(e, t) {
        return new eR(e, t);
      }
      get root() {
        let e = new I(this._location.bucket, "");
        return this._newRef(this._service, e);
      }
      get bucket() {
        return this._location.bucket;
      }
      get fullPath() {
        return this._location.path;
      }
      get name() {
        return J(this._location.path);
      }
      get storage() {
        return this._service;
      }
      get parent() {
        let e = (function (e) {
          if (0 === e.length) return null;
          let t = e.lastIndexOf("/");
          return -1 === t ? "" : e.slice(0, t);
        })(this._location.path);
        if (null === e) return null;
        let t = new I(this._location.bucket, e);
        return new eR(this._service, t);
      }
      _throwIfRoot(e) {
        if ("" === this._location.path)
          throw new w(
            a.INVALID_ROOT_OPERATION,
            "The operation '" +
              e +
              "' cannot be performed on a root reference, create a non-root reference using child, such as .child('file.png').",
          );
      }
    }
    function eC(e, t) {
      let r = t?.[k];
      return null == r ? null : I.makeFromBucketSpec(r, e);
    }
    class eA {
      constructor(e, t, r, n, i, s = !1) {
        ((this.app = e),
          (this._authProvider = t),
          (this._appCheckProvider = r),
          (this._url = n),
          (this._firebaseVersion = i),
          (this._isUsingEmulator = s),
          (this._bucket = null),
          (this._host = b),
          (this._protocol = "https"),
          (this._appId = null),
          (this._deleted = !1),
          (this._maxOperationRetryTime = 12e4),
          (this._maxUploadRetryTime = 6e5),
          (this._requests = new Set()),
          null != n
            ? (this._bucket = I.makeFromBucketSpec(n, this._host))
            : (this._bucket = eC(this._host, this.app.options)));
      }
      get host() {
        return this._host;
      }
      set host(e) {
        ((this._host = e),
          null != this._url
            ? (this._bucket = I.makeFromBucketSpec(this._url, e))
            : (this._bucket = eC(e, this.app.options)));
      }
      get maxUploadRetryTime() {
        return this._maxUploadRetryTime;
      }
      set maxUploadRetryTime(e) {
        (S("time", 0, 1 / 0, e), (this._maxUploadRetryTime = e));
      }
      get maxOperationRetryTime() {
        return this._maxOperationRetryTime;
      }
      set maxOperationRetryTime(e) {
        (S("time", 0, 1 / 0, e), (this._maxOperationRetryTime = e));
      }
      async _getAuthToken() {
        if (this._overrideAuthToken) return this._overrideAuthToken;
        let e = this._authProvider.getImmediate({ optional: !0 });
        if (e) {
          let t = await e.getToken();
          if (null !== t) return t.accessToken;
        }
        return null;
      }
      async _getAppCheckToken() {
        if (
          (0, c._isFirebaseServerApp)(this.app) &&
          this.app.settings.appCheckToken
        )
          return this.app.settings.appCheckToken;
        let e = this._appCheckProvider.getImmediate({ optional: !0 });
        return e ? (await e.getToken()).token : null;
      }
      _delete() {
        return (
          this._deleted ||
            ((this._deleted = !0),
            this._requests.forEach((e) => e.cancel()),
            this._requests.clear()),
          Promise.resolve()
        );
      }
      _makeStorageReference(e) {
        return new eR(this, e);
      }
      _makeRequest(e, t, r, n, i = !0) {
        if (this._deleted) return new U(A());
        {
          let s = (function (e, t, r, n, i, s, o = !0, a = !1) {
            let l = B(e.urlParams),
              h = e.url + l,
              c = Object.assign({}, e.headers);
            return (
              t && (c["X-Firebase-GMPID"] = t),
              null !== r && r.length > 0 && (c.Authorization = "Firebase " + r),
              (c["X-Firebase-Storage-Version"] =
                "webjs/" + (s ?? "AppManager")),
              null !== n && (c["X-Firebase-AppCheck"] = n),
              new F(
                h,
                e.method,
                c,
                e.body,
                e.successCodes,
                e.additionalRetryCodes,
                e.handler,
                e.errorHandler,
                e.timeout,
                e.progressCallback,
                i,
                o,
                a,
              )
            );
          })(
            e,
            this._appId,
            r,
            n,
            t,
            this._firebaseVersion,
            i,
            this._isUsingEmulator,
          );
          return (
            this._requests.add(s),
            s.getPromise().then(
              () => this._requests.delete(s),
              () => this._requests.delete(s),
            ),
            s
          );
        }
      }
      async makeRequestWithTokens(e, t) {
        let [r, n] = await Promise.all([
          this._getAuthToken(),
          this._getAppCheckToken(),
        ]);
        return this._makeRequest(e, t, r, n).getPromise();
      }
    }
    let eP = "@firebase/storage",
      eO = "0.14.3",
      eI = "storage";
    function eU(e = (0, c.getApp)(), t) {
      e = (0, g.getModularInstance)(e);
      let r = (0, c._getProvider)(e, eI).getImmediate({ identifier: t }),
        n = (0, g.getDefaultEmulatorHostnameAndPort)("storage");
      return (
        n &&
          (function (e, t, r, n = {}) {
            !(function (e, t, r, n = {}) {
              e.host = `${t}:${r}`;
              let i = (0, g.isCloudWorkstation)(t);
              (i && (0, g.pingServer)(`https://${e.host}/b`),
                (e._isUsingEmulator = !0),
                (e._protocol = i ? "https" : "http"));
              let { mockUserToken: s } = n;
              s &&
                (e._overrideAuthToken =
                  "string" == typeof s
                    ? s
                    : (0, g.createMockUserToken)(s, e.app.options.projectId));
            })(e, t, r, n);
          })(r, ...n),
        r
      );
    }
    ((0, c._registerComponent)(
      new m.Component(
        eI,
        function (e, { instanceIdentifier: t }) {
          return new eA(
            e.getProvider("app").getImmediate(),
            e.getProvider("auth-internal"),
            e.getProvider("app-check-internal"),
            t,
            c.SDK_VERSION,
          );
        },
        "PUBLIC",
      ).setMultipleInstances(!0),
    ),
      (0, c.registerVersion)(eP, eO, ""),
      (0, c.registerVersion)(eP, eO, "esm2020"),
      e.s(
        [
          "getDownloadURL",
          0,
          function (e) {
            var t, r, n, i;
            let s, o, l, h;
            return (
              (t = e = (0, g.getModularInstance)(e))._throwIfRoot(
                "getDownloadURL",
              ),
              (r = t.storage),
              (n = t._location),
              (i = et()),
              (s = M(n.fullServerUrl(), r.host, r._protocol)),
              (o = r.maxOperationRetryTime),
              ((l = new ei(
                s,
                "GET",
                function (e, t) {
                  let n = er(r, t, i);
                  return (
                    es(null !== n),
                    (function (e, t, r, n) {
                      let i = Z(t);
                      if (null === i || !x(i.downloadTokens)) return null;
                      let s = i.downloadTokens;
                      if (0 === s.length) return null;
                      let o = encodeURIComponent;
                      return s.split(",").map((t) => {
                        let i = e.bucket,
                          s = e.fullPath;
                        return (
                          M("/b/" + o(i) + "/o/" + o(s), r, n) +
                          B({ alt: "media", token: t })
                        );
                      })[0];
                    })(n, t, r.host, r._protocol)
                  );
                },
                o,
              )).errorHandler = el(n)),
              (h = l),
              t.storage.makeRequestWithTokens(h, eE).then((e) => {
                if (null === e)
                  throw new w(
                    a.NO_DOWNLOAD_URL,
                    "The given file does not have any download URLs.",
                  );
                return e;
              })
            );
          },
          "getStorage",
          0,
          eU,
          "ref",
          0,
          function (e, t) {
            var r = (e = (0, g.getModularInstance)(e));
            if (!(t && /^[A-Za-z]+:\/\//.test(t)))
              return (function e(t, r) {
                var n;
                let i, s, o;
                if (t instanceof eA) {
                  if (null == t._bucket)
                    throw new w(
                      a.NO_DEFAULT_BUCKET,
                      "No default bucket found. Did you set the '" +
                        k +
                        "' property when initializing the app?",
                    );
                  let n = new eR(t, t._bucket);
                  return null != r ? e(n, r) : n;
                }
                if (void 0 === r) return t;
                return (
                  (n = t._location.path),
                  (i = r
                    .split("/")
                    .filter((e) => e.length > 0)
                    .join("/")),
                  (s = 0 === n.length ? i : n + "/" + i),
                  (o = new I(t._location.bucket, s)),
                  new eR(t.storage, o)
                );
              })(r, t);
            if (r instanceof eA) return new eR(r, t);
            throw C(
              "To use ref(service, url), the first argument must be a Storage instance.",
            );
          },
          "uploadBytes",
          0,
          function (e, t, r) {
            var n;
            let i;
            return (
              (n = e = (0, g.getModularInstance)(e)),
              n._throwIfRoot("uploadBytes"),
              (i = ec(n.storage, n._location, et(), new G(t, !0), r)),
              n.storage
                .makeRequestWithTokens(i, eE)
                .then((e) => ({ metadata: e, ref: n }))
            );
          },
          "uploadBytesResumable",
          0,
          function (e, t, r) {
            var n;
            return (
              (n = e = (0, g.getModularInstance)(e)),
              n._throwIfRoot("uploadBytesResumable"),
              new ey(n, new G(t), r)
            );
          },
        ],
        527215,
      ),
      e.s([], 961086));
    var ex = e.i(683877);
    let eN = new Map(),
      eD = { activated: !1, tokenObservers: [] },
      eS = { initialized: !1, enabled: !1 };
    function eM(e) {
      return eN.get(e) || { ...eD };
    }
    let eB = "https://content-firebaseappcheck.googleapis.com/v1";
    class eL {
      constructor(e, t, r, n, i) {
        if (
          ((this.operation = e),
          (this.retryPolicy = t),
          (this.getWaitDuration = r),
          (this.lowerBound = n),
          (this.upperBound = i),
          (this.pending = null),
          (this.nextErrorWaitInterval = n),
          n > i)
        )
          throw Error(
            "Proactive refresh lower bound greater than upper bound!",
          );
      }
      start() {
        ((this.nextErrorWaitInterval = this.lowerBound),
          this.process(!0).catch(() => {}));
      }
      stop() {
        this.pending &&
          (this.pending.reject("cancelled"), (this.pending = null));
      }
      isRunning() {
        return !!this.pending;
      }
      async process(e) {
        this.stop();
        try {
          var t;
          ((this.pending = new g.Deferred()),
            this.pending.promise.catch((e) => {}),
            await ((t = this.getNextRun(e)),
            new Promise((e) => {
              setTimeout(e, t);
            })),
            this.pending.resolve(),
            await this.pending.promise,
            (this.pending = new g.Deferred()),
            this.pending.promise.catch((e) => {}),
            await this.operation(),
            this.pending.resolve(),
            await this.pending.promise,
            this.process(!0).catch(() => {}));
        } catch (e) {
          this.retryPolicy(e) ? this.process(!1).catch(() => {}) : this.stop();
        }
      }
      getNextRun(e) {
        if (e)
          return (
            (this.nextErrorWaitInterval = this.lowerBound),
            this.getWaitDuration()
          );
        {
          let e = this.nextErrorWaitInterval;
          return (
            (this.nextErrorWaitInterval *= 2),
            this.nextErrorWaitInterval > this.upperBound &&
              (this.nextErrorWaitInterval = this.upperBound),
            e
          );
        }
      }
    }
    let eF = new g.ErrorFactory("appCheck", "AppCheck", {
      "already-initialized":
        "You have already called initializeAppCheck() for FirebaseApp {$appName} with different options. To avoid this error, call initializeAppCheck() with the same options as when it was originally called. This will return the already initialized instance.",
      "use-before-activation":
        "App Check is being used before initializeAppCheck() is called for FirebaseApp {$appName}. Call initializeAppCheck() before instantiating other Firebase services.",
      "fetch-network-error":
        "Fetch failed to connect to a network. Check Internet connection. Original error: {$originalErrorMessage}.",
      "fetch-parse-error":
        "Fetch client could not parse response. Original error: {$originalErrorMessage}.",
      "fetch-status-error":
        "Fetch server returned an HTTP error status. HTTP status: {$httpStatus}.",
      "storage-open":
        "Error thrown when opening storage. Original error: {$originalErrorMessage}.",
      "storage-get":
        "Error thrown when reading from storage. Original error: {$originalErrorMessage}.",
      "storage-set":
        "Error thrown when writing to storage. Original error: {$originalErrorMessage}.",
      "recaptcha-error": "ReCAPTCHA error.",
      "initial-throttle":
        "{$httpStatus} error. Attempts allowed again after {$time}",
      throttled:
        "Requests throttled due to previous {$httpStatus} error. Attempts allowed again after {$time}",
    });
    function ez(e = !1) {
      return e ? self.grecaptcha?.enterprise : self.grecaptcha;
    }
    function e$(e) {
      if (!eM(e).activated)
        throw eF.create("use-before-activation", { appName: e.name });
    }
    function eH(e) {
      let t = Math.round(e / 1e3),
        r = Math.floor(t / 86400),
        n = Math.floor((t - 3600 * r * 24) / 3600),
        i = Math.floor((t - 3600 * r * 24 - 3600 * n) / 60),
        s = "";
      return (
        r && (s += eq(r) + "d:"),
        n && (s += eq(n) + "h:"),
        (s += eq(i) + "m:" + eq(t - 3600 * r * 24 - 3600 * n - 60 * i) + "s")
      );
    }
    function eq(e) {
      return 0 === e ? "00" : e >= 10 ? e.toString() : "0" + e;
    }
    async function eK({ url: e, body: t }, r) {
      let n,
        i,
        s = { "Content-Type": "application/json" },
        o = r.getImmediate({ optional: !0 });
      if (o) {
        let e = await o.getHeartbeatsHeader();
        e && (s["X-Firebase-Client"] = e);
      }
      let a = { method: "POST", body: JSON.stringify(t), headers: s };
      try {
        n = await fetch(e, a);
      } catch (e) {
        throw eF.create("fetch-network-error", {
          originalErrorMessage: e?.message,
        });
      }
      if (200 !== n.status)
        throw eF.create("fetch-status-error", { httpStatus: n.status });
      try {
        i = await n.json();
      } catch (e) {
        throw eF.create("fetch-parse-error", {
          originalErrorMessage: e?.message,
        });
      }
      let l = i.ttl.match(/^([\d.]+)(s)$/);
      if (!l || !l[2] || isNaN(Number(l[1])))
        throw eF.create("fetch-parse-error", {
          originalErrorMessage: `ttl field (timeToLive) is not in standard Protobuf Duration format: ${i.ttl}`,
        });
      let h = 1e3 * Number(l[1]),
        c = Date.now();
      return { token: i.token, expireTimeMillis: c + h, issuedAtTimeMillis: c };
    }
    function ej(e, t) {
      let { projectId: r, appId: n, apiKey: i } = e.options;
      return {
        url: `${eB}/projects/${r}/apps/${n}:exchangeDebugToken?key=${i}`,
        body: { debug_token: t },
      };
    }
    let eV = "firebase-app-check-store",
      eW = "debug-token",
      eX = null;
    function eG() {
      return (
        eX ||
        (eX = new Promise((e, t) => {
          try {
            let r = indexedDB.open("firebase-app-check-database", 1);
            ((r.onsuccess = (t) => {
              e(t.target.result);
            }),
              (r.onerror = (e) => {
                t(
                  eF.create("storage-open", {
                    originalErrorMessage: e.target.error?.message,
                  }),
                );
              }),
              (r.onupgradeneeded = (e) => {
                let t = e.target.result;
                0 === e.oldVersion &&
                  t.createObjectStore(eV, { keyPath: "compositeKey" });
              }));
          } catch (e) {
            t(eF.create("storage-open", { originalErrorMessage: e?.message }));
          }
        }))
      );
    }
    async function eZ(e, t) {
      let r = (await eG()).transaction(eV, "readwrite"),
        n = r.objectStore(eV).put({ compositeKey: e, value: t });
      return new Promise((e, t) => {
        ((n.onsuccess = (t) => {
          e();
        }),
          (r.onerror = (e) => {
            t(
              eF.create("storage-set", {
                originalErrorMessage: e.target.error?.message,
              }),
            );
          }));
      });
    }
    async function eJ(e) {
      let t = (await eG()).transaction(eV, "readonly"),
        r = t.objectStore(eV).get(e);
      return new Promise((e, n) => {
        ((r.onsuccess = (t) => {
          let r = t.target.result;
          r ? e(r.value) : e(void 0);
        }),
          (t.onerror = (e) => {
            n(
              eF.create("storage-get", {
                originalErrorMessage: e.target.error?.message,
              }),
            );
          }));
      });
    }
    function eY(e) {
      return `${e.options.appId}-${e.name}`;
    }
    let eQ = new ex.Logger("@firebase/app-check");
    async function e0(e) {
      if ((0, g.isIndexedDBAvailable)()) {
        let t;
        try {
          t = await eJ(eY(e));
        } catch (e) {
          eQ.warn(`Failed to read token from IndexedDB. Error: ${e}`);
        }
        return t;
      }
    }
    function e1(e, t) {
      if ((0, g.isIndexedDBAvailable)())
        return eZ(eY(e), t).catch((e) => {
          eQ.warn(`Failed to write token to IndexedDB. Error: ${e}`);
        });
      return Promise.resolve();
    }
    async function e2() {
      let e;
      try {
        e = await eJ(eW);
      } catch (e) {}
      if (e) return e;
      {
        let e = crypto.randomUUID();
        return (
          eZ(eW, e).catch((e) =>
            eQ.warn(`Failed to persist debug token to IndexedDB. Error: ${e}`),
          ),
          e
        );
      }
    }
    function e4() {
      return eS.enabled;
    }
    async function e6() {
      if (eS.enabled && eS.token) return eS.token.promise;
      throw Error(`
            Can't get debug token in production mode.
        `);
    }
    let e3 = { error: "UNKNOWN_ERROR" };
    async function e8(e, t = !1, r = !1) {
      let n,
        i,
        s = e.app;
      e$(s);
      let o = eM(s),
        a = o.token;
      if ((a && !tr(a) && ((o.token = void 0), (a = void 0)), !a)) {
        let e = await o.cachedTokenPromise;
        e && (tr(e) ? (a = e) : await e1(s, void 0));
      }
      if (!t && a && tr(a)) return { token: a.token };
      let l = !1;
      if (e4())
        try {
          let t = await e6();
          o.exchangeTokenPromise ||
            ((o.exchangeTokenPromise = eK(
              ej(s, t),
              e.heartbeatServiceProvider,
            ).finally(() => {
              o.exchangeTokenPromise = void 0;
            })),
            (l = !0));
          let r = await o.exchangeTokenPromise;
          return (await e1(s, r), (o.token = r), { token: r.token });
        } catch (e) {
          return (
            "appCheck/throttled" === e.code ||
            "appCheck/initial-throttle" === e.code
              ? eQ.warn(e.message)
              : r && eQ.error(e),
            tn(e)
          );
        }
      try {
        (o.exchangeTokenPromise ||
          ((o.exchangeTokenPromise = o.provider.getToken().finally(() => {
            o.exchangeTokenPromise = void 0;
          })),
          (l = !0)),
          (a = await eM(s).exchangeTokenPromise));
      } catch (e) {
        ("appCheck/throttled" === e.code ||
        "appCheck/initial-throttle" === e.code
          ? eQ.warn(e.message)
          : r && eQ.error(e),
          (i = e));
      }
      return (
        a
          ? i
            ? (n = tr(a) ? { token: a.token, internalError: i } : tn(i))
            : ((n = { token: a.token }), (o.token = a), await e1(s, a))
          : (n = tn(i)),
        l && tt(s, n),
        n
      );
    }
    async function e5(e) {
      let t = e.app;
      e$(t);
      let { provider: r } = eM(t);
      if (e4()) {
        let r = await e6(),
          { token: n } = await eK(ej(t, r), e.heartbeatServiceProvider);
        return { token: n };
      }
      {
        let { token: e } = await r.getToken();
        return { token: e };
      }
    }
    function e9(e, t, r, n) {
      let { app: i } = e,
        s = eM(i);
      if (
        ((s.tokenObservers = [
          ...s.tokenObservers,
          { next: r, error: n, type: t },
        ]),
        s.token && tr(s.token))
      ) {
        let t = s.token;
        Promise.resolve()
          .then(() => {
            (r({ token: t.token }), te(e));
          })
          .catch(() => {});
      }
      s.cachedTokenPromise.then(() => te(e));
    }
    function e7(e, t) {
      let r = eM(e),
        n = r.tokenObservers.filter((e) => e.next !== t);
      (0 === n.length &&
        r.tokenRefresher &&
        r.tokenRefresher.isRunning() &&
        r.tokenRefresher.stop(),
        (r.tokenObservers = n));
    }
    function te(e) {
      let { app: t } = e,
        r = eM(t),
        n = r.tokenRefresher;
      (n ||
        (r.tokenRefresher = n =
          (function (e) {
            let { app: t } = e;
            return new eL(
              async () => {
                let r;
                if ((r = eM(t).token ? await e8(e, !0) : await e8(e)).error)
                  throw r.error;
                if (r.internalError) throw r.internalError;
              },
              () => !0,
              () => {
                let e = eM(t);
                if (!e.token) return 0;
                {
                  let t =
                    e.token.issuedAtTimeMillis +
                    (e.token.expireTimeMillis - e.token.issuedAtTimeMillis) *
                      0.5 +
                    3e5;
                  return Math.max(
                    0,
                    (t = Math.min(t, e.token.expireTimeMillis - 3e5)) -
                      Date.now(),
                  );
                }
              },
              3e4,
              96e4,
            );
          })(e)),
        !n.isRunning() && r.isTokenAutoRefreshEnabled && n.start());
    }
    function tt(e, t) {
      for (let r of eM(e).tokenObservers)
        try {
          "EXTERNAL" === r.type && null != t.error
            ? r.error(t.error)
            : r.next(t);
        } catch (e) {}
    }
    function tr(e) {
      return e.expireTimeMillis - Date.now() > 0;
    }
    function tn(e) {
      return { token: g.base64.encodeString(JSON.stringify(e3), !1), error: e };
    }
    class ti {
      constructor(e, t) {
        ((this.app = e), (this.heartbeatServiceProvider = t));
      }
      _delete() {
        let { tokenObservers: e } = eM(this.app);
        for (let t of e) e7(this.app, t.next);
        return Promise.resolve();
      }
    }
    function ts(e, t, r, n, i) {
      r.ready(() => {
        var s, o, a, l;
        let h, c;
        ((s = e),
          (o = t),
          (a = r),
          (l = n),
          (h = a.render(l, {
            sitekey: o,
            size: "invisible",
            callback: () => {
              eM(s).reCAPTCHAState.succeeded = !0;
            },
            "error-callback": () => {
              eM(s).reCAPTCHAState.succeeded = !1;
            },
          })),
          ((c = eM(s)).reCAPTCHAState = { ...c.reCAPTCHAState, widgetId: h }),
          i.resolve(r));
      });
    }
    async function to(e) {
      e$(e);
      let t = eM(e).reCAPTCHAState,
        r = await t.initialized.promise;
      return new Promise((t, n) => {
        let i = eM(e).reCAPTCHAState;
        r.ready(() => {
          t(r.execute(i.widgetId, { action: "fire_app_check" }));
        });
      });
    }
    let ta = "app-check-internal";
    ((0, c._registerComponent)(
      new m.Component(
        "app-check",
        (e) =>
          new ti(
            e.getProvider("app").getImmediate(),
            e.getProvider("heartbeat"),
          ),
        "PUBLIC",
      )
        .setInstantiationMode("EXPLICIT")
        .setInstanceCreatedCallback((e, t, r) => {
          e.getProvider(ta).initialize();
        }),
    ),
      (0, c._registerComponent)(
        new m.Component(
          ta,
          (e) => {
            var t;
            return (
              (t = e.getProvider("app-check").getImmediate()),
              {
                getToken: (e) => e8(t, e),
                getLimitedUseToken: () => e5(t),
                addTokenListener: (e) => e9(t, "INTERNAL", e),
                removeTokenListener: (e) => e7(t.app, e),
              }
            );
          },
          "PUBLIC",
        ).setInstantiationMode("EXPLICIT"),
      ),
      (0, c.registerVersion)("@firebase/app-check", "0.11.3"));
    let tl = {
        apiKey: "AIzaSyBqNXgRQXyDmTWEZE5Fs96-YvidB_hKclI",
        authDomain: "estudios-mvp.firebaseapp.com",
        projectId: "estudios-mvp",
        storageBucket: "estudios-mvp.appspot.com",
        messagingSenderId: "703465427895",
        appId: "1:703465427895:web:42b6f9fe58bf526f0d4e32",
      },
      th = !!tl.apiKey && !!tl.storageBucket;
    if (
      (th ||
        console.warn(
          "WARNING: Falta configuracion de Firebase en .env.local. Entrando en Modo Demo.",
        ),
      th)
    )
      try {
        ((t = (0, c.getApps)().length
          ? (0, c.getApp)()
          : (0, c.initializeApp)(tl)),
          (r = (0, u.getAuth)(t)));
        try {
          n = (0, _.aZ)(t, {
            experimentalAutoDetectLongPolling: !0,
            localCache: (0, f.persistentLocalCache)({
              tabManager: (0, f.persistentMultipleTabManager)(),
            }),
          });
        } catch (e) {
          n = (0, p.aX)(t);
        }
        i = eU(t);
        {
          let e = h.default.env.NEXT_PUBLIC_RECAPTCHA_V3_SITE_KEY;
          if (e)
            try {
              !(function (e = (0, c.getApp)(), t) {
                e = (0, g.getModularInstance)(e);
                let r = (0, c._getProvider)(e, "app-check");
                if (
                  (eS.initialized ||
                    (function () {
                      let e = (0, g.getGlobal)();
                      if (
                        ((eS.initialized = !0),
                        "string" != typeof e.FIREBASE_APPCHECK_DEBUG_TOKEN &&
                          !0 !== e.FIREBASE_APPCHECK_DEBUG_TOKEN)
                      )
                        return;
                      eS.enabled = !0;
                      let t = new g.Deferred();
                      ((eS.token = t),
                        "string" == typeof e.FIREBASE_APPCHECK_DEBUG_TOKEN
                          ? t.resolve(e.FIREBASE_APPCHECK_DEBUG_TOKEN)
                          : t.resolve(e2()));
                    })(),
                  e4() &&
                    e6().then((e) =>
                      console.log(
                        `App Check debug token: ${e}. You will need to add it to your app's App Check settings in the Firebase console for it to work.`,
                      ),
                    ),
                  r.isInitialized())
                ) {
                  r.getImmediate();
                  let n = r.getOptions();
                  if (
                    n.isTokenAutoRefreshEnabled ===
                      t.isTokenAutoRefreshEnabled &&
                    n.provider.isEqual(t.provider)
                  )
                    return;
                  throw eF.create("already-initialized", { appName: e.name });
                }
                let n = r.initialize({ options: t });
                ((function (e, t, r = !1) {
                  var n;
                  let i = ((n = { ...eD }), eN.set(e, n), eN.get(e));
                  ((i.activated = !0),
                    (i.provider = t),
                    (i.cachedTokenPromise = e0(e).then(
                      (t) => (
                        t &&
                          tr(t) &&
                          ((i.token = t), tt(e, { token: t.token })),
                        t
                      ),
                    )),
                    (i.isTokenAutoRefreshEnabled =
                      r && e.automaticDataCollectionEnabled),
                    !e.automaticDataCollectionEnabled &&
                      r &&
                      eQ.warn(
                        "`isTokenAutoRefreshEnabled` is true but `automaticDataCollectionEnabled` was set to false during `initializeApp()`. This blocks automatic token refresh.",
                      ),
                    i.provider.initialize(e));
                })(e, t.provider, t.isTokenAutoRefreshEnabled),
                  eM(e).isTokenAutoRefreshEnabled &&
                    e9(n, "INTERNAL", () => {}));
              })(t, {
                provider: new (class e {
                  constructor(e) {
                    ((this._siteKey = e), (this._throttleData = null));
                  }
                  async getToken() {
                    let e;
                    var t = this._throttleData;
                    if (t && Date.now() - t.allowRequestsAfter <= 0)
                      throw eF.create("throttled", {
                        time: eH(t.allowRequestsAfter - Date.now()),
                        httpStatus: t.httpStatus,
                      });
                    let r = await to(this._app).catch((e) => {
                      throw eF.create("recaptcha-error");
                    });
                    if (!eM(this._app).reCAPTCHAState?.succeeded)
                      throw eF.create("recaptcha-error");
                    try {
                      e = await eK(
                        (function (e, t) {
                          let { projectId: r, appId: n, apiKey: i } = e.options;
                          return {
                            url: `${eB}/projects/${r}/apps/${n}:exchangeRecaptchaV3Token?key=${i}`,
                            body: { recaptcha_v3_token: t },
                          };
                        })(this._app, r),
                        this._heartbeatServiceProvider,
                      );
                    } catch (e) {
                      if (e.code?.includes("fetch-status-error"))
                        throw (
                          (this._throttleData = (function (e, t) {
                            if (404 === e || 403 === e)
                              return {
                                backoffCount: 1,
                                allowRequestsAfter: Date.now() + 864e5,
                                httpStatus: e,
                              };
                            {
                              let r = t ? t.backoffCount : 0,
                                n = (0, g.calculateBackoffMillis)(r, 1e3, 2);
                              return {
                                backoffCount: r + 1,
                                allowRequestsAfter: Date.now() + n,
                                httpStatus: e,
                              };
                            }
                          })(
                            Number(e.customData?.httpStatus),
                            this._throttleData,
                          )),
                          eF.create("initial-throttle", {
                            time: eH(
                              this._throttleData.allowRequestsAfter -
                                Date.now(),
                            ),
                            httpStatus: this._throttleData.httpStatus,
                          })
                        );
                      throw e;
                    }
                    return ((this._throttleData = null), e);
                  }
                  initialize(e) {
                    var t, r, n;
                    let i, s, o, a, l, h;
                    ((this._app = e),
                      (this._heartbeatServiceProvider = (0, c._getProvider)(
                        e,
                        "heartbeat",
                      )));
                    ((t = this._siteKey),
                    (i = new g.Deferred()),
                    (eM(e).reCAPTCHAState = { initialized: i }),
                    (r = e),
                    (a = `fire_app_check_${r.name}`),
                    ((l = document.createElement("div")).id = a),
                    (l.style.display = "none"),
                    document.body.appendChild(l),
                    (s = a),
                    (o = ez(!1))
                      ? ts(e, t, o, s, i)
                      : ((n = () => {
                          let r = ez(!1);
                          if (!r) throw Error("no recaptcha");
                          ts(e, t, r, s, i);
                        }),
                        ((h = document.createElement("script")).src =
                          "https://www.google.com/recaptcha/api.js"),
                        (h.onload = n),
                        document.head.appendChild(h)),
                    i.promise).catch(() => {});
                  }
                  isEqual(t) {
                    return t instanceof e && this._siteKey === t._siteKey;
                  }
                })(e),
                isTokenAutoRefreshEnabled: !0,
              });
            } catch (e) {
              console.warn("[firebase] No se pudo inicializar App Check:", e);
            }
        }
      } catch (e) {
        (console.warn(
          "WARNING: Error al inicializar Firebase. Entrando en Modo Demo.",
          e,
        ),
          (t = void 0));
      }
    let tc = !!n,
      tu = r || {},
      td = n || {},
      tp = i || {},
      t_ = t ? new d.Y() : {};
    e.s(
      [
        "auth",
        0,
        tu,
        "db",
        0,
        td,
        "googleProvider",
        0,
        t_,
        "isFirebaseReady",
        0,
        tc,
        "storage",
        0,
        tp,
      ],
      959141,
    );
  },
]);
