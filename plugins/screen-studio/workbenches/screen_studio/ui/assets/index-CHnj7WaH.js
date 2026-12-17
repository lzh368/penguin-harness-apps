(function () {
  const a = document.createElement("link").relList;
  if (a && a.supports && a.supports("modulepreload")) return;
  for (const v of document.querySelectorAll('link[rel="modulepreload"]')) k(v);
  new MutationObserver((v) => {
    for (const h of v)
      if (h.type === "childList")
        for (const I of h.addedNodes)
          I.tagName === "LINK" && I.rel === "modulepreload" && k(I);
  }).observe(document, { childList: !0, subtree: !0 });
  function d(v) {
    const h = {};
    return (
      v.integrity && (h.integrity = v.integrity),
      v.referrerPolicy && (h.referrerPolicy = v.referrerPolicy),
      v.crossOrigin === "use-credentials"
        ? (h.credentials = "include")
        : v.crossOrigin === "anonymous"
          ? (h.credentials = "omit")
          : (h.credentials = "same-origin"),
      h
    );
  }
  function k(v) {
    if (v.ep) return;
    v.ep = !0;
    const h = d(v);
    fetch(v.href, h);
  }
})();
function Nc(u) {
  return u && u.__esModule && Object.prototype.hasOwnProperty.call(u, "default")
    ? u.default
    : u;
}
var Is = { exports: {} },
  Vl = {},
  Ls = { exports: {} },
  be = {};
/**
 * @license React
 * react.production.min.js
 *
 * Copyright (c) Facebook, Inc. and its affiliates.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */ var ic;
function uf() {
  if (ic) return be;
  ic = 1;
  var u = Symbol.for("react.element"),
    a = Symbol.for("react.portal"),
    d = Symbol.for("react.fragment"),
    k = Symbol.for("react.strict_mode"),
    v = Symbol.for("react.profiler"),
    h = Symbol.for("react.provider"),
    I = Symbol.for("react.context"),
    A = Symbol.for("react.forward_ref"),
    g = Symbol.for("react.suspense"),
    F = Symbol.for("react.memo"),
    b = Symbol.for("react.lazy"),
    C = Symbol.iterator;
  function R(c) {
    return c === null || typeof c != "object"
      ? null
      : ((c = (C && c[C]) || c["@@iterator"]),
        typeof c == "function" ? c : null);
  }
  var H = {
      isMounted: function () {
        return !1;
      },
      enqueueForceUpdate: function () {},
      enqueueReplaceState: function () {},
      enqueueSetState: function () {},
    },
    pe = Object.assign,
    O = {};
  function B(c, y, q) {
    ((this.props = c),
      (this.context = y),
      (this.refs = O),
      (this.updater = q || H));
  }
  ((B.prototype.isReactComponent = {}),
    (B.prototype.setState = function (c, y) {
      if (typeof c != "object" && typeof c != "function" && c != null)
        throw Error(
          "setState(...): takes an object of state variables to update or a function which returns an object of state variables.",
        );
      this.updater.enqueueSetState(this, c, y, "setState");
    }),
    (B.prototype.forceUpdate = function (c) {
      this.updater.enqueueForceUpdate(this, c, "forceUpdate");
    }));
  function re() {}
  re.prototype = B.prototype;
  function oe(c, y, q) {
    ((this.props = c),
      (this.context = y),
      (this.refs = O),
      (this.updater = q || H));
  }
  var ke = (oe.prototype = new re());
  ((ke.constructor = oe), pe(ke, B.prototype), (ke.isPureReactComponent = !0));
  var te = Array.isArray,
    ce = Object.prototype.hasOwnProperty,
    Be = { current: null },
    Re = { key: !0, ref: !0, __self: !0, __source: !0 };
  function se(c, y, q) {
    var ae,
      he = {},
      we = null,
      Pe = null;
    if (y != null)
      for (ae in (y.ref !== void 0 && (Pe = y.ref),
      y.key !== void 0 && (we = "" + y.key),
      y))
        ce.call(y, ae) && !Re.hasOwnProperty(ae) && (he[ae] = y[ae]);
    var Oe = arguments.length - 2;
    if (Oe === 1) he.children = q;
    else if (1 < Oe) {
      for (var Qe = Array(Oe), G = 0; G < Oe; G++) Qe[G] = arguments[G + 2];
      he.children = Qe;
    }
    if (c && c.defaultProps)
      for (ae in ((Oe = c.defaultProps), Oe))
        he[ae] === void 0 && (he[ae] = Oe[ae]);
    return {
      $$typeof: u,
      type: c,
      key: we,
      ref: Pe,
      props: he,
      _owner: Be.current,
    };
  }
  function Ae(c, y) {
    return {
      $$typeof: u,
      type: c.type,
      key: y,
      ref: c.ref,
      props: c.props,
      _owner: c._owner,
    };
  }
  function me(c) {
    return typeof c == "object" && c !== null && c.$$typeof === u;
  }
  function ye(c) {
    var y = { "=": "=0", ":": "=2" };
    return (
      "$" +
      c.replace(/[=:]/g, function (q) {
        return y[q];
      })
    );
  }
  var _e = /\/+/g;
  function xe(c, y) {
    return typeof c == "object" && c !== null && c.key != null
      ? ye("" + c.key)
      : y.toString(36);
  }
  function Ue(c, y, q, ae, he) {
    var we = typeof c;
    (we === "undefined" || we === "boolean") && (c = null);
    var Pe = !1;
    if (c === null) Pe = !0;
    else
      switch (we) {
        case "string":
        case "number":
          Pe = !0;
          break;
        case "object":
          switch (c.$$typeof) {
            case u:
            case a:
              Pe = !0;
          }
      }
    if (Pe)
      return (
        (Pe = c),
        (he = he(Pe)),
        (c = ae === "" ? "." + xe(Pe, 0) : ae),
        te(he)
          ? ((q = ""),
            c != null && (q = c.replace(_e, "$&/") + "/"),
            Ue(he, y, q, "", function (G) {
              return G;
            }))
          : he != null &&
            (me(he) &&
              (he = Ae(
                he,
                q +
                  (!he.key || (Pe && Pe.key === he.key)
                    ? ""
                    : ("" + he.key).replace(_e, "$&/") + "/") +
                  c,
              )),
            y.push(he)),
        1
      );
    if (((Pe = 0), (ae = ae === "" ? "." : ae + ":"), te(c)))
      for (var Oe = 0; Oe < c.length; Oe++) {
        we = c[Oe];
        var Qe = ae + xe(we, Oe);
        Pe += Ue(we, y, q, Qe, he);
      }
    else if (((Qe = R(c)), typeof Qe == "function"))
      for (c = Qe.call(c), Oe = 0; !(we = c.next()).done;)
        ((we = we.value),
          (Qe = ae + xe(we, Oe++)),
          (Pe += Ue(we, y, q, Qe, he)));
    else if (we === "object")
      throw (
        (y = String(c)),
        Error(
          "Objects are not valid as a React child (found: " +
            (y === "[object Object]"
              ? "object with keys {" + Object.keys(c).join(", ") + "}"
              : y) +
            "). If you meant to render a collection of children, use an array instead.",
        )
      );
    return Pe;
  }
  function st(c, y, q) {
    if (c == null) return c;
    var ae = [],
      he = 0;
    return (
      Ue(c, ae, "", "", function (we) {
        return y.call(q, we, he++);
      }),
      ae
    );
  }
  function _(c) {
    if (c._status === -1) {
      var y = c._result;
      ((y = y()),
        y.then(
          function (q) {
            (c._status === 0 || c._status === -1) &&
              ((c._status = 1), (c._result = q));
          },
          function (q) {
            (c._status === 0 || c._status === -1) &&
              ((c._status = 2), (c._result = q));
          },
        ),
        c._status === -1 && ((c._status = 0), (c._result = y)));
    }
    if (c._status === 1) return c._result.default;
    throw c._result;
  }
  var ie = { current: null },
    z = { transition: null },
    Q = {
      ReactCurrentDispatcher: ie,
      ReactCurrentBatchConfig: z,
      ReactCurrentOwner: Be,
    };
  function L() {
    throw Error("act(...) is not supported in production builds of React.");
  }
  return (
    (be.Children = {
      map: st,
      forEach: function (c, y, q) {
        st(
          c,
          function () {
            y.apply(this, arguments);
          },
          q,
        );
      },
      count: function (c) {
        var y = 0;
        return (
          st(c, function () {
            y++;
          }),
          y
        );
      },
      toArray: function (c) {
        return (
          st(c, function (y) {
            return y;
          }) || []
        );
      },
      only: function (c) {
        if (!me(c))
          throw Error(
            "React.Children.only expected to receive a single React element child.",
          );
        return c;
      },
    }),
    (be.Component = B),
    (be.Fragment = d),
    (be.Profiler = v),
    (be.PureComponent = oe),
    (be.StrictMode = k),
    (be.Suspense = g),
    (be.__SECRET_INTERNALS_DO_NOT_USE_OR_YOU_WILL_BE_FIRED = Q),
    (be.act = L),
    (be.cloneElement = function (c, y, q) {
      if (c == null)
        throw Error(
          "React.cloneElement(...): The argument must be a React element, but you passed " +
            c +
            ".",
        );
      var ae = pe({}, c.props),
        he = c.key,
        we = c.ref,
        Pe = c._owner;
      if (y != null) {
        if (
          (y.ref !== void 0 && ((we = y.ref), (Pe = Be.current)),
          y.key !== void 0 && (he = "" + y.key),
          c.type && c.type.defaultProps)
        )
          var Oe = c.type.defaultProps;
        for (Qe in y)
          ce.call(y, Qe) &&
            !Re.hasOwnProperty(Qe) &&
            (ae[Qe] = y[Qe] === void 0 && Oe !== void 0 ? Oe[Qe] : y[Qe]);
      }
      var Qe = arguments.length - 2;
      if (Qe === 1) ae.children = q;
      else if (1 < Qe) {
        Oe = Array(Qe);
        for (var G = 0; G < Qe; G++) Oe[G] = arguments[G + 2];
        ae.children = Oe;
      }
      return {
        $$typeof: u,
        type: c.type,
        key: he,
        ref: we,
        props: ae,
        _owner: Pe,
      };
    }),
    (be.createContext = function (c) {
      return (
        (c = {
          $$typeof: I,
          _currentValue: c,
          _currentValue2: c,
          _threadCount: 0,
          Provider: null,
          Consumer: null,
          _defaultValue: null,
          _globalName: null,
        }),
        (c.Provider = { $$typeof: h, _context: c }),
        (c.Consumer = c)
      );
    }),
    (be.createElement = se),
    (be.createFactory = function (c) {
      var y = se.bind(null, c);
      return ((y.type = c), y);
    }),
    (be.createRef = function () {
      return { current: null };
    }),
    (be.forwardRef = function (c) {
      return { $$typeof: A, render: c };
    }),
    (be.isValidElement = me),
    (be.lazy = function (c) {
      return { $$typeof: b, _payload: { _status: -1, _result: c }, _init: _ };
    }),
    (be.memo = function (c, y) {
      return { $$typeof: F, type: c, compare: y === void 0 ? null : y };
    }),
    (be.startTransition = function (c) {
      var y = z.transition;
      z.transition = {};
      try {
        c();
      } finally {
        z.transition = y;
      }
    }),
    (be.unstable_act = L),
    (be.useCallback = function (c, y) {
      return ie.current.useCallback(c, y);
    }),
    (be.useContext = function (c) {
      return ie.current.useContext(c);
    }),
    (be.useDebugValue = function () {}),
    (be.useDeferredValue = function (c) {
      return ie.current.useDeferredValue(c);
    }),
    (be.useEffect = function (c, y) {
      return ie.current.useEffect(c, y);
    }),
    (be.useId = function () {
      return ie.current.useId();
    }),
    (be.useImperativeHandle = function (c, y, q) {
      return ie.current.useImperativeHandle(c, y, q);
    }),
    (be.useInsertionEffect = function (c, y) {
      return ie.current.useInsertionEffect(c, y);
    }),
    (be.useLayoutEffect = function (c, y) {
      return ie.current.useLayoutEffect(c, y);
    }),
    (be.useMemo = function (c, y) {
      return ie.current.useMemo(c, y);
    }),
    (be.useReducer = function (c, y, q) {
      return ie.current.useReducer(c, y, q);
    }),
    (be.useRef = function (c) {
      return ie.current.useRef(c);
    }),
    (be.useState = function (c) {
      return ie.current.useState(c);
    }),
    (be.useSyncExternalStore = function (c, y, q) {
      return ie.current.useSyncExternalStore(c, y, q);
    }),
    (be.useTransition = function () {
      return ie.current.useTransition();
    }),
    (be.version = "18.3.1"),
    be
  );
}
var sc;
function Vs() {
  return (sc || ((sc = 1), (Ls.exports = uf())), Ls.exports);
}
/**
 * @license React
 * react-jsx-runtime.production.min.js
 *
 * Copyright (c) Facebook, Inc. and its affiliates.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */ var ac;
function cf() {
  if (ac) return Vl;
  ac = 1;
  var u = Vs(),
    a = Symbol.for("react.element"),
    d = Symbol.for("react.fragment"),
    k = Object.prototype.hasOwnProperty,
    v = u.__SECRET_INTERNALS_DO_NOT_USE_OR_YOU_WILL_BE_FIRED.ReactCurrentOwner,
    h = { key: !0, ref: !0, __self: !0, __source: !0 };
  function I(A, g, F) {
    var b,
      C = {},
      R = null,
      H = null;
    (F !== void 0 && (R = "" + F),
      g.key !== void 0 && (R = "" + g.key),
      g.ref !== void 0 && (H = g.ref));
    for (b in g) k.call(g, b) && !h.hasOwnProperty(b) && (C[b] = g[b]);
    if (A && A.defaultProps)
      for (b in ((g = A.defaultProps), g)) C[b] === void 0 && (C[b] = g[b]);
    return {
      $$typeof: a,
      type: A,
      key: R,
      ref: H,
      props: C,
      _owner: v.current,
    };
  }
  return ((Vl.Fragment = d), (Vl.jsx = I), (Vl.jsxs = I), Vl);
}
var uc;
function df() {
  return (uc || ((uc = 1), (Is.exports = cf())), Is.exports);
}
var s = df(),
  dl = Vs();
const M = Nc(dl);
var qo = {},
  Ds = { exports: {} },
  en = {},
  Fs = { exports: {} },
  As = {};
/**
 * @license React
 * scheduler.production.min.js
 *
 * Copyright (c) Facebook, Inc. and its affiliates.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */ var cc;
function ff() {
  return (
    cc ||
      ((cc = 1),
      (function (u) {
        function a(z, Q) {
          var L = z.length;
          z.push(Q);
          e: for (; 0 < L;) {
            var c = (L - 1) >>> 1,
              y = z[c];
            if (0 < v(y, Q)) ((z[c] = Q), (z[L] = y), (L = c));
            else break e;
          }
        }
        function d(z) {
          return z.length === 0 ? null : z[0];
        }
        function k(z) {
          if (z.length === 0) return null;
          var Q = z[0],
            L = z.pop();
          if (L !== Q) {
            z[0] = L;
            e: for (var c = 0, y = z.length, q = y >>> 1; c < q;) {
              var ae = 2 * (c + 1) - 1,
                he = z[ae],
                we = ae + 1,
                Pe = z[we];
              if (0 > v(he, L))
                we < y && 0 > v(Pe, he)
                  ? ((z[c] = Pe), (z[we] = L), (c = we))
                  : ((z[c] = he), (z[ae] = L), (c = ae));
              else if (we < y && 0 > v(Pe, L))
                ((z[c] = Pe), (z[we] = L), (c = we));
              else break e;
            }
          }
          return Q;
        }
        function v(z, Q) {
          var L = z.sortIndex - Q.sortIndex;
          return L !== 0 ? L : z.id - Q.id;
        }
        if (
          typeof performance == "object" &&
          typeof performance.now == "function"
        ) {
          var h = performance;
          u.unstable_now = function () {
            return h.now();
          };
        } else {
          var I = Date,
            A = I.now();
          u.unstable_now = function () {
            return I.now() - A;
          };
        }
        var g = [],
          F = [],
          b = 1,
          C = null,
          R = 3,
          H = !1,
          pe = !1,
          O = !1,
          B = typeof setTimeout == "function" ? setTimeout : null,
          re = typeof clearTimeout == "function" ? clearTimeout : null,
          oe = typeof setImmediate < "u" ? setImmediate : null;
        typeof navigator < "u" &&
          navigator.scheduling !== void 0 &&
          navigator.scheduling.isInputPending !== void 0 &&
          navigator.scheduling.isInputPending.bind(navigator.scheduling);
        function ke(z) {
          for (var Q = d(F); Q !== null;) {
            if (Q.callback === null) k(F);
            else if (Q.startTime <= z)
              (k(F), (Q.sortIndex = Q.expirationTime), a(g, Q));
            else break;
            Q = d(F);
          }
        }
        function te(z) {
          if (((O = !1), ke(z), !pe))
            if (d(g) !== null) ((pe = !0), _(ce));
            else {
              var Q = d(F);
              Q !== null && ie(te, Q.startTime - z);
            }
        }
        function ce(z, Q) {
          ((pe = !1), O && ((O = !1), re(se), (se = -1)), (H = !0));
          var L = R;
          try {
            for (
              ke(Q), C = d(g);
              C !== null && (!(C.expirationTime > Q) || (z && !ye()));
            ) {
              var c = C.callback;
              if (typeof c == "function") {
                ((C.callback = null), (R = C.priorityLevel));
                var y = c(C.expirationTime <= Q);
                ((Q = u.unstable_now()),
                  typeof y == "function"
                    ? (C.callback = y)
                    : C === d(g) && k(g),
                  ke(Q));
              } else k(g);
              C = d(g);
            }
            if (C !== null) var q = !0;
            else {
              var ae = d(F);
              (ae !== null && ie(te, ae.startTime - Q), (q = !1));
            }
            return q;
          } finally {
            ((C = null), (R = L), (H = !1));
          }
        }
        var Be = !1,
          Re = null,
          se = -1,
          Ae = 5,
          me = -1;
        function ye() {
          return !(u.unstable_now() - me < Ae);
        }
        function _e() {
          if (Re !== null) {
            var z = u.unstable_now();
            me = z;
            var Q = !0;
            try {
              Q = Re(!0, z);
            } finally {
              Q ? xe() : ((Be = !1), (Re = null));
            }
          } else Be = !1;
        }
        var xe;
        if (typeof oe == "function")
          xe = function () {
            oe(_e);
          };
        else if (typeof MessageChannel < "u") {
          var Ue = new MessageChannel(),
            st = Ue.port2;
          ((Ue.port1.onmessage = _e),
            (xe = function () {
              st.postMessage(null);
            }));
        } else
          xe = function () {
            B(_e, 0);
          };
        function _(z) {
          ((Re = z), Be || ((Be = !0), xe()));
        }
        function ie(z, Q) {
          se = B(function () {
            z(u.unstable_now());
          }, Q);
        }
        ((u.unstable_IdlePriority = 5),
          (u.unstable_ImmediatePriority = 1),
          (u.unstable_LowPriority = 4),
          (u.unstable_NormalPriority = 3),
          (u.unstable_Profiling = null),
          (u.unstable_UserBlockingPriority = 2),
          (u.unstable_cancelCallback = function (z) {
            z.callback = null;
          }),
          (u.unstable_continueExecution = function () {
            pe || H || ((pe = !0), _(ce));
          }),
          (u.unstable_forceFrameRate = function (z) {
            0 > z || 125 < z
              ? console.error(
                  "forceFrameRate takes a positive int between 0 and 125, forcing frame rates higher than 125 fps is not supported",
                )
              : (Ae = 0 < z ? Math.floor(1e3 / z) : 5);
          }),
          (u.unstable_getCurrentPriorityLevel = function () {
            return R;
          }),
          (u.unstable_getFirstCallbackNode = function () {
            return d(g);
          }),
          (u.unstable_next = function (z) {
            switch (R) {
              case 1:
              case 2:
              case 3:
                var Q = 3;
                break;
              default:
                Q = R;
            }
            var L = R;
            R = Q;
            try {
              return z();
            } finally {
              R = L;
            }
          }),
          (u.unstable_pauseExecution = function () {}),
          (u.unstable_requestPaint = function () {}),
          (u.unstable_runWithPriority = function (z, Q) {
            switch (z) {
              case 1:
              case 2:
              case 3:
              case 4:
              case 5:
                break;
              default:
                z = 3;
            }
            var L = R;
            R = z;
            try {
              return Q();
            } finally {
              R = L;
            }
          }),
          (u.unstable_scheduleCallback = function (z, Q, L) {
            var c = u.unstable_now();
            switch (
              (typeof L == "object" && L !== null
                ? ((L = L.delay),
                  (L = typeof L == "number" && 0 < L ? c + L : c))
                : (L = c),
              z)
            ) {
              case 1:
                var y = -1;
                break;
              case 2:
                y = 250;
                break;
              case 5:
                y = 1073741823;
                break;
              case 4:
                y = 1e4;
                break;
              default:
                y = 5e3;
            }
            return (
              (y = L + y),
              (z = {
                id: b++,
                callback: Q,
                priorityLevel: z,
                startTime: L,
                expirationTime: y,
                sortIndex: -1,
              }),
              L > c
                ? ((z.sortIndex = L),
                  a(F, z),
                  d(g) === null &&
                    z === d(F) &&
                    (O ? (re(se), (se = -1)) : (O = !0), ie(te, L - c)))
                : ((z.sortIndex = y), a(g, z), pe || H || ((pe = !0), _(ce))),
              z
            );
          }),
          (u.unstable_shouldYield = ye),
          (u.unstable_wrapCallback = function (z) {
            var Q = R;
            return function () {
              var L = R;
              R = Q;
              try {
                return z.apply(this, arguments);
              } finally {
                R = L;
              }
            };
          }));
      })(As)),
    As
  );
}
var dc;
function pf() {
  return (dc || ((dc = 1), (Fs.exports = ff())), Fs.exports);
}
/**
 * @license React
 * react-dom.production.min.js
 *
 * Copyright (c) Facebook, Inc. and its affiliates.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */ var fc;
function mf() {
  if (fc) return en;
  fc = 1;
  var u = Vs(),
    a = pf();
  function d(e) {
    for (
      var t = "https://reactjs.org/docs/error-decoder.html?invariant=" + e,
        n = 1;
      n < arguments.length;
      n++
    )
      t += "&args[]=" + encodeURIComponent(arguments[n]);
    return (
      "Minified React error #" +
      e +
      "; visit " +
      t +
      " for the full message or use the non-minified dev environment for full errors and additional helpful warnings."
    );
  }
  var k = new Set(),
    v = {};
  function h(e, t) {
    (I(e, t), I(e + "Capture", t));
  }
  function I(e, t) {
    for (v[e] = t, e = 0; e < t.length; e++) k.add(t[e]);
  }
  var A = !(
      typeof window > "u" ||
      typeof window.document > "u" ||
      typeof window.document.createElement > "u"
    ),
    g = Object.prototype.hasOwnProperty,
    F =
      /^[:A-Z_a-z\u00C0-\u00D6\u00D8-\u00F6\u00F8-\u02FF\u0370-\u037D\u037F-\u1FFF\u200C-\u200D\u2070-\u218F\u2C00-\u2FEF\u3001-\uD7FF\uF900-\uFDCF\uFDF0-\uFFFD][:A-Z_a-z\u00C0-\u00D6\u00D8-\u00F6\u00F8-\u02FF\u0370-\u037D\u037F-\u1FFF\u200C-\u200D\u2070-\u218F\u2C00-\u2FEF\u3001-\uD7FF\uF900-\uFDCF\uFDF0-\uFFFD\-.0-9\u00B7\u0300-\u036F\u203F-\u2040]*$/,
    b = {},
    C = {};
  function R(e) {
    return g.call(C, e)
      ? !0
      : g.call(b, e)
        ? !1
        : F.test(e)
          ? (C[e] = !0)
          : ((b[e] = !0), !1);
  }
  function H(e, t, n, r) {
    if (n !== null && n.type === 0) return !1;
    switch (typeof t) {
      case "function":
      case "symbol":
        return !0;
      case "boolean":
        return r
          ? !1
          : n !== null
            ? !n.acceptsBooleans
            : ((e = e.toLowerCase().slice(0, 5)),
              e !== "data-" && e !== "aria-");
      default:
        return !1;
    }
  }
  function pe(e, t, n, r) {
    if (t === null || typeof t > "u" || H(e, t, n, r)) return !0;
    if (r) return !1;
    if (n !== null)
      switch (n.type) {
        case 3:
          return !t;
        case 4:
          return t === !1;
        case 5:
          return isNaN(t);
        case 6:
          return isNaN(t) || 1 > t;
      }
    return !1;
  }
  function O(e, t, n, r, l, o, i) {
    ((this.acceptsBooleans = t === 2 || t === 3 || t === 4),
      (this.attributeName = r),
      (this.attributeNamespace = l),
      (this.mustUseProperty = n),
      (this.propertyName = e),
      (this.type = t),
      (this.sanitizeURL = o),
      (this.removeEmptyString = i));
  }
  var B = {};
  ("children dangerouslySetInnerHTML defaultValue defaultChecked innerHTML suppressContentEditableWarning suppressHydrationWarning style"
    .split(" ")
    .forEach(function (e) {
      B[e] = new O(e, 0, !1, e, null, !1, !1);
    }),
    [
      ["acceptCharset", "accept-charset"],
      ["className", "class"],
      ["htmlFor", "for"],
      ["httpEquiv", "http-equiv"],
    ].forEach(function (e) {
      var t = e[0];
      B[t] = new O(t, 1, !1, e[1], null, !1, !1);
    }),
    ["contentEditable", "draggable", "spellCheck", "value"].forEach(
      function (e) {
        B[e] = new O(e, 2, !1, e.toLowerCase(), null, !1, !1);
      },
    ),
    [
      "autoReverse",
      "externalResourcesRequired",
      "focusable",
      "preserveAlpha",
    ].forEach(function (e) {
      B[e] = new O(e, 2, !1, e, null, !1, !1);
    }),
    "allowFullScreen async autoFocus autoPlay controls default defer disabled disablePictureInPicture disableRemotePlayback formNoValidate hidden loop noModule noValidate open playsInline readOnly required reversed scoped seamless itemScope"
      .split(" ")
      .forEach(function (e) {
        B[e] = new O(e, 3, !1, e.toLowerCase(), null, !1, !1);
      }),
    ["checked", "multiple", "muted", "selected"].forEach(function (e) {
      B[e] = new O(e, 3, !0, e, null, !1, !1);
    }),
    ["capture", "download"].forEach(function (e) {
      B[e] = new O(e, 4, !1, e, null, !1, !1);
    }),
    ["cols", "rows", "size", "span"].forEach(function (e) {
      B[e] = new O(e, 6, !1, e, null, !1, !1);
    }),
    ["rowSpan", "start"].forEach(function (e) {
      B[e] = new O(e, 5, !1, e.toLowerCase(), null, !1, !1);
    }));
  var re = /[\-:]([a-z])/g;
  function oe(e) {
    return e[1].toUpperCase();
  }
  ("accent-height alignment-baseline arabic-form baseline-shift cap-height clip-path clip-rule color-interpolation color-interpolation-filters color-profile color-rendering dominant-baseline enable-background fill-opacity fill-rule flood-color flood-opacity font-family font-size font-size-adjust font-stretch font-style font-variant font-weight glyph-name glyph-orientation-horizontal glyph-orientation-vertical horiz-adv-x horiz-origin-x image-rendering letter-spacing lighting-color marker-end marker-mid marker-start overline-position overline-thickness paint-order panose-1 pointer-events rendering-intent shape-rendering stop-color stop-opacity strikethrough-position strikethrough-thickness stroke-dasharray stroke-dashoffset stroke-linecap stroke-linejoin stroke-miterlimit stroke-opacity stroke-width text-anchor text-decoration text-rendering underline-position underline-thickness unicode-bidi unicode-range units-per-em v-alphabetic v-hanging v-ideographic v-mathematical vector-effect vert-adv-y vert-origin-x vert-origin-y word-spacing writing-mode xmlns:xlink x-height"
    .split(" ")
    .forEach(function (e) {
      var t = e.replace(re, oe);
      B[t] = new O(t, 1, !1, e, null, !1, !1);
    }),
    "xlink:actuate xlink:arcrole xlink:role xlink:show xlink:title xlink:type"
      .split(" ")
      .forEach(function (e) {
        var t = e.replace(re, oe);
        B[t] = new O(t, 1, !1, e, "http://www.w3.org/1999/xlink", !1, !1);
      }),
    ["xml:base", "xml:lang", "xml:space"].forEach(function (e) {
      var t = e.replace(re, oe);
      B[t] = new O(t, 1, !1, e, "http://www.w3.org/XML/1998/namespace", !1, !1);
    }),
    ["tabIndex", "crossOrigin"].forEach(function (e) {
      B[e] = new O(e, 1, !1, e.toLowerCase(), null, !1, !1);
    }),
    (B.xlinkHref = new O(
      "xlinkHref",
      1,
      !1,
      "xlink:href",
      "http://www.w3.org/1999/xlink",
      !0,
      !1,
    )),
    ["src", "href", "action", "formAction"].forEach(function (e) {
      B[e] = new O(e, 1, !1, e.toLowerCase(), null, !0, !0);
    }));
  function ke(e, t, n, r) {
    var l = B.hasOwnProperty(t) ? B[t] : null;
    (l !== null
      ? l.type !== 0
      : r ||
        !(2 < t.length) ||
        (t[0] !== "o" && t[0] !== "O") ||
        (t[1] !== "n" && t[1] !== "N")) &&
      (pe(t, n, l, r) && (n = null),
      r || l === null
        ? R(t) &&
          (n === null ? e.removeAttribute(t) : e.setAttribute(t, "" + n))
        : l.mustUseProperty
          ? (e[l.propertyName] = n === null ? (l.type === 3 ? !1 : "") : n)
          : ((t = l.attributeName),
            (r = l.attributeNamespace),
            n === null
              ? e.removeAttribute(t)
              : ((l = l.type),
                (n = l === 3 || (l === 4 && n === !0) ? "" : "" + n),
                r ? e.setAttributeNS(r, t, n) : e.setAttribute(t, n))));
  }
  var te = u.__SECRET_INTERNALS_DO_NOT_USE_OR_YOU_WILL_BE_FIRED,
    ce = Symbol.for("react.element"),
    Be = Symbol.for("react.portal"),
    Re = Symbol.for("react.fragment"),
    se = Symbol.for("react.strict_mode"),
    Ae = Symbol.for("react.profiler"),
    me = Symbol.for("react.provider"),
    ye = Symbol.for("react.context"),
    _e = Symbol.for("react.forward_ref"),
    xe = Symbol.for("react.suspense"),
    Ue = Symbol.for("react.suspense_list"),
    st = Symbol.for("react.memo"),
    _ = Symbol.for("react.lazy"),
    ie = Symbol.for("react.offscreen"),
    z = Symbol.iterator;
  function Q(e) {
    return e === null || typeof e != "object"
      ? null
      : ((e = (z && e[z]) || e["@@iterator"]),
        typeof e == "function" ? e : null);
  }
  var L = Object.assign,
    c;
  function y(e) {
    if (c === void 0)
      try {
        throw Error();
      } catch (n) {
        var t = n.stack.trim().match(/\n( *(at )?)/);
        c = (t && t[1]) || "";
      }
    return (
      `
` +
      c +
      e
    );
  }
  var q = !1;
  function ae(e, t) {
    if (!e || q) return "";
    q = !0;
    var n = Error.prepareStackTrace;
    Error.prepareStackTrace = void 0;
    try {
      if (t)
        if (
          ((t = function () {
            throw Error();
          }),
          Object.defineProperty(t.prototype, "props", {
            set: function () {
              throw Error();
            },
          }),
          typeof Reflect == "object" && Reflect.construct)
        ) {
          try {
            Reflect.construct(t, []);
          } catch (S) {
            var r = S;
          }
          Reflect.construct(e, [], t);
        } else {
          try {
            t.call();
          } catch (S) {
            r = S;
          }
          e.call(t.prototype);
        }
      else {
        try {
          throw Error();
        } catch (S) {
          r = S;
        }
        e();
      }
    } catch (S) {
      if (S && r && typeof S.stack == "string") {
        for (
          var l = S.stack.split(`
`),
            o = r.stack.split(`
`),
            i = l.length - 1,
            f = o.length - 1;
          1 <= i && 0 <= f && l[i] !== o[f];
        )
          f--;
        for (; 1 <= i && 0 <= f; i--, f--)
          if (l[i] !== o[f]) {
            if (i !== 1 || f !== 1)
              do
                if ((i--, f--, 0 > f || l[i] !== o[f])) {
                  var p =
                    `
` + l[i].replace(" at new ", " at ");
                  return (
                    e.displayName &&
                      p.includes("<anonymous>") &&
                      (p = p.replace("<anonymous>", e.displayName)),
                    p
                  );
                }
              while (1 <= i && 0 <= f);
            break;
          }
      }
    } finally {
      ((q = !1), (Error.prepareStackTrace = n));
    }
    return (e = e ? e.displayName || e.name : "") ? y(e) : "";
  }
  function he(e) {
    switch (e.tag) {
      case 5:
        return y(e.type);
      case 16:
        return y("Lazy");
      case 13:
        return y("Suspense");
      case 19:
        return y("SuspenseList");
      case 0:
      case 2:
      case 15:
        return ((e = ae(e.type, !1)), e);
      case 11:
        return ((e = ae(e.type.render, !1)), e);
      case 1:
        return ((e = ae(e.type, !0)), e);
      default:
        return "";
    }
  }
  function we(e) {
    if (e == null) return null;
    if (typeof e == "function") return e.displayName || e.name || null;
    if (typeof e == "string") return e;
    switch (e) {
      case Re:
        return "Fragment";
      case Be:
        return "Portal";
      case Ae:
        return "Profiler";
      case se:
        return "StrictMode";
      case xe:
        return "Suspense";
      case Ue:
        return "SuspenseList";
    }
    if (typeof e == "object")
      switch (e.$$typeof) {
        case ye:
          return (e.displayName || "Context") + ".Consumer";
        case me:
          return (e._context.displayName || "Context") + ".Provider";
        case _e:
          var t = e.render;
          return (
            (e = e.displayName),
            e ||
              ((e = t.displayName || t.name || ""),
              (e = e !== "" ? "ForwardRef(" + e + ")" : "ForwardRef")),
            e
          );
        case st:
          return (
            (t = e.displayName || null),
            t !== null ? t : we(e.type) || "Memo"
          );
        case _:
          ((t = e._payload), (e = e._init));
          try {
            return we(e(t));
          } catch {}
      }
    return null;
  }
  function Pe(e) {
    var t = e.type;
    switch (e.tag) {
      case 24:
        return "Cache";
      case 9:
        return (t.displayName || "Context") + ".Consumer";
      case 10:
        return (t._context.displayName || "Context") + ".Provider";
      case 18:
        return "DehydratedFragment";
      case 11:
        return (
          (e = t.render),
          (e = e.displayName || e.name || ""),
          t.displayName || (e !== "" ? "ForwardRef(" + e + ")" : "ForwardRef")
        );
      case 7:
        return "Fragment";
      case 5:
        return t;
      case 4:
        return "Portal";
      case 3:
        return "Root";
      case 6:
        return "Text";
      case 16:
        return we(t);
      case 8:
        return t === se ? "StrictMode" : "Mode";
      case 22:
        return "Offscreen";
      case 12:
        return "Profiler";
      case 21:
        return "Scope";
      case 13:
        return "Suspense";
      case 19:
        return "SuspenseList";
      case 25:
        return "TracingMarker";
      case 1:
      case 0:
      case 17:
      case 2:
      case 14:
      case 15:
        if (typeof t == "function") return t.displayName || t.name || null;
        if (typeof t == "string") return t;
    }
    return null;
  }
  function Oe(e) {
    switch (typeof e) {
      case "boolean":
      case "number":
      case "string":
      case "undefined":
        return e;
      case "object":
        return e;
      default:
        return "";
    }
  }
  function Qe(e) {
    var t = e.type;
    return (
      (e = e.nodeName) &&
      e.toLowerCase() === "input" &&
      (t === "checkbox" || t === "radio")
    );
  }
  function G(e) {
    var t = Qe(e) ? "checked" : "value",
      n = Object.getOwnPropertyDescriptor(e.constructor.prototype, t),
      r = "" + e[t];
    if (
      !e.hasOwnProperty(t) &&
      typeof n < "u" &&
      typeof n.get == "function" &&
      typeof n.set == "function"
    ) {
      var l = n.get,
        o = n.set;
      return (
        Object.defineProperty(e, t, {
          configurable: !0,
          get: function () {
            return l.call(this);
          },
          set: function (i) {
            ((r = "" + i), o.call(this, i));
          },
        }),
        Object.defineProperty(e, t, { enumerable: n.enumerable }),
        {
          getValue: function () {
            return r;
          },
          setValue: function (i) {
            r = "" + i;
          },
          stopTracking: function () {
            ((e._valueTracker = null), delete e[t]);
          },
        }
      );
    }
  }
  function at(e) {
    e._valueTracker || (e._valueTracker = G(e));
  }
  function Je(e) {
    if (!e) return !1;
    var t = e._valueTracker;
    if (!t) return !0;
    var n = t.getValue(),
      r = "";
    return (
      e && (r = Qe(e) ? (e.checked ? "true" : "false") : e.value),
      (e = r),
      e !== n ? (t.setValue(e), !0) : !1
    );
  }
  function De(e) {
    if (
      ((e = e || (typeof document < "u" ? document : void 0)), typeof e > "u")
    )
      return null;
    try {
      return e.activeElement || e.body;
    } catch {
      return e.body;
    }
  }
  function Ge(e, t) {
    var n = t.checked;
    return L({}, t, {
      defaultChecked: void 0,
      defaultValue: void 0,
      value: void 0,
      checked: n ?? e._wrapperState.initialChecked,
    });
  }
  function zt(e, t) {
    var n = t.defaultValue == null ? "" : t.defaultValue,
      r = t.checked != null ? t.checked : t.defaultChecked;
    ((n = Oe(t.value != null ? t.value : n)),
      (e._wrapperState = {
        initialChecked: r,
        initialValue: n,
        controlled:
          t.type === "checkbox" || t.type === "radio"
            ? t.checked != null
            : t.value != null,
      }));
  }
  function It(e, t) {
    ((t = t.checked), t != null && ke(e, "checked", t, !1));
  }
  function ze(e, t) {
    It(e, t);
    var n = Oe(t.value),
      r = t.type;
    if (n != null)
      r === "number"
        ? ((n === 0 && e.value === "") || e.value != n) && (e.value = "" + n)
        : e.value !== "" + n && (e.value = "" + n);
    else if (r === "submit" || r === "reset") {
      e.removeAttribute("value");
      return;
    }
    (t.hasOwnProperty("value")
      ? U(e, t.type, n)
      : t.hasOwnProperty("defaultValue") && U(e, t.type, Oe(t.defaultValue)),
      t.checked == null &&
        t.defaultChecked != null &&
        (e.defaultChecked = !!t.defaultChecked));
  }
  function an(e, t, n) {
    if (t.hasOwnProperty("value") || t.hasOwnProperty("defaultValue")) {
      var r = t.type;
      if (!(
        (r !== "submit" && r !== "reset") ||
        (t.value !== void 0 && t.value !== null)
      ))
        return;
      ((t = "" + e._wrapperState.initialValue),
        n || t === e.value || (e.value = t),
        (e.defaultValue = t));
    }
    ((n = e.name),
      n !== "" && (e.name = ""),
      (e.defaultChecked = !!e._wrapperState.initialChecked),
      n !== "" && (e.name = n));
  }
  function U(e, t, n) {
    (t !== "number" || De(e.ownerDocument) !== e) &&
      (n == null
        ? (e.defaultValue = "" + e._wrapperState.initialValue)
        : e.defaultValue !== "" + n && (e.defaultValue = "" + n));
  }
  var xt = Array.isArray;
  function Lt(e, t, n, r) {
    if (((e = e.options), t)) {
      t = {};
      for (var l = 0; l < n.length; l++) t["$" + n[l]] = !0;
      for (n = 0; n < e.length; n++)
        ((l = t.hasOwnProperty("$" + e[n].value)),
          e[n].selected !== l && (e[n].selected = l),
          l && r && (e[n].defaultSelected = !0));
    } else {
      for (n = "" + Oe(n), t = null, l = 0; l < e.length; l++) {
        if (e[l].value === n) {
          ((e[l].selected = !0), r && (e[l].defaultSelected = !0));
          return;
        }
        t !== null || e[l].disabled || (t = e[l]);
      }
      t !== null && (t.selected = !0);
    }
  }
  function Sn(e, t) {
    if (t.dangerouslySetInnerHTML != null) throw Error(d(91));
    return L({}, t, {
      value: void 0,
      defaultValue: void 0,
      children: "" + e._wrapperState.initialValue,
    });
  }
  function zn(e, t) {
    var n = t.value;
    if (n == null) {
      if (((n = t.children), (t = t.defaultValue), n != null)) {
        if (t != null) throw Error(d(92));
        if (xt(n)) {
          if (1 < n.length) throw Error(d(93));
          n = n[0];
        }
        t = n;
      }
      (t == null && (t = ""), (n = t));
    }
    e._wrapperState = { initialValue: Oe(n) };
  }
  function Rn(e, t) {
    var n = Oe(t.value),
      r = Oe(t.defaultValue);
    (n != null &&
      ((n = "" + n),
      n !== e.value && (e.value = n),
      t.defaultValue == null && e.defaultValue !== n && (e.defaultValue = n)),
      r != null && (e.defaultValue = "" + r));
  }
  function _n(e) {
    var t = e.textContent;
    t === e._wrapperState.initialValue &&
      t !== "" &&
      t !== null &&
      (e.value = t);
  }
  function gr(e) {
    switch (e) {
      case "svg":
        return "http://www.w3.org/2000/svg";
      case "math":
        return "http://www.w3.org/1998/Math/MathML";
      default:
        return "http://www.w3.org/1999/xhtml";
    }
  }
  function Zn(e, t) {
    return e == null || e === "http://www.w3.org/1999/xhtml"
      ? gr(t)
      : e === "http://www.w3.org/2000/svg" && t === "foreignObject"
        ? "http://www.w3.org/1999/xhtml"
        : e;
  }
  var un,
    vr = (function (e) {
      return typeof MSApp < "u" && MSApp.execUnsafeLocalFunction
        ? function (t, n, r, l) {
            MSApp.execUnsafeLocalFunction(function () {
              return e(t, n, r, l);
            });
          }
        : e;
    })(function (e, t) {
      if (e.namespaceURI !== "http://www.w3.org/2000/svg" || "innerHTML" in e)
        e.innerHTML = t;
      else {
        for (
          un = un || document.createElement("div"),
            un.innerHTML = "<svg>" + t.valueOf().toString() + "</svg>",
            t = un.firstChild;
          e.firstChild;
        )
          e.removeChild(e.firstChild);
        for (; t.firstChild;) e.appendChild(t.firstChild);
      }
    });
  function $n(e, t) {
    if (t) {
      var n = e.firstChild;
      if (n && n === e.lastChild && n.nodeType === 3) {
        n.nodeValue = t;
        return;
      }
    }
    e.textContent = t;
  }
  var Nt = {
      animationIterationCount: !0,
      aspectRatio: !0,
      borderImageOutset: !0,
      borderImageSlice: !0,
      borderImageWidth: !0,
      boxFlex: !0,
      boxFlexGroup: !0,
      boxOrdinalGroup: !0,
      columnCount: !0,
      columns: !0,
      flex: !0,
      flexGrow: !0,
      flexPositive: !0,
      flexShrink: !0,
      flexNegative: !0,
      flexOrder: !0,
      gridArea: !0,
      gridRow: !0,
      gridRowEnd: !0,
      gridRowSpan: !0,
      gridRowStart: !0,
      gridColumn: !0,
      gridColumnEnd: !0,
      gridColumnSpan: !0,
      gridColumnStart: !0,
      fontWeight: !0,
      lineClamp: !0,
      lineHeight: !0,
      opacity: !0,
      order: !0,
      orphans: !0,
      tabSize: !0,
      widows: !0,
      zIndex: !0,
      zoom: !0,
      fillOpacity: !0,
      floodOpacity: !0,
      stopOpacity: !0,
      strokeDasharray: !0,
      strokeDashoffset: !0,
      strokeMiterlimit: !0,
      strokeOpacity: !0,
      strokeWidth: !0,
    },
    Mt = ["Webkit", "ms", "Moz", "O"];
  Object.keys(Nt).forEach(function (e) {
    Mt.forEach(function (t) {
      ((t = t + e.charAt(0).toUpperCase() + e.substring(1)), (Nt[t] = Nt[e]));
    });
  });
  function yr(e, t, n) {
    return t == null || typeof t == "boolean" || t === ""
      ? ""
      : n || typeof t != "number" || t === 0 || (Nt.hasOwnProperty(e) && Nt[e])
        ? ("" + t).trim()
        : t + "px";
  }
  function Nn(e, t) {
    e = e.style;
    for (var n in t)
      if (t.hasOwnProperty(n)) {
        var r = n.indexOf("--") === 0,
          l = yr(n, t[n], r);
        (n === "float" && (n = "cssFloat"),
          r ? e.setProperty(n, l) : (e[n] = l));
      }
  }
  var cn = L(
    { menuitem: !0 },
    {
      area: !0,
      base: !0,
      br: !0,
      col: !0,
      embed: !0,
      hr: !0,
      img: !0,
      input: !0,
      keygen: !0,
      link: !0,
      meta: !0,
      param: !0,
      source: !0,
      track: !0,
      wbr: !0,
    },
  );
  function Fr(e, t) {
    if (t) {
      if (cn[e] && (t.children != null || t.dangerouslySetInnerHTML != null))
        throw Error(d(137, e));
      if (t.dangerouslySetInnerHTML != null) {
        if (t.children != null) throw Error(d(60));
        if (
          typeof t.dangerouslySetInnerHTML != "object" ||
          !("__html" in t.dangerouslySetInnerHTML)
        )
          throw Error(d(61));
      }
      if (t.style != null && typeof t.style != "object") throw Error(d(62));
    }
  }
  function Ct(e, t) {
    if (e.indexOf("-") === -1) return typeof t.is == "string";
    switch (e) {
      case "annotation-xml":
      case "color-profile":
      case "font-face":
      case "font-face-src":
      case "font-face-uri":
      case "font-face-format":
      case "font-face-name":
      case "missing-glyph":
        return !1;
      default:
        return !0;
    }
  }
  var Dt = null;
  function Fe(e) {
    return (
      (e = e.target || e.srcElement || window),
      e.correspondingUseElement && (e = e.correspondingUseElement),
      e.nodeType === 3 ? e.parentNode : e
    );
  }
  var X = null,
    Ft = null,
    tn = null;
  function xr(e) {
    if ((e = bl(e))) {
      if (typeof X != "function") throw Error(d(280));
      var t = e.stateNode;
      t && ((t = po(t)), X(e.stateNode, e.type, t));
    }
  }
  function wr(e) {
    Ft ? (tn ? tn.push(e) : (tn = [e])) : (Ft = e);
  }
  function qn() {
    if (Ft) {
      var e = Ft,
        t = tn;
      if (((tn = Ft = null), xr(e), t)) for (e = 0; e < t.length; e++) xr(t[e]);
    }
  }
  function Ar(e, t) {
    return e(t);
  }
  function Bl() {}
  var fl = !1;
  function Xl(e, t, n) {
    if (fl) return e(t, n);
    fl = !0;
    try {
      return Ar(e, t, n);
    } finally {
      ((fl = !1), (Ft !== null || tn !== null) && (Bl(), qn()));
    }
  }
  function Jn(e, t) {
    var n = e.stateNode;
    if (n === null) return null;
    var r = po(n);
    if (r === null) return null;
    n = r[t];
    e: switch (t) {
      case "onClick":
      case "onClickCapture":
      case "onDoubleClick":
      case "onDoubleClickCapture":
      case "onMouseDown":
      case "onMouseDownCapture":
      case "onMouseMove":
      case "onMouseMoveCapture":
      case "onMouseUp":
      case "onMouseUpCapture":
      case "onMouseEnter":
        ((r = !r.disabled) ||
          ((e = e.type),
          (r = !(
            e === "button" ||
            e === "input" ||
            e === "select" ||
            e === "textarea"
          ))),
          (e = !r));
        break e;
      default:
        e = !1;
    }
    if (e) return null;
    if (n && typeof n != "function") throw Error(d(231, t, typeof n));
    return n;
  }
  var pl = !1;
  if (A)
    try {
      var er = {};
      (Object.defineProperty(er, "passive", {
        get: function () {
          pl = !0;
        },
      }),
        window.addEventListener("test", er, er),
        window.removeEventListener("test", er, er));
    } catch {
      pl = !1;
    }
  function ti(e, t, n, r, l, o, i, f, p) {
    var S = Array.prototype.slice.call(arguments, 3);
    try {
      t.apply(n, S);
    } catch (T) {
      this.onError(T);
    }
  }
  var nn = !1,
    Or = null,
    kr = !1,
    Sr = null,
    ni = {
      onError: function (e) {
        ((nn = !0), (Or = e));
      },
    };
  function ri(e, t, n, r, l, o, i, f, p) {
    ((nn = !1), (Or = null), ti.apply(ni, arguments));
  }
  function li(e, t, n, r, l, o, i, f, p) {
    if ((ri.apply(this, arguments), nn)) {
      if (nn) {
        var S = Or;
        ((nn = !1), (Or = null));
      } else throw Error(d(198));
      kr || ((kr = !0), (Sr = S));
    }
  }
  function Wn(e) {
    var t = e,
      n = e;
    if (e.alternate) for (; t.return;) t = t.return;
    else {
      e = t;
      do ((t = e), (t.flags & 4098) !== 0 && (n = t.return), (e = t.return));
      while (e);
    }
    return t.tag === 3 ? n : null;
  }
  function Yl(e) {
    if (e.tag === 13) {
      var t = e.memoizedState;
      if (
        (t === null && ((e = e.alternate), e !== null && (t = e.memoizedState)),
        t !== null)
      )
        return t.dehydrated;
    }
    return null;
  }
  function Ql(e) {
    if (Wn(e) !== e) throw Error(d(188));
  }
  function oi(e) {
    var t = e.alternate;
    if (!t) {
      if (((t = Wn(e)), t === null)) throw Error(d(188));
      return t !== e ? null : e;
    }
    for (var n = e, r = t; ;) {
      var l = n.return;
      if (l === null) break;
      var o = l.alternate;
      if (o === null) {
        if (((r = l.return), r !== null)) {
          n = r;
          continue;
        }
        break;
      }
      if (l.child === o.child) {
        for (o = l.child; o;) {
          if (o === n) return (Ql(l), e);
          if (o === r) return (Ql(l), t);
          o = o.sibling;
        }
        throw Error(d(188));
      }
      if (n.return !== r.return) ((n = l), (r = o));
      else {
        for (var i = !1, f = l.child; f;) {
          if (f === n) {
            ((i = !0), (n = l), (r = o));
            break;
          }
          if (f === r) {
            ((i = !0), (r = l), (n = o));
            break;
          }
          f = f.sibling;
        }
        if (!i) {
          for (f = o.child; f;) {
            if (f === n) {
              ((i = !0), (n = o), (r = l));
              break;
            }
            if (f === r) {
              ((i = !0), (r = o), (n = l));
              break;
            }
            f = f.sibling;
          }
          if (!i) throw Error(d(189));
        }
      }
      if (n.alternate !== r) throw Error(d(190));
    }
    if (n.tag !== 3) throw Error(d(188));
    return n.stateNode.current === n ? e : t;
  }
  function $r(e) {
    return ((e = oi(e)), e !== null ? Wr(e) : null);
  }
  function Wr(e) {
    if (e.tag === 5 || e.tag === 6) return e;
    for (e = e.child; e !== null;) {
      var t = Wr(e);
      if (t !== null) return t;
      e = e.sibling;
    }
    return null;
  }
  var ml = a.unstable_scheduleCallback,
    hl = a.unstable_cancelCallback,
    Kl = a.unstable_shouldYield,
    Gl = a.unstable_requestPaint,
    ot = a.unstable_now,
    Zl = a.unstable_getCurrentPriorityLevel,
    Hr = a.unstable_ImmediatePriority,
    gl = a.unstable_UserBlockingPriority,
    N = a.unstable_NormalPriority,
    j = a.unstable_LowPriority,
    $ = a.unstable_IdlePriority,
    ue = null,
    W = null;
  function je(e) {
    if (W && typeof W.onCommitFiberRoot == "function")
      try {
        W.onCommitFiberRoot(ue, e, void 0, (e.current.flags & 128) === 128);
      } catch {}
  }
  var Se = Math.clz32 ? Math.clz32 : Me,
    ge = Math.log,
    ht = Math.LN2;
  function Me(e) {
    return ((e >>>= 0), e === 0 ? 32 : (31 - ((ge(e) / ht) | 0)) | 0);
  }
  var $e = 64,
    pt = 4194304;
  function Y(e) {
    switch (e & -e) {
      case 1:
        return 1;
      case 2:
        return 2;
      case 4:
        return 4;
      case 8:
        return 8;
      case 16:
        return 16;
      case 32:
        return 32;
      case 64:
      case 128:
      case 256:
      case 512:
      case 1024:
      case 2048:
      case 4096:
      case 8192:
      case 16384:
      case 32768:
      case 65536:
      case 131072:
      case 262144:
      case 524288:
      case 1048576:
      case 2097152:
        return e & 4194240;
      case 4194304:
      case 8388608:
      case 16777216:
      case 33554432:
      case 67108864:
        return e & 130023424;
      case 134217728:
        return 134217728;
      case 268435456:
        return 268435456;
      case 536870912:
        return 536870912;
      case 1073741824:
        return 1073741824;
      default:
        return e;
    }
  }
  function Ee(e, t) {
    var n = e.pendingLanes;
    if (n === 0) return 0;
    var r = 0,
      l = e.suspendedLanes,
      o = e.pingedLanes,
      i = n & 268435455;
    if (i !== 0) {
      var f = i & ~l;
      f !== 0 ? (r = Y(f)) : ((o &= i), o !== 0 && (r = Y(o)));
    } else ((i = n & ~l), i !== 0 ? (r = Y(i)) : o !== 0 && (r = Y(o)));
    if (r === 0) return 0;
    if (
      t !== 0 &&
      t !== r &&
      (t & l) === 0 &&
      ((l = r & -r), (o = t & -t), l >= o || (l === 16 && (o & 4194240) !== 0))
    )
      return t;
    if (((r & 4) !== 0 && (r |= n & 16), (t = e.entangledLanes), t !== 0))
      for (e = e.entanglements, t &= r; 0 < t;)
        ((n = 31 - Se(t)), (l = 1 << n), (r |= e[n]), (t &= ~l));
    return r;
  }
  function dn(e, t) {
    switch (e) {
      case 1:
      case 2:
      case 4:
        return t + 250;
      case 8:
      case 16:
      case 32:
      case 64:
      case 128:
      case 256:
      case 512:
      case 1024:
      case 2048:
      case 4096:
      case 8192:
      case 16384:
      case 32768:
      case 65536:
      case 131072:
      case 262144:
      case 524288:
      case 1048576:
      case 2097152:
        return t + 5e3;
      case 4194304:
      case 8388608:
      case 16777216:
      case 33554432:
      case 67108864:
        return -1;
      case 134217728:
      case 268435456:
      case 536870912:
      case 1073741824:
        return -1;
      default:
        return -1;
    }
  }
  function Ie(e, t) {
    for (
      var n = e.suspendedLanes,
        r = e.pingedLanes,
        l = e.expirationTimes,
        o = e.pendingLanes;
      0 < o;
    ) {
      var i = 31 - Se(o),
        f = 1 << i,
        p = l[i];
      (p === -1
        ? ((f & n) === 0 || (f & r) !== 0) && (l[i] = dn(f, t))
        : p <= t && (e.expiredLanes |= f),
        (o &= ~f));
    }
  }
  function Te(e) {
    return (
      (e = e.pendingLanes & -1073741825),
      e !== 0 ? e : e & 1073741824 ? 1073741824 : 0
    );
  }
  function et() {
    var e = $e;
    return (($e <<= 1), ($e & 4194240) === 0 && ($e = 64), e);
  }
  function Ze(e) {
    for (var t = [], n = 0; 31 > n; n++) t.push(e);
    return t;
  }
  function Ke(e, t, n) {
    ((e.pendingLanes |= t),
      t !== 536870912 && ((e.suspendedLanes = 0), (e.pingedLanes = 0)),
      (e = e.eventTimes),
      (t = 31 - Se(t)),
      (e[t] = n));
  }
  function jt(e, t) {
    var n = e.pendingLanes & ~t;
    ((e.pendingLanes = t),
      (e.suspendedLanes = 0),
      (e.pingedLanes = 0),
      (e.expiredLanes &= t),
      (e.mutableReadLanes &= t),
      (e.entangledLanes &= t),
      (t = e.entanglements));
    var r = e.eventTimes;
    for (e = e.expirationTimes; 0 < n;) {
      var l = 31 - Se(n),
        o = 1 << l;
      ((t[l] = 0), (r[l] = -1), (e[l] = -1), (n &= ~o));
    }
  }
  function le(e, t) {
    var n = (e.entangledLanes |= t);
    for (e = e.entanglements; n;) {
      var r = 31 - Se(n),
        l = 1 << r;
      ((l & t) | (e[r] & t) && (e[r] |= t), (n &= ~l));
    }
  }
  var J = 0;
  function tt(e) {
    return (
      (e &= -e),
      1 < e ? (4 < e ? ((e & 268435455) !== 0 ? 16 : 536870912) : 4) : 1
    );
  }
  var Xe,
    Xt,
    We,
    ut,
    Le,
    nt = !1,
    fn = [],
    gt = null,
    wt = null,
    Ye = null,
    pn = new Map(),
    In = new Map(),
    Yt = [],
    ql =
      "mousedown mouseup touchcancel touchend touchstart auxclick dblclick pointercancel pointerdown pointerup dragend dragstart drop compositionend compositionstart keydown keypress keyup input textInput copy cut paste click change contextmenu reset submit".split(
        " ",
      );
  function vl(e, t) {
    switch (e) {
      case "focusin":
      case "focusout":
        gt = null;
        break;
      case "dragenter":
      case "dragleave":
        wt = null;
        break;
      case "mouseover":
      case "mouseout":
        Ye = null;
        break;
      case "pointerover":
      case "pointerout":
        pn.delete(t.pointerId);
        break;
      case "gotpointercapture":
      case "lostpointercapture":
        In.delete(t.pointerId);
    }
  }
  function Nr(e, t, n, r, l, o) {
    return e === null || e.nativeEvent !== o
      ? ((e = {
          blockedOn: t,
          domEventName: n,
          eventSystemFlags: r,
          nativeEvent: o,
          targetContainers: [l],
        }),
        t !== null && ((t = bl(t)), t !== null && Xt(t)),
        e)
      : ((e.eventSystemFlags |= r),
        (t = e.targetContainers),
        l !== null && t.indexOf(l) === -1 && t.push(l),
        e);
  }
  function Jl(e, t, n, r, l) {
    switch (t) {
      case "focusin":
        return ((gt = Nr(gt, e, t, n, r, l)), !0);
      case "dragenter":
        return ((wt = Nr(wt, e, t, n, r, l)), !0);
      case "mouseover":
        return ((Ye = Nr(Ye, e, t, n, r, l)), !0);
      case "pointerover":
        var o = l.pointerId;
        return (pn.set(o, Nr(pn.get(o) || null, e, t, n, r, l)), !0);
      case "gotpointercapture":
        return (
          (o = l.pointerId),
          In.set(o, Nr(In.get(o) || null, e, t, n, r, l)),
          !0
        );
    }
    return !1;
  }
  function Mn(e) {
    var t = Cr(e.target);
    if (t !== null) {
      var n = Wn(t);
      if (n !== null) {
        if (((t = n.tag), t === 13)) {
          if (((t = Yl(n)), t !== null)) {
            ((e.blockedOn = t),
              Le(e.priority, function () {
                We(n);
              }));
            return;
          }
        } else if (t === 3 && n.stateNode.current.memoizedState.isDehydrated) {
          e.blockedOn = n.tag === 3 ? n.stateNode.containerInfo : null;
          return;
        }
      }
    }
    e.blockedOn = null;
  }
  function Ne(e) {
    if (e.blockedOn !== null) return !1;
    for (var t = e.targetContainers; 0 < t.length;) {
      var n = Mr(e.domEventName, e.eventSystemFlags, t[0], e.nativeEvent);
      if (n === null) {
        n = e.nativeEvent;
        var r = new n.constructor(n.type, n);
        ((Dt = r), n.target.dispatchEvent(r), (Dt = null));
      } else return ((t = bl(n)), t !== null && Xt(t), (e.blockedOn = n), !1);
      t.shift();
    }
    return !0;
  }
  function Ht(e, t, n) {
    Ne(e) && n.delete(t);
  }
  function Ut() {
    ((nt = !1),
      gt !== null && Ne(gt) && (gt = null),
      wt !== null && Ne(wt) && (wt = null),
      Ye !== null && Ne(Ye) && (Ye = null),
      pn.forEach(Ht),
      In.forEach(Ht));
  }
  function Hn(e, t) {
    e.blockedOn === t &&
      ((e.blockedOn = null),
      nt ||
        ((nt = !0),
        a.unstable_scheduleCallback(a.unstable_NormalPriority, Ut)));
  }
  function mn(e) {
    function t(l) {
      return Hn(l, e);
    }
    if (0 < fn.length) {
      Hn(fn[0], e);
      for (var n = 1; n < fn.length; n++) {
        var r = fn[n];
        r.blockedOn === e && (r.blockedOn = null);
      }
    }
    for (
      gt !== null && Hn(gt, e),
        wt !== null && Hn(wt, e),
        Ye !== null && Hn(Ye, e),
        pn.forEach(t),
        In.forEach(t),
        n = 0;
      n < Yt.length;
      n++
    )
      ((r = Yt[n]), r.blockedOn === e && (r.blockedOn = null));
    for (; 0 < Yt.length && ((n = Yt[0]), n.blockedOn === null);)
      (Mn(n), n.blockedOn === null && Yt.shift());
  }
  var Ln = te.ReactCurrentBatchConfig,
    Et = !0;
  function ii(e, t, n, r) {
    var l = J,
      o = Ln.transition;
    Ln.transition = null;
    try {
      ((J = 1), Qt(e, t, n, r));
    } finally {
      ((J = l), (Ln.transition = o));
    }
  }
  function eo(e, t, n, r) {
    var l = J,
      o = Ln.transition;
    Ln.transition = null;
    try {
      ((J = 4), Qt(e, t, n, r));
    } finally {
      ((J = l), (Ln.transition = o));
    }
  }
  function Qt(e, t, n, r) {
    if (Et) {
      var l = Mr(e, t, n, r);
      if (l === null) (Mi(e, t, r, ct, n), vl(e, r));
      else if (Jl(l, e, t, n, r)) r.stopPropagation();
      else if ((vl(e, r), t & 4 && -1 < ql.indexOf(e))) {
        for (; l !== null;) {
          var o = bl(l);
          if (
            (o !== null && Xe(o),
            (o = Mr(e, t, n, r)),
            o === null && Mi(e, t, r, ct, n),
            o === l)
          )
            break;
          l = o;
        }
        l !== null && r.stopPropagation();
      } else Mi(e, t, r, null, n);
    }
  }
  var ct = null;
  function Mr(e, t, n, r) {
    if (((ct = null), (e = Fe(r)), (e = Cr(e)), e !== null))
      if (((t = Wn(e)), t === null)) e = null;
      else if (((n = t.tag), n === 13)) {
        if (((e = Yl(t)), e !== null)) return e;
        e = null;
      } else if (n === 3) {
        if (t.stateNode.current.memoizedState.isDehydrated)
          return t.tag === 3 ? t.stateNode.containerInfo : null;
        e = null;
      } else t !== e && (e = null);
    return ((ct = e), null);
  }
  function si(e) {
    switch (e) {
      case "cancel":
      case "click":
      case "close":
      case "contextmenu":
      case "copy":
      case "cut":
      case "auxclick":
      case "dblclick":
      case "dragend":
      case "dragstart":
      case "drop":
      case "focusin":
      case "focusout":
      case "input":
      case "invalid":
      case "keydown":
      case "keypress":
      case "keyup":
      case "mousedown":
      case "mouseup":
      case "paste":
      case "pause":
      case "play":
      case "pointercancel":
      case "pointerdown":
      case "pointerup":
      case "ratechange":
      case "reset":
      case "resize":
      case "seeked":
      case "submit":
      case "touchcancel":
      case "touchend":
      case "touchstart":
      case "volumechange":
      case "change":
      case "selectionchange":
      case "textInput":
      case "compositionstart":
      case "compositionend":
      case "compositionupdate":
      case "beforeblur":
      case "afterblur":
      case "beforeinput":
      case "blur":
      case "fullscreenchange":
      case "focus":
      case "hashchange":
      case "popstate":
      case "select":
      case "selectstart":
        return 1;
      case "drag":
      case "dragenter":
      case "dragexit":
      case "dragleave":
      case "dragover":
      case "mousemove":
      case "mouseout":
      case "mouseover":
      case "pointermove":
      case "pointerout":
      case "pointerover":
      case "scroll":
      case "toggle":
      case "touchmove":
      case "wheel":
      case "mouseenter":
      case "mouseleave":
      case "pointerenter":
      case "pointerleave":
        return 4;
      case "message":
        switch (Zl()) {
          case Hr:
            return 1;
          case gl:
            return 4;
          case N:
          case j:
            return 16;
          case $:
            return 536870912;
          default:
            return 16;
        }
      default:
        return 16;
    }
  }
  var tr = null,
    ai = null,
    to = null;
  function Ys() {
    if (to) return to;
    var e,
      t = ai,
      n = t.length,
      r,
      l = "value" in tr ? tr.value : tr.textContent,
      o = l.length;
    for (e = 0; e < n && t[e] === l[e]; e++);
    var i = n - e;
    for (r = 1; r <= i && t[n - r] === l[o - r]; r++);
    return (to = l.slice(e, 1 < r ? 1 - r : void 0));
  }
  function no(e) {
    var t = e.keyCode;
    return (
      "charCode" in e
        ? ((e = e.charCode), e === 0 && t === 13 && (e = 13))
        : (e = t),
      e === 10 && (e = 13),
      32 <= e || e === 13 ? e : 0
    );
  }
  function ro() {
    return !0;
  }
  function Qs() {
    return !1;
  }
  function rn(e) {
    function t(n, r, l, o, i) {
      ((this._reactName = n),
        (this._targetInst = l),
        (this.type = r),
        (this.nativeEvent = o),
        (this.target = i),
        (this.currentTarget = null));
      for (var f in e)
        e.hasOwnProperty(f) && ((n = e[f]), (this[f] = n ? n(o) : o[f]));
      return (
        (this.isDefaultPrevented = (
          o.defaultPrevented != null ? o.defaultPrevented : o.returnValue === !1
        )
          ? ro
          : Qs),
        (this.isPropagationStopped = Qs),
        this
      );
    }
    return (
      L(t.prototype, {
        preventDefault: function () {
          this.defaultPrevented = !0;
          var n = this.nativeEvent;
          n &&
            (n.preventDefault
              ? n.preventDefault()
              : typeof n.returnValue != "unknown" && (n.returnValue = !1),
            (this.isDefaultPrevented = ro));
        },
        stopPropagation: function () {
          var n = this.nativeEvent;
          n &&
            (n.stopPropagation
              ? n.stopPropagation()
              : typeof n.cancelBubble != "unknown" && (n.cancelBubble = !0),
            (this.isPropagationStopped = ro));
        },
        persist: function () {},
        isPersistent: ro,
      }),
      t
    );
  }
  var Ur = {
      eventPhase: 0,
      bubbles: 0,
      cancelable: 0,
      timeStamp: function (e) {
        return e.timeStamp || Date.now();
      },
      defaultPrevented: 0,
      isTrusted: 0,
    },
    ui = rn(Ur),
    yl = L({}, Ur, { view: 0, detail: 0 }),
    Lc = rn(yl),
    ci,
    di,
    xl,
    lo = L({}, yl, {
      screenX: 0,
      screenY: 0,
      clientX: 0,
      clientY: 0,
      pageX: 0,
      pageY: 0,
      ctrlKey: 0,
      shiftKey: 0,
      altKey: 0,
      metaKey: 0,
      getModifierState: pi,
      button: 0,
      buttons: 0,
      relatedTarget: function (e) {
        return e.relatedTarget === void 0
          ? e.fromElement === e.srcElement
            ? e.toElement
            : e.fromElement
          : e.relatedTarget;
      },
      movementX: function (e) {
        return "movementX" in e
          ? e.movementX
          : (e !== xl &&
              (xl && e.type === "mousemove"
                ? ((ci = e.screenX - xl.screenX), (di = e.screenY - xl.screenY))
                : (di = ci = 0),
              (xl = e)),
            ci);
      },
      movementY: function (e) {
        return "movementY" in e ? e.movementY : di;
      },
    }),
    Ks = rn(lo),
    Dc = L({}, lo, { dataTransfer: 0 }),
    Fc = rn(Dc),
    Ac = L({}, yl, { relatedTarget: 0 }),
    fi = rn(Ac),
    Oc = L({}, Ur, { animationName: 0, elapsedTime: 0, pseudoElement: 0 }),
    $c = rn(Oc),
    Wc = L({}, Ur, {
      clipboardData: function (e) {
        return "clipboardData" in e ? e.clipboardData : window.clipboardData;
      },
    }),
    Hc = rn(Wc),
    Uc = L({}, Ur, { data: 0 }),
    Gs = rn(Uc),
    Vc = {
      Esc: "Escape",
      Spacebar: " ",
      Left: "ArrowLeft",
      Up: "ArrowUp",
      Right: "ArrowRight",
      Down: "ArrowDown",
      Del: "Delete",
      Win: "OS",
      Menu: "ContextMenu",
      Apps: "ContextMenu",
      Scroll: "ScrollLock",
      MozPrintableKey: "Unidentified",
    },
    Bc = {
      8: "Backspace",
      9: "Tab",
      12: "Clear",
      13: "Enter",
      16: "Shift",
      17: "Control",
      18: "Alt",
      19: "Pause",
      20: "CapsLock",
      27: "Escape",
      32: " ",
      33: "PageUp",
      34: "PageDown",
      35: "End",
      36: "Home",
      37: "ArrowLeft",
      38: "ArrowUp",
      39: "ArrowRight",
      40: "ArrowDown",
      45: "Insert",
      46: "Delete",
      112: "F1",
      113: "F2",
      114: "F3",
      115: "F4",
      116: "F5",
      117: "F6",
      118: "F7",
      119: "F8",
      120: "F9",
      121: "F10",
      122: "F11",
      123: "F12",
      144: "NumLock",
      145: "ScrollLock",
      224: "Meta",
    },
    Xc = {
      Alt: "altKey",
      Control: "ctrlKey",
      Meta: "metaKey",
      Shift: "shiftKey",
    };
  function Yc(e) {
    var t = this.nativeEvent;
    return t.getModifierState
      ? t.getModifierState(e)
      : (e = Xc[e])
        ? !!t[e]
        : !1;
  }
  function pi() {
    return Yc;
  }
  var Qc = L({}, yl, {
      key: function (e) {
        if (e.key) {
          var t = Vc[e.key] || e.key;
          if (t !== "Unidentified") return t;
        }
        return e.type === "keypress"
          ? ((e = no(e)), e === 13 ? "Enter" : String.fromCharCode(e))
          : e.type === "keydown" || e.type === "keyup"
            ? Bc[e.keyCode] || "Unidentified"
            : "";
      },
      code: 0,
      location: 0,
      ctrlKey: 0,
      shiftKey: 0,
      altKey: 0,
      metaKey: 0,
      repeat: 0,
      locale: 0,
      getModifierState: pi,
      charCode: function (e) {
        return e.type === "keypress" ? no(e) : 0;
      },
      keyCode: function (e) {
        return e.type === "keydown" || e.type === "keyup" ? e.keyCode : 0;
      },
      which: function (e) {
        return e.type === "keypress"
          ? no(e)
          : e.type === "keydown" || e.type === "keyup"
            ? e.keyCode
            : 0;
      },
    }),
    Kc = rn(Qc),
    Gc = L({}, lo, {
      pointerId: 0,
      width: 0,
      height: 0,
      pressure: 0,
      tangentialPressure: 0,
      tiltX: 0,
      tiltY: 0,
      twist: 0,
      pointerType: 0,
      isPrimary: 0,
    }),
    Zs = rn(Gc),
    Zc = L({}, yl, {
      touches: 0,
      targetTouches: 0,
      changedTouches: 0,
      altKey: 0,
      metaKey: 0,
      ctrlKey: 0,
      shiftKey: 0,
      getModifierState: pi,
    }),
    qc = rn(Zc),
    Jc = L({}, Ur, { propertyName: 0, elapsedTime: 0, pseudoElement: 0 }),
    ed = rn(Jc),
    td = L({}, lo, {
      deltaX: function (e) {
        return "deltaX" in e
          ? e.deltaX
          : "wheelDeltaX" in e
            ? -e.wheelDeltaX
            : 0;
      },
      deltaY: function (e) {
        return "deltaY" in e
          ? e.deltaY
          : "wheelDeltaY" in e
            ? -e.wheelDeltaY
            : "wheelDelta" in e
              ? -e.wheelDelta
              : 0;
      },
      deltaZ: 0,
      deltaMode: 0,
    }),
    nd = rn(td),
    rd = [9, 13, 27, 32],
    mi = A && "CompositionEvent" in window,
    wl = null;
  A && "documentMode" in document && (wl = document.documentMode);
  var ld = A && "TextEvent" in window && !wl,
    qs = A && (!mi || (wl && 8 < wl && 11 >= wl)),
    Js = " ",
    ea = !1;
  function ta(e, t) {
    switch (e) {
      case "keyup":
        return rd.indexOf(t.keyCode) !== -1;
      case "keydown":
        return t.keyCode !== 229;
      case "keypress":
      case "mousedown":
      case "focusout":
        return !0;
      default:
        return !1;
    }
  }
  function na(e) {
    return (
      (e = e.detail),
      typeof e == "object" && "data" in e ? e.data : null
    );
  }
  var Vr = !1;
  function od(e, t) {
    switch (e) {
      case "compositionend":
        return na(t);
      case "keypress":
        return t.which !== 32 ? null : ((ea = !0), Js);
      case "textInput":
        return ((e = t.data), e === Js && ea ? null : e);
      default:
        return null;
    }
  }
  function id(e, t) {
    if (Vr)
      return e === "compositionend" || (!mi && ta(e, t))
        ? ((e = Ys()), (to = ai = tr = null), (Vr = !1), e)
        : null;
    switch (e) {
      case "paste":
        return null;
      case "keypress":
        if (!(t.ctrlKey || t.altKey || t.metaKey) || (t.ctrlKey && t.altKey)) {
          if (t.char && 1 < t.char.length) return t.char;
          if (t.which) return String.fromCharCode(t.which);
        }
        return null;
      case "compositionend":
        return qs && t.locale !== "ko" ? null : t.data;
      default:
        return null;
    }
  }
  var sd = {
    color: !0,
    date: !0,
    datetime: !0,
    "datetime-local": !0,
    email: !0,
    month: !0,
    number: !0,
    password: !0,
    range: !0,
    search: !0,
    tel: !0,
    text: !0,
    time: !0,
    url: !0,
    week: !0,
  };
  function ra(e) {
    var t = e && e.nodeName && e.nodeName.toLowerCase();
    return t === "input" ? !!sd[e.type] : t === "textarea";
  }
  function la(e, t, n, r) {
    (wr(r),
      (t = uo(t, "onChange")),
      0 < t.length &&
        ((n = new ui("onChange", "change", null, n, r)),
        e.push({ event: n, listeners: t })));
  }
  var kl = null,
    Sl = null;
  function ad(e) {
    Sa(e, 0);
  }
  function oo(e) {
    var t = Kr(e);
    if (Je(t)) return e;
  }
  function ud(e, t) {
    if (e === "change") return t;
  }
  var oa = !1;
  if (A) {
    var hi;
    if (A) {
      var gi = "oninput" in document;
      if (!gi) {
        var ia = document.createElement("div");
        (ia.setAttribute("oninput", "return;"),
          (gi = typeof ia.oninput == "function"));
      }
      hi = gi;
    } else hi = !1;
    oa = hi && (!document.documentMode || 9 < document.documentMode);
  }
  function sa() {
    kl && (kl.detachEvent("onpropertychange", aa), (Sl = kl = null));
  }
  function aa(e) {
    if (e.propertyName === "value" && oo(Sl)) {
      var t = [];
      (la(t, Sl, e, Fe(e)), Xl(ad, t));
    }
  }
  function cd(e, t, n) {
    e === "focusin"
      ? (sa(), (kl = t), (Sl = n), kl.attachEvent("onpropertychange", aa))
      : e === "focusout" && sa();
  }
  function dd(e) {
    if (e === "selectionchange" || e === "keyup" || e === "keydown")
      return oo(Sl);
  }
  function fd(e, t) {
    if (e === "click") return oo(t);
  }
  function pd(e, t) {
    if (e === "input" || e === "change") return oo(t);
  }
  function md(e, t) {
    return (e === t && (e !== 0 || 1 / e === 1 / t)) || (e !== e && t !== t);
  }
  var Cn = typeof Object.is == "function" ? Object.is : md;
  function Nl(e, t) {
    if (Cn(e, t)) return !0;
    if (
      typeof e != "object" ||
      e === null ||
      typeof t != "object" ||
      t === null
    )
      return !1;
    var n = Object.keys(e),
      r = Object.keys(t);
    if (n.length !== r.length) return !1;
    for (r = 0; r < n.length; r++) {
      var l = n[r];
      if (!g.call(t, l) || !Cn(e[l], t[l])) return !1;
    }
    return !0;
  }
  function ua(e) {
    for (; e && e.firstChild;) e = e.firstChild;
    return e;
  }
  function ca(e, t) {
    var n = ua(e);
    e = 0;
    for (var r; n;) {
      if (n.nodeType === 3) {
        if (((r = e + n.textContent.length), e <= t && r >= t))
          return { node: n, offset: t - e };
        e = r;
      }
      e: {
        for (; n;) {
          if (n.nextSibling) {
            n = n.nextSibling;
            break e;
          }
          n = n.parentNode;
        }
        n = void 0;
      }
      n = ua(n);
    }
  }
  function da(e, t) {
    return e && t
      ? e === t
        ? !0
        : e && e.nodeType === 3
          ? !1
          : t && t.nodeType === 3
            ? da(e, t.parentNode)
            : "contains" in e
              ? e.contains(t)
              : e.compareDocumentPosition
                ? !!(e.compareDocumentPosition(t) & 16)
                : !1
      : !1;
  }
  function fa() {
    for (var e = window, t = De(); t instanceof e.HTMLIFrameElement;) {
      try {
        var n = typeof t.contentWindow.location.href == "string";
      } catch {
        n = !1;
      }
      if (n) e = t.contentWindow;
      else break;
      t = De(e.document);
    }
    return t;
  }
  function vi(e) {
    var t = e && e.nodeName && e.nodeName.toLowerCase();
    return (
      t &&
      ((t === "input" &&
        (e.type === "text" ||
          e.type === "search" ||
          e.type === "tel" ||
          e.type === "url" ||
          e.type === "password")) ||
        t === "textarea" ||
        e.contentEditable === "true")
    );
  }
  function hd(e) {
    var t = fa(),
      n = e.focusedElem,
      r = e.selectionRange;
    if (
      t !== n &&
      n &&
      n.ownerDocument &&
      da(n.ownerDocument.documentElement, n)
    ) {
      if (r !== null && vi(n)) {
        if (
          ((t = r.start),
          (e = r.end),
          e === void 0 && (e = t),
          "selectionStart" in n)
        )
          ((n.selectionStart = t),
            (n.selectionEnd = Math.min(e, n.value.length)));
        else if (
          ((e = ((t = n.ownerDocument || document) && t.defaultView) || window),
          e.getSelection)
        ) {
          e = e.getSelection();
          var l = n.textContent.length,
            o = Math.min(r.start, l);
          ((r = r.end === void 0 ? o : Math.min(r.end, l)),
            !e.extend && o > r && ((l = r), (r = o), (o = l)),
            (l = ca(n, o)));
          var i = ca(n, r);
          l &&
            i &&
            (e.rangeCount !== 1 ||
              e.anchorNode !== l.node ||
              e.anchorOffset !== l.offset ||
              e.focusNode !== i.node ||
              e.focusOffset !== i.offset) &&
            ((t = t.createRange()),
            t.setStart(l.node, l.offset),
            e.removeAllRanges(),
            o > r
              ? (e.addRange(t), e.extend(i.node, i.offset))
              : (t.setEnd(i.node, i.offset), e.addRange(t)));
        }
      }
      for (t = [], e = n; (e = e.parentNode);)
        e.nodeType === 1 &&
          t.push({ element: e, left: e.scrollLeft, top: e.scrollTop });
      for (typeof n.focus == "function" && n.focus(), n = 0; n < t.length; n++)
        ((e = t[n]),
          (e.element.scrollLeft = e.left),
          (e.element.scrollTop = e.top));
    }
  }
  var gd = A && "documentMode" in document && 11 >= document.documentMode,
    Br = null,
    yi = null,
    Ml = null,
    xi = !1;
  function pa(e, t, n) {
    var r =
      n.window === n ? n.document : n.nodeType === 9 ? n : n.ownerDocument;
    xi ||
      Br == null ||
      Br !== De(r) ||
      ((r = Br),
      "selectionStart" in r && vi(r)
        ? (r = { start: r.selectionStart, end: r.selectionEnd })
        : ((r = (
            (r.ownerDocument && r.ownerDocument.defaultView) ||
            window
          ).getSelection()),
          (r = {
            anchorNode: r.anchorNode,
            anchorOffset: r.anchorOffset,
            focusNode: r.focusNode,
            focusOffset: r.focusOffset,
          })),
      (Ml && Nl(Ml, r)) ||
        ((Ml = r),
        (r = uo(yi, "onSelect")),
        0 < r.length &&
          ((t = new ui("onSelect", "select", null, t, n)),
          e.push({ event: t, listeners: r }),
          (t.target = Br))));
  }
  function io(e, t) {
    var n = {};
    return (
      (n[e.toLowerCase()] = t.toLowerCase()),
      (n["Webkit" + e] = "webkit" + t),
      (n["Moz" + e] = "moz" + t),
      n
    );
  }
  var Xr = {
      animationend: io("Animation", "AnimationEnd"),
      animationiteration: io("Animation", "AnimationIteration"),
      animationstart: io("Animation", "AnimationStart"),
      transitionend: io("Transition", "TransitionEnd"),
    },
    wi = {},
    ma = {};
  A &&
    ((ma = document.createElement("div").style),
    "AnimationEvent" in window ||
      (delete Xr.animationend.animation,
      delete Xr.animationiteration.animation,
      delete Xr.animationstart.animation),
    "TransitionEvent" in window || delete Xr.transitionend.transition);
  function so(e) {
    if (wi[e]) return wi[e];
    if (!Xr[e]) return e;
    var t = Xr[e],
      n;
    for (n in t) if (t.hasOwnProperty(n) && n in ma) return (wi[e] = t[n]);
    return e;
  }
  var ha = so("animationend"),
    ga = so("animationiteration"),
    va = so("animationstart"),
    ya = so("transitionend"),
    xa = new Map(),
    wa =
      "abort auxClick cancel canPlay canPlayThrough click close contextMenu copy cut drag dragEnd dragEnter dragExit dragLeave dragOver dragStart drop durationChange emptied encrypted ended error gotPointerCapture input invalid keyDown keyPress keyUp load loadedData loadedMetadata loadStart lostPointerCapture mouseDown mouseMove mouseOut mouseOver mouseUp paste pause play playing pointerCancel pointerDown pointerMove pointerOut pointerOver pointerUp progress rateChange reset resize seeked seeking stalled submit suspend timeUpdate touchCancel touchEnd touchStart volumeChange scroll toggle touchMove waiting wheel".split(
        " ",
      );
  function nr(e, t) {
    (xa.set(e, t), h(t, [e]));
  }
  for (var ki = 0; ki < wa.length; ki++) {
    var Si = wa[ki],
      vd = Si.toLowerCase(),
      yd = Si[0].toUpperCase() + Si.slice(1);
    nr(vd, "on" + yd);
  }
  (nr(ha, "onAnimationEnd"),
    nr(ga, "onAnimationIteration"),
    nr(va, "onAnimationStart"),
    nr("dblclick", "onDoubleClick"),
    nr("focusin", "onFocus"),
    nr("focusout", "onBlur"),
    nr(ya, "onTransitionEnd"),
    I("onMouseEnter", ["mouseout", "mouseover"]),
    I("onMouseLeave", ["mouseout", "mouseover"]),
    I("onPointerEnter", ["pointerout", "pointerover"]),
    I("onPointerLeave", ["pointerout", "pointerover"]),
    h(
      "onChange",
      "change click focusin focusout input keydown keyup selectionchange".split(
        " ",
      ),
    ),
    h(
      "onSelect",
      "focusout contextmenu dragend focusin keydown keyup mousedown mouseup selectionchange".split(
        " ",
      ),
    ),
    h("onBeforeInput", ["compositionend", "keypress", "textInput", "paste"]),
    h(
      "onCompositionEnd",
      "compositionend focusout keydown keypress keyup mousedown".split(" "),
    ),
    h(
      "onCompositionStart",
      "compositionstart focusout keydown keypress keyup mousedown".split(" "),
    ),
    h(
      "onCompositionUpdate",
      "compositionupdate focusout keydown keypress keyup mousedown".split(" "),
    ));
  var Cl =
      "abort canplay canplaythrough durationchange emptied encrypted ended error loadeddata loadedmetadata loadstart pause play playing progress ratechange resize seeked seeking stalled suspend timeupdate volumechange waiting".split(
        " ",
      ),
    xd = new Set(
      "cancel close invalid load scroll toggle".split(" ").concat(Cl),
    );
  function ka(e, t, n) {
    var r = e.type || "unknown-event";
    ((e.currentTarget = n), li(r, t, void 0, e), (e.currentTarget = null));
  }
  function Sa(e, t) {
    t = (t & 4) !== 0;
    for (var n = 0; n < e.length; n++) {
      var r = e[n],
        l = r.event;
      r = r.listeners;
      e: {
        var o = void 0;
        if (t)
          for (var i = r.length - 1; 0 <= i; i--) {
            var f = r[i],
              p = f.instance,
              S = f.currentTarget;
            if (((f = f.listener), p !== o && l.isPropagationStopped()))
              break e;
            (ka(l, f, S), (o = p));
          }
        else
          for (i = 0; i < r.length; i++) {
            if (
              ((f = r[i]),
              (p = f.instance),
              (S = f.currentTarget),
              (f = f.listener),
              p !== o && l.isPropagationStopped())
            )
              break e;
            (ka(l, f, S), (o = p));
          }
      }
    }
    if (kr) throw ((e = Sr), (kr = !1), (Sr = null), e);
  }
  function rt(e, t) {
    var n = t[Pi];
    n === void 0 && (n = t[Pi] = new Set());
    var r = e + "__bubble";
    n.has(r) || (Na(t, e, 2, !1), n.add(r));
  }
  function Ni(e, t, n) {
    var r = 0;
    (t && (r |= 4), Na(n, e, r, t));
  }
  var ao = "_reactListening" + Math.random().toString(36).slice(2);
  function jl(e) {
    if (!e[ao]) {
      ((e[ao] = !0),
        k.forEach(function (n) {
          n !== "selectionchange" && (xd.has(n) || Ni(n, !1, e), Ni(n, !0, e));
        }));
      var t = e.nodeType === 9 ? e : e.ownerDocument;
      t === null || t[ao] || ((t[ao] = !0), Ni("selectionchange", !1, t));
    }
  }
  function Na(e, t, n, r) {
    switch (si(t)) {
      case 1:
        var l = ii;
        break;
      case 4:
        l = eo;
        break;
      default:
        l = Qt;
    }
    ((n = l.bind(null, t, n, e)),
      (l = void 0),
      !pl ||
        (t !== "touchstart" && t !== "touchmove" && t !== "wheel") ||
        (l = !0),
      r
        ? l !== void 0
          ? e.addEventListener(t, n, { capture: !0, passive: l })
          : e.addEventListener(t, n, !0)
        : l !== void 0
          ? e.addEventListener(t, n, { passive: l })
          : e.addEventListener(t, n, !1));
  }
  function Mi(e, t, n, r, l) {
    var o = r;
    if ((t & 1) === 0 && (t & 2) === 0 && r !== null)
      e: for (;;) {
        if (r === null) return;
        var i = r.tag;
        if (i === 3 || i === 4) {
          var f = r.stateNode.containerInfo;
          if (f === l || (f.nodeType === 8 && f.parentNode === l)) break;
          if (i === 4)
            for (i = r.return; i !== null;) {
              var p = i.tag;
              if (
                (p === 3 || p === 4) &&
                ((p = i.stateNode.containerInfo),
                p === l || (p.nodeType === 8 && p.parentNode === l))
              )
                return;
              i = i.return;
            }
          for (; f !== null;) {
            if (((i = Cr(f)), i === null)) return;
            if (((p = i.tag), p === 5 || p === 6)) {
              r = o = i;
              continue e;
            }
            f = f.parentNode;
          }
        }
        r = r.return;
      }
    Xl(function () {
      var S = o,
        T = Fe(n),
        P = [];
      e: {
        var E = xa.get(e);
        if (E !== void 0) {
          var V = ui,
            Z = e;
          switch (e) {
            case "keypress":
              if (no(n) === 0) break e;
            case "keydown":
            case "keyup":
              V = Kc;
              break;
            case "focusin":
              ((Z = "focus"), (V = fi));
              break;
            case "focusout":
              ((Z = "blur"), (V = fi));
              break;
            case "beforeblur":
            case "afterblur":
              V = fi;
              break;
            case "click":
              if (n.button === 2) break e;
            case "auxclick":
            case "dblclick":
            case "mousedown":
            case "mousemove":
            case "mouseup":
            case "mouseout":
            case "mouseover":
            case "contextmenu":
              V = Ks;
              break;
            case "drag":
            case "dragend":
            case "dragenter":
            case "dragexit":
            case "dragleave":
            case "dragover":
            case "dragstart":
            case "drop":
              V = Fc;
              break;
            case "touchcancel":
            case "touchend":
            case "touchmove":
            case "touchstart":
              V = qc;
              break;
            case ha:
            case ga:
            case va:
              V = $c;
              break;
            case ya:
              V = ed;
              break;
            case "scroll":
              V = Lc;
              break;
            case "wheel":
              V = nd;
              break;
            case "copy":
            case "cut":
            case "paste":
              V = Hc;
              break;
            case "gotpointercapture":
            case "lostpointercapture":
            case "pointercancel":
            case "pointerdown":
            case "pointermove":
            case "pointerout":
            case "pointerover":
            case "pointerup":
              V = Zs;
          }
          var ee = (t & 4) !== 0,
            vt = !ee && e === "scroll",
            x = ee ? (E !== null ? E + "Capture" : null) : E;
          ee = [];
          for (var m = S, w; m !== null;) {
            w = m;
            var D = w.stateNode;
            if (
              (w.tag === 5 &&
                D !== null &&
                ((w = D),
                x !== null &&
                  ((D = Jn(m, x)), D != null && ee.push(El(m, D, w)))),
              vt)
            )
              break;
            m = m.return;
          }
          0 < ee.length &&
            ((E = new V(E, Z, null, n, T)),
            P.push({ event: E, listeners: ee }));
        }
      }
      if ((t & 7) === 0) {
        e: {
          if (
            ((E = e === "mouseover" || e === "pointerover"),
            (V = e === "mouseout" || e === "pointerout"),
            E &&
              n !== Dt &&
              (Z = n.relatedTarget || n.fromElement) &&
              (Cr(Z) || Z[Un]))
          )
            break e;
          if (
            (V || E) &&
            ((E =
              T.window === T
                ? T
                : (E = T.ownerDocument)
                  ? E.defaultView || E.parentWindow
                  : window),
            V
              ? ((Z = n.relatedTarget || n.toElement),
                (V = S),
                (Z = Z ? Cr(Z) : null),
                Z !== null &&
                  ((vt = Wn(Z)), Z !== vt || (Z.tag !== 5 && Z.tag !== 6)) &&
                  (Z = null))
              : ((V = null), (Z = S)),
            V !== Z)
          ) {
            if (
              ((ee = Ks),
              (D = "onMouseLeave"),
              (x = "onMouseEnter"),
              (m = "mouse"),
              (e === "pointerout" || e === "pointerover") &&
                ((ee = Zs),
                (D = "onPointerLeave"),
                (x = "onPointerEnter"),
                (m = "pointer")),
              (vt = V == null ? E : Kr(V)),
              (w = Z == null ? E : Kr(Z)),
              (E = new ee(D, m + "leave", V, n, T)),
              (E.target = vt),
              (E.relatedTarget = w),
              (D = null),
              Cr(T) === S &&
                ((ee = new ee(x, m + "enter", Z, n, T)),
                (ee.target = w),
                (ee.relatedTarget = vt),
                (D = ee)),
              (vt = D),
              V && Z)
            )
              t: {
                for (ee = V, x = Z, m = 0, w = ee; w; w = Yr(w)) m++;
                for (w = 0, D = x; D; D = Yr(D)) w++;
                for (; 0 < m - w;) ((ee = Yr(ee)), m--);
                for (; 0 < w - m;) ((x = Yr(x)), w--);
                for (; m--;) {
                  if (ee === x || (x !== null && ee === x.alternate)) break t;
                  ((ee = Yr(ee)), (x = Yr(x)));
                }
                ee = null;
              }
            else ee = null;
            (V !== null && Ma(P, E, V, ee, !1),
              Z !== null && vt !== null && Ma(P, vt, Z, ee, !0));
          }
        }
        e: {
          if (
            ((E = S ? Kr(S) : window),
            (V = E.nodeName && E.nodeName.toLowerCase()),
            V === "select" || (V === "input" && E.type === "file"))
          )
            var ne = ud;
          else if (ra(E))
            if (oa) ne = pd;
            else {
              ne = dd;
              var de = cd;
            }
          else
            (V = E.nodeName) &&
              V.toLowerCase() === "input" &&
              (E.type === "checkbox" || E.type === "radio") &&
              (ne = fd);
          if (ne && (ne = ne(e, S))) {
            la(P, ne, n, T);
            break e;
          }
          (de && de(e, E, S),
            e === "focusout" &&
              (de = E._wrapperState) &&
              de.controlled &&
              E.type === "number" &&
              U(E, "number", E.value));
        }
        switch (((de = S ? Kr(S) : window), e)) {
          case "focusin":
            (ra(de) || de.contentEditable === "true") &&
              ((Br = de), (yi = S), (Ml = null));
            break;
          case "focusout":
            Ml = yi = Br = null;
            break;
          case "mousedown":
            xi = !0;
            break;
          case "contextmenu":
          case "mouseup":
          case "dragend":
            ((xi = !1), pa(P, n, T));
            break;
          case "selectionchange":
            if (gd) break;
          case "keydown":
          case "keyup":
            pa(P, n, T);
        }
        var fe;
        if (mi)
          e: {
            switch (e) {
              case "compositionstart":
                var ve = "onCompositionStart";
                break e;
              case "compositionend":
                ve = "onCompositionEnd";
                break e;
              case "compositionupdate":
                ve = "onCompositionUpdate";
                break e;
            }
            ve = void 0;
          }
        else
          Vr
            ? ta(e, n) && (ve = "onCompositionEnd")
            : e === "keydown" &&
              n.keyCode === 229 &&
              (ve = "onCompositionStart");
        (ve &&
          (qs &&
            n.locale !== "ko" &&
            (Vr || ve !== "onCompositionStart"
              ? ve === "onCompositionEnd" && Vr && (fe = Ys())
              : ((tr = T),
                (ai = "value" in tr ? tr.value : tr.textContent),
                (Vr = !0))),
          (de = uo(S, ve)),
          0 < de.length &&
            ((ve = new Gs(ve, e, null, n, T)),
            P.push({ event: ve, listeners: de }),
            fe
              ? (ve.data = fe)
              : ((fe = na(n)), fe !== null && (ve.data = fe)))),
          (fe = ld ? od(e, n) : id(e, n)) &&
            ((S = uo(S, "onBeforeInput")),
            0 < S.length &&
              ((T = new Gs("onBeforeInput", "beforeinput", null, n, T)),
              P.push({ event: T, listeners: S }),
              (T.data = fe))));
      }
      Sa(P, t);
    });
  }
  function El(e, t, n) {
    return { instance: e, listener: t, currentTarget: n };
  }
  function uo(e, t) {
    for (var n = t + "Capture", r = []; e !== null;) {
      var l = e,
        o = l.stateNode;
      (l.tag === 5 &&
        o !== null &&
        ((l = o),
        (o = Jn(e, n)),
        o != null && r.unshift(El(e, o, l)),
        (o = Jn(e, t)),
        o != null && r.push(El(e, o, l))),
        (e = e.return));
    }
    return r;
  }
  function Yr(e) {
    if (e === null) return null;
    do e = e.return;
    while (e && e.tag !== 5);
    return e || null;
  }
  function Ma(e, t, n, r, l) {
    for (var o = t._reactName, i = []; n !== null && n !== r;) {
      var f = n,
        p = f.alternate,
        S = f.stateNode;
      if (p !== null && p === r) break;
      (f.tag === 5 &&
        S !== null &&
        ((f = S),
        l
          ? ((p = Jn(n, o)), p != null && i.unshift(El(n, p, f)))
          : l || ((p = Jn(n, o)), p != null && i.push(El(n, p, f)))),
        (n = n.return));
    }
    i.length !== 0 && e.push({ event: t, listeners: i });
  }
  var wd = /\r\n?/g,
    kd = /\u0000|\uFFFD/g;
  function Ca(e) {
    return (typeof e == "string" ? e : "" + e)
      .replace(
        wd,
        `
`,
      )
      .replace(kd, "");
  }
  function co(e, t, n) {
    if (((t = Ca(t)), Ca(e) !== t && n)) throw Error(d(425));
  }
  function fo() {}
  var Ci = null,
    ji = null;
  function Ei(e, t) {
    return (
      e === "textarea" ||
      e === "noscript" ||
      typeof t.children == "string" ||
      typeof t.children == "number" ||
      (typeof t.dangerouslySetInnerHTML == "object" &&
        t.dangerouslySetInnerHTML !== null &&
        t.dangerouslySetInnerHTML.__html != null)
    );
  }
  var Ti = typeof setTimeout == "function" ? setTimeout : void 0,
    Sd = typeof clearTimeout == "function" ? clearTimeout : void 0,
    ja = typeof Promise == "function" ? Promise : void 0,
    Nd =
      typeof queueMicrotask == "function"
        ? queueMicrotask
        : typeof ja < "u"
          ? function (e) {
              return ja.resolve(null).then(e).catch(Md);
            }
          : Ti;
  function Md(e) {
    setTimeout(function () {
      throw e;
    });
  }
  function bi(e, t) {
    var n = t,
      r = 0;
    do {
      var l = n.nextSibling;
      if ((e.removeChild(n), l && l.nodeType === 8))
        if (((n = l.data), n === "/$")) {
          if (r === 0) {
            (e.removeChild(l), mn(t));
            return;
          }
          r--;
        } else (n !== "$" && n !== "$?" && n !== "$!") || r++;
      n = l;
    } while (n);
    mn(t);
  }
  function rr(e) {
    for (; e != null; e = e.nextSibling) {
      var t = e.nodeType;
      if (t === 1 || t === 3) break;
      if (t === 8) {
        if (((t = e.data), t === "$" || t === "$!" || t === "$?")) break;
        if (t === "/$") return null;
      }
    }
    return e;
  }
  function Ea(e) {
    e = e.previousSibling;
    for (var t = 0; e;) {
      if (e.nodeType === 8) {
        var n = e.data;
        if (n === "$" || n === "$!" || n === "$?") {
          if (t === 0) return e;
          t--;
        } else n === "/$" && t++;
      }
      e = e.previousSibling;
    }
    return null;
  }
  var Qr = Math.random().toString(36).slice(2),
    Dn = "__reactFiber$" + Qr,
    Tl = "__reactProps$" + Qr,
    Un = "__reactContainer$" + Qr,
    Pi = "__reactEvents$" + Qr,
    Cd = "__reactListeners$" + Qr,
    jd = "__reactHandles$" + Qr;
  function Cr(e) {
    var t = e[Dn];
    if (t) return t;
    for (var n = e.parentNode; n;) {
      if ((t = n[Un] || n[Dn])) {
        if (
          ((n = t.alternate),
          t.child !== null || (n !== null && n.child !== null))
        )
          for (e = Ea(e); e !== null;) {
            if ((n = e[Dn])) return n;
            e = Ea(e);
          }
        return t;
      }
      ((e = n), (n = e.parentNode));
    }
    return null;
  }
  function bl(e) {
    return (
      (e = e[Dn] || e[Un]),
      !e || (e.tag !== 5 && e.tag !== 6 && e.tag !== 13 && e.tag !== 3)
        ? null
        : e
    );
  }
  function Kr(e) {
    if (e.tag === 5 || e.tag === 6) return e.stateNode;
    throw Error(d(33));
  }
  function po(e) {
    return e[Tl] || null;
  }
  var zi = [],
    Gr = -1;
  function lr(e) {
    return { current: e };
  }
  function lt(e) {
    0 > Gr || ((e.current = zi[Gr]), (zi[Gr] = null), Gr--);
  }
  function qe(e, t) {
    (Gr++, (zi[Gr] = e.current), (e.current = t));
  }
  var or = {},
    At = lr(or),
    Kt = lr(!1),
    jr = or;
  function Zr(e, t) {
    var n = e.type.contextTypes;
    if (!n) return or;
    var r = e.stateNode;
    if (r && r.__reactInternalMemoizedUnmaskedChildContext === t)
      return r.__reactInternalMemoizedMaskedChildContext;
    var l = {},
      o;
    for (o in n) l[o] = t[o];
    return (
      r &&
        ((e = e.stateNode),
        (e.__reactInternalMemoizedUnmaskedChildContext = t),
        (e.__reactInternalMemoizedMaskedChildContext = l)),
      l
    );
  }
  function Gt(e) {
    return ((e = e.childContextTypes), e != null);
  }
  function mo() {
    (lt(Kt), lt(At));
  }
  function Ta(e, t, n) {
    if (At.current !== or) throw Error(d(168));
    (qe(At, t), qe(Kt, n));
  }
  function ba(e, t, n) {
    var r = e.stateNode;
    if (((t = t.childContextTypes), typeof r.getChildContext != "function"))
      return n;
    r = r.getChildContext();
    for (var l in r) if (!(l in t)) throw Error(d(108, Pe(e) || "Unknown", l));
    return L({}, n, r);
  }
  function ho(e) {
    return (
      (e =
        ((e = e.stateNode) && e.__reactInternalMemoizedMergedChildContext) ||
        or),
      (jr = At.current),
      qe(At, e),
      qe(Kt, Kt.current),
      !0
    );
  }
  function Pa(e, t, n) {
    var r = e.stateNode;
    if (!r) throw Error(d(169));
    (n
      ? ((e = ba(e, t, jr)),
        (r.__reactInternalMemoizedMergedChildContext = e),
        lt(Kt),
        lt(At),
        qe(At, e))
      : lt(Kt),
      qe(Kt, n));
  }
  var Vn = null,
    go = !1,
    Ri = !1;
  function za(e) {
    Vn === null ? (Vn = [e]) : Vn.push(e);
  }
  function Ed(e) {
    ((go = !0), za(e));
  }
  function ir() {
    if (!Ri && Vn !== null) {
      Ri = !0;
      var e = 0,
        t = J;
      try {
        var n = Vn;
        for (J = 1; e < n.length; e++) {
          var r = n[e];
          do r = r(!0);
          while (r !== null);
        }
        ((Vn = null), (go = !1));
      } catch (l) {
        throw (Vn !== null && (Vn = Vn.slice(e + 1)), ml(Hr, ir), l);
      } finally {
        ((J = t), (Ri = !1));
      }
    }
    return null;
  }
  var qr = [],
    Jr = 0,
    vo = null,
    yo = 0,
    hn = [],
    gn = 0,
    Er = null,
    Bn = 1,
    Xn = "";
  function Tr(e, t) {
    ((qr[Jr++] = yo), (qr[Jr++] = vo), (vo = e), (yo = t));
  }
  function Ra(e, t, n) {
    ((hn[gn++] = Bn), (hn[gn++] = Xn), (hn[gn++] = Er), (Er = e));
    var r = Bn;
    e = Xn;
    var l = 32 - Se(r) - 1;
    ((r &= ~(1 << l)), (n += 1));
    var o = 32 - Se(t) + l;
    if (30 < o) {
      var i = l - (l % 5);
      ((o = (r & ((1 << i) - 1)).toString(32)),
        (r >>= i),
        (l -= i),
        (Bn = (1 << (32 - Se(t) + l)) | (n << l) | r),
        (Xn = o + e));
    } else ((Bn = (1 << o) | (n << l) | r), (Xn = e));
  }
  function _i(e) {
    e.return !== null && (Tr(e, 1), Ra(e, 1, 0));
  }
  function Ii(e) {
    for (; e === vo;)
      ((vo = qr[--Jr]), (qr[Jr] = null), (yo = qr[--Jr]), (qr[Jr] = null));
    for (; e === Er;)
      ((Er = hn[--gn]),
        (hn[gn] = null),
        (Xn = hn[--gn]),
        (hn[gn] = null),
        (Bn = hn[--gn]),
        (hn[gn] = null));
  }
  var ln = null,
    on = null,
    it = !1,
    jn = null;
  function _a(e, t) {
    var n = wn(5, null, null, 0);
    ((n.elementType = "DELETED"),
      (n.stateNode = t),
      (n.return = e),
      (t = e.deletions),
      t === null ? ((e.deletions = [n]), (e.flags |= 16)) : t.push(n));
  }
  function Ia(e, t) {
    switch (e.tag) {
      case 5:
        var n = e.type;
        return (
          (t =
            t.nodeType !== 1 || n.toLowerCase() !== t.nodeName.toLowerCase()
              ? null
              : t),
          t !== null
            ? ((e.stateNode = t), (ln = e), (on = rr(t.firstChild)), !0)
            : !1
        );
      case 6:
        return (
          (t = e.pendingProps === "" || t.nodeType !== 3 ? null : t),
          t !== null ? ((e.stateNode = t), (ln = e), (on = null), !0) : !1
        );
      case 13:
        return (
          (t = t.nodeType !== 8 ? null : t),
          t !== null
            ? ((n = Er !== null ? { id: Bn, overflow: Xn } : null),
              (e.memoizedState = {
                dehydrated: t,
                treeContext: n,
                retryLane: 1073741824,
              }),
              (n = wn(18, null, null, 0)),
              (n.stateNode = t),
              (n.return = e),
              (e.child = n),
              (ln = e),
              (on = null),
              !0)
            : !1
        );
      default:
        return !1;
    }
  }
  function Li(e) {
    return (e.mode & 1) !== 0 && (e.flags & 128) === 0;
  }
  function Di(e) {
    if (it) {
      var t = on;
      if (t) {
        var n = t;
        if (!Ia(e, t)) {
          if (Li(e)) throw Error(d(418));
          t = rr(n.nextSibling);
          var r = ln;
          t && Ia(e, t)
            ? _a(r, n)
            : ((e.flags = (e.flags & -4097) | 2), (it = !1), (ln = e));
        }
      } else {
        if (Li(e)) throw Error(d(418));
        ((e.flags = (e.flags & -4097) | 2), (it = !1), (ln = e));
      }
    }
  }
  function La(e) {
    for (
      e = e.return;
      e !== null && e.tag !== 5 && e.tag !== 3 && e.tag !== 13;
    )
      e = e.return;
    ln = e;
  }
  function xo(e) {
    if (e !== ln) return !1;
    if (!it) return (La(e), (it = !0), !1);
    var t;
    if (
      ((t = e.tag !== 3) &&
        !(t = e.tag !== 5) &&
        ((t = e.type),
        (t = t !== "head" && t !== "body" && !Ei(e.type, e.memoizedProps))),
      t && (t = on))
    ) {
      if (Li(e)) throw (Da(), Error(d(418)));
      for (; t;) (_a(e, t), (t = rr(t.nextSibling)));
    }
    if ((La(e), e.tag === 13)) {
      if (((e = e.memoizedState), (e = e !== null ? e.dehydrated : null), !e))
        throw Error(d(317));
      e: {
        for (e = e.nextSibling, t = 0; e;) {
          if (e.nodeType === 8) {
            var n = e.data;
            if (n === "/$") {
              if (t === 0) {
                on = rr(e.nextSibling);
                break e;
              }
              t--;
            } else (n !== "$" && n !== "$!" && n !== "$?") || t++;
          }
          e = e.nextSibling;
        }
        on = null;
      }
    } else on = ln ? rr(e.stateNode.nextSibling) : null;
    return !0;
  }
  function Da() {
    for (var e = on; e;) e = rr(e.nextSibling);
  }
  function el() {
    ((on = ln = null), (it = !1));
  }
  function Fi(e) {
    jn === null ? (jn = [e]) : jn.push(e);
  }
  var Td = te.ReactCurrentBatchConfig;
  function Pl(e, t, n) {
    if (
      ((e = n.ref),
      e !== null && typeof e != "function" && typeof e != "object")
    ) {
      if (n._owner) {
        if (((n = n._owner), n)) {
          if (n.tag !== 1) throw Error(d(309));
          var r = n.stateNode;
        }
        if (!r) throw Error(d(147, e));
        var l = r,
          o = "" + e;
        return t !== null &&
          t.ref !== null &&
          typeof t.ref == "function" &&
          t.ref._stringRef === o
          ? t.ref
          : ((t = function (i) {
              var f = l.refs;
              i === null ? delete f[o] : (f[o] = i);
            }),
            (t._stringRef = o),
            t);
      }
      if (typeof e != "string") throw Error(d(284));
      if (!n._owner) throw Error(d(290, e));
    }
    return e;
  }
  function wo(e, t) {
    throw (
      (e = Object.prototype.toString.call(t)),
      Error(
        d(
          31,
          e === "[object Object]"
            ? "object with keys {" + Object.keys(t).join(", ") + "}"
            : e,
        ),
      )
    );
  }
  function Fa(e) {
    var t = e._init;
    return t(e._payload);
  }
  function Aa(e) {
    function t(x, m) {
      if (e) {
        var w = x.deletions;
        w === null ? ((x.deletions = [m]), (x.flags |= 16)) : w.push(m);
      }
    }
    function n(x, m) {
      if (!e) return null;
      for (; m !== null;) (t(x, m), (m = m.sibling));
      return null;
    }
    function r(x, m) {
      for (x = new Map(); m !== null;)
        (m.key !== null ? x.set(m.key, m) : x.set(m.index, m), (m = m.sibling));
      return x;
    }
    function l(x, m) {
      return ((x = mr(x, m)), (x.index = 0), (x.sibling = null), x);
    }
    function o(x, m, w) {
      return (
        (x.index = w),
        e
          ? ((w = x.alternate),
            w !== null
              ? ((w = w.index), w < m ? ((x.flags |= 2), m) : w)
              : ((x.flags |= 2), m))
          : ((x.flags |= 1048576), m)
      );
    }
    function i(x) {
      return (e && x.alternate === null && (x.flags |= 2), x);
    }
    function f(x, m, w, D) {
      return m === null || m.tag !== 6
        ? ((m = Ts(w, x.mode, D)), (m.return = x), m)
        : ((m = l(m, w)), (m.return = x), m);
    }
    function p(x, m, w, D) {
      var ne = w.type;
      return ne === Re
        ? T(x, m, w.props.children, D, w.key)
        : m !== null &&
            (m.elementType === ne ||
              (typeof ne == "object" &&
                ne !== null &&
                ne.$$typeof === _ &&
                Fa(ne) === m.type))
          ? ((D = l(m, w.props)), (D.ref = Pl(x, m, w)), (D.return = x), D)
          : ((D = Vo(w.type, w.key, w.props, null, x.mode, D)),
            (D.ref = Pl(x, m, w)),
            (D.return = x),
            D);
    }
    function S(x, m, w, D) {
      return m === null ||
        m.tag !== 4 ||
        m.stateNode.containerInfo !== w.containerInfo ||
        m.stateNode.implementation !== w.implementation
        ? ((m = bs(w, x.mode, D)), (m.return = x), m)
        : ((m = l(m, w.children || [])), (m.return = x), m);
    }
    function T(x, m, w, D, ne) {
      return m === null || m.tag !== 7
        ? ((m = Dr(w, x.mode, D, ne)), (m.return = x), m)
        : ((m = l(m, w)), (m.return = x), m);
    }
    function P(x, m, w) {
      if ((typeof m == "string" && m !== "") || typeof m == "number")
        return ((m = Ts("" + m, x.mode, w)), (m.return = x), m);
      if (typeof m == "object" && m !== null) {
        switch (m.$$typeof) {
          case ce:
            return (
              (w = Vo(m.type, m.key, m.props, null, x.mode, w)),
              (w.ref = Pl(x, null, m)),
              (w.return = x),
              w
            );
          case Be:
            return ((m = bs(m, x.mode, w)), (m.return = x), m);
          case _:
            var D = m._init;
            return P(x, D(m._payload), w);
        }
        if (xt(m) || Q(m))
          return ((m = Dr(m, x.mode, w, null)), (m.return = x), m);
        wo(x, m);
      }
      return null;
    }
    function E(x, m, w, D) {
      var ne = m !== null ? m.key : null;
      if ((typeof w == "string" && w !== "") || typeof w == "number")
        return ne !== null ? null : f(x, m, "" + w, D);
      if (typeof w == "object" && w !== null) {
        switch (w.$$typeof) {
          case ce:
            return w.key === ne ? p(x, m, w, D) : null;
          case Be:
            return w.key === ne ? S(x, m, w, D) : null;
          case _:
            return ((ne = w._init), E(x, m, ne(w._payload), D));
        }
        if (xt(w) || Q(w)) return ne !== null ? null : T(x, m, w, D, null);
        wo(x, w);
      }
      return null;
    }
    function V(x, m, w, D, ne) {
      if ((typeof D == "string" && D !== "") || typeof D == "number")
        return ((x = x.get(w) || null), f(m, x, "" + D, ne));
      if (typeof D == "object" && D !== null) {
        switch (D.$$typeof) {
          case ce:
            return (
              (x = x.get(D.key === null ? w : D.key) || null),
              p(m, x, D, ne)
            );
          case Be:
            return (
              (x = x.get(D.key === null ? w : D.key) || null),
              S(m, x, D, ne)
            );
          case _:
            var de = D._init;
            return V(x, m, w, de(D._payload), ne);
        }
        if (xt(D) || Q(D))
          return ((x = x.get(w) || null), T(m, x, D, ne, null));
        wo(m, D);
      }
      return null;
    }
    function Z(x, m, w, D) {
      for (
        var ne = null, de = null, fe = m, ve = (m = 0), Pt = null;
        fe !== null && ve < w.length;
        ve++
      ) {
        fe.index > ve ? ((Pt = fe), (fe = null)) : (Pt = fe.sibling);
        var Ve = E(x, fe, w[ve], D);
        if (Ve === null) {
          fe === null && (fe = Pt);
          break;
        }
        (e && fe && Ve.alternate === null && t(x, fe),
          (m = o(Ve, m, ve)),
          de === null ? (ne = Ve) : (de.sibling = Ve),
          (de = Ve),
          (fe = Pt));
      }
      if (ve === w.length) return (n(x, fe), it && Tr(x, ve), ne);
      if (fe === null) {
        for (; ve < w.length; ve++)
          ((fe = P(x, w[ve], D)),
            fe !== null &&
              ((m = o(fe, m, ve)),
              de === null ? (ne = fe) : (de.sibling = fe),
              (de = fe)));
        return (it && Tr(x, ve), ne);
      }
      for (fe = r(x, fe); ve < w.length; ve++)
        ((Pt = V(fe, x, ve, w[ve], D)),
          Pt !== null &&
            (e &&
              Pt.alternate !== null &&
              fe.delete(Pt.key === null ? ve : Pt.key),
            (m = o(Pt, m, ve)),
            de === null ? (ne = Pt) : (de.sibling = Pt),
            (de = Pt)));
      return (
        e &&
          fe.forEach(function (hr) {
            return t(x, hr);
          }),
        it && Tr(x, ve),
        ne
      );
    }
    function ee(x, m, w, D) {
      var ne = Q(w);
      if (typeof ne != "function") throw Error(d(150));
      if (((w = ne.call(w)), w == null)) throw Error(d(151));
      for (
        var de = (ne = null), fe = m, ve = (m = 0), Pt = null, Ve = w.next();
        fe !== null && !Ve.done;
        ve++, Ve = w.next()
      ) {
        fe.index > ve ? ((Pt = fe), (fe = null)) : (Pt = fe.sibling);
        var hr = E(x, fe, Ve.value, D);
        if (hr === null) {
          fe === null && (fe = Pt);
          break;
        }
        (e && fe && hr.alternate === null && t(x, fe),
          (m = o(hr, m, ve)),
          de === null ? (ne = hr) : (de.sibling = hr),
          (de = hr),
          (fe = Pt));
      }
      if (Ve.done) return (n(x, fe), it && Tr(x, ve), ne);
      if (fe === null) {
        for (; !Ve.done; ve++, Ve = w.next())
          ((Ve = P(x, Ve.value, D)),
            Ve !== null &&
              ((m = o(Ve, m, ve)),
              de === null ? (ne = Ve) : (de.sibling = Ve),
              (de = Ve)));
        return (it && Tr(x, ve), ne);
      }
      for (fe = r(x, fe); !Ve.done; ve++, Ve = w.next())
        ((Ve = V(fe, x, ve, Ve.value, D)),
          Ve !== null &&
            (e &&
              Ve.alternate !== null &&
              fe.delete(Ve.key === null ? ve : Ve.key),
            (m = o(Ve, m, ve)),
            de === null ? (ne = Ve) : (de.sibling = Ve),
            (de = Ve)));
      return (
        e &&
          fe.forEach(function (af) {
            return t(x, af);
          }),
        it && Tr(x, ve),
        ne
      );
    }
    function vt(x, m, w, D) {
      if (
        (typeof w == "object" &&
          w !== null &&
          w.type === Re &&
          w.key === null &&
          (w = w.props.children),
        typeof w == "object" && w !== null)
      ) {
        switch (w.$$typeof) {
          case ce:
            e: {
              for (var ne = w.key, de = m; de !== null;) {
                if (de.key === ne) {
                  if (((ne = w.type), ne === Re)) {
                    if (de.tag === 7) {
                      (n(x, de.sibling),
                        (m = l(de, w.props.children)),
                        (m.return = x),
                        (x = m));
                      break e;
                    }
                  } else if (
                    de.elementType === ne ||
                    (typeof ne == "object" &&
                      ne !== null &&
                      ne.$$typeof === _ &&
                      Fa(ne) === de.type)
                  ) {
                    (n(x, de.sibling),
                      (m = l(de, w.props)),
                      (m.ref = Pl(x, de, w)),
                      (m.return = x),
                      (x = m));
                    break e;
                  }
                  n(x, de);
                  break;
                } else t(x, de);
                de = de.sibling;
              }
              w.type === Re
                ? ((m = Dr(w.props.children, x.mode, D, w.key)),
                  (m.return = x),
                  (x = m))
                : ((D = Vo(w.type, w.key, w.props, null, x.mode, D)),
                  (D.ref = Pl(x, m, w)),
                  (D.return = x),
                  (x = D));
            }
            return i(x);
          case Be:
            e: {
              for (de = w.key; m !== null;) {
                if (m.key === de)
                  if (
                    m.tag === 4 &&
                    m.stateNode.containerInfo === w.containerInfo &&
                    m.stateNode.implementation === w.implementation
                  ) {
                    (n(x, m.sibling),
                      (m = l(m, w.children || [])),
                      (m.return = x),
                      (x = m));
                    break e;
                  } else {
                    n(x, m);
                    break;
                  }
                else t(x, m);
                m = m.sibling;
              }
              ((m = bs(w, x.mode, D)), (m.return = x), (x = m));
            }
            return i(x);
          case _:
            return ((de = w._init), vt(x, m, de(w._payload), D));
        }
        if (xt(w)) return Z(x, m, w, D);
        if (Q(w)) return ee(x, m, w, D);
        wo(x, w);
      }
      return (typeof w == "string" && w !== "") || typeof w == "number"
        ? ((w = "" + w),
          m !== null && m.tag === 6
            ? (n(x, m.sibling), (m = l(m, w)), (m.return = x), (x = m))
            : (n(x, m), (m = Ts(w, x.mode, D)), (m.return = x), (x = m)),
          i(x))
        : n(x, m);
    }
    return vt;
  }
  var tl = Aa(!0),
    Oa = Aa(!1),
    ko = lr(null),
    So = null,
    nl = null,
    Ai = null;
  function Oi() {
    Ai = nl = So = null;
  }
  function $i(e) {
    var t = ko.current;
    (lt(ko), (e._currentValue = t));
  }
  function Wi(e, t, n) {
    for (; e !== null;) {
      var r = e.alternate;
      if (
        ((e.childLanes & t) !== t
          ? ((e.childLanes |= t), r !== null && (r.childLanes |= t))
          : r !== null && (r.childLanes & t) !== t && (r.childLanes |= t),
        e === n)
      )
        break;
      e = e.return;
    }
  }
  function rl(e, t) {
    ((So = e),
      (Ai = nl = null),
      (e = e.dependencies),
      e !== null &&
        e.firstContext !== null &&
        ((e.lanes & t) !== 0 && (Zt = !0), (e.firstContext = null)));
  }
  function vn(e) {
    var t = e._currentValue;
    if (Ai !== e)
      if (((e = { context: e, memoizedValue: t, next: null }), nl === null)) {
        if (So === null) throw Error(d(308));
        ((nl = e), (So.dependencies = { lanes: 0, firstContext: e }));
      } else nl = nl.next = e;
    return t;
  }
  var br = null;
  function Hi(e) {
    br === null ? (br = [e]) : br.push(e);
  }
  function $a(e, t, n, r) {
    var l = t.interleaved;
    return (
      l === null ? ((n.next = n), Hi(t)) : ((n.next = l.next), (l.next = n)),
      (t.interleaved = n),
      Yn(e, r)
    );
  }
  function Yn(e, t) {
    e.lanes |= t;
    var n = e.alternate;
    for (n !== null && (n.lanes |= t), n = e, e = e.return; e !== null;)
      ((e.childLanes |= t),
        (n = e.alternate),
        n !== null && (n.childLanes |= t),
        (n = e),
        (e = e.return));
    return n.tag === 3 ? n.stateNode : null;
  }
  var sr = !1;
  function Ui(e) {
    e.updateQueue = {
      baseState: e.memoizedState,
      firstBaseUpdate: null,
      lastBaseUpdate: null,
      shared: { pending: null, interleaved: null, lanes: 0 },
      effects: null,
    };
  }
  function Wa(e, t) {
    ((e = e.updateQueue),
      t.updateQueue === e &&
        (t.updateQueue = {
          baseState: e.baseState,
          firstBaseUpdate: e.firstBaseUpdate,
          lastBaseUpdate: e.lastBaseUpdate,
          shared: e.shared,
          effects: e.effects,
        }));
  }
  function Qn(e, t) {
    return {
      eventTime: e,
      lane: t,
      tag: 0,
      payload: null,
      callback: null,
      next: null,
    };
  }
  function ar(e, t, n) {
    var r = e.updateQueue;
    if (r === null) return null;
    if (((r = r.shared), (He & 2) !== 0)) {
      var l = r.pending;
      return (
        l === null ? (t.next = t) : ((t.next = l.next), (l.next = t)),
        (r.pending = t),
        Yn(e, n)
      );
    }
    return (
      (l = r.interleaved),
      l === null ? ((t.next = t), Hi(r)) : ((t.next = l.next), (l.next = t)),
      (r.interleaved = t),
      Yn(e, n)
    );
  }
  function No(e, t, n) {
    if (
      ((t = t.updateQueue), t !== null && ((t = t.shared), (n & 4194240) !== 0))
    ) {
      var r = t.lanes;
      ((r &= e.pendingLanes), (n |= r), (t.lanes = n), le(e, n));
    }
  }
  function Ha(e, t) {
    var n = e.updateQueue,
      r = e.alternate;
    if (r !== null && ((r = r.updateQueue), n === r)) {
      var l = null,
        o = null;
      if (((n = n.firstBaseUpdate), n !== null)) {
        do {
          var i = {
            eventTime: n.eventTime,
            lane: n.lane,
            tag: n.tag,
            payload: n.payload,
            callback: n.callback,
            next: null,
          };
          (o === null ? (l = o = i) : (o = o.next = i), (n = n.next));
        } while (n !== null);
        o === null ? (l = o = t) : (o = o.next = t);
      } else l = o = t;
      ((n = {
        baseState: r.baseState,
        firstBaseUpdate: l,
        lastBaseUpdate: o,
        shared: r.shared,
        effects: r.effects,
      }),
        (e.updateQueue = n));
      return;
    }
    ((e = n.lastBaseUpdate),
      e === null ? (n.firstBaseUpdate = t) : (e.next = t),
      (n.lastBaseUpdate = t));
  }
  function Mo(e, t, n, r) {
    var l = e.updateQueue;
    sr = !1;
    var o = l.firstBaseUpdate,
      i = l.lastBaseUpdate,
      f = l.shared.pending;
    if (f !== null) {
      l.shared.pending = null;
      var p = f,
        S = p.next;
      ((p.next = null), i === null ? (o = S) : (i.next = S), (i = p));
      var T = e.alternate;
      T !== null &&
        ((T = T.updateQueue),
        (f = T.lastBaseUpdate),
        f !== i &&
          (f === null ? (T.firstBaseUpdate = S) : (f.next = S),
          (T.lastBaseUpdate = p)));
    }
    if (o !== null) {
      var P = l.baseState;
      ((i = 0), (T = S = p = null), (f = o));
      do {
        var E = f.lane,
          V = f.eventTime;
        if ((r & E) === E) {
          T !== null &&
            (T = T.next =
              {
                eventTime: V,
                lane: 0,
                tag: f.tag,
                payload: f.payload,
                callback: f.callback,
                next: null,
              });
          e: {
            var Z = e,
              ee = f;
            switch (((E = t), (V = n), ee.tag)) {
              case 1:
                if (((Z = ee.payload), typeof Z == "function")) {
                  P = Z.call(V, P, E);
                  break e;
                }
                P = Z;
                break e;
              case 3:
                Z.flags = (Z.flags & -65537) | 128;
              case 0:
                if (
                  ((Z = ee.payload),
                  (E = typeof Z == "function" ? Z.call(V, P, E) : Z),
                  E == null)
                )
                  break e;
                P = L({}, P, E);
                break e;
              case 2:
                sr = !0;
            }
          }
          f.callback !== null &&
            f.lane !== 0 &&
            ((e.flags |= 64),
            (E = l.effects),
            E === null ? (l.effects = [f]) : E.push(f));
        } else
          ((V = {
            eventTime: V,
            lane: E,
            tag: f.tag,
            payload: f.payload,
            callback: f.callback,
            next: null,
          }),
            T === null ? ((S = T = V), (p = P)) : (T = T.next = V),
            (i |= E));
        if (((f = f.next), f === null)) {
          if (((f = l.shared.pending), f === null)) break;
          ((E = f),
            (f = E.next),
            (E.next = null),
            (l.lastBaseUpdate = E),
            (l.shared.pending = null));
        }
      } while (!0);
      if (
        (T === null && (p = P),
        (l.baseState = p),
        (l.firstBaseUpdate = S),
        (l.lastBaseUpdate = T),
        (t = l.shared.interleaved),
        t !== null)
      ) {
        l = t;
        do ((i |= l.lane), (l = l.next));
        while (l !== t);
      } else o === null && (l.shared.lanes = 0);
      ((Rr |= i), (e.lanes = i), (e.memoizedState = P));
    }
  }
  function Ua(e, t, n) {
    if (((e = t.effects), (t.effects = null), e !== null))
      for (t = 0; t < e.length; t++) {
        var r = e[t],
          l = r.callback;
        if (l !== null) {
          if (((r.callback = null), (r = n), typeof l != "function"))
            throw Error(d(191, l));
          l.call(r);
        }
      }
  }
  var zl = {},
    Fn = lr(zl),
    Rl = lr(zl),
    _l = lr(zl);
  function Pr(e) {
    if (e === zl) throw Error(d(174));
    return e;
  }
  function Vi(e, t) {
    switch ((qe(_l, t), qe(Rl, e), qe(Fn, zl), (e = t.nodeType), e)) {
      case 9:
      case 11:
        t = (t = t.documentElement) ? t.namespaceURI : Zn(null, "");
        break;
      default:
        ((e = e === 8 ? t.parentNode : t),
          (t = e.namespaceURI || null),
          (e = e.tagName),
          (t = Zn(t, e)));
    }
    (lt(Fn), qe(Fn, t));
  }
  function ll() {
    (lt(Fn), lt(Rl), lt(_l));
  }
  function Va(e) {
    Pr(_l.current);
    var t = Pr(Fn.current),
      n = Zn(t, e.type);
    t !== n && (qe(Rl, e), qe(Fn, n));
  }
  function Bi(e) {
    Rl.current === e && (lt(Fn), lt(Rl));
  }
  var dt = lr(0);
  function Co(e) {
    for (var t = e; t !== null;) {
      if (t.tag === 13) {
        var n = t.memoizedState;
        if (
          n !== null &&
          ((n = n.dehydrated), n === null || n.data === "$?" || n.data === "$!")
        )
          return t;
      } else if (t.tag === 19 && t.memoizedProps.revealOrder !== void 0) {
        if ((t.flags & 128) !== 0) return t;
      } else if (t.child !== null) {
        ((t.child.return = t), (t = t.child));
        continue;
      }
      if (t === e) break;
      for (; t.sibling === null;) {
        if (t.return === null || t.return === e) return null;
        t = t.return;
      }
      ((t.sibling.return = t.return), (t = t.sibling));
    }
    return null;
  }
  var Xi = [];
  function Yi() {
    for (var e = 0; e < Xi.length; e++)
      Xi[e]._workInProgressVersionPrimary = null;
    Xi.length = 0;
  }
  var jo = te.ReactCurrentDispatcher,
    Qi = te.ReactCurrentBatchConfig,
    zr = 0,
    ft = null,
    kt = null,
    Tt = null,
    Eo = !1,
    Il = !1,
    Ll = 0,
    bd = 0;
  function Ot() {
    throw Error(d(321));
  }
  function Ki(e, t) {
    if (t === null) return !1;
    for (var n = 0; n < t.length && n < e.length; n++)
      if (!Cn(e[n], t[n])) return !1;
    return !0;
  }
  function Gi(e, t, n, r, l, o) {
    if (
      ((zr = o),
      (ft = t),
      (t.memoizedState = null),
      (t.updateQueue = null),
      (t.lanes = 0),
      (jo.current = e === null || e.memoizedState === null ? _d : Id),
      (e = n(r, l)),
      Il)
    ) {
      o = 0;
      do {
        if (((Il = !1), (Ll = 0), 25 <= o)) throw Error(d(301));
        ((o += 1),
          (Tt = kt = null),
          (t.updateQueue = null),
          (jo.current = Ld),
          (e = n(r, l)));
      } while (Il);
    }
    if (
      ((jo.current = Po),
      (t = kt !== null && kt.next !== null),
      (zr = 0),
      (Tt = kt = ft = null),
      (Eo = !1),
      t)
    )
      throw Error(d(300));
    return e;
  }
  function Zi() {
    var e = Ll !== 0;
    return ((Ll = 0), e);
  }
  function An() {
    var e = {
      memoizedState: null,
      baseState: null,
      baseQueue: null,
      queue: null,
      next: null,
    };
    return (Tt === null ? (ft.memoizedState = Tt = e) : (Tt = Tt.next = e), Tt);
  }
  function yn() {
    if (kt === null) {
      var e = ft.alternate;
      e = e !== null ? e.memoizedState : null;
    } else e = kt.next;
    var t = Tt === null ? ft.memoizedState : Tt.next;
    if (t !== null) ((Tt = t), (kt = e));
    else {
      if (e === null) throw Error(d(310));
      ((kt = e),
        (e = {
          memoizedState: kt.memoizedState,
          baseState: kt.baseState,
          baseQueue: kt.baseQueue,
          queue: kt.queue,
          next: null,
        }),
        Tt === null ? (ft.memoizedState = Tt = e) : (Tt = Tt.next = e));
    }
    return Tt;
  }
  function Dl(e, t) {
    return typeof t == "function" ? t(e) : t;
  }
  function qi(e) {
    var t = yn(),
      n = t.queue;
    if (n === null) throw Error(d(311));
    n.lastRenderedReducer = e;
    var r = kt,
      l = r.baseQueue,
      o = n.pending;
    if (o !== null) {
      if (l !== null) {
        var i = l.next;
        ((l.next = o.next), (o.next = i));
      }
      ((r.baseQueue = l = o), (n.pending = null));
    }
    if (l !== null) {
      ((o = l.next), (r = r.baseState));
      var f = (i = null),
        p = null,
        S = o;
      do {
        var T = S.lane;
        if ((zr & T) === T)
          (p !== null &&
            (p = p.next =
              {
                lane: 0,
                action: S.action,
                hasEagerState: S.hasEagerState,
                eagerState: S.eagerState,
                next: null,
              }),
            (r = S.hasEagerState ? S.eagerState : e(r, S.action)));
        else {
          var P = {
            lane: T,
            action: S.action,
            hasEagerState: S.hasEagerState,
            eagerState: S.eagerState,
            next: null,
          };
          (p === null ? ((f = p = P), (i = r)) : (p = p.next = P),
            (ft.lanes |= T),
            (Rr |= T));
        }
        S = S.next;
      } while (S !== null && S !== o);
      (p === null ? (i = r) : (p.next = f),
        Cn(r, t.memoizedState) || (Zt = !0),
        (t.memoizedState = r),
        (t.baseState = i),
        (t.baseQueue = p),
        (n.lastRenderedState = r));
    }
    if (((e = n.interleaved), e !== null)) {
      l = e;
      do ((o = l.lane), (ft.lanes |= o), (Rr |= o), (l = l.next));
      while (l !== e);
    } else l === null && (n.lanes = 0);
    return [t.memoizedState, n.dispatch];
  }
  function Ji(e) {
    var t = yn(),
      n = t.queue;
    if (n === null) throw Error(d(311));
    n.lastRenderedReducer = e;
    var r = n.dispatch,
      l = n.pending,
      o = t.memoizedState;
    if (l !== null) {
      n.pending = null;
      var i = (l = l.next);
      do ((o = e(o, i.action)), (i = i.next));
      while (i !== l);
      (Cn(o, t.memoizedState) || (Zt = !0),
        (t.memoizedState = o),
        t.baseQueue === null && (t.baseState = o),
        (n.lastRenderedState = o));
    }
    return [o, r];
  }
  function Ba() {}
  function Xa(e, t) {
    var n = ft,
      r = yn(),
      l = t(),
      o = !Cn(r.memoizedState, l);
    if (
      (o && ((r.memoizedState = l), (Zt = !0)),
      (r = r.queue),
      es(Ka.bind(null, n, r, e), [e]),
      r.getSnapshot !== t || o || (Tt !== null && Tt.memoizedState.tag & 1))
    ) {
      if (
        ((n.flags |= 2048),
        Fl(9, Qa.bind(null, n, r, l, t), void 0, null),
        bt === null)
      )
        throw Error(d(349));
      (zr & 30) !== 0 || Ya(n, t, l);
    }
    return l;
  }
  function Ya(e, t, n) {
    ((e.flags |= 16384),
      (e = { getSnapshot: t, value: n }),
      (t = ft.updateQueue),
      t === null
        ? ((t = { lastEffect: null, stores: null }),
          (ft.updateQueue = t),
          (t.stores = [e]))
        : ((n = t.stores), n === null ? (t.stores = [e]) : n.push(e)));
  }
  function Qa(e, t, n, r) {
    ((t.value = n), (t.getSnapshot = r), Ga(t) && Za(e));
  }
  function Ka(e, t, n) {
    return n(function () {
      Ga(t) && Za(e);
    });
  }
  function Ga(e) {
    var t = e.getSnapshot;
    e = e.value;
    try {
      var n = t();
      return !Cn(e, n);
    } catch {
      return !0;
    }
  }
  function Za(e) {
    var t = Yn(e, 1);
    t !== null && Pn(t, e, 1, -1);
  }
  function qa(e) {
    var t = An();
    return (
      typeof e == "function" && (e = e()),
      (t.memoizedState = t.baseState = e),
      (e = {
        pending: null,
        interleaved: null,
        lanes: 0,
        dispatch: null,
        lastRenderedReducer: Dl,
        lastRenderedState: e,
      }),
      (t.queue = e),
      (e = e.dispatch = Rd.bind(null, ft, e)),
      [t.memoizedState, e]
    );
  }
  function Fl(e, t, n, r) {
    return (
      (e = { tag: e, create: t, destroy: n, deps: r, next: null }),
      (t = ft.updateQueue),
      t === null
        ? ((t = { lastEffect: null, stores: null }),
          (ft.updateQueue = t),
          (t.lastEffect = e.next = e))
        : ((n = t.lastEffect),
          n === null
            ? (t.lastEffect = e.next = e)
            : ((r = n.next), (n.next = e), (e.next = r), (t.lastEffect = e))),
      e
    );
  }
  function Ja() {
    return yn().memoizedState;
  }
  function To(e, t, n, r) {
    var l = An();
    ((ft.flags |= e),
      (l.memoizedState = Fl(1 | t, n, void 0, r === void 0 ? null : r)));
  }
  function bo(e, t, n, r) {
    var l = yn();
    r = r === void 0 ? null : r;
    var o = void 0;
    if (kt !== null) {
      var i = kt.memoizedState;
      if (((o = i.destroy), r !== null && Ki(r, i.deps))) {
        l.memoizedState = Fl(t, n, o, r);
        return;
      }
    }
    ((ft.flags |= e), (l.memoizedState = Fl(1 | t, n, o, r)));
  }
  function eu(e, t) {
    return To(8390656, 8, e, t);
  }
  function es(e, t) {
    return bo(2048, 8, e, t);
  }
  function tu(e, t) {
    return bo(4, 2, e, t);
  }
  function nu(e, t) {
    return bo(4, 4, e, t);
  }
  function ru(e, t) {
    if (typeof t == "function")
      return (
        (e = e()),
        t(e),
        function () {
          t(null);
        }
      );
    if (t != null)
      return (
        (e = e()),
        (t.current = e),
        function () {
          t.current = null;
        }
      );
  }
  function lu(e, t, n) {
    return (
      (n = n != null ? n.concat([e]) : null),
      bo(4, 4, ru.bind(null, t, e), n)
    );
  }
  function ts() {}
  function ou(e, t) {
    var n = yn();
    t = t === void 0 ? null : t;
    var r = n.memoizedState;
    return r !== null && t !== null && Ki(t, r[1])
      ? r[0]
      : ((n.memoizedState = [e, t]), e);
  }
  function iu(e, t) {
    var n = yn();
    t = t === void 0 ? null : t;
    var r = n.memoizedState;
    return r !== null && t !== null && Ki(t, r[1])
      ? r[0]
      : ((e = e()), (n.memoizedState = [e, t]), e);
  }
  function su(e, t, n) {
    return (zr & 21) === 0
      ? (e.baseState && ((e.baseState = !1), (Zt = !0)), (e.memoizedState = n))
      : (Cn(n, t) ||
          ((n = et()), (ft.lanes |= n), (Rr |= n), (e.baseState = !0)),
        t);
  }
  function Pd(e, t) {
    var n = J;
    ((J = n !== 0 && 4 > n ? n : 4), e(!0));
    var r = Qi.transition;
    Qi.transition = {};
    try {
      (e(!1), t());
    } finally {
      ((J = n), (Qi.transition = r));
    }
  }
  function au() {
    return yn().memoizedState;
  }
  function zd(e, t, n) {
    var r = fr(e);
    if (
      ((n = {
        lane: r,
        action: n,
        hasEagerState: !1,
        eagerState: null,
        next: null,
      }),
      uu(e))
    )
      cu(t, n);
    else if (((n = $a(e, t, n, r)), n !== null)) {
      var l = Bt();
      (Pn(n, e, r, l), du(n, t, r));
    }
  }
  function Rd(e, t, n) {
    var r = fr(e),
      l = {
        lane: r,
        action: n,
        hasEagerState: !1,
        eagerState: null,
        next: null,
      };
    if (uu(e)) cu(t, l);
    else {
      var o = e.alternate;
      if (
        e.lanes === 0 &&
        (o === null || o.lanes === 0) &&
        ((o = t.lastRenderedReducer), o !== null)
      )
        try {
          var i = t.lastRenderedState,
            f = o(i, n);
          if (((l.hasEagerState = !0), (l.eagerState = f), Cn(f, i))) {
            var p = t.interleaved;
            (p === null
              ? ((l.next = l), Hi(t))
              : ((l.next = p.next), (p.next = l)),
              (t.interleaved = l));
            return;
          }
        } catch {
        } finally {
        }
      ((n = $a(e, t, l, r)),
        n !== null && ((l = Bt()), Pn(n, e, r, l), du(n, t, r)));
    }
  }
  function uu(e) {
    var t = e.alternate;
    return e === ft || (t !== null && t === ft);
  }
  function cu(e, t) {
    Il = Eo = !0;
    var n = e.pending;
    (n === null ? (t.next = t) : ((t.next = n.next), (n.next = t)),
      (e.pending = t));
  }
  function du(e, t, n) {
    if ((n & 4194240) !== 0) {
      var r = t.lanes;
      ((r &= e.pendingLanes), (n |= r), (t.lanes = n), le(e, n));
    }
  }
  var Po = {
      readContext: vn,
      useCallback: Ot,
      useContext: Ot,
      useEffect: Ot,
      useImperativeHandle: Ot,
      useInsertionEffect: Ot,
      useLayoutEffect: Ot,
      useMemo: Ot,
      useReducer: Ot,
      useRef: Ot,
      useState: Ot,
      useDebugValue: Ot,
      useDeferredValue: Ot,
      useTransition: Ot,
      useMutableSource: Ot,
      useSyncExternalStore: Ot,
      useId: Ot,
      unstable_isNewReconciler: !1,
    },
    _d = {
      readContext: vn,
      useCallback: function (e, t) {
        return ((An().memoizedState = [e, t === void 0 ? null : t]), e);
      },
      useContext: vn,
      useEffect: eu,
      useImperativeHandle: function (e, t, n) {
        return (
          (n = n != null ? n.concat([e]) : null),
          To(4194308, 4, ru.bind(null, t, e), n)
        );
      },
      useLayoutEffect: function (e, t) {
        return To(4194308, 4, e, t);
      },
      useInsertionEffect: function (e, t) {
        return To(4, 2, e, t);
      },
      useMemo: function (e, t) {
        var n = An();
        return (
          (t = t === void 0 ? null : t),
          (e = e()),
          (n.memoizedState = [e, t]),
          e
        );
      },
      useReducer: function (e, t, n) {
        var r = An();
        return (
          (t = n !== void 0 ? n(t) : t),
          (r.memoizedState = r.baseState = t),
          (e = {
            pending: null,
            interleaved: null,
            lanes: 0,
            dispatch: null,
            lastRenderedReducer: e,
            lastRenderedState: t,
          }),
          (r.queue = e),
          (e = e.dispatch = zd.bind(null, ft, e)),
          [r.memoizedState, e]
        );
      },
      useRef: function (e) {
        var t = An();
        return ((e = { current: e }), (t.memoizedState = e));
      },
      useState: qa,
      useDebugValue: ts,
      useDeferredValue: function (e) {
        return (An().memoizedState = e);
      },
      useTransition: function () {
        var e = qa(!1),
          t = e[0];
        return ((e = Pd.bind(null, e[1])), (An().memoizedState = e), [t, e]);
      },
      useMutableSource: function () {},
      useSyncExternalStore: function (e, t, n) {
        var r = ft,
          l = An();
        if (it) {
          if (n === void 0) throw Error(d(407));
          n = n();
        } else {
          if (((n = t()), bt === null)) throw Error(d(349));
          (zr & 30) !== 0 || Ya(r, t, n);
        }
        l.memoizedState = n;
        var o = { value: n, getSnapshot: t };
        return (
          (l.queue = o),
          eu(Ka.bind(null, r, o, e), [e]),
          (r.flags |= 2048),
          Fl(9, Qa.bind(null, r, o, n, t), void 0, null),
          n
        );
      },
      useId: function () {
        var e = An(),
          t = bt.identifierPrefix;
        if (it) {
          var n = Xn,
            r = Bn;
          ((n = (r & ~(1 << (32 - Se(r) - 1))).toString(32) + n),
            (t = ":" + t + "R" + n),
            (n = Ll++),
            0 < n && (t += "H" + n.toString(32)),
            (t += ":"));
        } else ((n = bd++), (t = ":" + t + "r" + n.toString(32) + ":"));
        return (e.memoizedState = t);
      },
      unstable_isNewReconciler: !1,
    },
    Id = {
      readContext: vn,
      useCallback: ou,
      useContext: vn,
      useEffect: es,
      useImperativeHandle: lu,
      useInsertionEffect: tu,
      useLayoutEffect: nu,
      useMemo: iu,
      useReducer: qi,
      useRef: Ja,
      useState: function () {
        return qi(Dl);
      },
      useDebugValue: ts,
      useDeferredValue: function (e) {
        var t = yn();
        return su(t, kt.memoizedState, e);
      },
      useTransition: function () {
        var e = qi(Dl)[0],
          t = yn().memoizedState;
        return [e, t];
      },
      useMutableSource: Ba,
      useSyncExternalStore: Xa,
      useId: au,
      unstable_isNewReconciler: !1,
    },
    Ld = {
      readContext: vn,
      useCallback: ou,
      useContext: vn,
      useEffect: es,
      useImperativeHandle: lu,
      useInsertionEffect: tu,
      useLayoutEffect: nu,
      useMemo: iu,
      useReducer: Ji,
      useRef: Ja,
      useState: function () {
        return Ji(Dl);
      },
      useDebugValue: ts,
      useDeferredValue: function (e) {
        var t = yn();
        return kt === null ? (t.memoizedState = e) : su(t, kt.memoizedState, e);
      },
      useTransition: function () {
        var e = Ji(Dl)[0],
          t = yn().memoizedState;
        return [e, t];
      },
      useMutableSource: Ba,
      useSyncExternalStore: Xa,
      useId: au,
      unstable_isNewReconciler: !1,
    };
  function En(e, t) {
    if (e && e.defaultProps) {
      ((t = L({}, t)), (e = e.defaultProps));
      for (var n in e) t[n] === void 0 && (t[n] = e[n]);
      return t;
    }
    return t;
  }
  function ns(e, t, n, r) {
    ((t = e.memoizedState),
      (n = n(r, t)),
      (n = n == null ? t : L({}, t, n)),
      (e.memoizedState = n),
      e.lanes === 0 && (e.updateQueue.baseState = n));
  }
  var zo = {
    isMounted: function (e) {
      return (e = e._reactInternals) ? Wn(e) === e : !1;
    },
    enqueueSetState: function (e, t, n) {
      e = e._reactInternals;
      var r = Bt(),
        l = fr(e),
        o = Qn(r, l);
      ((o.payload = t),
        n != null && (o.callback = n),
        (t = ar(e, o, l)),
        t !== null && (Pn(t, e, l, r), No(t, e, l)));
    },
    enqueueReplaceState: function (e, t, n) {
      e = e._reactInternals;
      var r = Bt(),
        l = fr(e),
        o = Qn(r, l);
      ((o.tag = 1),
        (o.payload = t),
        n != null && (o.callback = n),
        (t = ar(e, o, l)),
        t !== null && (Pn(t, e, l, r), No(t, e, l)));
    },
    enqueueForceUpdate: function (e, t) {
      e = e._reactInternals;
      var n = Bt(),
        r = fr(e),
        l = Qn(n, r);
      ((l.tag = 2),
        t != null && (l.callback = t),
        (t = ar(e, l, r)),
        t !== null && (Pn(t, e, r, n), No(t, e, r)));
    },
  };
  function fu(e, t, n, r, l, o, i) {
    return (
      (e = e.stateNode),
      typeof e.shouldComponentUpdate == "function"
        ? e.shouldComponentUpdate(r, o, i)
        : t.prototype && t.prototype.isPureReactComponent
          ? !Nl(n, r) || !Nl(l, o)
          : !0
    );
  }
  function pu(e, t, n) {
    var r = !1,
      l = or,
      o = t.contextType;
    return (
      typeof o == "object" && o !== null
        ? (o = vn(o))
        : ((l = Gt(t) ? jr : At.current),
          (r = t.contextTypes),
          (o = (r = r != null) ? Zr(e, l) : or)),
      (t = new t(n, o)),
      (e.memoizedState =
        t.state !== null && t.state !== void 0 ? t.state : null),
      (t.updater = zo),
      (e.stateNode = t),
      (t._reactInternals = e),
      r &&
        ((e = e.stateNode),
        (e.__reactInternalMemoizedUnmaskedChildContext = l),
        (e.__reactInternalMemoizedMaskedChildContext = o)),
      t
    );
  }
  function mu(e, t, n, r) {
    ((e = t.state),
      typeof t.componentWillReceiveProps == "function" &&
        t.componentWillReceiveProps(n, r),
      typeof t.UNSAFE_componentWillReceiveProps == "function" &&
        t.UNSAFE_componentWillReceiveProps(n, r),
      t.state !== e && zo.enqueueReplaceState(t, t.state, null));
  }
  function rs(e, t, n, r) {
    var l = e.stateNode;
    ((l.props = n), (l.state = e.memoizedState), (l.refs = {}), Ui(e));
    var o = t.contextType;
    (typeof o == "object" && o !== null
      ? (l.context = vn(o))
      : ((o = Gt(t) ? jr : At.current), (l.context = Zr(e, o))),
      (l.state = e.memoizedState),
      (o = t.getDerivedStateFromProps),
      typeof o == "function" && (ns(e, t, o, n), (l.state = e.memoizedState)),
      typeof t.getDerivedStateFromProps == "function" ||
        typeof l.getSnapshotBeforeUpdate == "function" ||
        (typeof l.UNSAFE_componentWillMount != "function" &&
          typeof l.componentWillMount != "function") ||
        ((t = l.state),
        typeof l.componentWillMount == "function" && l.componentWillMount(),
        typeof l.UNSAFE_componentWillMount == "function" &&
          l.UNSAFE_componentWillMount(),
        t !== l.state && zo.enqueueReplaceState(l, l.state, null),
        Mo(e, n, l, r),
        (l.state = e.memoizedState)),
      typeof l.componentDidMount == "function" && (e.flags |= 4194308));
  }
  function ol(e, t) {
    try {
      var n = "",
        r = t;
      do ((n += he(r)), (r = r.return));
      while (r);
      var l = n;
    } catch (o) {
      l =
        `
Error generating stack: ` +
        o.message +
        `
` +
        o.stack;
    }
    return { value: e, source: t, stack: l, digest: null };
  }
  function ls(e, t, n) {
    return { value: e, source: null, stack: n ?? null, digest: t ?? null };
  }
  function os(e, t) {
    try {
      console.error(t.value);
    } catch (n) {
      setTimeout(function () {
        throw n;
      });
    }
  }
  var Dd = typeof WeakMap == "function" ? WeakMap : Map;
  function hu(e, t, n) {
    ((n = Qn(-1, n)), (n.tag = 3), (n.payload = { element: null }));
    var r = t.value;
    return (
      (n.callback = function () {
        (Ao || ((Ao = !0), (ws = r)), os(e, t));
      }),
      n
    );
  }
  function gu(e, t, n) {
    ((n = Qn(-1, n)), (n.tag = 3));
    var r = e.type.getDerivedStateFromError;
    if (typeof r == "function") {
      var l = t.value;
      ((n.payload = function () {
        return r(l);
      }),
        (n.callback = function () {
          os(e, t);
        }));
    }
    var o = e.stateNode;
    return (
      o !== null &&
        typeof o.componentDidCatch == "function" &&
        (n.callback = function () {
          (os(e, t),
            typeof r != "function" &&
              (cr === null ? (cr = new Set([this])) : cr.add(this)));
          var i = t.stack;
          this.componentDidCatch(t.value, {
            componentStack: i !== null ? i : "",
          });
        }),
      n
    );
  }
  function vu(e, t, n) {
    var r = e.pingCache;
    if (r === null) {
      r = e.pingCache = new Dd();
      var l = new Set();
      r.set(t, l);
    } else ((l = r.get(t)), l === void 0 && ((l = new Set()), r.set(t, l)));
    l.has(n) || (l.add(n), (e = Gd.bind(null, e, t, n)), t.then(e, e));
  }
  function yu(e) {
    do {
      var t;
      if (
        ((t = e.tag === 13) &&
          ((t = e.memoizedState),
          (t = t !== null ? t.dehydrated !== null : !0)),
        t)
      )
        return e;
      e = e.return;
    } while (e !== null);
    return null;
  }
  function xu(e, t, n, r, l) {
    return (e.mode & 1) === 0
      ? (e === t
          ? (e.flags |= 65536)
          : ((e.flags |= 128),
            (n.flags |= 131072),
            (n.flags &= -52805),
            n.tag === 1 &&
              (n.alternate === null
                ? (n.tag = 17)
                : ((t = Qn(-1, 1)), (t.tag = 2), ar(n, t, 1))),
            (n.lanes |= 1)),
        e)
      : ((e.flags |= 65536), (e.lanes = l), e);
  }
  var Fd = te.ReactCurrentOwner,
    Zt = !1;
  function Vt(e, t, n, r) {
    t.child = e === null ? Oa(t, null, n, r) : tl(t, e.child, n, r);
  }
  function wu(e, t, n, r, l) {
    n = n.render;
    var o = t.ref;
    return (
      rl(t, l),
      (r = Gi(e, t, n, r, o, l)),
      (n = Zi()),
      e !== null && !Zt
        ? ((t.updateQueue = e.updateQueue),
          (t.flags &= -2053),
          (e.lanes &= ~l),
          Kn(e, t, l))
        : (it && n && _i(t), (t.flags |= 1), Vt(e, t, r, l), t.child)
    );
  }
  function ku(e, t, n, r, l) {
    if (e === null) {
      var o = n.type;
      return typeof o == "function" &&
        !Es(o) &&
        o.defaultProps === void 0 &&
        n.compare === null &&
        n.defaultProps === void 0
        ? ((t.tag = 15), (t.type = o), Su(e, t, o, r, l))
        : ((e = Vo(n.type, null, r, t, t.mode, l)),
          (e.ref = t.ref),
          (e.return = t),
          (t.child = e));
    }
    if (((o = e.child), (e.lanes & l) === 0)) {
      var i = o.memoizedProps;
      if (
        ((n = n.compare), (n = n !== null ? n : Nl), n(i, r) && e.ref === t.ref)
      )
        return Kn(e, t, l);
    }
    return (
      (t.flags |= 1),
      (e = mr(o, r)),
      (e.ref = t.ref),
      (e.return = t),
      (t.child = e)
    );
  }
  function Su(e, t, n, r, l) {
    if (e !== null) {
      var o = e.memoizedProps;
      if (Nl(o, r) && e.ref === t.ref)
        if (((Zt = !1), (t.pendingProps = r = o), (e.lanes & l) !== 0))
          (e.flags & 131072) !== 0 && (Zt = !0);
        else return ((t.lanes = e.lanes), Kn(e, t, l));
    }
    return is(e, t, n, r, l);
  }
  function Nu(e, t, n) {
    var r = t.pendingProps,
      l = r.children,
      o = e !== null ? e.memoizedState : null;
    if (r.mode === "hidden")
      if ((t.mode & 1) === 0)
        ((t.memoizedState = {
          baseLanes: 0,
          cachePool: null,
          transitions: null,
        }),
          qe(sl, sn),
          (sn |= n));
      else {
        if ((n & 1073741824) === 0)
          return (
            (e = o !== null ? o.baseLanes | n : n),
            (t.lanes = t.childLanes = 1073741824),
            (t.memoizedState = {
              baseLanes: e,
              cachePool: null,
              transitions: null,
            }),
            (t.updateQueue = null),
            qe(sl, sn),
            (sn |= e),
            null
          );
        ((t.memoizedState = {
          baseLanes: 0,
          cachePool: null,
          transitions: null,
        }),
          (r = o !== null ? o.baseLanes : n),
          qe(sl, sn),
          (sn |= r));
      }
    else
      (o !== null ? ((r = o.baseLanes | n), (t.memoizedState = null)) : (r = n),
        qe(sl, sn),
        (sn |= r));
    return (Vt(e, t, l, n), t.child);
  }
  function Mu(e, t) {
    var n = t.ref;
    ((e === null && n !== null) || (e !== null && e.ref !== n)) &&
      ((t.flags |= 512), (t.flags |= 2097152));
  }
  function is(e, t, n, r, l) {
    var o = Gt(n) ? jr : At.current;
    return (
      (o = Zr(t, o)),
      rl(t, l),
      (n = Gi(e, t, n, r, o, l)),
      (r = Zi()),
      e !== null && !Zt
        ? ((t.updateQueue = e.updateQueue),
          (t.flags &= -2053),
          (e.lanes &= ~l),
          Kn(e, t, l))
        : (it && r && _i(t), (t.flags |= 1), Vt(e, t, n, l), t.child)
    );
  }
  function Cu(e, t, n, r, l) {
    if (Gt(n)) {
      var o = !0;
      ho(t);
    } else o = !1;
    if ((rl(t, l), t.stateNode === null))
      (_o(e, t), pu(t, n, r), rs(t, n, r, l), (r = !0));
    else if (e === null) {
      var i = t.stateNode,
        f = t.memoizedProps;
      i.props = f;
      var p = i.context,
        S = n.contextType;
      typeof S == "object" && S !== null
        ? (S = vn(S))
        : ((S = Gt(n) ? jr : At.current), (S = Zr(t, S)));
      var T = n.getDerivedStateFromProps,
        P =
          typeof T == "function" ||
          typeof i.getSnapshotBeforeUpdate == "function";
      (P ||
        (typeof i.UNSAFE_componentWillReceiveProps != "function" &&
          typeof i.componentWillReceiveProps != "function") ||
        ((f !== r || p !== S) && mu(t, i, r, S)),
        (sr = !1));
      var E = t.memoizedState;
      ((i.state = E),
        Mo(t, r, i, l),
        (p = t.memoizedState),
        f !== r || E !== p || Kt.current || sr
          ? (typeof T == "function" && (ns(t, n, T, r), (p = t.memoizedState)),
            (f = sr || fu(t, n, f, r, E, p, S))
              ? (P ||
                  (typeof i.UNSAFE_componentWillMount != "function" &&
                    typeof i.componentWillMount != "function") ||
                  (typeof i.componentWillMount == "function" &&
                    i.componentWillMount(),
                  typeof i.UNSAFE_componentWillMount == "function" &&
                    i.UNSAFE_componentWillMount()),
                typeof i.componentDidMount == "function" &&
                  (t.flags |= 4194308))
              : (typeof i.componentDidMount == "function" &&
                  (t.flags |= 4194308),
                (t.memoizedProps = r),
                (t.memoizedState = p)),
            (i.props = r),
            (i.state = p),
            (i.context = S),
            (r = f))
          : (typeof i.componentDidMount == "function" && (t.flags |= 4194308),
            (r = !1)));
    } else {
      ((i = t.stateNode),
        Wa(e, t),
        (f = t.memoizedProps),
        (S = t.type === t.elementType ? f : En(t.type, f)),
        (i.props = S),
        (P = t.pendingProps),
        (E = i.context),
        (p = n.contextType),
        typeof p == "object" && p !== null
          ? (p = vn(p))
          : ((p = Gt(n) ? jr : At.current), (p = Zr(t, p))));
      var V = n.getDerivedStateFromProps;
      ((T =
        typeof V == "function" ||
        typeof i.getSnapshotBeforeUpdate == "function") ||
        (typeof i.UNSAFE_componentWillReceiveProps != "function" &&
          typeof i.componentWillReceiveProps != "function") ||
        ((f !== P || E !== p) && mu(t, i, r, p)),
        (sr = !1),
        (E = t.memoizedState),
        (i.state = E),
        Mo(t, r, i, l));
      var Z = t.memoizedState;
      f !== P || E !== Z || Kt.current || sr
        ? (typeof V == "function" && (ns(t, n, V, r), (Z = t.memoizedState)),
          (S = sr || fu(t, n, S, r, E, Z, p) || !1)
            ? (T ||
                (typeof i.UNSAFE_componentWillUpdate != "function" &&
                  typeof i.componentWillUpdate != "function") ||
                (typeof i.componentWillUpdate == "function" &&
                  i.componentWillUpdate(r, Z, p),
                typeof i.UNSAFE_componentWillUpdate == "function" &&
                  i.UNSAFE_componentWillUpdate(r, Z, p)),
              typeof i.componentDidUpdate == "function" && (t.flags |= 4),
              typeof i.getSnapshotBeforeUpdate == "function" &&
                (t.flags |= 1024))
            : (typeof i.componentDidUpdate != "function" ||
                (f === e.memoizedProps && E === e.memoizedState) ||
                (t.flags |= 4),
              typeof i.getSnapshotBeforeUpdate != "function" ||
                (f === e.memoizedProps && E === e.memoizedState) ||
                (t.flags |= 1024),
              (t.memoizedProps = r),
              (t.memoizedState = Z)),
          (i.props = r),
          (i.state = Z),
          (i.context = p),
          (r = S))
        : (typeof i.componentDidUpdate != "function" ||
            (f === e.memoizedProps && E === e.memoizedState) ||
            (t.flags |= 4),
          typeof i.getSnapshotBeforeUpdate != "function" ||
            (f === e.memoizedProps && E === e.memoizedState) ||
            (t.flags |= 1024),
          (r = !1));
    }
    return ss(e, t, n, r, o, l);
  }
  function ss(e, t, n, r, l, o) {
    Mu(e, t);
    var i = (t.flags & 128) !== 0;
    if (!r && !i) return (l && Pa(t, n, !1), Kn(e, t, o));
    ((r = t.stateNode), (Fd.current = t));
    var f =
      i && typeof n.getDerivedStateFromError != "function" ? null : r.render();
    return (
      (t.flags |= 1),
      e !== null && i
        ? ((t.child = tl(t, e.child, null, o)), (t.child = tl(t, null, f, o)))
        : Vt(e, t, f, o),
      (t.memoizedState = r.state),
      l && Pa(t, n, !0),
      t.child
    );
  }
  function ju(e) {
    var t = e.stateNode;
    (t.pendingContext
      ? Ta(e, t.pendingContext, t.pendingContext !== t.context)
      : t.context && Ta(e, t.context, !1),
      Vi(e, t.containerInfo));
  }
  function Eu(e, t, n, r, l) {
    return (el(), Fi(l), (t.flags |= 256), Vt(e, t, n, r), t.child);
  }
  var as = { dehydrated: null, treeContext: null, retryLane: 0 };
  function us(e) {
    return { baseLanes: e, cachePool: null, transitions: null };
  }
  function Tu(e, t, n) {
    var r = t.pendingProps,
      l = dt.current,
      o = !1,
      i = (t.flags & 128) !== 0,
      f;
    if (
      ((f = i) ||
        (f = e !== null && e.memoizedState === null ? !1 : (l & 2) !== 0),
      f
        ? ((o = !0), (t.flags &= -129))
        : (e === null || e.memoizedState !== null) && (l |= 1),
      qe(dt, l & 1),
      e === null)
    )
      return (
        Di(t),
        (e = t.memoizedState),
        e !== null && ((e = e.dehydrated), e !== null)
          ? ((t.mode & 1) === 0
              ? (t.lanes = 1)
              : e.data === "$!"
                ? (t.lanes = 8)
                : (t.lanes = 1073741824),
            null)
          : ((i = r.children),
            (e = r.fallback),
            o
              ? ((r = t.mode),
                (o = t.child),
                (i = { mode: "hidden", children: i }),
                (r & 1) === 0 && o !== null
                  ? ((o.childLanes = 0), (o.pendingProps = i))
                  : (o = Bo(i, r, 0, null)),
                (e = Dr(e, r, n, null)),
                (o.return = t),
                (e.return = t),
                (o.sibling = e),
                (t.child = o),
                (t.child.memoizedState = us(n)),
                (t.memoizedState = as),
                e)
              : cs(t, i))
      );
    if (((l = e.memoizedState), l !== null && ((f = l.dehydrated), f !== null)))
      return Ad(e, t, i, r, f, l, n);
    if (o) {
      ((o = r.fallback), (i = t.mode), (l = e.child), (f = l.sibling));
      var p = { mode: "hidden", children: r.children };
      return (
        (i & 1) === 0 && t.child !== l
          ? ((r = t.child),
            (r.childLanes = 0),
            (r.pendingProps = p),
            (t.deletions = null))
          : ((r = mr(l, p)), (r.subtreeFlags = l.subtreeFlags & 14680064)),
        f !== null ? (o = mr(f, o)) : ((o = Dr(o, i, n, null)), (o.flags |= 2)),
        (o.return = t),
        (r.return = t),
        (r.sibling = o),
        (t.child = r),
        (r = o),
        (o = t.child),
        (i = e.child.memoizedState),
        (i =
          i === null
            ? us(n)
            : {
                baseLanes: i.baseLanes | n,
                cachePool: null,
                transitions: i.transitions,
              }),
        (o.memoizedState = i),
        (o.childLanes = e.childLanes & ~n),
        (t.memoizedState = as),
        r
      );
    }
    return (
      (o = e.child),
      (e = o.sibling),
      (r = mr(o, { mode: "visible", children: r.children })),
      (t.mode & 1) === 0 && (r.lanes = n),
      (r.return = t),
      (r.sibling = null),
      e !== null &&
        ((n = t.deletions),
        n === null ? ((t.deletions = [e]), (t.flags |= 16)) : n.push(e)),
      (t.child = r),
      (t.memoizedState = null),
      r
    );
  }
  function cs(e, t) {
    return (
      (t = Bo({ mode: "visible", children: t }, e.mode, 0, null)),
      (t.return = e),
      (e.child = t)
    );
  }
  function Ro(e, t, n, r) {
    return (
      r !== null && Fi(r),
      tl(t, e.child, null, n),
      (e = cs(t, t.pendingProps.children)),
      (e.flags |= 2),
      (t.memoizedState = null),
      e
    );
  }
  function Ad(e, t, n, r, l, o, i) {
    if (n)
      return t.flags & 256
        ? ((t.flags &= -257), (r = ls(Error(d(422)))), Ro(e, t, i, r))
        : t.memoizedState !== null
          ? ((t.child = e.child), (t.flags |= 128), null)
          : ((o = r.fallback),
            (l = t.mode),
            (r = Bo({ mode: "visible", children: r.children }, l, 0, null)),
            (o = Dr(o, l, i, null)),
            (o.flags |= 2),
            (r.return = t),
            (o.return = t),
            (r.sibling = o),
            (t.child = r),
            (t.mode & 1) !== 0 && tl(t, e.child, null, i),
            (t.child.memoizedState = us(i)),
            (t.memoizedState = as),
            o);
    if ((t.mode & 1) === 0) return Ro(e, t, i, null);
    if (l.data === "$!") {
      if (((r = l.nextSibling && l.nextSibling.dataset), r)) var f = r.dgst;
      return (
        (r = f),
        (o = Error(d(419))),
        (r = ls(o, r, void 0)),
        Ro(e, t, i, r)
      );
    }
    if (((f = (i & e.childLanes) !== 0), Zt || f)) {
      if (((r = bt), r !== null)) {
        switch (i & -i) {
          case 4:
            l = 2;
            break;
          case 16:
            l = 8;
            break;
          case 64:
          case 128:
          case 256:
          case 512:
          case 1024:
          case 2048:
          case 4096:
          case 8192:
          case 16384:
          case 32768:
          case 65536:
          case 131072:
          case 262144:
          case 524288:
          case 1048576:
          case 2097152:
          case 4194304:
          case 8388608:
          case 16777216:
          case 33554432:
          case 67108864:
            l = 32;
            break;
          case 536870912:
            l = 268435456;
            break;
          default:
            l = 0;
        }
        ((l = (l & (r.suspendedLanes | i)) !== 0 ? 0 : l),
          l !== 0 &&
            l !== o.retryLane &&
            ((o.retryLane = l), Yn(e, l), Pn(r, e, l, -1)));
      }
      return (js(), (r = ls(Error(d(421)))), Ro(e, t, i, r));
    }
    return l.data === "$?"
      ? ((t.flags |= 128),
        (t.child = e.child),
        (t = Zd.bind(null, e)),
        (l._reactRetry = t),
        null)
      : ((e = o.treeContext),
        (on = rr(l.nextSibling)),
        (ln = t),
        (it = !0),
        (jn = null),
        e !== null &&
          ((hn[gn++] = Bn),
          (hn[gn++] = Xn),
          (hn[gn++] = Er),
          (Bn = e.id),
          (Xn = e.overflow),
          (Er = t)),
        (t = cs(t, r.children)),
        (t.flags |= 4096),
        t);
  }
  function bu(e, t, n) {
    e.lanes |= t;
    var r = e.alternate;
    (r !== null && (r.lanes |= t), Wi(e.return, t, n));
  }
  function ds(e, t, n, r, l) {
    var o = e.memoizedState;
    o === null
      ? (e.memoizedState = {
          isBackwards: t,
          rendering: null,
          renderingStartTime: 0,
          last: r,
          tail: n,
          tailMode: l,
        })
      : ((o.isBackwards = t),
        (o.rendering = null),
        (o.renderingStartTime = 0),
        (o.last = r),
        (o.tail = n),
        (o.tailMode = l));
  }
  function Pu(e, t, n) {
    var r = t.pendingProps,
      l = r.revealOrder,
      o = r.tail;
    if ((Vt(e, t, r.children, n), (r = dt.current), (r & 2) !== 0))
      ((r = (r & 1) | 2), (t.flags |= 128));
    else {
      if (e !== null && (e.flags & 128) !== 0)
        e: for (e = t.child; e !== null;) {
          if (e.tag === 13) e.memoizedState !== null && bu(e, n, t);
          else if (e.tag === 19) bu(e, n, t);
          else if (e.child !== null) {
            ((e.child.return = e), (e = e.child));
            continue;
          }
          if (e === t) break e;
          for (; e.sibling === null;) {
            if (e.return === null || e.return === t) break e;
            e = e.return;
          }
          ((e.sibling.return = e.return), (e = e.sibling));
        }
      r &= 1;
    }
    if ((qe(dt, r), (t.mode & 1) === 0)) t.memoizedState = null;
    else
      switch (l) {
        case "forwards":
          for (n = t.child, l = null; n !== null;)
            ((e = n.alternate),
              e !== null && Co(e) === null && (l = n),
              (n = n.sibling));
          ((n = l),
            n === null
              ? ((l = t.child), (t.child = null))
              : ((l = n.sibling), (n.sibling = null)),
            ds(t, !1, l, n, o));
          break;
        case "backwards":
          for (n = null, l = t.child, t.child = null; l !== null;) {
            if (((e = l.alternate), e !== null && Co(e) === null)) {
              t.child = l;
              break;
            }
            ((e = l.sibling), (l.sibling = n), (n = l), (l = e));
          }
          ds(t, !0, n, null, o);
          break;
        case "together":
          ds(t, !1, null, null, void 0);
          break;
        default:
          t.memoizedState = null;
      }
    return t.child;
  }
  function _o(e, t) {
    (t.mode & 1) === 0 &&
      e !== null &&
      ((e.alternate = null), (t.alternate = null), (t.flags |= 2));
  }
  function Kn(e, t, n) {
    if (
      (e !== null && (t.dependencies = e.dependencies),
      (Rr |= t.lanes),
      (n & t.childLanes) === 0)
    )
      return null;
    if (e !== null && t.child !== e.child) throw Error(d(153));
    if (t.child !== null) {
      for (
        e = t.child, n = mr(e, e.pendingProps), t.child = n, n.return = t;
        e.sibling !== null;
      )
        ((e = e.sibling),
          (n = n.sibling = mr(e, e.pendingProps)),
          (n.return = t));
      n.sibling = null;
    }
    return t.child;
  }
  function Od(e, t, n) {
    switch (t.tag) {
      case 3:
        (ju(t), el());
        break;
      case 5:
        Va(t);
        break;
      case 1:
        Gt(t.type) && ho(t);
        break;
      case 4:
        Vi(t, t.stateNode.containerInfo);
        break;
      case 10:
        var r = t.type._context,
          l = t.memoizedProps.value;
        (qe(ko, r._currentValue), (r._currentValue = l));
        break;
      case 13:
        if (((r = t.memoizedState), r !== null))
          return r.dehydrated !== null
            ? (qe(dt, dt.current & 1), (t.flags |= 128), null)
            : (n & t.child.childLanes) !== 0
              ? Tu(e, t, n)
              : (qe(dt, dt.current & 1),
                (e = Kn(e, t, n)),
                e !== null ? e.sibling : null);
        qe(dt, dt.current & 1);
        break;
      case 19:
        if (((r = (n & t.childLanes) !== 0), (e.flags & 128) !== 0)) {
          if (r) return Pu(e, t, n);
          t.flags |= 128;
        }
        if (
          ((l = t.memoizedState),
          l !== null &&
            ((l.rendering = null), (l.tail = null), (l.lastEffect = null)),
          qe(dt, dt.current),
          r)
        )
          break;
        return null;
      case 22:
      case 23:
        return ((t.lanes = 0), Nu(e, t, n));
    }
    return Kn(e, t, n);
  }
  var zu, fs, Ru, _u;
  ((zu = function (e, t) {
    for (var n = t.child; n !== null;) {
      if (n.tag === 5 || n.tag === 6) e.appendChild(n.stateNode);
      else if (n.tag !== 4 && n.child !== null) {
        ((n.child.return = n), (n = n.child));
        continue;
      }
      if (n === t) break;
      for (; n.sibling === null;) {
        if (n.return === null || n.return === t) return;
        n = n.return;
      }
      ((n.sibling.return = n.return), (n = n.sibling));
    }
  }),
    (fs = function () {}),
    (Ru = function (e, t, n, r) {
      var l = e.memoizedProps;
      if (l !== r) {
        ((e = t.stateNode), Pr(Fn.current));
        var o = null;
        switch (n) {
          case "input":
            ((l = Ge(e, l)), (r = Ge(e, r)), (o = []));
            break;
          case "select":
            ((l = L({}, l, { value: void 0 })),
              (r = L({}, r, { value: void 0 })),
              (o = []));
            break;
          case "textarea":
            ((l = Sn(e, l)), (r = Sn(e, r)), (o = []));
            break;
          default:
            typeof l.onClick != "function" &&
              typeof r.onClick == "function" &&
              (e.onclick = fo);
        }
        Fr(n, r);
        var i;
        n = null;
        for (S in l)
          if (!r.hasOwnProperty(S) && l.hasOwnProperty(S) && l[S] != null)
            if (S === "style") {
              var f = l[S];
              for (i in f) f.hasOwnProperty(i) && (n || (n = {}), (n[i] = ""));
            } else
              S !== "dangerouslySetInnerHTML" &&
                S !== "children" &&
                S !== "suppressContentEditableWarning" &&
                S !== "suppressHydrationWarning" &&
                S !== "autoFocus" &&
                (v.hasOwnProperty(S)
                  ? o || (o = [])
                  : (o = o || []).push(S, null));
        for (S in r) {
          var p = r[S];
          if (
            ((f = l != null ? l[S] : void 0),
            r.hasOwnProperty(S) && p !== f && (p != null || f != null))
          )
            if (S === "style")
              if (f) {
                for (i in f)
                  !f.hasOwnProperty(i) ||
                    (p && p.hasOwnProperty(i)) ||
                    (n || (n = {}), (n[i] = ""));
                for (i in p)
                  p.hasOwnProperty(i) &&
                    f[i] !== p[i] &&
                    (n || (n = {}), (n[i] = p[i]));
              } else (n || (o || (o = []), o.push(S, n)), (n = p));
            else
              S === "dangerouslySetInnerHTML"
                ? ((p = p ? p.__html : void 0),
                  (f = f ? f.__html : void 0),
                  p != null && f !== p && (o = o || []).push(S, p))
                : S === "children"
                  ? (typeof p != "string" && typeof p != "number") ||
                    (o = o || []).push(S, "" + p)
                  : S !== "suppressContentEditableWarning" &&
                    S !== "suppressHydrationWarning" &&
                    (v.hasOwnProperty(S)
                      ? (p != null && S === "onScroll" && rt("scroll", e),
                        o || f === p || (o = []))
                      : (o = o || []).push(S, p));
        }
        n && (o = o || []).push("style", n);
        var S = o;
        (t.updateQueue = S) && (t.flags |= 4);
      }
    }),
    (_u = function (e, t, n, r) {
      n !== r && (t.flags |= 4);
    }));
  function Al(e, t) {
    if (!it)
      switch (e.tailMode) {
        case "hidden":
          t = e.tail;
          for (var n = null; t !== null;)
            (t.alternate !== null && (n = t), (t = t.sibling));
          n === null ? (e.tail = null) : (n.sibling = null);
          break;
        case "collapsed":
          n = e.tail;
          for (var r = null; n !== null;)
            (n.alternate !== null && (r = n), (n = n.sibling));
          r === null
            ? t || e.tail === null
              ? (e.tail = null)
              : (e.tail.sibling = null)
            : (r.sibling = null);
      }
  }
  function $t(e) {
    var t = e.alternate !== null && e.alternate.child === e.child,
      n = 0,
      r = 0;
    if (t)
      for (var l = e.child; l !== null;)
        ((n |= l.lanes | l.childLanes),
          (r |= l.subtreeFlags & 14680064),
          (r |= l.flags & 14680064),
          (l.return = e),
          (l = l.sibling));
    else
      for (l = e.child; l !== null;)
        ((n |= l.lanes | l.childLanes),
          (r |= l.subtreeFlags),
          (r |= l.flags),
          (l.return = e),
          (l = l.sibling));
    return ((e.subtreeFlags |= r), (e.childLanes = n), t);
  }
  function $d(e, t, n) {
    var r = t.pendingProps;
    switch ((Ii(t), t.tag)) {
      case 2:
      case 16:
      case 15:
      case 0:
      case 11:
      case 7:
      case 8:
      case 12:
      case 9:
      case 14:
        return ($t(t), null);
      case 1:
        return (Gt(t.type) && mo(), $t(t), null);
      case 3:
        return (
          (r = t.stateNode),
          ll(),
          lt(Kt),
          lt(At),
          Yi(),
          r.pendingContext &&
            ((r.context = r.pendingContext), (r.pendingContext = null)),
          (e === null || e.child === null) &&
            (xo(t)
              ? (t.flags |= 4)
              : e === null ||
                (e.memoizedState.isDehydrated && (t.flags & 256) === 0) ||
                ((t.flags |= 1024), jn !== null && (Ns(jn), (jn = null)))),
          fs(e, t),
          $t(t),
          null
        );
      case 5:
        Bi(t);
        var l = Pr(_l.current);
        if (((n = t.type), e !== null && t.stateNode != null))
          (Ru(e, t, n, r, l),
            e.ref !== t.ref && ((t.flags |= 512), (t.flags |= 2097152)));
        else {
          if (!r) {
            if (t.stateNode === null) throw Error(d(166));
            return ($t(t), null);
          }
          if (((e = Pr(Fn.current)), xo(t))) {
            ((r = t.stateNode), (n = t.type));
            var o = t.memoizedProps;
            switch (((r[Dn] = t), (r[Tl] = o), (e = (t.mode & 1) !== 0), n)) {
              case "dialog":
                (rt("cancel", r), rt("close", r));
                break;
              case "iframe":
              case "object":
              case "embed":
                rt("load", r);
                break;
              case "video":
              case "audio":
                for (l = 0; l < Cl.length; l++) rt(Cl[l], r);
                break;
              case "source":
                rt("error", r);
                break;
              case "img":
              case "image":
              case "link":
                (rt("error", r), rt("load", r));
                break;
              case "details":
                rt("toggle", r);
                break;
              case "input":
                (zt(r, o), rt("invalid", r));
                break;
              case "select":
                ((r._wrapperState = { wasMultiple: !!o.multiple }),
                  rt("invalid", r));
                break;
              case "textarea":
                (zn(r, o), rt("invalid", r));
            }
            (Fr(n, o), (l = null));
            for (var i in o)
              if (o.hasOwnProperty(i)) {
                var f = o[i];
                i === "children"
                  ? typeof f == "string"
                    ? r.textContent !== f &&
                      (o.suppressHydrationWarning !== !0 &&
                        co(r.textContent, f, e),
                      (l = ["children", f]))
                    : typeof f == "number" &&
                      r.textContent !== "" + f &&
                      (o.suppressHydrationWarning !== !0 &&
                        co(r.textContent, f, e),
                      (l = ["children", "" + f]))
                  : v.hasOwnProperty(i) &&
                    f != null &&
                    i === "onScroll" &&
                    rt("scroll", r);
              }
            switch (n) {
              case "input":
                (at(r), an(r, o, !0));
                break;
              case "textarea":
                (at(r), _n(r));
                break;
              case "select":
              case "option":
                break;
              default:
                typeof o.onClick == "function" && (r.onclick = fo);
            }
            ((r = l), (t.updateQueue = r), r !== null && (t.flags |= 4));
          } else {
            ((i = l.nodeType === 9 ? l : l.ownerDocument),
              e === "http://www.w3.org/1999/xhtml" && (e = gr(n)),
              e === "http://www.w3.org/1999/xhtml"
                ? n === "script"
                  ? ((e = i.createElement("div")),
                    (e.innerHTML = "<script><\/script>"),
                    (e = e.removeChild(e.firstChild)))
                  : typeof r.is == "string"
                    ? (e = i.createElement(n, { is: r.is }))
                    : ((e = i.createElement(n)),
                      n === "select" &&
                        ((i = e),
                        r.multiple
                          ? (i.multiple = !0)
                          : r.size && (i.size = r.size)))
                : (e = i.createElementNS(e, n)),
              (e[Dn] = t),
              (e[Tl] = r),
              zu(e, t, !1, !1),
              (t.stateNode = e));
            e: {
              switch (((i = Ct(n, r)), n)) {
                case "dialog":
                  (rt("cancel", e), rt("close", e), (l = r));
                  break;
                case "iframe":
                case "object":
                case "embed":
                  (rt("load", e), (l = r));
                  break;
                case "video":
                case "audio":
                  for (l = 0; l < Cl.length; l++) rt(Cl[l], e);
                  l = r;
                  break;
                case "source":
                  (rt("error", e), (l = r));
                  break;
                case "img":
                case "image":
                case "link":
                  (rt("error", e), rt("load", e), (l = r));
                  break;
                case "details":
                  (rt("toggle", e), (l = r));
                  break;
                case "input":
                  (zt(e, r), (l = Ge(e, r)), rt("invalid", e));
                  break;
                case "option":
                  l = r;
                  break;
                case "select":
                  ((e._wrapperState = { wasMultiple: !!r.multiple }),
                    (l = L({}, r, { value: void 0 })),
                    rt("invalid", e));
                  break;
                case "textarea":
                  (zn(e, r), (l = Sn(e, r)), rt("invalid", e));
                  break;
                default:
                  l = r;
              }
              (Fr(n, l), (f = l));
              for (o in f)
                if (f.hasOwnProperty(o)) {
                  var p = f[o];
                  o === "style"
                    ? Nn(e, p)
                    : o === "dangerouslySetInnerHTML"
                      ? ((p = p ? p.__html : void 0), p != null && vr(e, p))
                      : o === "children"
                        ? typeof p == "string"
                          ? (n !== "textarea" || p !== "") && $n(e, p)
                          : typeof p == "number" && $n(e, "" + p)
                        : o !== "suppressContentEditableWarning" &&
                          o !== "suppressHydrationWarning" &&
                          o !== "autoFocus" &&
                          (v.hasOwnProperty(o)
                            ? p != null && o === "onScroll" && rt("scroll", e)
                            : p != null && ke(e, o, p, i));
                }
              switch (n) {
                case "input":
                  (at(e), an(e, r, !1));
                  break;
                case "textarea":
                  (at(e), _n(e));
                  break;
                case "option":
                  r.value != null && e.setAttribute("value", "" + Oe(r.value));
                  break;
                case "select":
                  ((e.multiple = !!r.multiple),
                    (o = r.value),
                    o != null
                      ? Lt(e, !!r.multiple, o, !1)
                      : r.defaultValue != null &&
                        Lt(e, !!r.multiple, r.defaultValue, !0));
                  break;
                default:
                  typeof l.onClick == "function" && (e.onclick = fo);
              }
              switch (n) {
                case "button":
                case "input":
                case "select":
                case "textarea":
                  r = !!r.autoFocus;
                  break e;
                case "img":
                  r = !0;
                  break e;
                default:
                  r = !1;
              }
            }
            r && (t.flags |= 4);
          }
          t.ref !== null && ((t.flags |= 512), (t.flags |= 2097152));
        }
        return ($t(t), null);
      case 6:
        if (e && t.stateNode != null) _u(e, t, e.memoizedProps, r);
        else {
          if (typeof r != "string" && t.stateNode === null) throw Error(d(166));
          if (((n = Pr(_l.current)), Pr(Fn.current), xo(t))) {
            if (
              ((r = t.stateNode),
              (n = t.memoizedProps),
              (r[Dn] = t),
              (o = r.nodeValue !== n) && ((e = ln), e !== null))
            )
              switch (e.tag) {
                case 3:
                  co(r.nodeValue, n, (e.mode & 1) !== 0);
                  break;
                case 5:
                  e.memoizedProps.suppressHydrationWarning !== !0 &&
                    co(r.nodeValue, n, (e.mode & 1) !== 0);
              }
            o && (t.flags |= 4);
          } else
            ((r = (n.nodeType === 9 ? n : n.ownerDocument).createTextNode(r)),
              (r[Dn] = t),
              (t.stateNode = r));
        }
        return ($t(t), null);
      case 13:
        if (
          (lt(dt),
          (r = t.memoizedState),
          e === null ||
            (e.memoizedState !== null && e.memoizedState.dehydrated !== null))
        ) {
          if (it && on !== null && (t.mode & 1) !== 0 && (t.flags & 128) === 0)
            (Da(), el(), (t.flags |= 98560), (o = !1));
          else if (((o = xo(t)), r !== null && r.dehydrated !== null)) {
            if (e === null) {
              if (!o) throw Error(d(318));
              if (
                ((o = t.memoizedState),
                (o = o !== null ? o.dehydrated : null),
                !o)
              )
                throw Error(d(317));
              o[Dn] = t;
            } else
              (el(),
                (t.flags & 128) === 0 && (t.memoizedState = null),
                (t.flags |= 4));
            ($t(t), (o = !1));
          } else (jn !== null && (Ns(jn), (jn = null)), (o = !0));
          if (!o) return t.flags & 65536 ? t : null;
        }
        return (t.flags & 128) !== 0
          ? ((t.lanes = n), t)
          : ((r = r !== null),
            r !== (e !== null && e.memoizedState !== null) &&
              r &&
              ((t.child.flags |= 8192),
              (t.mode & 1) !== 0 &&
                (e === null || (dt.current & 1) !== 0
                  ? St === 0 && (St = 3)
                  : js())),
            t.updateQueue !== null && (t.flags |= 4),
            $t(t),
            null);
      case 4:
        return (
          ll(),
          fs(e, t),
          e === null && jl(t.stateNode.containerInfo),
          $t(t),
          null
        );
      case 10:
        return ($i(t.type._context), $t(t), null);
      case 17:
        return (Gt(t.type) && mo(), $t(t), null);
      case 19:
        if ((lt(dt), (o = t.memoizedState), o === null)) return ($t(t), null);
        if (((r = (t.flags & 128) !== 0), (i = o.rendering), i === null))
          if (r) Al(o, !1);
          else {
            if (St !== 0 || (e !== null && (e.flags & 128) !== 0))
              for (e = t.child; e !== null;) {
                if (((i = Co(e)), i !== null)) {
                  for (
                    t.flags |= 128,
                      Al(o, !1),
                      r = i.updateQueue,
                      r !== null && ((t.updateQueue = r), (t.flags |= 4)),
                      t.subtreeFlags = 0,
                      r = n,
                      n = t.child;
                    n !== null;
                  )
                    ((o = n),
                      (e = r),
                      (o.flags &= 14680066),
                      (i = o.alternate),
                      i === null
                        ? ((o.childLanes = 0),
                          (o.lanes = e),
                          (o.child = null),
                          (o.subtreeFlags = 0),
                          (o.memoizedProps = null),
                          (o.memoizedState = null),
                          (o.updateQueue = null),
                          (o.dependencies = null),
                          (o.stateNode = null))
                        : ((o.childLanes = i.childLanes),
                          (o.lanes = i.lanes),
                          (o.child = i.child),
                          (o.subtreeFlags = 0),
                          (o.deletions = null),
                          (o.memoizedProps = i.memoizedProps),
                          (o.memoizedState = i.memoizedState),
                          (o.updateQueue = i.updateQueue),
                          (o.type = i.type),
                          (e = i.dependencies),
                          (o.dependencies =
                            e === null
                              ? null
                              : {
                                  lanes: e.lanes,
                                  firstContext: e.firstContext,
                                })),
                      (n = n.sibling));
                  return (qe(dt, (dt.current & 1) | 2), t.child);
                }
                e = e.sibling;
              }
            o.tail !== null &&
              ot() > al &&
              ((t.flags |= 128), (r = !0), Al(o, !1), (t.lanes = 4194304));
          }
        else {
          if (!r)
            if (((e = Co(i)), e !== null)) {
              if (
                ((t.flags |= 128),
                (r = !0),
                (n = e.updateQueue),
                n !== null && ((t.updateQueue = n), (t.flags |= 4)),
                Al(o, !0),
                o.tail === null &&
                  o.tailMode === "hidden" &&
                  !i.alternate &&
                  !it)
              )
                return ($t(t), null);
            } else
              2 * ot() - o.renderingStartTime > al &&
                n !== 1073741824 &&
                ((t.flags |= 128), (r = !0), Al(o, !1), (t.lanes = 4194304));
          o.isBackwards
            ? ((i.sibling = t.child), (t.child = i))
            : ((n = o.last),
              n !== null ? (n.sibling = i) : (t.child = i),
              (o.last = i));
        }
        return o.tail !== null
          ? ((t = o.tail),
            (o.rendering = t),
            (o.tail = t.sibling),
            (o.renderingStartTime = ot()),
            (t.sibling = null),
            (n = dt.current),
            qe(dt, r ? (n & 1) | 2 : n & 1),
            t)
          : ($t(t), null);
      case 22:
      case 23:
        return (
          Cs(),
          (r = t.memoizedState !== null),
          e !== null && (e.memoizedState !== null) !== r && (t.flags |= 8192),
          r && (t.mode & 1) !== 0
            ? (sn & 1073741824) !== 0 &&
              ($t(t), t.subtreeFlags & 6 && (t.flags |= 8192))
            : $t(t),
          null
        );
      case 24:
        return null;
      case 25:
        return null;
    }
    throw Error(d(156, t.tag));
  }
  function Wd(e, t) {
    switch ((Ii(t), t.tag)) {
      case 1:
        return (
          Gt(t.type) && mo(),
          (e = t.flags),
          e & 65536 ? ((t.flags = (e & -65537) | 128), t) : null
        );
      case 3:
        return (
          ll(),
          lt(Kt),
          lt(At),
          Yi(),
          (e = t.flags),
          (e & 65536) !== 0 && (e & 128) === 0
            ? ((t.flags = (e & -65537) | 128), t)
            : null
        );
      case 5:
        return (Bi(t), null);
      case 13:
        if (
          (lt(dt), (e = t.memoizedState), e !== null && e.dehydrated !== null)
        ) {
          if (t.alternate === null) throw Error(d(340));
          el();
        }
        return (
          (e = t.flags),
          e & 65536 ? ((t.flags = (e & -65537) | 128), t) : null
        );
      case 19:
        return (lt(dt), null);
      case 4:
        return (ll(), null);
      case 10:
        return ($i(t.type._context), null);
      case 22:
      case 23:
        return (Cs(), null);
      case 24:
        return null;
      default:
        return null;
    }
  }
  var Io = !1,
    Wt = !1,
    Hd = typeof WeakSet == "function" ? WeakSet : Set,
    K = null;
  function il(e, t) {
    var n = e.ref;
    if (n !== null)
      if (typeof n == "function")
        try {
          n(null);
        } catch (r) {
          mt(e, t, r);
        }
      else n.current = null;
  }
  function ps(e, t, n) {
    try {
      n();
    } catch (r) {
      mt(e, t, r);
    }
  }
  var Iu = !1;
  function Ud(e, t) {
    if (((Ci = Et), (e = fa()), vi(e))) {
      if ("selectionStart" in e)
        var n = { start: e.selectionStart, end: e.selectionEnd };
      else
        e: {
          n = ((n = e.ownerDocument) && n.defaultView) || window;
          var r = n.getSelection && n.getSelection();
          if (r && r.rangeCount !== 0) {
            n = r.anchorNode;
            var l = r.anchorOffset,
              o = r.focusNode;
            r = r.focusOffset;
            try {
              (n.nodeType, o.nodeType);
            } catch {
              n = null;
              break e;
            }
            var i = 0,
              f = -1,
              p = -1,
              S = 0,
              T = 0,
              P = e,
              E = null;
            t: for (;;) {
              for (
                var V;
                P !== n || (l !== 0 && P.nodeType !== 3) || (f = i + l),
                  P !== o || (r !== 0 && P.nodeType !== 3) || (p = i + r),
                  P.nodeType === 3 && (i += P.nodeValue.length),
                  (V = P.firstChild) !== null;
              )
                ((E = P), (P = V));
              for (;;) {
                if (P === e) break t;
                if (
                  (E === n && ++S === l && (f = i),
                  E === o && ++T === r && (p = i),
                  (V = P.nextSibling) !== null)
                )
                  break;
                ((P = E), (E = P.parentNode));
              }
              P = V;
            }
            n = f === -1 || p === -1 ? null : { start: f, end: p };
          } else n = null;
        }
      n = n || { start: 0, end: 0 };
    } else n = null;
    for (
      ji = { focusedElem: e, selectionRange: n }, Et = !1, K = t;
      K !== null;
    )
      if (((t = K), (e = t.child), (t.subtreeFlags & 1028) !== 0 && e !== null))
        ((e.return = t), (K = e));
      else
        for (; K !== null;) {
          t = K;
          try {
            var Z = t.alternate;
            if ((t.flags & 1024) !== 0)
              switch (t.tag) {
                case 0:
                case 11:
                case 15:
                  break;
                case 1:
                  if (Z !== null) {
                    var ee = Z.memoizedProps,
                      vt = Z.memoizedState,
                      x = t.stateNode,
                      m = x.getSnapshotBeforeUpdate(
                        t.elementType === t.type ? ee : En(t.type, ee),
                        vt,
                      );
                    x.__reactInternalSnapshotBeforeUpdate = m;
                  }
                  break;
                case 3:
                  var w = t.stateNode.containerInfo;
                  w.nodeType === 1
                    ? (w.textContent = "")
                    : w.nodeType === 9 &&
                      w.documentElement &&
                      w.removeChild(w.documentElement);
                  break;
                case 5:
                case 6:
                case 4:
                case 17:
                  break;
                default:
                  throw Error(d(163));
              }
          } catch (D) {
            mt(t, t.return, D);
          }
          if (((e = t.sibling), e !== null)) {
            ((e.return = t.return), (K = e));
            break;
          }
          K = t.return;
        }
    return ((Z = Iu), (Iu = !1), Z);
  }
  function Ol(e, t, n) {
    var r = t.updateQueue;
    if (((r = r !== null ? r.lastEffect : null), r !== null)) {
      var l = (r = r.next);
      do {
        if ((l.tag & e) === e) {
          var o = l.destroy;
          ((l.destroy = void 0), o !== void 0 && ps(t, n, o));
        }
        l = l.next;
      } while (l !== r);
    }
  }
  function Lo(e, t) {
    if (
      ((t = t.updateQueue), (t = t !== null ? t.lastEffect : null), t !== null)
    ) {
      var n = (t = t.next);
      do {
        if ((n.tag & e) === e) {
          var r = n.create;
          n.destroy = r();
        }
        n = n.next;
      } while (n !== t);
    }
  }
  function ms(e) {
    var t = e.ref;
    if (t !== null) {
      var n = e.stateNode;
      switch (e.tag) {
        case 5:
          e = n;
          break;
        default:
          e = n;
      }
      typeof t == "function" ? t(e) : (t.current = e);
    }
  }
  function Lu(e) {
    var t = e.alternate;
    (t !== null && ((e.alternate = null), Lu(t)),
      (e.child = null),
      (e.deletions = null),
      (e.sibling = null),
      e.tag === 5 &&
        ((t = e.stateNode),
        t !== null &&
          (delete t[Dn],
          delete t[Tl],
          delete t[Pi],
          delete t[Cd],
          delete t[jd])),
      (e.stateNode = null),
      (e.return = null),
      (e.dependencies = null),
      (e.memoizedProps = null),
      (e.memoizedState = null),
      (e.pendingProps = null),
      (e.stateNode = null),
      (e.updateQueue = null));
  }
  function Du(e) {
    return e.tag === 5 || e.tag === 3 || e.tag === 4;
  }
  function Fu(e) {
    e: for (;;) {
      for (; e.sibling === null;) {
        if (e.return === null || Du(e.return)) return null;
        e = e.return;
      }
      for (
        e.sibling.return = e.return, e = e.sibling;
        e.tag !== 5 && e.tag !== 6 && e.tag !== 18;
      ) {
        if (e.flags & 2 || e.child === null || e.tag === 4) continue e;
        ((e.child.return = e), (e = e.child));
      }
      if (!(e.flags & 2)) return e.stateNode;
    }
  }
  function hs(e, t, n) {
    var r = e.tag;
    if (r === 5 || r === 6)
      ((e = e.stateNode),
        t
          ? n.nodeType === 8
            ? n.parentNode.insertBefore(e, t)
            : n.insertBefore(e, t)
          : (n.nodeType === 8
              ? ((t = n.parentNode), t.insertBefore(e, n))
              : ((t = n), t.appendChild(e)),
            (n = n._reactRootContainer),
            n != null || t.onclick !== null || (t.onclick = fo)));
    else if (r !== 4 && ((e = e.child), e !== null))
      for (hs(e, t, n), e = e.sibling; e !== null;)
        (hs(e, t, n), (e = e.sibling));
  }
  function gs(e, t, n) {
    var r = e.tag;
    if (r === 5 || r === 6)
      ((e = e.stateNode), t ? n.insertBefore(e, t) : n.appendChild(e));
    else if (r !== 4 && ((e = e.child), e !== null))
      for (gs(e, t, n), e = e.sibling; e !== null;)
        (gs(e, t, n), (e = e.sibling));
  }
  var Rt = null,
    Tn = !1;
  function ur(e, t, n) {
    for (n = n.child; n !== null;) (Au(e, t, n), (n = n.sibling));
  }
  function Au(e, t, n) {
    if (W && typeof W.onCommitFiberUnmount == "function")
      try {
        W.onCommitFiberUnmount(ue, n);
      } catch {}
    switch (n.tag) {
      case 5:
        Wt || il(n, t);
      case 6:
        var r = Rt,
          l = Tn;
        ((Rt = null),
          ur(e, t, n),
          (Rt = r),
          (Tn = l),
          Rt !== null &&
            (Tn
              ? ((e = Rt),
                (n = n.stateNode),
                e.nodeType === 8
                  ? e.parentNode.removeChild(n)
                  : e.removeChild(n))
              : Rt.removeChild(n.stateNode)));
        break;
      case 18:
        Rt !== null &&
          (Tn
            ? ((e = Rt),
              (n = n.stateNode),
              e.nodeType === 8
                ? bi(e.parentNode, n)
                : e.nodeType === 1 && bi(e, n),
              mn(e))
            : bi(Rt, n.stateNode));
        break;
      case 4:
        ((r = Rt),
          (l = Tn),
          (Rt = n.stateNode.containerInfo),
          (Tn = !0),
          ur(e, t, n),
          (Rt = r),
          (Tn = l));
        break;
      case 0:
      case 11:
      case 14:
      case 15:
        if (
          !Wt &&
          ((r = n.updateQueue), r !== null && ((r = r.lastEffect), r !== null))
        ) {
          l = r = r.next;
          do {
            var o = l,
              i = o.destroy;
            ((o = o.tag),
              i !== void 0 && ((o & 2) !== 0 || (o & 4) !== 0) && ps(n, t, i),
              (l = l.next));
          } while (l !== r);
        }
        ur(e, t, n);
        break;
      case 1:
        if (
          !Wt &&
          (il(n, t),
          (r = n.stateNode),
          typeof r.componentWillUnmount == "function")
        )
          try {
            ((r.props = n.memoizedProps),
              (r.state = n.memoizedState),
              r.componentWillUnmount());
          } catch (f) {
            mt(n, t, f);
          }
        ur(e, t, n);
        break;
      case 21:
        ur(e, t, n);
        break;
      case 22:
        n.mode & 1
          ? ((Wt = (r = Wt) || n.memoizedState !== null), ur(e, t, n), (Wt = r))
          : ur(e, t, n);
        break;
      default:
        ur(e, t, n);
    }
  }
  function Ou(e) {
    var t = e.updateQueue;
    if (t !== null) {
      e.updateQueue = null;
      var n = e.stateNode;
      (n === null && (n = e.stateNode = new Hd()),
        t.forEach(function (r) {
          var l = qd.bind(null, e, r);
          n.has(r) || (n.add(r), r.then(l, l));
        }));
    }
  }
  function bn(e, t) {
    var n = t.deletions;
    if (n !== null)
      for (var r = 0; r < n.length; r++) {
        var l = n[r];
        try {
          var o = e,
            i = t,
            f = i;
          e: for (; f !== null;) {
            switch (f.tag) {
              case 5:
                ((Rt = f.stateNode), (Tn = !1));
                break e;
              case 3:
                ((Rt = f.stateNode.containerInfo), (Tn = !0));
                break e;
              case 4:
                ((Rt = f.stateNode.containerInfo), (Tn = !0));
                break e;
            }
            f = f.return;
          }
          if (Rt === null) throw Error(d(160));
          (Au(o, i, l), (Rt = null), (Tn = !1));
          var p = l.alternate;
          (p !== null && (p.return = null), (l.return = null));
        } catch (S) {
          mt(l, t, S);
        }
      }
    if (t.subtreeFlags & 12854)
      for (t = t.child; t !== null;) ($u(t, e), (t = t.sibling));
  }
  function $u(e, t) {
    var n = e.alternate,
      r = e.flags;
    switch (e.tag) {
      case 0:
      case 11:
      case 14:
      case 15:
        if ((bn(t, e), On(e), r & 4)) {
          try {
            (Ol(3, e, e.return), Lo(3, e));
          } catch (ee) {
            mt(e, e.return, ee);
          }
          try {
            Ol(5, e, e.return);
          } catch (ee) {
            mt(e, e.return, ee);
          }
        }
        break;
      case 1:
        (bn(t, e), On(e), r & 512 && n !== null && il(n, n.return));
        break;
      case 5:
        if (
          (bn(t, e),
          On(e),
          r & 512 && n !== null && il(n, n.return),
          e.flags & 32)
        ) {
          var l = e.stateNode;
          try {
            $n(l, "");
          } catch (ee) {
            mt(e, e.return, ee);
          }
        }
        if (r & 4 && ((l = e.stateNode), l != null)) {
          var o = e.memoizedProps,
            i = n !== null ? n.memoizedProps : o,
            f = e.type,
            p = e.updateQueue;
          if (((e.updateQueue = null), p !== null))
            try {
              (f === "input" &&
                o.type === "radio" &&
                o.name != null &&
                It(l, o),
                Ct(f, i));
              var S = Ct(f, o);
              for (i = 0; i < p.length; i += 2) {
                var T = p[i],
                  P = p[i + 1];
                T === "style"
                  ? Nn(l, P)
                  : T === "dangerouslySetInnerHTML"
                    ? vr(l, P)
                    : T === "children"
                      ? $n(l, P)
                      : ke(l, T, P, S);
              }
              switch (f) {
                case "input":
                  ze(l, o);
                  break;
                case "textarea":
                  Rn(l, o);
                  break;
                case "select":
                  var E = l._wrapperState.wasMultiple;
                  l._wrapperState.wasMultiple = !!o.multiple;
                  var V = o.value;
                  V != null
                    ? Lt(l, !!o.multiple, V, !1)
                    : E !== !!o.multiple &&
                      (o.defaultValue != null
                        ? Lt(l, !!o.multiple, o.defaultValue, !0)
                        : Lt(l, !!o.multiple, o.multiple ? [] : "", !1));
              }
              l[Tl] = o;
            } catch (ee) {
              mt(e, e.return, ee);
            }
        }
        break;
      case 6:
        if ((bn(t, e), On(e), r & 4)) {
          if (e.stateNode === null) throw Error(d(162));
          ((l = e.stateNode), (o = e.memoizedProps));
          try {
            l.nodeValue = o;
          } catch (ee) {
            mt(e, e.return, ee);
          }
        }
        break;
      case 3:
        if (
          (bn(t, e), On(e), r & 4 && n !== null && n.memoizedState.isDehydrated)
        )
          try {
            mn(t.containerInfo);
          } catch (ee) {
            mt(e, e.return, ee);
          }
        break;
      case 4:
        (bn(t, e), On(e));
        break;
      case 13:
        (bn(t, e),
          On(e),
          (l = e.child),
          l.flags & 8192 &&
            ((o = l.memoizedState !== null),
            (l.stateNode.isHidden = o),
            !o ||
              (l.alternate !== null && l.alternate.memoizedState !== null) ||
              (xs = ot())),
          r & 4 && Ou(e));
        break;
      case 22:
        if (
          ((T = n !== null && n.memoizedState !== null),
          e.mode & 1 ? ((Wt = (S = Wt) || T), bn(t, e), (Wt = S)) : bn(t, e),
          On(e),
          r & 8192)
        ) {
          if (
            ((S = e.memoizedState !== null),
            (e.stateNode.isHidden = S) && !T && (e.mode & 1) !== 0)
          )
            for (K = e, T = e.child; T !== null;) {
              for (P = K = T; K !== null;) {
                switch (((E = K), (V = E.child), E.tag)) {
                  case 0:
                  case 11:
                  case 14:
                  case 15:
                    Ol(4, E, E.return);
                    break;
                  case 1:
                    il(E, E.return);
                    var Z = E.stateNode;
                    if (typeof Z.componentWillUnmount == "function") {
                      ((r = E), (n = E.return));
                      try {
                        ((t = r),
                          (Z.props = t.memoizedProps),
                          (Z.state = t.memoizedState),
                          Z.componentWillUnmount());
                      } catch (ee) {
                        mt(r, n, ee);
                      }
                    }
                    break;
                  case 5:
                    il(E, E.return);
                    break;
                  case 22:
                    if (E.memoizedState !== null) {
                      Uu(P);
                      continue;
                    }
                }
                V !== null ? ((V.return = E), (K = V)) : Uu(P);
              }
              T = T.sibling;
            }
          e: for (T = null, P = e; ;) {
            if (P.tag === 5) {
              if (T === null) {
                T = P;
                try {
                  ((l = P.stateNode),
                    S
                      ? ((o = l.style),
                        typeof o.setProperty == "function"
                          ? o.setProperty("display", "none", "important")
                          : (o.display = "none"))
                      : ((f = P.stateNode),
                        (p = P.memoizedProps.style),
                        (i =
                          p != null && p.hasOwnProperty("display")
                            ? p.display
                            : null),
                        (f.style.display = yr("display", i))));
                } catch (ee) {
                  mt(e, e.return, ee);
                }
              }
            } else if (P.tag === 6) {
              if (T === null)
                try {
                  P.stateNode.nodeValue = S ? "" : P.memoizedProps;
                } catch (ee) {
                  mt(e, e.return, ee);
                }
            } else if (
              ((P.tag !== 22 && P.tag !== 23) ||
                P.memoizedState === null ||
                P === e) &&
              P.child !== null
            ) {
              ((P.child.return = P), (P = P.child));
              continue;
            }
            if (P === e) break e;
            for (; P.sibling === null;) {
              if (P.return === null || P.return === e) break e;
              (T === P && (T = null), (P = P.return));
            }
            (T === P && (T = null),
              (P.sibling.return = P.return),
              (P = P.sibling));
          }
        }
        break;
      case 19:
        (bn(t, e), On(e), r & 4 && Ou(e));
        break;
      case 21:
        break;
      default:
        (bn(t, e), On(e));
    }
  }
  function On(e) {
    var t = e.flags;
    if (t & 2) {
      try {
        e: {
          for (var n = e.return; n !== null;) {
            if (Du(n)) {
              var r = n;
              break e;
            }
            n = n.return;
          }
          throw Error(d(160));
        }
        switch (r.tag) {
          case 5:
            var l = r.stateNode;
            r.flags & 32 && ($n(l, ""), (r.flags &= -33));
            var o = Fu(e);
            gs(e, o, l);
            break;
          case 3:
          case 4:
            var i = r.stateNode.containerInfo,
              f = Fu(e);
            hs(e, f, i);
            break;
          default:
            throw Error(d(161));
        }
      } catch (p) {
        mt(e, e.return, p);
      }
      e.flags &= -3;
    }
    t & 4096 && (e.flags &= -4097);
  }
  function Vd(e, t, n) {
    ((K = e), Wu(e));
  }
  function Wu(e, t, n) {
    for (var r = (e.mode & 1) !== 0; K !== null;) {
      var l = K,
        o = l.child;
      if (l.tag === 22 && r) {
        var i = l.memoizedState !== null || Io;
        if (!i) {
          var f = l.alternate,
            p = (f !== null && f.memoizedState !== null) || Wt;
          f = Io;
          var S = Wt;
          if (((Io = i), (Wt = p) && !S))
            for (K = l; K !== null;)
              ((i = K),
                (p = i.child),
                i.tag === 22 && i.memoizedState !== null
                  ? Vu(l)
                  : p !== null
                    ? ((p.return = i), (K = p))
                    : Vu(l));
          for (; o !== null;) ((K = o), Wu(o), (o = o.sibling));
          ((K = l), (Io = f), (Wt = S));
        }
        Hu(e);
      } else
        (l.subtreeFlags & 8772) !== 0 && o !== null
          ? ((o.return = l), (K = o))
          : Hu(e);
    }
  }
  function Hu(e) {
    for (; K !== null;) {
      var t = K;
      if ((t.flags & 8772) !== 0) {
        var n = t.alternate;
        try {
          if ((t.flags & 8772) !== 0)
            switch (t.tag) {
              case 0:
              case 11:
              case 15:
                Wt || Lo(5, t);
                break;
              case 1:
                var r = t.stateNode;
                if (t.flags & 4 && !Wt)
                  if (n === null) r.componentDidMount();
                  else {
                    var l =
                      t.elementType === t.type
                        ? n.memoizedProps
                        : En(t.type, n.memoizedProps);
                    r.componentDidUpdate(
                      l,
                      n.memoizedState,
                      r.__reactInternalSnapshotBeforeUpdate,
                    );
                  }
                var o = t.updateQueue;
                o !== null && Ua(t, o, r);
                break;
              case 3:
                var i = t.updateQueue;
                if (i !== null) {
                  if (((n = null), t.child !== null))
                    switch (t.child.tag) {
                      case 5:
                        n = t.child.stateNode;
                        break;
                      case 1:
                        n = t.child.stateNode;
                    }
                  Ua(t, i, n);
                }
                break;
              case 5:
                var f = t.stateNode;
                if (n === null && t.flags & 4) {
                  n = f;
                  var p = t.memoizedProps;
                  switch (t.type) {
                    case "button":
                    case "input":
                    case "select":
                    case "textarea":
                      p.autoFocus && n.focus();
                      break;
                    case "img":
                      p.src && (n.src = p.src);
                  }
                }
                break;
              case 6:
                break;
              case 4:
                break;
              case 12:
                break;
              case 13:
                if (t.memoizedState === null) {
                  var S = t.alternate;
                  if (S !== null) {
                    var T = S.memoizedState;
                    if (T !== null) {
                      var P = T.dehydrated;
                      P !== null && mn(P);
                    }
                  }
                }
                break;
              case 19:
              case 17:
              case 21:
              case 22:
              case 23:
              case 25:
                break;
              default:
                throw Error(d(163));
            }
          Wt || (t.flags & 512 && ms(t));
        } catch (E) {
          mt(t, t.return, E);
        }
      }
      if (t === e) {
        K = null;
        break;
      }
      if (((n = t.sibling), n !== null)) {
        ((n.return = t.return), (K = n));
        break;
      }
      K = t.return;
    }
  }
  function Uu(e) {
    for (; K !== null;) {
      var t = K;
      if (t === e) {
        K = null;
        break;
      }
      var n = t.sibling;
      if (n !== null) {
        ((n.return = t.return), (K = n));
        break;
      }
      K = t.return;
    }
  }
  function Vu(e) {
    for (; K !== null;) {
      var t = K;
      try {
        switch (t.tag) {
          case 0:
          case 11:
          case 15:
            var n = t.return;
            try {
              Lo(4, t);
            } catch (p) {
              mt(t, n, p);
            }
            break;
          case 1:
            var r = t.stateNode;
            if (typeof r.componentDidMount == "function") {
              var l = t.return;
              try {
                r.componentDidMount();
              } catch (p) {
                mt(t, l, p);
              }
            }
            var o = t.return;
            try {
              ms(t);
            } catch (p) {
              mt(t, o, p);
            }
            break;
          case 5:
            var i = t.return;
            try {
              ms(t);
            } catch (p) {
              mt(t, i, p);
            }
        }
      } catch (p) {
        mt(t, t.return, p);
      }
      if (t === e) {
        K = null;
        break;
      }
      var f = t.sibling;
      if (f !== null) {
        ((f.return = t.return), (K = f));
        break;
      }
      K = t.return;
    }
  }
  var Bd = Math.ceil,
    Do = te.ReactCurrentDispatcher,
    vs = te.ReactCurrentOwner,
    xn = te.ReactCurrentBatchConfig,
    He = 0,
    bt = null,
    yt = null,
    _t = 0,
    sn = 0,
    sl = lr(0),
    St = 0,
    $l = null,
    Rr = 0,
    Fo = 0,
    ys = 0,
    Wl = null,
    qt = null,
    xs = 0,
    al = 1 / 0,
    Gn = null,
    Ao = !1,
    ws = null,
    cr = null,
    Oo = !1,
    dr = null,
    $o = 0,
    Hl = 0,
    ks = null,
    Wo = -1,
    Ho = 0;
  function Bt() {
    return (He & 6) !== 0 ? ot() : Wo !== -1 ? Wo : (Wo = ot());
  }
  function fr(e) {
    return (e.mode & 1) === 0
      ? 1
      : (He & 2) !== 0 && _t !== 0
        ? _t & -_t
        : Td.transition !== null
          ? (Ho === 0 && (Ho = et()), Ho)
          : ((e = J),
            e !== 0 ||
              ((e = window.event), (e = e === void 0 ? 16 : si(e.type))),
            e);
  }
  function Pn(e, t, n, r) {
    if (50 < Hl) throw ((Hl = 0), (ks = null), Error(d(185)));
    (Ke(e, n, r),
      ((He & 2) === 0 || e !== bt) &&
        (e === bt && ((He & 2) === 0 && (Fo |= n), St === 4 && pr(e, _t)),
        Jt(e, r),
        n === 1 &&
          He === 0 &&
          (t.mode & 1) === 0 &&
          ((al = ot() + 500), go && ir())));
  }
  function Jt(e, t) {
    var n = e.callbackNode;
    Ie(e, t);
    var r = Ee(e, e === bt ? _t : 0);
    if (r === 0)
      (n !== null && hl(n), (e.callbackNode = null), (e.callbackPriority = 0));
    else if (((t = r & -r), e.callbackPriority !== t)) {
      if ((n != null && hl(n), t === 1))
        (e.tag === 0 ? Ed(Xu.bind(null, e)) : za(Xu.bind(null, e)),
          Nd(function () {
            (He & 6) === 0 && ir();
          }),
          (n = null));
      else {
        switch (tt(r)) {
          case 1:
            n = Hr;
            break;
          case 4:
            n = gl;
            break;
          case 16:
            n = N;
            break;
          case 536870912:
            n = $;
            break;
          default:
            n = N;
        }
        n = ec(n, Bu.bind(null, e));
      }
      ((e.callbackPriority = t), (e.callbackNode = n));
    }
  }
  function Bu(e, t) {
    if (((Wo = -1), (Ho = 0), (He & 6) !== 0)) throw Error(d(327));
    var n = e.callbackNode;
    if (ul() && e.callbackNode !== n) return null;
    var r = Ee(e, e === bt ? _t : 0);
    if (r === 0) return null;
    if ((r & 30) !== 0 || (r & e.expiredLanes) !== 0 || t) t = Uo(e, r);
    else {
      t = r;
      var l = He;
      He |= 2;
      var o = Qu();
      (bt !== e || _t !== t) && ((Gn = null), (al = ot() + 500), Ir(e, t));
      do
        try {
          Qd();
          break;
        } catch (f) {
          Yu(e, f);
        }
      while (!0);
      (Oi(),
        (Do.current = o),
        (He = l),
        yt !== null ? (t = 0) : ((bt = null), (_t = 0), (t = St)));
    }
    if (t !== 0) {
      if (
        (t === 2 && ((l = Te(e)), l !== 0 && ((r = l), (t = Ss(e, l)))),
        t === 1)
      )
        throw ((n = $l), Ir(e, 0), pr(e, r), Jt(e, ot()), n);
      if (t === 6) pr(e, r);
      else {
        if (
          ((l = e.current.alternate),
          (r & 30) === 0 &&
            !Xd(l) &&
            ((t = Uo(e, r)),
            t === 2 && ((o = Te(e)), o !== 0 && ((r = o), (t = Ss(e, o)))),
            t === 1))
        )
          throw ((n = $l), Ir(e, 0), pr(e, r), Jt(e, ot()), n);
        switch (((e.finishedWork = l), (e.finishedLanes = r), t)) {
          case 0:
          case 1:
            throw Error(d(345));
          case 2:
            Lr(e, qt, Gn);
            break;
          case 3:
            if (
              (pr(e, r),
              (r & 130023424) === r && ((t = xs + 500 - ot()), 10 < t))
            ) {
              if (Ee(e, 0) !== 0) break;
              if (((l = e.suspendedLanes), (l & r) !== r)) {
                (Bt(), (e.pingedLanes |= e.suspendedLanes & l));
                break;
              }
              e.timeoutHandle = Ti(Lr.bind(null, e, qt, Gn), t);
              break;
            }
            Lr(e, qt, Gn);
            break;
          case 4:
            if ((pr(e, r), (r & 4194240) === r)) break;
            for (t = e.eventTimes, l = -1; 0 < r;) {
              var i = 31 - Se(r);
              ((o = 1 << i), (i = t[i]), i > l && (l = i), (r &= ~o));
            }
            if (
              ((r = l),
              (r = ot() - r),
              (r =
                (120 > r
                  ? 120
                  : 480 > r
                    ? 480
                    : 1080 > r
                      ? 1080
                      : 1920 > r
                        ? 1920
                        : 3e3 > r
                          ? 3e3
                          : 4320 > r
                            ? 4320
                            : 1960 * Bd(r / 1960)) - r),
              10 < r)
            ) {
              e.timeoutHandle = Ti(Lr.bind(null, e, qt, Gn), r);
              break;
            }
            Lr(e, qt, Gn);
            break;
          case 5:
            Lr(e, qt, Gn);
            break;
          default:
            throw Error(d(329));
        }
      }
    }
    return (Jt(e, ot()), e.callbackNode === n ? Bu.bind(null, e) : null);
  }
  function Ss(e, t) {
    var n = Wl;
    return (
      e.current.memoizedState.isDehydrated && (Ir(e, t).flags |= 256),
      (e = Uo(e, t)),
      e !== 2 && ((t = qt), (qt = n), t !== null && Ns(t)),
      e
    );
  }
  function Ns(e) {
    qt === null ? (qt = e) : qt.push.apply(qt, e);
  }
  function Xd(e) {
    for (var t = e; ;) {
      if (t.flags & 16384) {
        var n = t.updateQueue;
        if (n !== null && ((n = n.stores), n !== null))
          for (var r = 0; r < n.length; r++) {
            var l = n[r],
              o = l.getSnapshot;
            l = l.value;
            try {
              if (!Cn(o(), l)) return !1;
            } catch {
              return !1;
            }
          }
      }
      if (((n = t.child), t.subtreeFlags & 16384 && n !== null))
        ((n.return = t), (t = n));
      else {
        if (t === e) break;
        for (; t.sibling === null;) {
          if (t.return === null || t.return === e) return !0;
          t = t.return;
        }
        ((t.sibling.return = t.return), (t = t.sibling));
      }
    }
    return !0;
  }
  function pr(e, t) {
    for (
      t &= ~ys,
        t &= ~Fo,
        e.suspendedLanes |= t,
        e.pingedLanes &= ~t,
        e = e.expirationTimes;
      0 < t;
    ) {
      var n = 31 - Se(t),
        r = 1 << n;
      ((e[n] = -1), (t &= ~r));
    }
  }
  function Xu(e) {
    if ((He & 6) !== 0) throw Error(d(327));
    ul();
    var t = Ee(e, 0);
    if ((t & 1) === 0) return (Jt(e, ot()), null);
    var n = Uo(e, t);
    if (e.tag !== 0 && n === 2) {
      var r = Te(e);
      r !== 0 && ((t = r), (n = Ss(e, r)));
    }
    if (n === 1) throw ((n = $l), Ir(e, 0), pr(e, t), Jt(e, ot()), n);
    if (n === 6) throw Error(d(345));
    return (
      (e.finishedWork = e.current.alternate),
      (e.finishedLanes = t),
      Lr(e, qt, Gn),
      Jt(e, ot()),
      null
    );
  }
  function Ms(e, t) {
    var n = He;
    He |= 1;
    try {
      return e(t);
    } finally {
      ((He = n), He === 0 && ((al = ot() + 500), go && ir()));
    }
  }
  function _r(e) {
    dr !== null && dr.tag === 0 && (He & 6) === 0 && ul();
    var t = He;
    He |= 1;
    var n = xn.transition,
      r = J;
    try {
      if (((xn.transition = null), (J = 1), e)) return e();
    } finally {
      ((J = r), (xn.transition = n), (He = t), (He & 6) === 0 && ir());
    }
  }
  function Cs() {
    ((sn = sl.current), lt(sl));
  }
  function Ir(e, t) {
    ((e.finishedWork = null), (e.finishedLanes = 0));
    var n = e.timeoutHandle;
    if ((n !== -1 && ((e.timeoutHandle = -1), Sd(n)), yt !== null))
      for (n = yt.return; n !== null;) {
        var r = n;
        switch ((Ii(r), r.tag)) {
          case 1:
            ((r = r.type.childContextTypes), r != null && mo());
            break;
          case 3:
            (ll(), lt(Kt), lt(At), Yi());
            break;
          case 5:
            Bi(r);
            break;
          case 4:
            ll();
            break;
          case 13:
            lt(dt);
            break;
          case 19:
            lt(dt);
            break;
          case 10:
            $i(r.type._context);
            break;
          case 22:
          case 23:
            Cs();
        }
        n = n.return;
      }
    if (
      ((bt = e),
      (yt = e = mr(e.current, null)),
      (_t = sn = t),
      (St = 0),
      ($l = null),
      (ys = Fo = Rr = 0),
      (qt = Wl = null),
      br !== null)
    ) {
      for (t = 0; t < br.length; t++)
        if (((n = br[t]), (r = n.interleaved), r !== null)) {
          n.interleaved = null;
          var l = r.next,
            o = n.pending;
          if (o !== null) {
            var i = o.next;
            ((o.next = l), (r.next = i));
          }
          n.pending = r;
        }
      br = null;
    }
    return e;
  }
  function Yu(e, t) {
    do {
      var n = yt;
      try {
        if ((Oi(), (jo.current = Po), Eo)) {
          for (var r = ft.memoizedState; r !== null;) {
            var l = r.queue;
            (l !== null && (l.pending = null), (r = r.next));
          }
          Eo = !1;
        }
        if (
          ((zr = 0),
          (Tt = kt = ft = null),
          (Il = !1),
          (Ll = 0),
          (vs.current = null),
          n === null || n.return === null)
        ) {
          ((St = 1), ($l = t), (yt = null));
          break;
        }
        e: {
          var o = e,
            i = n.return,
            f = n,
            p = t;
          if (
            ((t = _t),
            (f.flags |= 32768),
            p !== null && typeof p == "object" && typeof p.then == "function")
          ) {
            var S = p,
              T = f,
              P = T.tag;
            if ((T.mode & 1) === 0 && (P === 0 || P === 11 || P === 15)) {
              var E = T.alternate;
              E
                ? ((T.updateQueue = E.updateQueue),
                  (T.memoizedState = E.memoizedState),
                  (T.lanes = E.lanes))
                : ((T.updateQueue = null), (T.memoizedState = null));
            }
            var V = yu(i);
            if (V !== null) {
              ((V.flags &= -257),
                xu(V, i, f, o, t),
                V.mode & 1 && vu(o, S, t),
                (t = V),
                (p = S));
              var Z = t.updateQueue;
              if (Z === null) {
                var ee = new Set();
                (ee.add(p), (t.updateQueue = ee));
              } else Z.add(p);
              break e;
            } else {
              if ((t & 1) === 0) {
                (vu(o, S, t), js());
                break e;
              }
              p = Error(d(426));
            }
          } else if (it && f.mode & 1) {
            var vt = yu(i);
            if (vt !== null) {
              ((vt.flags & 65536) === 0 && (vt.flags |= 256),
                xu(vt, i, f, o, t),
                Fi(ol(p, f)));
              break e;
            }
          }
          ((o = p = ol(p, f)),
            St !== 4 && (St = 2),
            Wl === null ? (Wl = [o]) : Wl.push(o),
            (o = i));
          do {
            switch (o.tag) {
              case 3:
                ((o.flags |= 65536), (t &= -t), (o.lanes |= t));
                var x = hu(o, p, t);
                Ha(o, x);
                break e;
              case 1:
                f = p;
                var m = o.type,
                  w = o.stateNode;
                if (
                  (o.flags & 128) === 0 &&
                  (typeof m.getDerivedStateFromError == "function" ||
                    (w !== null &&
                      typeof w.componentDidCatch == "function" &&
                      (cr === null || !cr.has(w))))
                ) {
                  ((o.flags |= 65536), (t &= -t), (o.lanes |= t));
                  var D = gu(o, f, t);
                  Ha(o, D);
                  break e;
                }
            }
            o = o.return;
          } while (o !== null);
        }
        Gu(n);
      } catch (ne) {
        ((t = ne), yt === n && n !== null && (yt = n = n.return));
        continue;
      }
      break;
    } while (!0);
  }
  function Qu() {
    var e = Do.current;
    return ((Do.current = Po), e === null ? Po : e);
  }
  function js() {
    ((St === 0 || St === 3 || St === 2) && (St = 4),
      bt === null ||
        ((Rr & 268435455) === 0 && (Fo & 268435455) === 0) ||
        pr(bt, _t));
  }
  function Uo(e, t) {
    var n = He;
    He |= 2;
    var r = Qu();
    (bt !== e || _t !== t) && ((Gn = null), Ir(e, t));
    do
      try {
        Yd();
        break;
      } catch (l) {
        Yu(e, l);
      }
    while (!0);
    if ((Oi(), (He = n), (Do.current = r), yt !== null)) throw Error(d(261));
    return ((bt = null), (_t = 0), St);
  }
  function Yd() {
    for (; yt !== null;) Ku(yt);
  }
  function Qd() {
    for (; yt !== null && !Kl();) Ku(yt);
  }
  function Ku(e) {
    var t = Ju(e.alternate, e, sn);
    ((e.memoizedProps = e.pendingProps),
      t === null ? Gu(e) : (yt = t),
      (vs.current = null));
  }
  function Gu(e) {
    var t = e;
    do {
      var n = t.alternate;
      if (((e = t.return), (t.flags & 32768) === 0)) {
        if (((n = $d(n, t, sn)), n !== null)) {
          yt = n;
          return;
        }
      } else {
        if (((n = Wd(n, t)), n !== null)) {
          ((n.flags &= 32767), (yt = n));
          return;
        }
        if (e !== null)
          ((e.flags |= 32768), (e.subtreeFlags = 0), (e.deletions = null));
        else {
          ((St = 6), (yt = null));
          return;
        }
      }
      if (((t = t.sibling), t !== null)) {
        yt = t;
        return;
      }
      yt = t = e;
    } while (t !== null);
    St === 0 && (St = 5);
  }
  function Lr(e, t, n) {
    var r = J,
      l = xn.transition;
    try {
      ((xn.transition = null), (J = 1), Kd(e, t, n, r));
    } finally {
      ((xn.transition = l), (J = r));
    }
    return null;
  }
  function Kd(e, t, n, r) {
    do ul();
    while (dr !== null);
    if ((He & 6) !== 0) throw Error(d(327));
    n = e.finishedWork;
    var l = e.finishedLanes;
    if (n === null) return null;
    if (((e.finishedWork = null), (e.finishedLanes = 0), n === e.current))
      throw Error(d(177));
    ((e.callbackNode = null), (e.callbackPriority = 0));
    var o = n.lanes | n.childLanes;
    if (
      (jt(e, o),
      e === bt && ((yt = bt = null), (_t = 0)),
      ((n.subtreeFlags & 2064) === 0 && (n.flags & 2064) === 0) ||
        Oo ||
        ((Oo = !0),
        ec(N, function () {
          return (ul(), null);
        })),
      (o = (n.flags & 15990) !== 0),
      (n.subtreeFlags & 15990) !== 0 || o)
    ) {
      ((o = xn.transition), (xn.transition = null));
      var i = J;
      J = 1;
      var f = He;
      ((He |= 4),
        (vs.current = null),
        Ud(e, n),
        $u(n, e),
        hd(ji),
        (Et = !!Ci),
        (ji = Ci = null),
        (e.current = n),
        Vd(n),
        Gl(),
        (He = f),
        (J = i),
        (xn.transition = o));
    } else e.current = n;
    if (
      (Oo && ((Oo = !1), (dr = e), ($o = l)),
      (o = e.pendingLanes),
      o === 0 && (cr = null),
      je(n.stateNode),
      Jt(e, ot()),
      t !== null)
    )
      for (r = e.onRecoverableError, n = 0; n < t.length; n++)
        ((l = t[n]), r(l.value, { componentStack: l.stack, digest: l.digest }));
    if (Ao) throw ((Ao = !1), (e = ws), (ws = null), e);
    return (
      ($o & 1) !== 0 && e.tag !== 0 && ul(),
      (o = e.pendingLanes),
      (o & 1) !== 0 ? (e === ks ? Hl++ : ((Hl = 0), (ks = e))) : (Hl = 0),
      ir(),
      null
    );
  }
  function ul() {
    if (dr !== null) {
      var e = tt($o),
        t = xn.transition,
        n = J;
      try {
        if (((xn.transition = null), (J = 16 > e ? 16 : e), dr === null))
          var r = !1;
        else {
          if (((e = dr), (dr = null), ($o = 0), (He & 6) !== 0))
            throw Error(d(331));
          var l = He;
          for (He |= 4, K = e.current; K !== null;) {
            var o = K,
              i = o.child;
            if ((K.flags & 16) !== 0) {
              var f = o.deletions;
              if (f !== null) {
                for (var p = 0; p < f.length; p++) {
                  var S = f[p];
                  for (K = S; K !== null;) {
                    var T = K;
                    switch (T.tag) {
                      case 0:
                      case 11:
                      case 15:
                        Ol(8, T, o);
                    }
                    var P = T.child;
                    if (P !== null) ((P.return = T), (K = P));
                    else
                      for (; K !== null;) {
                        T = K;
                        var E = T.sibling,
                          V = T.return;
                        if ((Lu(T), T === S)) {
                          K = null;
                          break;
                        }
                        if (E !== null) {
                          ((E.return = V), (K = E));
                          break;
                        }
                        K = V;
                      }
                  }
                }
                var Z = o.alternate;
                if (Z !== null) {
                  var ee = Z.child;
                  if (ee !== null) {
                    Z.child = null;
                    do {
                      var vt = ee.sibling;
                      ((ee.sibling = null), (ee = vt));
                    } while (ee !== null);
                  }
                }
                K = o;
              }
            }
            if ((o.subtreeFlags & 2064) !== 0 && i !== null)
              ((i.return = o), (K = i));
            else
              e: for (; K !== null;) {
                if (((o = K), (o.flags & 2048) !== 0))
                  switch (o.tag) {
                    case 0:
                    case 11:
                    case 15:
                      Ol(9, o, o.return);
                  }
                var x = o.sibling;
                if (x !== null) {
                  ((x.return = o.return), (K = x));
                  break e;
                }
                K = o.return;
              }
          }
          var m = e.current;
          for (K = m; K !== null;) {
            i = K;
            var w = i.child;
            if ((i.subtreeFlags & 2064) !== 0 && w !== null)
              ((w.return = i), (K = w));
            else
              e: for (i = m; K !== null;) {
                if (((f = K), (f.flags & 2048) !== 0))
                  try {
                    switch (f.tag) {
                      case 0:
                      case 11:
                      case 15:
                        Lo(9, f);
                    }
                  } catch (ne) {
                    mt(f, f.return, ne);
                  }
                if (f === i) {
                  K = null;
                  break e;
                }
                var D = f.sibling;
                if (D !== null) {
                  ((D.return = f.return), (K = D));
                  break e;
                }
                K = f.return;
              }
          }
          if (
            ((He = l), ir(), W && typeof W.onPostCommitFiberRoot == "function")
          )
            try {
              W.onPostCommitFiberRoot(ue, e);
            } catch {}
          r = !0;
        }
        return r;
      } finally {
        ((J = n), (xn.transition = t));
      }
    }
    return !1;
  }
  function Zu(e, t, n) {
    ((t = ol(n, t)),
      (t = hu(e, t, 1)),
      (e = ar(e, t, 1)),
      (t = Bt()),
      e !== null && (Ke(e, 1, t), Jt(e, t)));
  }
  function mt(e, t, n) {
    if (e.tag === 3) Zu(e, e, n);
    else
      for (; t !== null;) {
        if (t.tag === 3) {
          Zu(t, e, n);
          break;
        } else if (t.tag === 1) {
          var r = t.stateNode;
          if (
            typeof t.type.getDerivedStateFromError == "function" ||
            (typeof r.componentDidCatch == "function" &&
              (cr === null || !cr.has(r)))
          ) {
            ((e = ol(n, e)),
              (e = gu(t, e, 1)),
              (t = ar(t, e, 1)),
              (e = Bt()),
              t !== null && (Ke(t, 1, e), Jt(t, e)));
            break;
          }
        }
        t = t.return;
      }
  }
  function Gd(e, t, n) {
    var r = e.pingCache;
    (r !== null && r.delete(t),
      (t = Bt()),
      (e.pingedLanes |= e.suspendedLanes & n),
      bt === e &&
        (_t & n) === n &&
        (St === 4 || (St === 3 && (_t & 130023424) === _t && 500 > ot() - xs)
          ? Ir(e, 0)
          : (ys |= n)),
      Jt(e, t));
  }
  function qu(e, t) {
    t === 0 &&
      ((e.mode & 1) === 0
        ? (t = 1)
        : ((t = pt), (pt <<= 1), (pt & 130023424) === 0 && (pt = 4194304)));
    var n = Bt();
    ((e = Yn(e, t)), e !== null && (Ke(e, t, n), Jt(e, n)));
  }
  function Zd(e) {
    var t = e.memoizedState,
      n = 0;
    (t !== null && (n = t.retryLane), qu(e, n));
  }
  function qd(e, t) {
    var n = 0;
    switch (e.tag) {
      case 13:
        var r = e.stateNode,
          l = e.memoizedState;
        l !== null && (n = l.retryLane);
        break;
      case 19:
        r = e.stateNode;
        break;
      default:
        throw Error(d(314));
    }
    (r !== null && r.delete(t), qu(e, n));
  }
  var Ju;
  Ju = function (e, t, n) {
    if (e !== null)
      if (e.memoizedProps !== t.pendingProps || Kt.current) Zt = !0;
      else {
        if ((e.lanes & n) === 0 && (t.flags & 128) === 0)
          return ((Zt = !1), Od(e, t, n));
        Zt = (e.flags & 131072) !== 0;
      }
    else ((Zt = !1), it && (t.flags & 1048576) !== 0 && Ra(t, yo, t.index));
    switch (((t.lanes = 0), t.tag)) {
      case 2:
        var r = t.type;
        (_o(e, t), (e = t.pendingProps));
        var l = Zr(t, At.current);
        (rl(t, n), (l = Gi(null, t, r, e, l, n)));
        var o = Zi();
        return (
          (t.flags |= 1),
          typeof l == "object" &&
          l !== null &&
          typeof l.render == "function" &&
          l.$$typeof === void 0
            ? ((t.tag = 1),
              (t.memoizedState = null),
              (t.updateQueue = null),
              Gt(r) ? ((o = !0), ho(t)) : (o = !1),
              (t.memoizedState =
                l.state !== null && l.state !== void 0 ? l.state : null),
              Ui(t),
              (l.updater = zo),
              (t.stateNode = l),
              (l._reactInternals = t),
              rs(t, r, e, n),
              (t = ss(null, t, r, !0, o, n)))
            : ((t.tag = 0), it && o && _i(t), Vt(null, t, l, n), (t = t.child)),
          t
        );
      case 16:
        r = t.elementType;
        e: {
          switch (
            (_o(e, t),
            (e = t.pendingProps),
            (l = r._init),
            (r = l(r._payload)),
            (t.type = r),
            (l = t.tag = ef(r)),
            (e = En(r, e)),
            l)
          ) {
            case 0:
              t = is(null, t, r, e, n);
              break e;
            case 1:
              t = Cu(null, t, r, e, n);
              break e;
            case 11:
              t = wu(null, t, r, e, n);
              break e;
            case 14:
              t = ku(null, t, r, En(r.type, e), n);
              break e;
          }
          throw Error(d(306, r, ""));
        }
        return t;
      case 0:
        return (
          (r = t.type),
          (l = t.pendingProps),
          (l = t.elementType === r ? l : En(r, l)),
          is(e, t, r, l, n)
        );
      case 1:
        return (
          (r = t.type),
          (l = t.pendingProps),
          (l = t.elementType === r ? l : En(r, l)),
          Cu(e, t, r, l, n)
        );
      case 3:
        e: {
          if ((ju(t), e === null)) throw Error(d(387));
          ((r = t.pendingProps),
            (o = t.memoizedState),
            (l = o.element),
            Wa(e, t),
            Mo(t, r, null, n));
          var i = t.memoizedState;
          if (((r = i.element), o.isDehydrated))
            if (
              ((o = {
                element: r,
                isDehydrated: !1,
                cache: i.cache,
                pendingSuspenseBoundaries: i.pendingSuspenseBoundaries,
                transitions: i.transitions,
              }),
              (t.updateQueue.baseState = o),
              (t.memoizedState = o),
              t.flags & 256)
            ) {
              ((l = ol(Error(d(423)), t)), (t = Eu(e, t, r, n, l)));
              break e;
            } else if (r !== l) {
              ((l = ol(Error(d(424)), t)), (t = Eu(e, t, r, n, l)));
              break e;
            } else
              for (
                on = rr(t.stateNode.containerInfo.firstChild),
                  ln = t,
                  it = !0,
                  jn = null,
                  n = Oa(t, null, r, n),
                  t.child = n;
                n;
              )
                ((n.flags = (n.flags & -3) | 4096), (n = n.sibling));
          else {
            if ((el(), r === l)) {
              t = Kn(e, t, n);
              break e;
            }
            Vt(e, t, r, n);
          }
          t = t.child;
        }
        return t;
      case 5:
        return (
          Va(t),
          e === null && Di(t),
          (r = t.type),
          (l = t.pendingProps),
          (o = e !== null ? e.memoizedProps : null),
          (i = l.children),
          Ei(r, l) ? (i = null) : o !== null && Ei(r, o) && (t.flags |= 32),
          Mu(e, t),
          Vt(e, t, i, n),
          t.child
        );
      case 6:
        return (e === null && Di(t), null);
      case 13:
        return Tu(e, t, n);
      case 4:
        return (
          Vi(t, t.stateNode.containerInfo),
          (r = t.pendingProps),
          e === null ? (t.child = tl(t, null, r, n)) : Vt(e, t, r, n),
          t.child
        );
      case 11:
        return (
          (r = t.type),
          (l = t.pendingProps),
          (l = t.elementType === r ? l : En(r, l)),
          wu(e, t, r, l, n)
        );
      case 7:
        return (Vt(e, t, t.pendingProps, n), t.child);
      case 8:
        return (Vt(e, t, t.pendingProps.children, n), t.child);
      case 12:
        return (Vt(e, t, t.pendingProps.children, n), t.child);
      case 10:
        e: {
          if (
            ((r = t.type._context),
            (l = t.pendingProps),
            (o = t.memoizedProps),
            (i = l.value),
            qe(ko, r._currentValue),
            (r._currentValue = i),
            o !== null)
          )
            if (Cn(o.value, i)) {
              if (o.children === l.children && !Kt.current) {
                t = Kn(e, t, n);
                break e;
              }
            } else
              for (o = t.child, o !== null && (o.return = t); o !== null;) {
                var f = o.dependencies;
                if (f !== null) {
                  i = o.child;
                  for (var p = f.firstContext; p !== null;) {
                    if (p.context === r) {
                      if (o.tag === 1) {
                        ((p = Qn(-1, n & -n)), (p.tag = 2));
                        var S = o.updateQueue;
                        if (S !== null) {
                          S = S.shared;
                          var T = S.pending;
                          (T === null
                            ? (p.next = p)
                            : ((p.next = T.next), (T.next = p)),
                            (S.pending = p));
                        }
                      }
                      ((o.lanes |= n),
                        (p = o.alternate),
                        p !== null && (p.lanes |= n),
                        Wi(o.return, n, t),
                        (f.lanes |= n));
                      break;
                    }
                    p = p.next;
                  }
                } else if (o.tag === 10) i = o.type === t.type ? null : o.child;
                else if (o.tag === 18) {
                  if (((i = o.return), i === null)) throw Error(d(341));
                  ((i.lanes |= n),
                    (f = i.alternate),
                    f !== null && (f.lanes |= n),
                    Wi(i, n, t),
                    (i = o.sibling));
                } else i = o.child;
                if (i !== null) i.return = o;
                else
                  for (i = o; i !== null;) {
                    if (i === t) {
                      i = null;
                      break;
                    }
                    if (((o = i.sibling), o !== null)) {
                      ((o.return = i.return), (i = o));
                      break;
                    }
                    i = i.return;
                  }
                o = i;
              }
          (Vt(e, t, l.children, n), (t = t.child));
        }
        return t;
      case 9:
        return (
          (l = t.type),
          (r = t.pendingProps.children),
          rl(t, n),
          (l = vn(l)),
          (r = r(l)),
          (t.flags |= 1),
          Vt(e, t, r, n),
          t.child
        );
      case 14:
        return (
          (r = t.type),
          (l = En(r, t.pendingProps)),
          (l = En(r.type, l)),
          ku(e, t, r, l, n)
        );
      case 15:
        return Su(e, t, t.type, t.pendingProps, n);
      case 17:
        return (
          (r = t.type),
          (l = t.pendingProps),
          (l = t.elementType === r ? l : En(r, l)),
          _o(e, t),
          (t.tag = 1),
          Gt(r) ? ((e = !0), ho(t)) : (e = !1),
          rl(t, n),
          pu(t, r, l),
          rs(t, r, l, n),
          ss(null, t, r, !0, e, n)
        );
      case 19:
        return Pu(e, t, n);
      case 22:
        return Nu(e, t, n);
    }
    throw Error(d(156, t.tag));
  };
  function ec(e, t) {
    return ml(e, t);
  }
  function Jd(e, t, n, r) {
    ((this.tag = e),
      (this.key = n),
      (this.sibling =
        this.child =
        this.return =
        this.stateNode =
        this.type =
        this.elementType =
          null),
      (this.index = 0),
      (this.ref = null),
      (this.pendingProps = t),
      (this.dependencies =
        this.memoizedState =
        this.updateQueue =
        this.memoizedProps =
          null),
      (this.mode = r),
      (this.subtreeFlags = this.flags = 0),
      (this.deletions = null),
      (this.childLanes = this.lanes = 0),
      (this.alternate = null));
  }
  function wn(e, t, n, r) {
    return new Jd(e, t, n, r);
  }
  function Es(e) {
    return ((e = e.prototype), !(!e || !e.isReactComponent));
  }
  function ef(e) {
    if (typeof e == "function") return Es(e) ? 1 : 0;
    if (e != null) {
      if (((e = e.$$typeof), e === _e)) return 11;
      if (e === st) return 14;
    }
    return 2;
  }
  function mr(e, t) {
    var n = e.alternate;
    return (
      n === null
        ? ((n = wn(e.tag, t, e.key, e.mode)),
          (n.elementType = e.elementType),
          (n.type = e.type),
          (n.stateNode = e.stateNode),
          (n.alternate = e),
          (e.alternate = n))
        : ((n.pendingProps = t),
          (n.type = e.type),
          (n.flags = 0),
          (n.subtreeFlags = 0),
          (n.deletions = null)),
      (n.flags = e.flags & 14680064),
      (n.childLanes = e.childLanes),
      (n.lanes = e.lanes),
      (n.child = e.child),
      (n.memoizedProps = e.memoizedProps),
      (n.memoizedState = e.memoizedState),
      (n.updateQueue = e.updateQueue),
      (t = e.dependencies),
      (n.dependencies =
        t === null ? null : { lanes: t.lanes, firstContext: t.firstContext }),
      (n.sibling = e.sibling),
      (n.index = e.index),
      (n.ref = e.ref),
      n
    );
  }
  function Vo(e, t, n, r, l, o) {
    var i = 2;
    if (((r = e), typeof e == "function")) Es(e) && (i = 1);
    else if (typeof e == "string") i = 5;
    else
      e: switch (e) {
        case Re:
          return Dr(n.children, l, o, t);
        case se:
          ((i = 8), (l |= 8));
          break;
        case Ae:
          return (
            (e = wn(12, n, t, l | 2)),
            (e.elementType = Ae),
            (e.lanes = o),
            e
          );
        case xe:
          return (
            (e = wn(13, n, t, l)),
            (e.elementType = xe),
            (e.lanes = o),
            e
          );
        case Ue:
          return (
            (e = wn(19, n, t, l)),
            (e.elementType = Ue),
            (e.lanes = o),
            e
          );
        case ie:
          return Bo(n, l, o, t);
        default:
          if (typeof e == "object" && e !== null)
            switch (e.$$typeof) {
              case me:
                i = 10;
                break e;
              case ye:
                i = 9;
                break e;
              case _e:
                i = 11;
                break e;
              case st:
                i = 14;
                break e;
              case _:
                ((i = 16), (r = null));
                break e;
            }
          throw Error(d(130, e == null ? e : typeof e, ""));
      }
    return (
      (t = wn(i, n, t, l)),
      (t.elementType = e),
      (t.type = r),
      (t.lanes = o),
      t
    );
  }
  function Dr(e, t, n, r) {
    return ((e = wn(7, e, r, t)), (e.lanes = n), e);
  }
  function Bo(e, t, n, r) {
    return (
      (e = wn(22, e, r, t)),
      (e.elementType = ie),
      (e.lanes = n),
      (e.stateNode = { isHidden: !1 }),
      e
    );
  }
  function Ts(e, t, n) {
    return ((e = wn(6, e, null, t)), (e.lanes = n), e);
  }
  function bs(e, t, n) {
    return (
      (t = wn(4, e.children !== null ? e.children : [], e.key, t)),
      (t.lanes = n),
      (t.stateNode = {
        containerInfo: e.containerInfo,
        pendingChildren: null,
        implementation: e.implementation,
      }),
      t
    );
  }
  function tf(e, t, n, r, l) {
    ((this.tag = t),
      (this.containerInfo = e),
      (this.finishedWork =
        this.pingCache =
        this.current =
        this.pendingChildren =
          null),
      (this.timeoutHandle = -1),
      (this.callbackNode = this.pendingContext = this.context = null),
      (this.callbackPriority = 0),
      (this.eventTimes = Ze(0)),
      (this.expirationTimes = Ze(-1)),
      (this.entangledLanes =
        this.finishedLanes =
        this.mutableReadLanes =
        this.expiredLanes =
        this.pingedLanes =
        this.suspendedLanes =
        this.pendingLanes =
          0),
      (this.entanglements = Ze(0)),
      (this.identifierPrefix = r),
      (this.onRecoverableError = l),
      (this.mutableSourceEagerHydrationData = null));
  }
  function Ps(e, t, n, r, l, o, i, f, p) {
    return (
      (e = new tf(e, t, n, f, p)),
      t === 1 ? ((t = 1), o === !0 && (t |= 8)) : (t = 0),
      (o = wn(3, null, null, t)),
      (e.current = o),
      (o.stateNode = e),
      (o.memoizedState = {
        element: r,
        isDehydrated: n,
        cache: null,
        transitions: null,
        pendingSuspenseBoundaries: null,
      }),
      Ui(o),
      e
    );
  }
  function nf(e, t, n) {
    var r =
      3 < arguments.length && arguments[3] !== void 0 ? arguments[3] : null;
    return {
      $$typeof: Be,
      key: r == null ? null : "" + r,
      children: e,
      containerInfo: t,
      implementation: n,
    };
  }
  function tc(e) {
    if (!e) return or;
    e = e._reactInternals;
    e: {
      if (Wn(e) !== e || e.tag !== 1) throw Error(d(170));
      var t = e;
      do {
        switch (t.tag) {
          case 3:
            t = t.stateNode.context;
            break e;
          case 1:
            if (Gt(t.type)) {
              t = t.stateNode.__reactInternalMemoizedMergedChildContext;
              break e;
            }
        }
        t = t.return;
      } while (t !== null);
      throw Error(d(171));
    }
    if (e.tag === 1) {
      var n = e.type;
      if (Gt(n)) return ba(e, n, t);
    }
    return t;
  }
  function nc(e, t, n, r, l, o, i, f, p) {
    return (
      (e = Ps(n, r, !0, e, l, o, i, f, p)),
      (e.context = tc(null)),
      (n = e.current),
      (r = Bt()),
      (l = fr(n)),
      (o = Qn(r, l)),
      (o.callback = t ?? null),
      ar(n, o, l),
      (e.current.lanes = l),
      Ke(e, l, r),
      Jt(e, r),
      e
    );
  }
  function Xo(e, t, n, r) {
    var l = t.current,
      o = Bt(),
      i = fr(l);
    return (
      (n = tc(n)),
      t.context === null ? (t.context = n) : (t.pendingContext = n),
      (t = Qn(o, i)),
      (t.payload = { element: e }),
      (r = r === void 0 ? null : r),
      r !== null && (t.callback = r),
      (e = ar(l, t, i)),
      e !== null && (Pn(e, l, i, o), No(e, l, i)),
      i
    );
  }
  function Yo(e) {
    if (((e = e.current), !e.child)) return null;
    switch (e.child.tag) {
      case 5:
        return e.child.stateNode;
      default:
        return e.child.stateNode;
    }
  }
  function rc(e, t) {
    if (((e = e.memoizedState), e !== null && e.dehydrated !== null)) {
      var n = e.retryLane;
      e.retryLane = n !== 0 && n < t ? n : t;
    }
  }
  function zs(e, t) {
    (rc(e, t), (e = e.alternate) && rc(e, t));
  }
  function rf() {
    return null;
  }
  var lc =
    typeof reportError == "function"
      ? reportError
      : function (e) {
          console.error(e);
        };
  function Rs(e) {
    this._internalRoot = e;
  }
  ((Qo.prototype.render = Rs.prototype.render =
    function (e) {
      var t = this._internalRoot;
      if (t === null) throw Error(d(409));
      Xo(e, t, null, null);
    }),
    (Qo.prototype.unmount = Rs.prototype.unmount =
      function () {
        var e = this._internalRoot;
        if (e !== null) {
          this._internalRoot = null;
          var t = e.containerInfo;
          (_r(function () {
            Xo(null, e, null, null);
          }),
            (t[Un] = null));
        }
      }));
  function Qo(e) {
    this._internalRoot = e;
  }
  Qo.prototype.unstable_scheduleHydration = function (e) {
    if (e) {
      var t = ut();
      e = { blockedOn: null, target: e, priority: t };
      for (var n = 0; n < Yt.length && t !== 0 && t < Yt[n].priority; n++);
      (Yt.splice(n, 0, e), n === 0 && Mn(e));
    }
  };
  function _s(e) {
    return !(!e || (e.nodeType !== 1 && e.nodeType !== 9 && e.nodeType !== 11));
  }
  function Ko(e) {
    return !(
      !e ||
      (e.nodeType !== 1 &&
        e.nodeType !== 9 &&
        e.nodeType !== 11 &&
        (e.nodeType !== 8 || e.nodeValue !== " react-mount-point-unstable "))
    );
  }
  function oc() {}
  function lf(e, t, n, r, l) {
    if (l) {
      if (typeof r == "function") {
        var o = r;
        r = function () {
          var S = Yo(i);
          o.call(S);
        };
      }
      var i = nc(t, r, e, 0, null, !1, !1, "", oc);
      return (
        (e._reactRootContainer = i),
        (e[Un] = i.current),
        jl(e.nodeType === 8 ? e.parentNode : e),
        _r(),
        i
      );
    }
    for (; (l = e.lastChild);) e.removeChild(l);
    if (typeof r == "function") {
      var f = r;
      r = function () {
        var S = Yo(p);
        f.call(S);
      };
    }
    var p = Ps(e, 0, !1, null, null, !1, !1, "", oc);
    return (
      (e._reactRootContainer = p),
      (e[Un] = p.current),
      jl(e.nodeType === 8 ? e.parentNode : e),
      _r(function () {
        Xo(t, p, n, r);
      }),
      p
    );
  }
  function Go(e, t, n, r, l) {
    var o = n._reactRootContainer;
    if (o) {
      var i = o;
      if (typeof l == "function") {
        var f = l;
        l = function () {
          var p = Yo(i);
          f.call(p);
        };
      }
      Xo(t, i, e, l);
    } else i = lf(n, t, e, l, r);
    return Yo(i);
  }
  ((Xe = function (e) {
    switch (e.tag) {
      case 3:
        var t = e.stateNode;
        if (t.current.memoizedState.isDehydrated) {
          var n = Y(t.pendingLanes);
          n !== 0 &&
            (le(t, n | 1),
            Jt(t, ot()),
            (He & 6) === 0 && ((al = ot() + 500), ir()));
        }
        break;
      case 13:
        (_r(function () {
          var r = Yn(e, 1);
          if (r !== null) {
            var l = Bt();
            Pn(r, e, 1, l);
          }
        }),
          zs(e, 1));
    }
  }),
    (Xt = function (e) {
      if (e.tag === 13) {
        var t = Yn(e, 134217728);
        if (t !== null) {
          var n = Bt();
          Pn(t, e, 134217728, n);
        }
        zs(e, 134217728);
      }
    }),
    (We = function (e) {
      if (e.tag === 13) {
        var t = fr(e),
          n = Yn(e, t);
        if (n !== null) {
          var r = Bt();
          Pn(n, e, t, r);
        }
        zs(e, t);
      }
    }),
    (ut = function () {
      return J;
    }),
    (Le = function (e, t) {
      var n = J;
      try {
        return ((J = e), t());
      } finally {
        J = n;
      }
    }),
    (X = function (e, t, n) {
      switch (t) {
        case "input":
          if ((ze(e, n), (t = n.name), n.type === "radio" && t != null)) {
            for (n = e; n.parentNode;) n = n.parentNode;
            for (
              n = n.querySelectorAll(
                "input[name=" + JSON.stringify("" + t) + '][type="radio"]',
              ),
                t = 0;
              t < n.length;
              t++
            ) {
              var r = n[t];
              if (r !== e && r.form === e.form) {
                var l = po(r);
                if (!l) throw Error(d(90));
                (Je(r), ze(r, l));
              }
            }
          }
          break;
        case "textarea":
          Rn(e, n);
          break;
        case "select":
          ((t = n.value), t != null && Lt(e, !!n.multiple, t, !1));
      }
    }),
    (Ar = Ms),
    (Bl = _r));
  var of = { usingClientEntryPoint: !1, Events: [bl, Kr, po, wr, qn, Ms] },
    Ul = {
      findFiberByHostInstance: Cr,
      bundleType: 0,
      version: "18.3.1",
      rendererPackageName: "react-dom",
    },
    sf = {
      bundleType: Ul.bundleType,
      version: Ul.version,
      rendererPackageName: Ul.rendererPackageName,
      rendererConfig: Ul.rendererConfig,
      overrideHookState: null,
      overrideHookStateDeletePath: null,
      overrideHookStateRenamePath: null,
      overrideProps: null,
      overridePropsDeletePath: null,
      overridePropsRenamePath: null,
      setErrorHandler: null,
      setSuspenseHandler: null,
      scheduleUpdate: null,
      currentDispatcherRef: te.ReactCurrentDispatcher,
      findHostInstanceByFiber: function (e) {
        return ((e = $r(e)), e === null ? null : e.stateNode);
      },
      findFiberByHostInstance: Ul.findFiberByHostInstance || rf,
      findHostInstancesForRefresh: null,
      scheduleRefresh: null,
      scheduleRoot: null,
      setRefreshHandler: null,
      getCurrentFiber: null,
      reconcilerVersion: "18.3.1-next-f1338f8080-20240426",
    };
  if (typeof __REACT_DEVTOOLS_GLOBAL_HOOK__ < "u") {
    var Zo = __REACT_DEVTOOLS_GLOBAL_HOOK__;
    if (!Zo.isDisabled && Zo.supportsFiber)
      try {
        ((ue = Zo.inject(sf)), (W = Zo));
      } catch {}
  }
  return (
    (en.__SECRET_INTERNALS_DO_NOT_USE_OR_YOU_WILL_BE_FIRED = of),
    (en.createPortal = function (e, t) {
      var n =
        2 < arguments.length && arguments[2] !== void 0 ? arguments[2] : null;
      if (!_s(t)) throw Error(d(200));
      return nf(e, t, null, n);
    }),
    (en.createRoot = function (e, t) {
      if (!_s(e)) throw Error(d(299));
      var n = !1,
        r = "",
        l = lc;
      return (
        t != null &&
          (t.unstable_strictMode === !0 && (n = !0),
          t.identifierPrefix !== void 0 && (r = t.identifierPrefix),
          t.onRecoverableError !== void 0 && (l = t.onRecoverableError)),
        (t = Ps(e, 1, !1, null, null, n, !1, r, l)),
        (e[Un] = t.current),
        jl(e.nodeType === 8 ? e.parentNode : e),
        new Rs(t)
      );
    }),
    (en.findDOMNode = function (e) {
      if (e == null) return null;
      if (e.nodeType === 1) return e;
      var t = e._reactInternals;
      if (t === void 0)
        throw typeof e.render == "function"
          ? Error(d(188))
          : ((e = Object.keys(e).join(",")), Error(d(268, e)));
      return ((e = $r(t)), (e = e === null ? null : e.stateNode), e);
    }),
    (en.flushSync = function (e) {
      return _r(e);
    }),
    (en.hydrate = function (e, t, n) {
      if (!Ko(t)) throw Error(d(200));
      return Go(null, e, t, !0, n);
    }),
    (en.hydrateRoot = function (e, t, n) {
      if (!_s(e)) throw Error(d(405));
      var r = (n != null && n.hydratedSources) || null,
        l = !1,
        o = "",
        i = lc;
      if (
        (n != null &&
          (n.unstable_strictMode === !0 && (l = !0),
          n.identifierPrefix !== void 0 && (o = n.identifierPrefix),
          n.onRecoverableError !== void 0 && (i = n.onRecoverableError)),
        (t = nc(t, null, e, 1, n ?? null, l, !1, o, i)),
        (e[Un] = t.current),
        jl(e),
        r)
      )
        for (e = 0; e < r.length; e++)
          ((n = r[e]),
            (l = n._getVersion),
            (l = l(n._source)),
            t.mutableSourceEagerHydrationData == null
              ? (t.mutableSourceEagerHydrationData = [n, l])
              : t.mutableSourceEagerHydrationData.push(n, l));
      return new Qo(t);
    }),
    (en.render = function (e, t, n) {
      if (!Ko(t)) throw Error(d(200));
      return Go(null, e, t, !1, n);
    }),
    (en.unmountComponentAtNode = function (e) {
      if (!Ko(e)) throw Error(d(40));
      return e._reactRootContainer
        ? (_r(function () {
            Go(null, null, e, !1, function () {
              ((e._reactRootContainer = null), (e[Un] = null));
            });
          }),
          !0)
        : !1;
    }),
    (en.unstable_batchedUpdates = Ms),
    (en.unstable_renderSubtreeIntoContainer = function (e, t, n, r) {
      if (!Ko(n)) throw Error(d(200));
      if (e == null || e._reactInternals === void 0) throw Error(d(38));
      return Go(e, t, n, !1, r);
    }),
    (en.version = "18.3.1-next-f1338f8080-20240426"),
    en
  );
}
var pc;
function hf() {
  if (pc) return Ds.exports;
  pc = 1;
  function u() {
    if (!(
      typeof __REACT_DEVTOOLS_GLOBAL_HOOK__ > "u" ||
      typeof __REACT_DEVTOOLS_GLOBAL_HOOK__.checkDCE != "function"
    ))
      try {
        __REACT_DEVTOOLS_GLOBAL_HOOK__.checkDCE(u);
      } catch (a) {
        console.error(a);
      }
  }
  return (u(), (Ds.exports = mf()), Ds.exports);
}
var mc;
function gf() {
  if (mc) return qo;
  mc = 1;
  var u = hf();
  return ((qo.createRoot = u.createRoot), (qo.hydrateRoot = u.hydrateRoot), qo);
}
var vf = gf();
const yf = Nc(vf);
/**
 * @license lucide-react v0.460.0 - ISC
 *
 * This source code is licensed under the ISC license.
 * See the LICENSE file in the root directory of this source tree.
 */ const xf = (u) => u.replace(/([a-z0-9])([A-Z])/g, "$1-$2").toLowerCase(),
  Mc = (...u) =>
    u
      .filter((a, d, k) => !!a && a.trim() !== "" && k.indexOf(a) === d)
      .join(" ")
      .trim();
/**
 * @license lucide-react v0.460.0 - ISC
 *
 * This source code is licensed under the ISC license.
 * See the LICENSE file in the root directory of this source tree.
 */ var wf = {
  xmlns: "http://www.w3.org/2000/svg",
  width: 24,
  height: 24,
  viewBox: "0 0 24 24",
  fill: "none",
  stroke: "currentColor",
  strokeWidth: 2,
  strokeLinecap: "round",
  strokeLinejoin: "round",
};
/**
 * @license lucide-react v0.460.0 - ISC
 *
 * This source code is licensed under the ISC license.
 * See the LICENSE file in the root directory of this source tree.
 */ const kf = dl.forwardRef(
  (
    {
      color: u = "currentColor",
      size: a = 24,
      strokeWidth: d = 2,
      absoluteStrokeWidth: k,
      className: v = "",
      children: h,
      iconNode: I,
      ...A
    },
    g,
  ) =>
    dl.createElement(
      "svg",
      {
        ref: g,
        ...wf,
        width: a,
        height: a,
        stroke: u,
        strokeWidth: k ? (Number(d) * 24) / Number(a) : d,
        className: Mc("lucide", v),
        ...A,
      },
      [
        ...I.map(([F, b]) => dl.createElement(F, b)),
        ...(Array.isArray(h) ? h : [h]),
      ],
    ),
);
/**
 * @license lucide-react v0.460.0 - ISC
 *
 * This source code is licensed under the ISC license.
 * See the LICENSE file in the root directory of this source tree.
 */ const Ce = (u, a) => {
  const d = dl.forwardRef(({ className: k, ...v }, h) =>
    dl.createElement(kf, {
      ref: h,
      iconNode: a,
      className: Mc(`lucide-${xf(u)}`, k),
      ...v,
    }),
  );
  return ((d.displayName = `${u}`), d);
};
/**
 * @license lucide-react v0.460.0 - ISC
 *
 * This source code is licensed under the ISC license.
 * See the LICENSE file in the root directory of this source tree.
 */ const Sf = Ce("Activity", [
  [
    "path",
    {
      d: "M22 12h-2.48a2 2 0 0 0-1.93 1.46l-2.35 8.36a.25.25 0 0 1-.48 0L9.24 2.18a.25.25 0 0 0-.48 0l-2.35 8.36A2 2 0 0 1 4.49 12H2",
      key: "169zse",
    },
  ],
]);
/**
 * @license lucide-react v0.460.0 - ISC
 *
 * This source code is licensed under the ISC license.
 * See the LICENSE file in the root directory of this source tree.
 */ const Cc = Ce("AppWindow", [
  [
    "rect",
    { x: "2", y: "4", width: "20", height: "16", rx: "2", key: "izxlao" },
  ],
  ["path", { d: "M10 4v4", key: "pp8u80" }],
  ["path", { d: "M2 8h20", key: "d11cs7" }],
  ["path", { d: "M6 4v4", key: "1svtjw" }],
]);
/**
 * @license lucide-react v0.460.0 - ISC
 *
 * This source code is licensed under the ISC license.
 * See the LICENSE file in the root directory of this source tree.
 */ const jc = Ce("Camera", [
  [
    "path",
    {
      d: "M14.5 4h-5L7 7H4a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2h-3l-2.5-3z",
      key: "1tc9qg",
    },
  ],
  ["circle", { cx: "12", cy: "13", r: "3", key: "1vg3eu" }],
]);
/**
 * @license lucide-react v0.460.0 - ISC
 *
 * This source code is licensed under the ISC license.
 * See the LICENSE file in the root directory of this source tree.
 */ const Ec = Ce("Check", [["path", { d: "M20 6 9 17l-5-5", key: "1gmf2c" }]]);
/**
 * @license lucide-react v0.460.0 - ISC
 *
 * This source code is licensed under the ISC license.
 * See the LICENSE file in the root directory of this source tree.
 */ const Nf = Ce("ChevronDown", [
  ["path", { d: "m6 9 6 6 6-6", key: "qrunsl" }],
]);
/**
 * @license lucide-react v0.460.0 - ISC
 *
 * This source code is licensed under the ISC license.
 * See the LICENSE file in the root directory of this source tree.
 */ const Mf = Ce("CircleCheck", [
  ["circle", { cx: "12", cy: "12", r: "10", key: "1mglay" }],
  ["path", { d: "m9 12 2 2 4-4", key: "dzmm74" }],
]);
/**
 * @license lucide-react v0.460.0 - ISC
 *
 * This source code is licensed under the ISC license.
 * See the LICENSE file in the root directory of this source tree.
 */ const Cf = Ce("CircleDot", [
  ["circle", { cx: "12", cy: "12", r: "10", key: "1mglay" }],
  ["circle", { cx: "12", cy: "12", r: "1", key: "41hilf" }],
]);
/**
 * @license lucide-react v0.460.0 - ISC
 *
 * This source code is licensed under the ISC license.
 * See the LICENSE file in the root directory of this source tree.
 */ const Tc = Ce("Crosshair", [
  ["circle", { cx: "12", cy: "12", r: "10", key: "1mglay" }],
  ["line", { x1: "22", x2: "18", y1: "12", y2: "12", key: "l9bcsi" }],
  ["line", { x1: "6", x2: "2", y1: "12", y2: "12", key: "13hhkx" }],
  ["line", { x1: "12", x2: "12", y1: "6", y2: "2", key: "10w3f3" }],
  ["line", { x1: "12", x2: "12", y1: "22", y2: "18", key: "15g9kq" }],
]);
/**
 * @license lucide-react v0.460.0 - ISC
 *
 * This source code is licensed under the ISC license.
 * See the LICENSE file in the root directory of this source tree.
 */ const jf = Ce("Download", [
  ["path", { d: "M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4", key: "ih7n3h" }],
  ["polyline", { points: "7 10 12 15 17 10", key: "2ggqvy" }],
  ["line", { x1: "12", x2: "12", y1: "15", y2: "3", key: "1vk2je" }],
]);
/**
 * @license lucide-react v0.460.0 - ISC
 *
 * This source code is licensed under the ISC license.
 * See the LICENSE file in the root directory of this source tree.
 */ const bc = Ce("Gauge", [
  ["path", { d: "m12 14 4-4", key: "9kzdfg" }],
  ["path", { d: "M3.34 19a10 10 0 1 1 17.32 0", key: "19p75a" }],
]);
/**
 * @license lucide-react v0.460.0 - ISC
 *
 * This source code is licensed under the ISC license.
 * See the LICENSE file in the root directory of this source tree.
 */ const Ef = Ce("LoaderCircle", [
  ["path", { d: "M21 12a9 9 0 1 1-6.219-8.56", key: "13zald" }],
]);
/**
 * @license lucide-react v0.460.0 - ISC
 *
 * This source code is licensed under the ISC license.
 * See the LICENSE file in the root directory of this source tree.
 */ const Tf = Ce("Maximize2", [
  ["polyline", { points: "15 3 21 3 21 9", key: "mznyad" }],
  ["polyline", { points: "9 21 3 21 3 15", key: "1avn1i" }],
  ["line", { x1: "21", x2: "14", y1: "3", y2: "10", key: "ota7mn" }],
  ["line", { x1: "3", x2: "10", y1: "21", y2: "14", key: "1atl0r" }],
]);
/**
 * @license lucide-react v0.460.0 - ISC
 *
 * This source code is licensed under the ISC license.
 * See the LICENSE file in the root directory of this source tree.
 */ const bf = Ce("MicOff", [
  ["line", { x1: "2", x2: "22", y1: "2", y2: "22", key: "a6p6uj" }],
  ["path", { d: "M18.89 13.23A7.12 7.12 0 0 0 19 12v-2", key: "80xlxr" }],
  ["path", { d: "M5 10v2a7 7 0 0 0 12 5", key: "p2k8kg" }],
  ["path", { d: "M15 9.34V5a3 3 0 0 0-5.68-1.33", key: "1gzdoj" }],
  ["path", { d: "M9 9v3a3 3 0 0 0 5.12 2.12", key: "r2i35w" }],
  ["line", { x1: "12", x2: "12", y1: "19", y2: "22", key: "x3vr5v" }],
]);
/**
 * @license lucide-react v0.460.0 - ISC
 *
 * This source code is licensed under the ISC license.
 * See the LICENSE file in the root directory of this source tree.
 */ const Pc = Ce("Mic", [
  [
    "path",
    {
      d: "M12 2a3 3 0 0 0-3 3v7a3 3 0 0 0 6 0V5a3 3 0 0 0-3-3Z",
      key: "131961",
    },
  ],
  ["path", { d: "M19 10v2a7 7 0 0 1-14 0v-2", key: "1vc78b" }],
  ["line", { x1: "12", x2: "12", y1: "19", y2: "22", key: "x3vr5v" }],
]);
/**
 * @license lucide-react v0.460.0 - ISC
 *
 * This source code is licensed under the ISC license.
 * See the LICENSE file in the root directory of this source tree.
 */ const zc = Ce("Monitor", [
  [
    "rect",
    { width: "20", height: "14", x: "2", y: "3", rx: "2", key: "48i651" },
  ],
  ["line", { x1: "8", x2: "16", y1: "21", y2: "21", key: "1svkeh" }],
  ["line", { x1: "12", x2: "12", y1: "17", y2: "21", key: "vw1qmm" }],
]);
/**
 * @license lucide-react v0.460.0 - ISC
 *
 * This source code is licensed under the ISC license.
 * See the LICENSE file in the root directory of this source tree.
 */ const Pf = Ce("MousePointerClick", [
  ["path", { d: "M14 4.1 12 6", key: "ita8i4" }],
  ["path", { d: "m5.1 8-2.9-.8", key: "1go3kf" }],
  ["path", { d: "m6 12-1.9 2", key: "mnht97" }],
  ["path", { d: "M7.2 2.2 8 5.1", key: "1cfko1" }],
  [
    "path",
    {
      d: "M9.037 9.69a.498.498 0 0 1 .653-.653l11 4.5a.5.5 0 0 1-.074.949l-4.349 1.041a1 1 0 0 0-.74.739l-1.04 4.35a.5.5 0 0 1-.95.074z",
      key: "s0h3yz",
    },
  ],
]);
/**
 * @license lucide-react v0.460.0 - ISC
 *
 * This source code is licensed under the ISC license.
 * See the LICENSE file in the root directory of this source tree.
 */ const zf = Ce("MousePointer", [
  ["path", { d: "M12.586 12.586 19 19", key: "ea5xo7" }],
  [
    "path",
    {
      d: "M3.688 3.037a.497.497 0 0 0-.651.651l6.5 15.999a.501.501 0 0 0 .947-.062l1.569-6.083a2 2 0 0 1 1.448-1.479l6.124-1.579a.5.5 0 0 0 .063-.947z",
      key: "277e5u",
    },
  ],
]);
/**
 * @license lucide-react v0.460.0 - ISC
 *
 * This source code is licensed under the ISC license.
 * See the LICENSE file in the root directory of this source tree.
 */ const Rf = Ce("Move", [
  ["path", { d: "M12 2v20", key: "t6zp3m" }],
  ["path", { d: "m15 19-3 3-3-3", key: "11eu04" }],
  ["path", { d: "m19 9 3 3-3 3", key: "1mg7y2" }],
  ["path", { d: "M2 12h20", key: "9i4pu4" }],
  ["path", { d: "m5 9-3 3 3 3", key: "j64kie" }],
  ["path", { d: "m9 5 3-3 3 3", key: "l8vdw6" }],
]);
/**
 * @license lucide-react v0.460.0 - ISC
 *
 * This source code is licensed under the ISC license.
 * See the LICENSE file in the root directory of this source tree.
 */ const _f = Ce("Palette", [
  [
    "circle",
    { cx: "13.5", cy: "6.5", r: ".5", fill: "currentColor", key: "1okk4w" },
  ],
  [
    "circle",
    { cx: "17.5", cy: "10.5", r: ".5", fill: "currentColor", key: "f64h9f" },
  ],
  [
    "circle",
    { cx: "8.5", cy: "7.5", r: ".5", fill: "currentColor", key: "fotxhn" },
  ],
  [
    "circle",
    { cx: "6.5", cy: "12.5", r: ".5", fill: "currentColor", key: "qy21gx" },
  ],
  [
    "path",
    {
      d: "M12 2C6.5 2 2 6.5 2 12s4.5 10 10 10c.926 0 1.648-.746 1.648-1.688 0-.437-.18-.835-.437-1.125-.29-.289-.438-.652-.438-1.125a1.64 1.64 0 0 1 1.668-1.668h1.996c3.051 0 5.555-2.503 5.555-5.554C21.965 6.012 17.461 2 12 2z",
      key: "12rzf8",
    },
  ],
]);
/**
 * @license lucide-react v0.460.0 - ISC
 *
 * This source code is licensed under the ISC license.
 * See the LICENSE file in the root directory of this source tree.
 */ const If = Ce("Pause", [
  [
    "rect",
    { x: "14", y: "4", width: "4", height: "16", rx: "1", key: "zuxfzm" },
  ],
  [
    "rect",
    { x: "6", y: "4", width: "4", height: "16", rx: "1", key: "1okwgv" },
  ],
]);
/**
 * @license lucide-react v0.460.0 - ISC
 *
 * This source code is licensed under the ISC license.
 * See the LICENSE file in the root directory of this source tree.
 */ const Lf = Ce("Play", [
  ["polygon", { points: "6 3 20 12 6 21 6 3", key: "1oa8hb" }],
]);
/**
 * @license lucide-react v0.460.0 - ISC
 *
 * This source code is licensed under the ISC license.
 * See the LICENSE file in the root directory of this source tree.
 */ const Df = Ce("Plus", [
  ["path", { d: "M5 12h14", key: "1ays0h" }],
  ["path", { d: "M12 5v14", key: "s699le" }],
]);
/**
 * @license lucide-react v0.460.0 - ISC
 *
 * This source code is licensed under the ISC license.
 * See the LICENSE file in the root directory of this source tree.
 */ const Ff = Ce("RefreshCw", [
  [
    "path",
    { d: "M3 12a9 9 0 0 1 9-9 9.75 9.75 0 0 1 6.74 2.74L21 8", key: "v9h5vc" },
  ],
  ["path", { d: "M21 3v5h-5", key: "1q7to0" }],
  [
    "path",
    { d: "M21 12a9 9 0 0 1-9 9 9.75 9.75 0 0 1-6.74-2.74L3 16", key: "3uifl3" },
  ],
  ["path", { d: "M8 16H3v5", key: "1cv678" }],
]);
/**
 * @license lucide-react v0.460.0 - ISC
 *
 * This source code is licensed under the ISC license.
 * See the LICENSE file in the root directory of this source tree.
 */ const Af = Ce("RotateCcw", [
  [
    "path",
    { d: "M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8", key: "1357e3" },
  ],
  ["path", { d: "M3 3v5h5", key: "1xhq8a" }],
]);
/**
 * @license lucide-react v0.460.0 - ISC
 *
 * This source code is licensed under the ISC license.
 * See the LICENSE file in the root directory of this source tree.
 */ const Of = Ce("Scan", [
  ["path", { d: "M3 7V5a2 2 0 0 1 2-2h2", key: "aa7l1z" }],
  ["path", { d: "M17 3h2a2 2 0 0 1 2 2v2", key: "4qcy5o" }],
  ["path", { d: "M21 17v2a2 2 0 0 1-2 2h-2", key: "6vwrx8" }],
  ["path", { d: "M7 21H5a2 2 0 0 1-2-2v-2", key: "ioqczr" }],
]);
/**
 * @license lucide-react v0.460.0 - ISC
 *
 * This source code is licensed under the ISC license.
 * See the LICENSE file in the root directory of this source tree.
 */ const hc = Ce("Scissors", [
  ["circle", { cx: "6", cy: "6", r: "3", key: "1lh9wr" }],
  ["path", { d: "M8.12 8.12 12 12", key: "1alkpv" }],
  ["path", { d: "M20 4 8.12 15.88", key: "xgtan2" }],
  ["circle", { cx: "6", cy: "18", r: "3", key: "fqmcym" }],
  ["path", { d: "M14.8 14.8 20 20", key: "ptml3r" }],
]);
/**
 * @license lucide-react v0.460.0 - ISC
 *
 * This source code is licensed under the ISC license.
 * See the LICENSE file in the root directory of this source tree.
 */ const $f = Ce("Settings", [
  [
    "path",
    {
      d: "M12.22 2h-.44a2 2 0 0 0-2 2v.18a2 2 0 0 1-1 1.73l-.43.25a2 2 0 0 1-2 0l-.15-.08a2 2 0 0 0-2.73.73l-.22.38a2 2 0 0 0 .73 2.73l.15.1a2 2 0 0 1 1 1.72v.51a2 2 0 0 1-1 1.74l-.15.09a2 2 0 0 0-.73 2.73l.22.38a2 2 0 0 0 2.73.73l.15-.08a2 2 0 0 1 2 0l.43.25a2 2 0 0 1 1 1.73V20a2 2 0 0 0 2 2h.44a2 2 0 0 0 2-2v-.18a2 2 0 0 1 1-1.73l.43-.25a2 2 0 0 1 2 0l.15.08a2 2 0 0 0 2.73-.73l.22-.39a2 2 0 0 0-.73-2.73l-.15-.08a2 2 0 0 1-1-1.74v-.5a2 2 0 0 1 1-1.74l.15-.09a2 2 0 0 0 .73-2.73l-.22-.38a2 2 0 0 0-2.73-.73l-.15.08a2 2 0 0 1-2 0l-.43-.25a2 2 0 0 1-1-1.73V4a2 2 0 0 0-2-2z",
      key: "1qme2f",
    },
  ],
  ["circle", { cx: "12", cy: "12", r: "3", key: "1v7zrd" }],
]);
/**
 * @license lucide-react v0.460.0 - ISC
 *
 * This source code is licensed under the ISC license.
 * See the LICENSE file in the root directory of this source tree.
 */ const Wf = Ce("ShieldAlert", [
  [
    "path",
    {
      d: "M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.67-.01C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1z",
      key: "oel41y",
    },
  ],
  ["path", { d: "M12 8v4", key: "1got3b" }],
  ["path", { d: "M12 16h.01", key: "1drbdi" }],
]);
/**
 * @license lucide-react v0.460.0 - ISC
 *
 * This source code is licensed under the ISC license.
 * See the LICENSE file in the root directory of this source tree.
 */ const Hf = Ce("Smartphone", [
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
/**
 * @license lucide-react v0.460.0 - ISC
 *
 * This source code is licensed under the ISC license.
 * See the LICENSE file in the root directory of this source tree.
 */ const Bs = Ce("Sparkles", [
  [
    "path",
    {
      d: "M9.937 15.5A2 2 0 0 0 8.5 14.063l-6.135-1.582a.5.5 0 0 1 0-.962L8.5 9.936A2 2 0 0 0 9.937 8.5l1.582-6.135a.5.5 0 0 1 .963 0L14.063 8.5A2 2 0 0 0 15.5 9.937l6.135 1.581a.5.5 0 0 1 0 .964L15.5 14.063a2 2 0 0 0-1.437 1.437l-1.582 6.135a.5.5 0 0 1-.963 0z",
      key: "4pj2yx",
    },
  ],
  ["path", { d: "M20 3v4", key: "1olli1" }],
  ["path", { d: "M22 5h-4", key: "1gvqau" }],
  ["path", { d: "M4 17v2", key: "vumght" }],
  ["path", { d: "M5 18H3", key: "zchphs" }],
]);
/**
 * @license lucide-react v0.460.0 - ISC
 *
 * This source code is licensed under the ISC license.
 * See the LICENSE file in the root directory of this source tree.
 */ const Rc = Ce("Square", [
  [
    "rect",
    { width: "18", height: "18", x: "3", y: "3", rx: "2", key: "afitv7" },
  ],
]);
/**
 * @license lucide-react v0.460.0 - ISC
 *
 * This source code is licensed under the ISC license.
 * See the LICENSE file in the root directory of this source tree.
 */ const gc = Ce("Trash2", [
  ["path", { d: "M3 6h18", key: "d0wm0j" }],
  ["path", { d: "M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6", key: "4alrt4" }],
  ["path", { d: "M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2", key: "v07s0e" }],
  ["line", { x1: "10", x2: "10", y1: "11", y2: "17", key: "1uufr5" }],
  ["line", { x1: "14", x2: "14", y1: "11", y2: "17", key: "xtxkd" }],
]);
/**
 * @license lucide-react v0.460.0 - ISC
 *
 * This source code is licensed under the ISC license.
 * See the LICENSE file in the root directory of this source tree.
 */ const Uf = Ce("Undo2", [
  ["path", { d: "M9 14 4 9l5-5", key: "102s5s" }],
  [
    "path",
    {
      d: "M4 9h10.5a5.5 5.5 0 0 1 5.5 5.5a5.5 5.5 0 0 1-5.5 5.5H11",
      key: "f3b9sd",
    },
  ],
]);
/**
 * @license lucide-react v0.460.0 - ISC
 *
 * This source code is licensed under the ISC license.
 * See the LICENSE file in the root directory of this source tree.
 */ const Vf = Ce("Upload", [
  ["path", { d: "M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4", key: "ih7n3h" }],
  ["polyline", { points: "17 8 12 3 7 8", key: "t8dd8p" }],
  ["line", { x1: "12", x2: "12", y1: "3", y2: "15", key: "widbto" }],
]);
/**
 * @license lucide-react v0.460.0 - ISC
 *
 * This source code is licensed under the ISC license.
 * See the LICENSE file in the root directory of this source tree.
 */ const Bf = Ce("VideoOff", [
  [
    "path",
    {
      d: "M10.66 6H14a2 2 0 0 1 2 2v2.5l5.248-3.062A.5.5 0 0 1 22 7.87v8.196",
      key: "w8jjjt",
    },
  ],
  [
    "path",
    {
      d: "M16 16a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h2",
      key: "1xawa7",
    },
  ],
  ["path", { d: "m2 2 20 20", key: "1ooewy" }],
]);
/**
 * @license lucide-react v0.460.0 - ISC
 *
 * This source code is licensed under the ISC license.
 * See the LICENSE file in the root directory of this source tree.
 */ const _c = Ce("Video", [
  [
    "path",
    {
      d: "m16 13 5.223 3.482a.5.5 0 0 0 .777-.416V7.87a.5.5 0 0 0-.752-.432L16 10.5",
      key: "ftymec",
    },
  ],
  [
    "rect",
    { x: "2", y: "6", width: "14", height: "12", rx: "2", key: "158x01" },
  ],
]);
/**
 * @license lucide-react v0.460.0 - ISC
 *
 * This source code is licensed under the ISC license.
 * See the LICENSE file in the root directory of this source tree.
 */ const Xf = Ce("Volume2", [
  [
    "path",
    {
      d: "M11 4.702a.705.705 0 0 0-1.203-.498L6.413 7.587A1.4 1.4 0 0 1 5.416 8H3a1 1 0 0 0-1 1v6a1 1 0 0 0 1 1h2.416a1.4 1.4 0 0 1 .997.413l3.383 3.384A.705.705 0 0 0 11 19.298z",
      key: "uqj9uw",
    },
  ],
  ["path", { d: "M16 9a5 5 0 0 1 0 6", key: "1q6k2b" }],
  ["path", { d: "M19.364 18.364a9 9 0 0 0 0-12.728", key: "ijwkga" }],
]);
/**
 * @license lucide-react v0.460.0 - ISC
 *
 * This source code is licensed under the ISC license.
 * See the LICENSE file in the root directory of this source tree.
 */ const Yf = Ce("VolumeX", [
  [
    "path",
    {
      d: "M11 4.702a.705.705 0 0 0-1.203-.498L6.413 7.587A1.4 1.4 0 0 1 5.416 8H3a1 1 0 0 0-1 1v6a1 1 0 0 0 1 1h2.416a1.4 1.4 0 0 1 .997.413l3.383 3.384A.705.705 0 0 0 11 19.298z",
      key: "uqj9uw",
    },
  ],
  ["line", { x1: "22", x2: "16", y1: "9", y2: "15", key: "1ewh16" }],
  ["line", { x1: "16", x2: "22", y1: "9", y2: "15", key: "5ykzw1" }],
]);
/**
 * @license lucide-react v0.460.0 - ISC
 *
 * This source code is licensed under the ISC license.
 * See the LICENSE file in the root directory of this source tree.
 */ const Xs = Ce("X", [
  ["path", { d: "M18 6 6 18", key: "1bl5f8" }],
  ["path", { d: "m6 6 12 12", key: "d8bk6v" }],
]);
/**
 * @license lucide-react v0.460.0 - ISC
 *
 * This source code is licensed under the ISC license.
 * See the LICENSE file in the root directory of this source tree.
 */ const vc = Ce("ZoomIn", [
  ["circle", { cx: "11", cy: "11", r: "8", key: "4ej97u" }],
  ["line", { x1: "21", x2: "16.65", y1: "21", y2: "16.65", key: "13gj7c" }],
  ["line", { x1: "11", x2: "11", y1: "8", y2: "14", key: "1vmskp" }],
  ["line", { x1: "8", x2: "14", y1: "11", y2: "11", key: "durymu" }],
]);
function yc() {
  const a = [
      { t: 0, x: 0.5, y: 0.52 },
      { t: 900, x: 0.16, y: 0.26 },
      { t: 1250, x: 0.16, y: 0.26, click: !0 },
      { t: 2400, x: 0.16, y: 0.36, click: !0 },
      { t: 3800, x: 0.56, y: 0.42 },
      { t: 4300, x: 0.62, y: 0.46, click: !0 },
      { t: 5600, x: 0.68, y: 0.48 },
      { t: 6800, x: 0.84, y: 0.18 },
      { t: 7200, x: 0.84, y: 0.18, click: !0 },
      { t: 8400, x: 0.52, y: 0.56, click: !0 },
      { t: 10200, x: 0.48, y: 0.72 },
      { t: 12e3, x: 0.5, y: 0.5 },
    ],
    d = [],
    k = 16;
  for (let h = 0; h <= 12 * 1e3; h += k) {
    let I = 0;
    for (; I < a.length - 2 && a[I + 1].t < h;) I++;
    const A = a[I],
      g = a[I + 1],
      F = Math.max(1, g.t - A.t),
      b = Math.max(0, Math.min(1, (h - A.t) / F)),
      C = b * b * (3 - 2 * b),
      R = A.x + (g.x - A.x) * C,
      H = A.y + (g.y - A.y) * C;
    d.push({
      t: h,
      x: Number(R.toFixed(4)),
      y: Number(H.toFixed(4)),
      type: "move",
      button: 0,
    });
  }
  for (const h of a)
    h.click &&
      (d.push({ t: h.t, x: h.x, y: h.y, type: "down", button: 0 }),
      d.push({ t: h.t + 120, x: h.x, y: h.y, type: "up", button: 0 }));
  return (
    d.sort((h, I) => h.t - I.t),
    {
      duration: 12,
      mouseEvents: d,
      zoomSegments: [
        {
          id: "demo-zoom-1",
          startTime: 1,
          endTime: 3.3,
          scale: 2.1,
          targetX: 0.18,
          targetY: 0.31,
          mode: "follow-cursor",
          label: "侧边栏导航特写",
        },
        {
          id: "demo-zoom-2",
          startTime: 4.1,
          endTime: 6.1,
          scale: 1.95,
          targetX: 0.62,
          targetY: 0.46,
          mode: "follow-cursor",
          label: "核心增长图表聚焦",
        },
        {
          id: "demo-zoom-3",
          startTime: 6.9,
          endTime: 9.5,
          scale: 2.25,
          targetX: 0.82,
          targetY: 0.22,
          mode: "follow-cursor",
          label: "右上角一键发布交互",
        },
      ],
    }
  );
}
function Qf(u, a, d, k) {
  (u.save(), (u.fillStyle = "#0f1117"), u.fillRect(0, 0, a, d));
  const v = a * 0.21;
  ((u.fillStyle = "#151821"),
    u.fillRect(0, 0, v, d),
    (u.strokeStyle = "#252a38"),
    (u.lineWidth = 1),
    u.beginPath(),
    u.moveTo(v, 0),
    u.lineTo(v, d),
    u.stroke(),
    (u.fillStyle = "#6366f1"),
    u.beginPath(),
    u.roundRect(a * 0.025, d * 0.06, a * 0.03, a * 0.03, 8),
    u.fill(),
    (u.fillStyle = "#f8fafc"),
    (u.font = `600 ${Math.round(a * 0.014)}px -apple-system, BlinkMacSystemFont, sans-serif`),
    u.fillText("Acme Cloud Studio", a * 0.065, d * 0.088));
  const h = [
      { label: "Overview", y: 0.18 },
      { label: "Realtime Analytics", y: 0.26 },
      { label: "Growth Campaigns", y: 0.36 },
      { label: "API Keys & Webhooks", y: 0.46 },
      { label: "Team Settings", y: 0.56 },
    ],
    I = k < 2.2 ? 1 : k < 3.8 ? 2 : 1;
  (h.forEach((oe, ke) => {
    const te = d * oe.y,
      ce = ke === I;
    (ce &&
      ((u.fillStyle = "rgba(99, 102, 241, 0.18)"),
      u.beginPath(),
      u.roundRect(a * 0.018, te - d * 0.032, v - a * 0.036, d * 0.058, 10),
      u.fill(),
      (u.strokeStyle = "rgba(99, 102, 241, 0.5)"),
      u.stroke()),
      (u.fillStyle = ce ? "#a5b4fc" : "#94a3b8"),
      (u.font = `${ce ? "600" : "500"} ${Math.round(a * 0.0115)}px -apple-system, BlinkMacSystemFont, sans-serif`),
      u.fillText(oe.label, a * 0.035, te + d * 0.004));
  }),
    (u.fillStyle = "#f8fafc"),
    (u.font = `700 ${Math.round(a * 0.02)}px -apple-system, BlinkMacSystemFont, sans-serif`),
    u.fillText(
      I === 2 ? "Growth Campaigns · Q4 Launch" : "Realtime Product Telemetry",
      v + a * 0.04,
      d * 0.15,
    ));
  const A = a * 0.76,
    g = d * 0.135,
    F = a * 0.16,
    b = d * 0.075,
    C = k >= 7.15 && k <= 9.8;
  ((u.fillStyle = C ? "#10b981" : "#6366f1"),
    u.beginPath(),
    u.roundRect(A, g, F, b, 10),
    u.fill(),
    (u.fillStyle = "#ffffff"),
    (u.font = `600 ${Math.round(a * 0.012)}px -apple-system, BlinkMacSystemFont, sans-serif`),
    u.fillText(
      C ? "✓ Production Live" : "⚡ Deploy v2.4",
      A + a * 0.025,
      g + b * 0.62,
    ),
    [
      { title: "ACTIVE USERS", val: "128,490", delta: "+24.8%", x: 0.25 },
      { title: "CONVERSION RATE", val: "6.84%", delta: "+1.42%", x: 0.49 },
      { title: "LATENCY (P95)", val: "18.2 ms", delta: "-6.4 ms", x: 0.73 },
    ].forEach((oe, ke) => {
      const te = a * oe.x,
        ce = d * 0.26,
        Be = a * 0.21,
        Re = d * 0.21,
        se = ke === 1 && k >= 4.2 && k <= 6.2;
      ((u.fillStyle = se ? "#1e2436" : "#161923"),
        u.beginPath(),
        u.roundRect(te, ce, Be, Re, 14),
        u.fill(),
        (u.strokeStyle = se ? "#6366f1" : "#262b3c"),
        (u.lineWidth = se ? 2 : 1),
        u.stroke(),
        (u.fillStyle = "#94a3b8"),
        (u.font = `600 ${Math.round(a * 0.0095)}px -apple-system, BlinkMacSystemFont, sans-serif`),
        u.fillText(oe.title, te + a * 0.018, ce + d * 0.055),
        (u.fillStyle = "#f8fafc"),
        (u.font = `700 ${Math.round(a * 0.022)}px -apple-system, BlinkMacSystemFont, sans-serif`),
        u.fillText(oe.val, te + a * 0.018, ce + d * 0.13),
        (u.fillStyle = "#34d399"),
        (u.font = `600 ${Math.round(a * 0.011)}px -apple-system, BlinkMacSystemFont, sans-serif`),
        u.fillText(oe.delta, te + a * 0.018, ce + d * 0.175));
    }));
  const H = a * 0.25,
    pe = d * 0.52,
    O = a * 0.69,
    B = d * 0.39;
  ((u.fillStyle = "#161923"),
    u.beginPath(),
    u.roundRect(H, pe, O, B, 16),
    u.fill(),
    (u.strokeStyle = "#262b3c"),
    (u.lineWidth = 1),
    u.stroke(),
    u.save(),
    u.beginPath());
  const re = 24;
  for (let oe = 0; oe <= re; oe++) {
    const ke = H + a * 0.03 + (oe / re) * (O - a * 0.06),
      te =
        Math.sin(oe * 0.45 + k * 1.8) * (B * 0.16) +
        Math.cos(oe * 0.22 - k * 0.9) * (B * 0.1),
      ce = pe + B * 0.56 - (oe / re) * (B * 0.18) + te;
    oe === 0 ? u.moveTo(ke, ce) : u.lineTo(ke, ce);
  }
  if (
    ((u.strokeStyle = "#818cf8"),
    (u.lineWidth = 3.5),
    u.stroke(),
    u.restore(),
    k >= 7.25 && k <= 9.35)
  ) {
    ((u.fillStyle = "rgba(9, 11, 17, 0.68)"), u.fillRect(0, 0, a, d));
    const oe = a * 0.36,
      ke = d * 0.32,
      te = (a - oe) / 2,
      ce = (d - ke) / 2;
    ((u.fillStyle = "#1b2030"),
      u.beginPath(),
      u.roundRect(te, ce, oe, ke, 18),
      u.fill(),
      (u.strokeStyle = "#6366f1"),
      (u.lineWidth = 2),
      u.stroke(),
      (u.fillStyle = "#f8fafc"),
      (u.font = `700 ${Math.round(a * 0.016)}px -apple-system, BlinkMacSystemFont, sans-serif`),
      u.fillText("Confirm Production Rollout", te + a * 0.03, ce + d * 0.09),
      (u.fillStyle = "#94a3b8"),
      (u.font = `400 ${Math.round(a * 0.011)}px -apple-system, BlinkMacSystemFont, sans-serif`),
      u.fillText(
        "All 14 edge regions passed health checks.",
        te + a * 0.03,
        ce + d * 0.15,
      ));
    const Be = k >= 8.4;
    ((u.fillStyle = Be ? "#10b981" : "#4f46e5"),
      u.beginPath(),
      u.roundRect(te + a * 0.03, ce + d * 0.2, oe - a * 0.06, d * 0.075, 10),
      u.fill(),
      (u.fillStyle = "#ffffff"),
      (u.font = `600 ${Math.round(a * 0.012)}px -apple-system, BlinkMacSystemFont, sans-serif`),
      u.fillText(
        Be ? "✓ Deployed Successfully!" : "Confirm & Ship Now",
        te + a * 0.11,
        ce + d * 0.248,
      ));
  }
  u.restore();
}
const Ws = [
    {
      id: "sequoia-twilight",
      name: "Sequoia 暮光紫",
      stops: ["#312e81", "#6d28d9", "#ec4899"],
      angle: 135,
    },
    {
      id: "sonoma-horizon",
      name: "Sonoma 极光蓝",
      stops: ["#0f172a", "#1d4ed8", "#06b6d4"],
      angle: 125,
    },
    {
      id: "ventura-sunset",
      name: "Ventura 琥珀橙",
      stops: ["#7c2d12", "#ea580c", "#facc15"],
      angle: 140,
    },
    {
      id: "emerald-glow",
      name: "翡翠森林",
      stops: ["#064e3b", "#059669", "#34d399"],
      angle: 135,
    },
    {
      id: "obsidian-pro",
      name: "黑曜石深空",
      stops: ["#09090b", "#18181b", "#27272a"],
      angle: 145,
    },
    {
      id: "cotton-candy",
      name: "柔和霓虹",
      stops: ["#4f46e5", "#a855f7", "#f43f5e"],
      angle: 120,
    },
    {
      id: "minimal-silver",
      name: "极简银灰",
      stops: ["#334155", "#64748b", "#94a3b8"],
      angle: 135,
    },
    {
      id: "custom-solid",
      name: "自定义纯色",
      stops: ["#1e1b4b", "#1e1b4b", "#1e1b4b"],
      angle: 0,
    },
  ],
  Hs = {
    mellow: { stiffness: 90, damping: 19, label: "柔和 (Mellow)" },
    smooth: { stiffness: 150, damping: 24, label: "丝滑 (Smooth)" },
    snappy: { stiffness: 240, damping: 29, label: "灵动 (Snappy)" },
    instant: { stiffness: 450, damping: 42, label: "快速 (Rapid)" },
  };
function cl(u, a, d, k, v, h) {
  const I = Math.min(h, 0.05),
    A = -k * (u - d),
    g = -v * a,
    F = A + g,
    b = a + F * I;
  return { value: u + b * I, velocity: b };
}
function xc(u, a) {
  const d = u.filter((I) => I.type === "down");
  if (d.length === 0) return [];
  const k = [],
    v = 0.25,
    h = 1.65;
  for (let I = 0; I < d.length; I++) {
    const A = d[I],
      g = A.t / 1e3,
      F = Math.max(0, Number((g - v).toFixed(2))),
      b = Math.min(Math.max(a, g + 1), Number((g + h).toFixed(2))),
      C = k[k.length - 1];
    C && F <= C.endTime + 0.35
      ? ((C.endTime = Math.max(C.endTime, b)),
        Math.hypot(A.x - C.targetX, A.y - C.targetY) > 0.14
          ? (C.mode = "follow-cursor")
          : ((C.targetX = Number(((C.targetX + A.x) / 2).toFixed(3))),
            (C.targetY = Number(((C.targetY + A.y) / 2).toFixed(3)))))
      : k.push({
          id: `zoom-${Date.now()}-${I}`,
          startTime: F,
          endTime: Math.max(F + 0.8, b),
          scale: 2,
          targetX: Number(A.x.toFixed(3)),
          targetY: Number(A.y.toFixed(3)),
          mode: "follow-cursor",
          label: `自动缩放 #${k.length + 1}`,
        });
  }
  return k;
}
function Us(u, a) {
  if (!u || u.length === 0)
    return {
      x: 0.5,
      y: 0.5,
      isPressed: !1,
      recentClickAgeMs: null,
      clickX: 0.5,
      clickY: 0.5,
    };
  const d = a * 1e3;
  let k = 0,
    v = u.length - 1;
  for (; k < v;) {
    const H = (k + v + 1) >> 1;
    u[H].t <= d ? (k = H) : (v = H - 1);
  }
  const h = u[k],
    I = u[Math.min(u.length - 1, k + 1)];
  let A = h.x,
    g = h.y;
  if (I && I.t > h.t && d >= h.t && d <= I.t) {
    const H = (d - h.t) / (I.t - h.t);
    ((A = h.x + (I.x - h.x) * H), (g = h.y + (I.y - h.y) * H));
  }
  let F = null,
    b = A,
    C = g,
    R = !1;
  for (let H = k; H >= 0; H--) {
    const pe = d - u[H].t;
    if (pe > 600) break;
    if (u[H].type === "down" && pe >= 0) {
      ((F = pe), (b = u[H].x), (C = u[H].y), pe < 160 && (R = !0));
      break;
    }
  }
  return {
    x: A,
    y: g,
    isPressed: R,
    recentClickAgeMs: F,
    clickX: b,
    clickY: C,
  };
}
function Os(u, a, d, k = 1) {
  const v = Math.max(0.25, Math.min(8, k || 1)),
    h = Math.max(0, a),
    I = Math.max(h + 0.05, d),
    A =
      u && u.length > 0
        ? [...u].sort((b, C) => b.startTime - C.startTime)
        : [{ id: "default-clip", startTime: h, endTime: I, speed: 1 }],
    g = [];
  let F = 0;
  for (const b of A) {
    if (b.deleted) continue;
    const C = Math.max(h, b.startTime),
      R = Math.min(I, b.endTime),
      H = R - C;
    if (H <= 0.001) continue;
    const O = Math.max(0.25, Math.min(8, b.speed || 1)) * v,
      B = H / O;
    (g.push({
      clipId: b.id,
      sourceStart: Number(C.toFixed(4)),
      sourceEnd: Number(R.toFixed(4)),
      sourceDuration: Number(H.toFixed(4)),
      effectiveSpeed: Number(O.toFixed(4)),
      outputStart: Number(F.toFixed(4)),
      outputEnd: Number((F + B).toFixed(4)),
      outputDuration: Number(B.toFixed(4)),
    }),
      (F += B));
  }
  return {
    slices: g,
    totalOutputDuration: Number(F.toFixed(4)),
    firstSourceTime: g.length > 0 ? g[0].sourceStart : h,
    lastSourceTime: g.length > 0 ? g[g.length - 1].sourceEnd : I,
  };
}
function ei(u, a) {
  if (u.slices.length === 0)
    return {
      sourceTime: u.firstSourceTime,
      sliceIndex: -1,
      slice: null,
      effectiveSpeed: 1,
      ended: !0,
    };
  const d = Math.max(0, a);
  if (d >= u.totalOutputDuration) {
    const v = u.slices.length - 1,
      h = u.slices[v];
    return {
      sourceTime: h.sourceEnd,
      sliceIndex: v,
      slice: h,
      effectiveSpeed: h.effectiveSpeed,
      ended: !0,
    };
  }
  for (let v = 0; v < u.slices.length; v++) {
    const h = u.slices[v];
    if (d >= h.outputStart && (d < h.outputEnd || v === u.slices.length - 1)) {
      const I = Math.max(0, d - h.outputStart);
      return {
        sourceTime: Math.min(h.sourceEnd, h.sourceStart + I * h.effectiveSpeed),
        sliceIndex: v,
        slice: h,
        effectiveSpeed: h.effectiveSpeed,
        ended: !1,
      };
    }
  }
  const k = u.slices[0];
  return {
    sourceTime: k.sourceStart,
    sliceIndex: 0,
    slice: k,
    effectiveSpeed: k.effectiveSpeed,
    ended: !1,
  };
}
function Ic(u, a) {
  if (u.slices.length === 0)
    return {
      outputTime: 0,
      snappedSourceTime: u.firstSourceTime,
      sliceIndex: -1,
      slice: null,
      wasInDeletedGap: !0,
    };
  for (let v = 0; v < u.slices.length; v++) {
    const h = u.slices[v];
    if (a >= h.sourceStart - 1e-4 && a <= h.sourceEnd + 1e-4) {
      const I = Math.max(0, Math.min(h.sourceDuration, a - h.sourceStart));
      return {
        outputTime: h.outputStart + I / h.effectiveSpeed,
        snappedSourceTime: h.sourceStart + I,
        sliceIndex: v,
        slice: h,
        wasInDeletedGap: !1,
      };
    }
    if (a < h.sourceStart)
      return {
        outputTime: h.outputStart,
        snappedSourceTime: h.sourceStart,
        sliceIndex: v,
        slice: h,
        wasInDeletedGap: !0,
      };
  }
  const d = u.slices.length - 1,
    k = u.slices[d];
  return {
    outputTime: k.outputEnd,
    snappedSourceTime: k.sourceEnd,
    sliceIndex: d,
    slice: k,
    wasInDeletedGap: !0,
  };
}
function Kf(u, a, d, k) {
  if (u.slices.length === 0 || u.totalOutputDuration <= 0.001)
    return {
      sourceTime: u.firstSourceTime,
      outputTime: 0,
      effectiveSpeed: 1,
      discontinuity: !1,
      ended: !0,
    };
  const v = Ic(u, a),
    h = v.outputTime + Math.max(0, d);
  if (h >= u.totalOutputDuration) {
    if (k) {
      const F = u.slices[0];
      return {
        sourceTime: F.sourceStart,
        outputTime: 0,
        effectiveSpeed: F.effectiveSpeed,
        discontinuity: !0,
        ended: !1,
      };
    }
    const g = u.slices[u.slices.length - 1];
    return {
      sourceTime: g.sourceEnd,
      outputTime: u.totalOutputDuration,
      effectiveSpeed: g.effectiveSpeed,
      discontinuity: !1,
      ended: !0,
    };
  }
  const I = ei(u, h),
    A = v.wasInDeletedGap || I.sliceIndex !== v.sliceIndex;
  return {
    sourceTime: I.sourceTime,
    outputTime: h,
    effectiveSpeed: I.effectiveSpeed,
    discontinuity: A,
    ended: !1,
  };
}
function wc(u) {
  const {
    events: a,
    recordStartEpochMs: d,
    trackerStartEpochMs: k,
    captureBounds: v,
    areaCrop: h,
  } = u;
  if (!a || a.length === 0) return [];
  const I = d !== void 0 && k !== void 0 ? d - k : 0,
    A = [];
  for (const g of a) {
    const F = g.epochMs !== void 0 && d !== void 0 ? g.epochMs - d : g.t - I;
    if (F < -50) continue;
    const b = Math.max(0, Number(F.toFixed(1)));
    if (g.inBounds === !1) continue;
    let C = g.x,
      R = g.y;
    (typeof g.relX == "number" &&
    typeof g.relY == "number" &&
    typeof g.screenW == "number" &&
    typeof g.screenH == "number" &&
    g.screenW > 1 &&
    g.screenH > 1
      ? ((C = g.relX / g.screenW), (R = g.relY / g.screenH))
      : typeof g.rawX == "number" &&
          typeof g.rawY == "number" &&
          typeof g.targetX == "number" &&
          typeof g.targetY == "number" &&
          typeof g.screenW == "number" &&
          typeof g.screenH == "number" &&
          g.screenW > 1 &&
          g.screenH > 1
        ? ((C = (g.rawX - g.targetX) / g.screenW),
          (R = (g.rawY - g.targetY) / g.screenH))
        : v &&
          v.width > 1 &&
          v.height > 1 &&
          typeof g.rawX == "number" &&
          typeof g.rawY == "number" &&
          ((C = (g.rawX - v.x) / v.width), (R = (g.rawY - v.y) / v.height)),
      !(C < 0 || C > 1 || R < 0 || R > 1) &&
        ((h &&
          h.w > 0.02 &&
          h.h > 0.02 &&
          ((C = (C - h.x) / h.w),
          (R = (R - h.y) / h.h),
          C < 0 || C > 1 || R < 0 || R > 1)) ||
          A.push({
            ...g,
            t: b,
            x: Number(C.toFixed(4)),
            y: Number(R.toFixed(4)),
            inBounds: !0,
          })));
  }
  return A.sort((g, F) => g.t - F.t);
}
function kc() {
  return {
    scale: 1,
    scaleVel: 0,
    focusX: 0.5,
    focusXVel: 0,
    focusY: 0.5,
    focusYVel: 0,
    cursorX: 0.5,
    cursorXVel: 0,
    cursorY: 0.5,
    cursorYVel: 0,
    webcamScale: 1,
    webcamScaleVel: 0,
  };
}
function Sc(u, a = 1920, d = 1080) {
  switch (u) {
    case "16:9":
      return { width: 1920, height: 1080 };
    case "9:16":
      return { width: 1080, height: 1920 };
    case "1:1":
      return { width: 1440, height: 1440 };
    case "4:3":
      return { width: 1600, height: 1200 };
    case "original":
    default: {
      const k = a / Math.max(1, d),
        v = 1920,
        h = Math.round(v / k);
      return { width: v, height: h };
    }
  }
}
let kn = null,
  Jo = null;
function Gf(u, a, d, k, v, h, I, A, g, F) {
  if (a.readyState >= 2 && !a.seeking && a.videoWidth > 0 && a.videoHeight > 0)
    try {
      if ((u.drawImage(a, d, k, v, h, I, A, g, F), typeof document < "u")) {
        const C = Math.max(1, Math.round(g)),
          R = Math.max(1, Math.round(F));
        (kn ||
          ((kn = document.createElement("canvas")), (Jo = kn.getContext("2d"))),
          kn &&
            Jo &&
            ((kn.width !== C || kn.height !== R) &&
              ((kn.width = C), (kn.height = R)),
            Jo.clearRect(0, 0, C, R),
            Jo.drawImage(a, d, k, v, h, 0, 0, C, R)));
      }
      return !0;
    } catch {}
  if (kn && kn.width > 0 && kn.height > 0)
    return (u.drawImage(kn, I, A, g, F), !0);
  if (a.videoWidth > 0 && a.videoHeight > 0)
    try {
      return (u.drawImage(a, d, k, v, h, I, A, g, F), !0);
    } catch {}
  return !1;
}
function $s(u) {
  const {
    ctx: a,
    canvasW: d,
    canvasH: k,
    videoEl: v,
    webcamEl: h,
    isDemoMode: I,
    timeSec: A,
    config: g,
    springState: F,
    mouseEvents: b,
    areaCrop: C,
  } = u;
  (a.save(), a.clearRect(0, 0, d, k));
  const R = Ws.find((G) => G.id === g.wallpaperId) || Ws[0];
  if (g.wallpaperId === "custom-solid")
    ((a.fillStyle = g.customColor || "#1e1b4b"), a.fillRect(0, 0, d, k));
  else {
    const G = (R.angle * Math.PI) / 180,
      at = d / 2,
      Je = k / 2,
      De = Math.hypot(d, k) / 2,
      Ge = a.createLinearGradient(
        at - Math.cos(G) * De,
        Je - Math.sin(G) * De,
        at + Math.cos(G) * De,
        Je + Math.sin(G) * De,
      );
    (Ge.addColorStop(0, R.stops[0]),
      Ge.addColorStop(0.52, R.stops[1]),
      Ge.addColorStop(1, R.stops[2]),
      (a.fillStyle = Ge),
      a.fillRect(0, 0, d, k));
    const zt = a.createRadialGradient(
      d * 0.25,
      k * 0.2,
      10,
      d * 0.5,
      k * 0.5,
      d * 0.75,
    );
    (zt.addColorStop(0, "rgba(255, 255, 255, 0.10)"),
      zt.addColorStop(1, "rgba(0, 0, 0, 0.18)"),
      (a.fillStyle = zt),
      a.fillRect(0, 0, d, k));
  }
  const H = !I && v && v.videoWidth > 0 ? v.videoWidth : 1920,
    pe = !I && v && v.videoHeight > 0 ? v.videoHeight : 1080,
    O = C ? Math.max(64, H * C.w) : H,
    B = C ? Math.max(64, pe * C.h) : pe,
    re = Math.min(d, k) / 1080,
    oe = g.padding * re,
    ke = Math.max(100, d - oe * 2),
    te = Math.max(100, k - oe * 2),
    ce = g.macosHeader ? Math.round(36 * re) : 0,
    Be = O / Math.max(1, B),
    Re = Math.max(60, te - ce),
    se = ke / Re;
  let Ae = ke,
    me = Re;
  Be > se ? (me = ke / Be) : (Ae = Re * Be);
  const ye = Ae,
    _e = me + ce,
    xe = (d - ye) / 2,
    Ue = (k - _e) / 2,
    st = g.borderRadius * re,
    _ = Math.max(1, F.scale),
    ie = Math.max(0, Math.min(1, F.focusX)),
    z = Math.max(0, Math.min(1, F.focusY));
  a.save();
  const Q = xe + ie * ye,
    L = Ue + z * _e,
    c = d / 2,
    y = k / 2,
    q = Math.min(1, Math.max(0, (_ - 1) / 0.85)),
    ae = c + (c - Q) * (_ - 1) * q,
    he = y + (y - L) * (_ - 1) * q;
  if (
    (a.translate(ae, he),
    a.scale(_, _),
    a.translate(-c, -y),
    g.motionBlur &&
      Math.abs(F.scaleVel) > 0.35 &&
      (a.shadowColor = "rgba(99, 102, 241, 0.18)"),
    g.shadowIntensity > 0 && g.padding > 0)
  ) {
    a.save();
    const G = (g.shadowIntensity / 100) * 0.68;
    ((a.shadowColor = `rgba(0, 0, 0, ${G.toFixed(2)})`),
      (a.shadowBlur = (g.shadowIntensity * 0.9 + 18) * re),
      (a.shadowOffsetX = 0),
      (a.shadowOffsetY = (g.shadowIntensity * 0.28 + 10) * re),
      (a.fillStyle = "#090a0f"),
      a.beginPath(),
      a.roundRect(xe, Ue, ye, _e, st),
      a.fill(),
      a.restore());
  }
  if (
    (a.save(),
    a.beginPath(),
    a.roundRect(xe, Ue, ye, _e, st),
    a.clip(),
    g.macosHeader)
  ) {
    ((a.fillStyle = "#181a20"), a.fillRect(xe, Ue, ye, ce));
    const G = Ue + ce / 2,
      at = Math.max(4, 6.2 * re);
    (["#ff5f56", "#ffbd2e", "#27c93f"].forEach((De, Ge) => {
      ((a.fillStyle = De),
        a.beginPath(),
        a.arc(xe + (20 + Ge * 20) * re, G, at, 0, Math.PI * 2),
        a.fill());
    }),
      (a.strokeStyle = "rgba(255, 255, 255, 0.07)"),
      (a.lineWidth = 1),
      a.beginPath(),
      a.moveTo(xe, Ue + ce),
      a.lineTo(xe + ye, Ue + ce),
      a.stroke());
  }
  const we = Ue + ce;
  if (I) (a.save(), a.translate(xe, we), Qf(a, Ae, me, A), a.restore());
  else {
    let G = !1;
    if (v) {
      const at = C ? C.x * H : 0,
        Je = C ? C.y * pe : 0,
        De = C ? C.w * H : H,
        Ge = C ? C.h * pe : pe;
      G = Gf(a, v, at, Je, De, Ge, xe, we, Ae, me);
    }
    G || ((a.fillStyle = "#090a0f"), a.fillRect(xe, we, Ae, me));
  }
  const Pe = Us(b, A),
    Oe = xe + (g.smoothCursorMove ? F.cursorX : Pe.x) * Ae,
    Qe = we + (g.smoothCursorMove ? F.cursorY : Pe.y) * me;
  if (g.showClickRipple && Pe.recentClickAgeMs !== null) {
    const G = Math.min(1, Pe.recentClickAgeMs / 520),
      at = (10 + G * 44) * re,
      Je = (1 - G) * 0.78,
      De = xe + Pe.clickX * Ae,
      Ge = we + Pe.clickY * me;
    (a.save(),
      (a.strokeStyle = `rgba(99, 102, 241, ${Je.toFixed(3)})`),
      (a.lineWidth = 3.2 * re),
      a.beginPath(),
      a.arc(De, Ge, at, 0, Math.PI * 2),
      a.stroke(),
      (a.fillStyle = `rgba(129, 140, 248, ${(Je * 0.28).toFixed(3)})`),
      a.beginPath(),
      a.arc(De, Ge, at * 0.55, 0, Math.PI * 2),
      a.fill(),
      a.restore());
  }
  if (g.cursorScale > 0 && b.length > 0) {
    const G = Pe.isPressed ? 0.84 : 1,
      at = g.cursorScale * G * re * 1.35;
    (a.save(),
      a.translate(Oe, Qe),
      a.scale(at, at),
      (a.shadowColor = "rgba(0, 0, 0, 0.55)"),
      (a.shadowBlur = 8),
      (a.shadowOffsetX = 1),
      (a.shadowOffsetY = 3),
      a.beginPath(),
      a.moveTo(0, 0),
      a.lineTo(0, 19),
      a.lineTo(4.6, 14.8),
      a.lineTo(8.1, 22.5),
      a.lineTo(11.1, 21.1),
      a.lineTo(7.6, 13.5),
      a.lineTo(13.8, 13.5),
      a.closePath(),
      (a.fillStyle = "#111827"),
      a.fill(),
      (a.lineWidth = 1.6),
      (a.strokeStyle = "#ffffff"),
      a.stroke(),
      a.restore());
  }
  if (
    (a.restore(),
    g.insetBorder &&
      g.padding > 0 &&
      (a.save(),
      (a.strokeStyle = "rgba(255, 255, 255, 0.22)"),
      (a.lineWidth = Math.max(1, 1.5 * re)),
      a.beginPath(),
      a.roundRect(xe, Ue, ye, _e, st),
      a.stroke(),
      a.restore()),
    a.restore(),
    g.webcamEnabled && h && h.readyState >= 2)
  ) {
    const G = g.webcamSize * re,
      at = g.webcamShrinkOnZoom ? F.webcamScale : 1,
      Je = G * (g.webcamShape === "rounded" ? 1.28 : 1) * at,
      De = G * at,
      Ge = Math.max(28 * re, oe * 0.55);
    let zt = d - Je - Ge,
      It = k - De - Ge;
    if (
      (g.webcamCorner === "bottom-left"
        ? ((zt = Ge), (It = k - De - Ge))
        : g.webcamCorner === "top-right"
          ? ((zt = d - Je - Ge), (It = Ge))
          : g.webcamCorner === "top-left" && ((zt = Ge), (It = Ge)),
      a.save(),
      (a.shadowColor = "rgba(0, 0, 0, 0.55)"),
      (a.shadowBlur = 24 * re),
      (a.shadowOffsetY = 8 * re),
      a.beginPath(),
      g.webcamShape === "circle")
    )
      a.arc(zt + Je / 2, It + De / 2, De / 2, 0, Math.PI * 2);
    else {
      const _n = g.webcamShape === "rounded" ? 24 * re : 10 * re;
      a.roundRect(zt, It, Je, De, _n);
    }
    ((a.fillStyle = "#000"), a.fill(), a.clip());
    const ze = h.videoWidth || 640,
      an = h.videoHeight || 480,
      U = ze / an,
      xt = Je / De;
    let Lt = 0,
      Sn = 0,
      zn = ze,
      Rn = an;
    if (
      (U > xt
        ? ((zn = an * xt), (Lt = (ze - zn) / 2))
        : ((Rn = ze / xt), (Sn = (an - Rn) / 2)),
      a.translate(zt + Je, It),
      a.scale(-1, 1),
      a.drawImage(h, Lt, Sn, zn, Rn, 0, 0, Je, De),
      a.restore(),
      a.save(),
      (a.strokeStyle = "rgba(255, 255, 255, 0.35)"),
      (a.lineWidth = 2.2 * re),
      a.beginPath(),
      g.webcamShape === "circle")
    )
      a.arc(zt + Je / 2, It + De / 2, De / 2, 0, Math.PI * 2);
    else {
      const _n = g.webcamShape === "rounded" ? 24 * re : 10 * re;
      a.roundRect(zt, It, Je, De, _n);
    }
    (a.stroke(), a.restore());
  }
  return (
    a.restore(),
    {
      canvasW: d,
      canvasH: k,
      frameX: xe,
      frameY: Ue + ce,
      frameW: Ae,
      frameH: me,
      scale: _,
      focusX: ie,
      focusY: z,
    }
  );
}
const Zf = ({
    duration: u,
    currentTime: a,
    trimStart: d,
    trimEnd: k,
    isPlaying: v,
    clipSegments: h,
    selectedClipId: I,
    zoomSegments: A,
    selectedSegmentId: g,
    mouseEvents: F,
    onSeek: b,
    onTogglePlay: C,
    onTrimChange: R,
    onSelectClip: H,
    onSplitClipAtPlayhead: pe,
    onUpdateClip: O,
    onDeleteOrRestoreClip: B,
    onResetClips: re,
    onSelectSegment: oe,
    onAddSegment: ke,
    onUpdateSegment: te,
    onDeleteSegment: ce,
    onRegenerateAutoZoom: Be,
  }) => {
    const Re = M.useRef(null),
      [se, Ae] = M.useState(null),
      me = Math.max(0.5, u),
      ye = A.find((_) => _.id === g) || null,
      _e = h.find((_) => _.id === I) || null,
      xe = M.useMemo(() => F.filter((_) => _.type === "down"), [F]),
      Ue = M.useCallback(
        (_) => {
          if (!Re.current) return 0;
          const ie = Re.current.getBoundingClientRect(),
            z = Math.max(0, Math.min(1, (_ - ie.left) / Math.max(1, ie.width)));
          return Number((z * me).toFixed(2));
        },
        [me],
      );
    M.useEffect(() => {
      if (!se) return;
      const _ = (z) => {
          if (!Re.current) return;
          const Q = Re.current.getBoundingClientRect(),
            L = ((z.clientX - se.initialX) / Math.max(1, Q.width)) * me;
          if (se.type === "playhead") b(Ue(z.clientX));
          else if (se.type === "trim-left") {
            const c = Math.max(0, Math.min(k - 0.5, se.initialStart + L));
            R(Number(c.toFixed(2)), k);
          } else if (se.type === "trim-right") {
            const c = Math.min(me, Math.max(d + 0.5, se.initialEnd + L));
            R(d, Number(c.toFixed(2)));
          } else if (se.segId) {
            const c = se.initialEnd - se.initialStart;
            if (se.type === "seg-move") {
              const y = Math.max(0, Math.min(me - c, se.initialStart + L));
              te(se.segId, {
                startTime: Number(y.toFixed(2)),
                endTime: Number((y + c).toFixed(2)),
              });
            } else if (se.type === "seg-left") {
              const y = Math.max(
                0,
                Math.min(se.initialEnd - 0.4, se.initialStart + L),
              );
              te(se.segId, { startTime: Number(y.toFixed(2)) });
            } else if (se.type === "seg-right") {
              const y = Math.min(
                me,
                Math.max(se.initialStart + 0.4, se.initialEnd + L),
              );
              te(se.segId, { endTime: Number(y.toFixed(2)) });
            }
          }
        },
        ie = () => Ae(null);
      return (
        window.addEventListener("mousemove", _),
        window.addEventListener("mouseup", ie),
        () => {
          (window.removeEventListener("mousemove", _),
            window.removeEventListener("mouseup", ie));
        }
      );
    }, [se, me, d, k, Ue, b, R, te]);
    const st = (_) => {
      const ie = Math.floor(_ / 60),
        z = (_ % 60).toFixed(1).padStart(4, "0");
      return `${ie}:${z}`;
    };
    return s.jsxs("div", {
      className:
        "h-60 bg-[#12141a] border-t border-[#232733] flex flex-col px-4 py-2.5 select-none",
      children: [
        s.jsxs("div", {
          className: "flex items-center justify-between mb-2.5 gap-2",
          children: [
            s.jsxs("div", {
              className: "flex items-center gap-2",
              children: [
                s.jsx("button", {
                  onClick: C,
                  className:
                    "flex items-center justify-center w-8 h-8 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white transition shadow",
                  title: v ? "暂停 (Space)" : "播放 (Space)",
                  children: v
                    ? s.jsx(If, { className: "w-4 h-4" })
                    : s.jsx(Lf, { className: "w-4 h-4 ml-0.5" }),
                }),
                s.jsx("button", {
                  onClick: () => b(d),
                  className:
                    "flex items-center justify-center w-8 h-8 rounded-lg bg-[#1c2029] hover:bg-[#252a36] text-zinc-300 transition",
                  title: "回到起点",
                  children: s.jsx(Af, { className: "w-3.5 h-3.5" }),
                }),
                s.jsxs("div", {
                  className:
                    "text-xs font-mono bg-[#181b23] border border-[#262b38] px-2.5 py-1 rounded-md text-zinc-300",
                  children: [
                    s.jsx("span", {
                      className: "text-indigo-400 font-semibold",
                      children: st(a),
                    }),
                    s.jsx("span", {
                      className: "text-zinc-500 mx-1",
                      children: "/",
                    }),
                    s.jsx("span", { children: st(me) }),
                  ],
                }),
                s.jsxs("button", {
                  onClick: pe,
                  className:
                    "flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-amber-500/15 hover:bg-amber-500/25 border border-amber-500/40 text-xs font-semibold text-amber-300 transition",
                  title: "在当前播放帧位置一刀切分视频轨道 (快捷键 S)",
                  children: [
                    s.jsx(hc, { className: "w-3.5 h-3.5 text-amber-400" }),
                    "在此帧切分 (Split · S)",
                  ],
                }),
                h.length > 1 &&
                  s.jsxs("button", {
                    onClick: re,
                    className:
                      "flex items-center gap-1 px-2 py-1.5 rounded-lg bg-[#191c24] hover:bg-[#222733] border border-[#2a3040] text-[11px] text-zinc-400 hover:text-zinc-200 transition",
                    title: "合并还原所有切分片段",
                    children: [s.jsx(Uf, { className: "w-3 h-3" }), "还原切分"],
                  }),
              ],
            }),
            _e
              ? s.jsxs("div", {
                  className:
                    "flex items-center gap-3 bg-[#172026] border border-emerald-500/40 px-3 py-1 rounded-lg text-xs",
                  children: [
                    s.jsxs("span", {
                      className:
                        "text-emerald-300 font-medium flex items-center gap-1",
                      children: [
                        s.jsx(bc, { className: "w-3.5 h-3.5" }),
                        "片段 (",
                        _e.startTime.toFixed(1),
                        "s -",
                        " ",
                        _e.endTime.toFixed(1),
                        "s)",
                      ],
                    }),
                    s.jsx("div", {
                      className:
                        "flex items-center gap-1 bg-[#10161b] p-0.5 rounded border border-emerald-500/25",
                      children: [0.5, 1, 1.5, 2, 3, 4].map((_) =>
                        s.jsxs(
                          "button",
                          {
                            onClick: () => O(_e.id, { speed: _ }),
                            className: `px-1.5 py-0.5 rounded text-[11px] font-mono transition ${_e.speed === _ ? "bg-emerald-600 text-white font-semibold" : "text-zinc-400 hover:text-zinc-200"}`,
                            children: [_, "x"],
                          },
                          _,
                        ),
                      ),
                    }),
                    s.jsxs("button", {
                      onClick: () => B(_e.id),
                      className: `px-2 py-0.5 rounded text-[11px] font-medium flex items-center gap-1 transition ${_e.deleted ? "bg-amber-500/20 text-amber-300 border border-amber-500/40" : "bg-rose-500/20 text-rose-300 hover:bg-rose-500/30 border border-rose-500/30"}`,
                      title: "删除该切分片段后，播放与导出会自动跳过这段时间",
                      children: [
                        s.jsx(gc, { className: "w-3 h-3" }),
                        _e.deleted ? "恢复此片段" : "跳过/删除此片段",
                      ],
                    }),
                  ],
                })
              : ye
                ? s.jsxs("div", {
                    className:
                      "flex items-center gap-3 bg-[#191d26] border border-indigo-500/40 px-3 py-1 rounded-lg text-xs",
                    children: [
                      s.jsxs("span", {
                        className:
                          "text-indigo-300 font-medium flex items-center gap-1",
                        children: [
                          s.jsx(vc, { className: "w-3.5 h-3.5" }),
                          "缩放 (",
                          ye.startTime.toFixed(1),
                          "s -",
                          " ",
                          ye.endTime.toFixed(1),
                          "s)",
                        ],
                      }),
                      s.jsxs("div", {
                        className: "flex items-center gap-1.5",
                        children: [
                          s.jsx("span", {
                            className: "text-zinc-400",
                            children: "倍率",
                          }),
                          s.jsx("input", {
                            type: "range",
                            min: 1.2,
                            max: 3.2,
                            step: 0.05,
                            value: ye.scale,
                            onChange: (_) =>
                              te(ye.id, { scale: parseFloat(_.target.value) }),
                            className: "w-20 accent-indigo-500 cursor-pointer",
                          }),
                          s.jsxs("span", {
                            className: "font-mono text-indigo-300 w-9",
                            children: [ye.scale.toFixed(1), "x"],
                          }),
                        ],
                      }),
                      s.jsxs("div", {
                        className:
                          "flex items-center gap-1 bg-[#12151c] p-0.5 rounded border border-[#272c3a]",
                        children: [
                          s.jsx("button", {
                            onClick: () => te(ye.id, { mode: "follow-cursor" }),
                            className: `px-2 py-0.5 rounded text-[11px] transition ${ye.mode === "follow-cursor" ? "bg-indigo-600 text-white" : "text-zinc-400 hover:text-zinc-200"}`,
                            children: "跟随光标",
                          }),
                          s.jsxs("button", {
                            onClick: () => te(ye.id, { mode: "manual" }),
                            className: `px-2 py-0.5 rounded text-[11px] transition flex items-center gap-1 ${ye.mode === "manual" ? "bg-indigo-600 text-white" : "text-zinc-400 hover:text-zinc-200"}`,
                            title: "点击上方预览画面可直接指定固定缩放焦点",
                            children: [
                              s.jsx(Tc, { className: "w-3 h-3" }),
                              "固定焦点",
                            ],
                          }),
                        ],
                      }),
                      s.jsx("button", {
                        onClick: () => ce(ye.id),
                        className:
                          "text-rose-400 hover:text-rose-300 p-1 rounded hover:bg-rose-500/10 transition",
                        title: "删除此缩放块 (Delete)",
                        children: s.jsx(gc, { className: "w-3.5 h-3.5" }),
                      }),
                    ],
                  })
                : s.jsxs("div", {
                    className: "text-xs text-zinc-400 truncate",
                    children: [
                      "按 ",
                      s.jsx("span", {
                        className: "text-amber-300 font-mono",
                        children: "S",
                      }),
                      " ",
                      "键在当前帧切分视频并单独调节片段倍速 · 点击绿色片段调倍速 · 点击紫色块调缩放",
                    ],
                  }),
            s.jsxs("div", {
              className: "flex items-center gap-2 shrink-0",
              children: [
                s.jsxs("button", {
                  onClick: ke,
                  className:
                    "flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-[#1e222d] hover:bg-[#272c3a] border border-[#2e3446] text-xs font-medium text-zinc-200 transition",
                  children: [
                    s.jsx(Df, { className: "w-3.5 h-3.5 text-indigo-400" }),
                    "添加缩放",
                  ],
                }),
                s.jsxs("button", {
                  onClick: Be,
                  className:
                    "flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-indigo-500/15 hover:bg-indigo-500/25 border border-indigo-500/30 text-xs font-medium text-indigo-300 transition",
                  title: "根据录制的鼠标点击事件重新自动生成平滑缩放块",
                  children: [
                    s.jsx(Bs, { className: "w-3.5 h-3.5 text-indigo-400" }),
                    "智能缩放",
                  ],
                }),
              ],
            }),
          ],
        }),
        s.jsxs("div", {
          ref: Re,
          onMouseDown: (_) => {
            _.target.dataset.stopTrack ||
              (b(Ue(_.clientX)),
              Ae({
                type: "playhead",
                initialX: _.clientX,
                initialStart: 0,
                initialEnd: 0,
              }));
          },
          className:
            "relative flex-1 bg-[#0d0f14] border border-[#222632] rounded-xl overflow-hidden flex flex-col justify-between px-0 py-2 cursor-pointer",
          children: [
            s.jsx("div", {
              className:
                "relative h-5 border-b border-[#1c202b] flex items-center text-[10px] font-mono text-zinc-500 pointer-events-none",
              children: Array.from({ length: 11 }).map((_, ie) => {
                const z = ie * 10,
                  Q = ((me * ie) / 10).toFixed(1);
                return s.jsxs(
                  "div",
                  {
                    style: { left: `${z}%` },
                    className:
                      "absolute top-0 bottom-0 flex flex-col items-start",
                    children: [
                      s.jsx("div", {
                        className: "h-1.5 border-l border-zinc-700",
                      }),
                      s.jsxs("span", { className: "ml-1", children: [Q, "s"] }),
                    ],
                  },
                  ie,
                );
              }),
            }),
            s.jsxs("div", {
              className:
                "relative h-12 my-1 mx-0 flex items-center bg-[#10131b]",
              children: [
                h.map((_, ie) => {
                  const z = (_.startTime / me) * 100,
                    Q = Math.max(0.8, ((_.endTime - _.startTime) / me) * 100),
                    L = _.id === I;
                  return s.jsxs(
                    "div",
                    {
                      "data-stop-track": "true",
                      onClick: (c) => {
                        (c.stopPropagation(), oe(null), H(_.id));
                      },
                      style: { left: `${z}%`, width: `${Q}%` },
                      className: `absolute top-1 bottom-1 rounded-md border transition flex items-center justify-between px-2.5 overflow-hidden ${_.deleted ? "bg-rose-950/30 border-rose-500/30 opacity-45 line-through" : L ? "bg-emerald-500/30 border-emerald-400 shadow-[0_0_12px_rgba(16,185,129,0.28)] z-10" : "bg-emerald-500/18 border-emerald-500/40 hover:bg-emerald-500/25"}`,
                      children: [
                        s.jsxs("div", {
                          className:
                            "flex items-center gap-1.5 text-xs font-medium text-emerald-200 truncate pointer-events-none",
                          children: [
                            s.jsx(hc, {
                              className: "w-3 h-3 text-emerald-400 shrink-0",
                            }),
                            s.jsxs("span", {
                              className: "truncate",
                              children: [
                                "片段 #",
                                ie + 1,
                                " (",
                                _.startTime.toFixed(1),
                                "s-",
                                _.endTime.toFixed(1),
                                "s)",
                              ],
                            }),
                          ],
                        }),
                        s.jsx("div", {
                          className:
                            "flex items-center gap-1.5 shrink-0 pointer-events-none",
                          children: _.deleted
                            ? s.jsx("span", {
                                className:
                                  "px-1.5 py-0.5 rounded bg-rose-500/30 text-rose-200 text-[10px] font-semibold",
                                children: "已跳过",
                              })
                            : s.jsxs("span", {
                                className: `px-1.5 py-0.5 rounded text-[10px] font-mono font-semibold ${_.speed !== 1 ? "bg-amber-400 text-black" : "bg-black/40 text-emerald-300 border border-emerald-500/30"}`,
                                children: [_.speed, "x 倍速"],
                              }),
                        }),
                      ],
                    },
                    _.id,
                  );
                }),
                xe.map((_, ie) => {
                  const z = Math.max(0, Math.min(100, (_.t / 1e3 / me) * 100));
                  return s.jsx(
                    "div",
                    {
                      style: { left: `${z}%` },
                      title: `鼠标点击 @ ${(_.t / 1e3).toFixed(2)}s`,
                      className:
                        "absolute top-1.5 w-2 h-2 rounded-full bg-amber-400 shadow-[0_0_6px_#fbbf24] pointer-events-none z-20",
                    },
                    ie,
                  );
                }),
                s.jsx("div", {
                  "data-stop-track": "true",
                  onMouseDown: (_) => {
                    (_.stopPropagation(),
                      Ae({
                        type: "trim-left",
                        initialX: _.clientX,
                        initialStart: d,
                        initialEnd: k,
                      }));
                  },
                  style: { left: `${(d / me) * 100}%` },
                  className:
                    "absolute top-0 bottom-0 w-2 bg-emerald-400 hover:bg-emerald-300 cursor-ew-resize z-20 flex items-center justify-center rounded-l",
                  title: "拖拽裁切整段起点",
                  children: s.jsx("div", {
                    className: "w-0.5 h-4 bg-black/70 rounded",
                  }),
                }),
                s.jsx("div", {
                  "data-stop-track": "true",
                  onMouseDown: (_) => {
                    (_.stopPropagation(),
                      Ae({
                        type: "trim-right",
                        initialX: _.clientX,
                        initialStart: d,
                        initialEnd: k,
                      }));
                  },
                  style: { left: `calc(${(k / me) * 100}% - 8px)` },
                  className:
                    "absolute top-0 bottom-0 w-2 bg-emerald-400 hover:bg-emerald-300 cursor-ew-resize z-20 flex items-center justify-center rounded-r",
                  title: "拖拽裁切整段终点",
                  children: s.jsx("div", {
                    className: "w-0.5 h-4 bg-black/70 rounded",
                  }),
                }),
              ],
            }),
            s.jsxs("div", {
              className:
                "relative h-12 bg-[#12151e] border-t border-[#1d2130] flex items-center",
              children: [
                s.jsx("span", {
                  className:
                    "ml-3 text-[11px] text-zinc-500 pointer-events-none",
                  children: "ZOOM 镜头轨道",
                }),
                A.map((_) => {
                  const ie = (_.startTime / me) * 100,
                    z = Math.max(1.5, ((_.endTime - _.startTime) / me) * 100),
                    Q = _.id === g;
                  return s.jsxs(
                    "div",
                    {
                      "data-stop-track": "true",
                      onMouseDown: (L) => {
                        (L.stopPropagation(),
                          H(null),
                          oe(_.id),
                          Ae({
                            type: "seg-move",
                            segId: _.id,
                            initialX: L.clientX,
                            initialStart: _.startTime,
                            initialEnd: _.endTime,
                          }));
                      },
                      style: { left: `${ie}%`, width: `${z}%` },
                      className: `absolute top-1.5 bottom-1.5 rounded-lg border transition flex items-center justify-between px-2 cursor-grab active:cursor-grabbing ${Q ? "bg-indigo-600/45 border-indigo-400 shadow-[0_0_15px_rgba(99,102,241,0.35)] z-10" : "bg-indigo-500/25 border-indigo-500/50 hover:bg-indigo-500/35"}`,
                      children: [
                        s.jsx("div", {
                          "data-stop-track": "true",
                          onMouseDown: (L) => {
                            (L.stopPropagation(),
                              H(null),
                              oe(_.id),
                              Ae({
                                type: "seg-left",
                                segId: _.id,
                                initialX: L.clientX,
                                initialStart: _.startTime,
                                initialEnd: _.endTime,
                              }));
                          },
                          className:
                            "absolute left-0 top-0 bottom-0 w-2 cursor-ew-resize hover:bg-indigo-300/50 rounded-l-lg",
                        }),
                        s.jsxs("div", {
                          className:
                            "flex items-center gap-1.5 overflow-hidden pointer-events-none",
                          children: [
                            s.jsx(vc, {
                              className: "w-3.5 h-3.5 text-indigo-300 shrink-0",
                            }),
                            s.jsxs("span", {
                              className:
                                "text-[11px] font-semibold text-indigo-100 truncate",
                              children: [
                                _.scale.toFixed(1),
                                "x ·",
                                " ",
                                _.mode === "follow-cursor"
                                  ? "跟随鼠标"
                                  : "固定焦点",
                              ],
                            }),
                          ],
                        }),
                        s.jsx("div", {
                          "data-stop-track": "true",
                          onMouseDown: (L) => {
                            (L.stopPropagation(),
                              H(null),
                              oe(_.id),
                              Ae({
                                type: "seg-right",
                                segId: _.id,
                                initialX: L.clientX,
                                initialStart: _.startTime,
                                initialEnd: _.endTime,
                              }));
                          },
                          className:
                            "absolute right-0 top-0 bottom-0 w-2 cursor-ew-resize hover:bg-indigo-300/50 rounded-r-lg",
                        }),
                      ],
                    },
                    _.id,
                  );
                }),
              ],
            }),
            s.jsx("div", {
              style: { left: `${(a / me) * 100}%` },
              className:
                "absolute top-0 bottom-0 w-0.5 bg-rose-500 pointer-events-none z-30",
              children: s.jsx("div", {
                className:
                  "w-3 h-3 -ml-[5px] bg-rose-500 rotate-45 rounded-xs shadow",
              }),
            }),
          ],
        }),
      ],
    });
  },
  qf = ({
    config: u,
    hasWebcamStream: a,
    onChange: d,
    onToggleWebcamDevice: k,
  }) =>
    s.jsxs("aside", {
      className:
        "w-80 bg-[#12141a] border-l border-[#232733] flex flex-col overflow-y-auto p-4 space-y-6 select-none",
      children: [
        s.jsxs("section", {
          className: "space-y-3",
          children: [
            s.jsxs("div", {
              className: "flex items-center justify-between",
              children: [
                s.jsxs("h3", {
                  className:
                    "text-xs font-semibold uppercase tracking-wider text-zinc-400 flex items-center gap-1.5",
                  children: [
                    s.jsx(_f, { className: "w-3.5 h-3.5 text-indigo-400" }),
                    "画布背景 (Wallpaper)",
                  ],
                }),
                s.jsx("span", {
                  className: "text-[11px] text-zinc-500",
                  children: "macOS Presets",
                }),
              ],
            }),
            s.jsx("div", {
              className: "grid grid-cols-4 gap-2",
              children: Ws.map((v) => {
                const h = u.wallpaperId === v.id,
                  I =
                    v.id === "custom-solid"
                      ? { background: u.customColor }
                      : {
                          background: `linear-gradient(${v.angle}deg, ${v.stops[0]}, ${v.stops[1]}, ${v.stops[2]})`,
                        };
                return s.jsx(
                  "button",
                  {
                    onClick: () => d({ wallpaperId: v.id }),
                    title: v.name,
                    style: I,
                    className: `h-11 rounded-lg border transition relative overflow-hidden ${h ? "border-white ring-2 ring-indigo-500/70 scale-[1.03]" : "border-white/15 hover:border-white/40"}`,
                    children: s.jsx("span", {
                      className: "sr-only",
                      children: v.name,
                    }),
                  },
                  v.id,
                );
              }),
            }),
            u.wallpaperId === "custom-solid" &&
              s.jsxs("div", {
                className:
                  "flex items-center justify-between bg-[#181b23] px-3 py-2 rounded-lg border border-[#262b38]",
                children: [
                  s.jsx("span", {
                    className: "text-xs text-zinc-300",
                    children: "自定义背景色",
                  }),
                  s.jsx("input", {
                    type: "color",
                    value: u.customColor,
                    onChange: (v) => d({ customColor: v.target.value }),
                    className:
                      "w-7 h-7 rounded cursor-pointer bg-transparent border-0",
                  }),
                ],
              }),
          ],
        }),
        s.jsxs("section", {
          className: "space-y-3 pt-2 border-t border-[#1e222d]",
          children: [
            s.jsxs("h3", {
              className:
                "text-xs font-semibold uppercase tracking-wider text-zinc-400 flex items-center gap-1.5",
              children: [
                s.jsx(Tf, { className: "w-3.5 h-3.5 text-indigo-400" }),
                "边框与比例 (Frame & Aspect)",
              ],
            }),
            s.jsx("div", {
              className:
                "grid grid-cols-5 gap-1.5 bg-[#181b23] p-1 rounded-lg border border-[#242936]",
              children: ["16:9", "9:16", "1:1", "4:3", "original"].map((v) =>
                s.jsx(
                  "button",
                  {
                    onClick: () => d({ aspectRatio: v }),
                    className: `py-1 rounded text-[11px] font-medium transition ${u.aspectRatio === v ? "bg-indigo-600 text-white shadow" : "text-zinc-400 hover:text-zinc-200"}`,
                    children: v === "original" ? "原比例" : v,
                  },
                  v,
                ),
              ),
            }),
            s.jsxs("div", {
              className: "space-y-2.5 text-xs",
              children: [
                s.jsxs("div", {
                  children: [
                    s.jsxs("div", {
                      className: "flex justify-between text-zinc-400 mb-1",
                      children: [
                        s.jsx("span", { children: "内边距 (Padding)" }),
                        s.jsxs("span", {
                          className: "font-mono text-zinc-300",
                          children: [u.padding, "px"],
                        }),
                      ],
                    }),
                    s.jsx("input", {
                      type: "range",
                      min: 0,
                      max: 160,
                      value: u.padding,
                      onChange: (v) => d({ padding: Number(v.target.value) }),
                      className: "w-full accent-indigo-500 cursor-pointer",
                    }),
                  ],
                }),
                s.jsxs("div", {
                  children: [
                    s.jsxs("div", {
                      className: "flex justify-between text-zinc-400 mb-1",
                      children: [
                        s.jsx("span", { children: "画面圆角 (Corner Radius)" }),
                        s.jsxs("span", {
                          className: "font-mono text-zinc-300",
                          children: [u.borderRadius, "px"],
                        }),
                      ],
                    }),
                    s.jsx("input", {
                      type: "range",
                      min: 0,
                      max: 44,
                      value: u.borderRadius,
                      onChange: (v) =>
                        d({ borderRadius: Number(v.target.value) }),
                      className: "w-full accent-indigo-500 cursor-pointer",
                    }),
                  ],
                }),
                s.jsxs("div", {
                  children: [
                    s.jsxs("div", {
                      className: "flex justify-between text-zinc-400 mb-1",
                      children: [
                        s.jsx("span", { children: "立体阴影 (Shadow Depth)" }),
                        s.jsxs("span", {
                          className: "font-mono text-zinc-300",
                          children: [u.shadowIntensity, "%"],
                        }),
                      ],
                    }),
                    s.jsx("input", {
                      type: "range",
                      min: 0,
                      max: 100,
                      value: u.shadowIntensity,
                      onChange: (v) =>
                        d({ shadowIntensity: Number(v.target.value) }),
                      className: "w-full accent-indigo-500 cursor-pointer",
                    }),
                  ],
                }),
              ],
            }),
            s.jsxs("div", {
              className: "grid grid-cols-2 gap-2 pt-1",
              children: [
                s.jsxs("label", {
                  className:
                    "flex items-center gap-2 text-xs text-zinc-300 bg-[#181b23] px-2.5 py-2 rounded-lg border border-[#242936] cursor-pointer",
                  children: [
                    s.jsx("input", {
                      type: "checkbox",
                      checked: u.insetBorder,
                      onChange: (v) => d({ insetBorder: v.target.checked }),
                      className: "accent-indigo-500 rounded",
                    }),
                    s.jsx("span", { children: "玻璃高光边" }),
                  ],
                }),
                s.jsxs("label", {
                  className:
                    "flex items-center gap-2 text-xs text-zinc-300 bg-[#181b23] px-2.5 py-2 rounded-lg border border-[#242936] cursor-pointer",
                  children: [
                    s.jsx("input", {
                      type: "checkbox",
                      checked: u.macosHeader,
                      onChange: (v) => d({ macosHeader: v.target.checked }),
                      className: "accent-indigo-500 rounded",
                    }),
                    s.jsx("span", { children: "macOS 顶栏" }),
                  ],
                }),
              ],
            }),
          ],
        }),
        s.jsxs("section", {
          className: "space-y-3 pt-2 border-t border-[#1e222d]",
          children: [
            s.jsxs("h3", {
              className:
                "text-xs font-semibold uppercase tracking-wider text-zinc-400 flex items-center gap-1.5",
              children: [
                s.jsx(Bs, { className: "w-3.5 h-3.5 text-indigo-400" }),
                "弹簧物理推镜 (Spring Physics)",
              ],
            }),
            s.jsx("div", {
              className: "grid grid-cols-2 gap-1.5",
              children: Object.keys(Hs).map((v) =>
                s.jsx(
                  "button",
                  {
                    onClick: () => d({ springPreset: v }),
                    className: `px-2.5 py-1.5 rounded-lg border text-xs font-medium transition text-left ${u.springPreset === v ? "bg-indigo-600/25 border-indigo-500 text-indigo-200" : "bg-[#181b23] border-[#242936] text-zinc-400 hover:text-zinc-200"}`,
                    children: Hs[v].label,
                  },
                  v,
                ),
              ),
            }),
          ],
        }),
        s.jsxs("section", {
          className: "space-y-3 pt-2 border-t border-[#1e222d]",
          children: [
            s.jsxs("h3", {
              className:
                "text-xs font-semibold uppercase tracking-wider text-zinc-400 flex items-center gap-1.5",
              children: [
                s.jsx(zf, { className: "w-3.5 h-3.5 text-indigo-400" }),
                "光标与点击动效 (Cursor & Ripple)",
              ],
            }),
            s.jsxs("div", {
              className: "space-y-2 text-xs",
              children: [
                s.jsxs("div", {
                  className: "flex justify-between text-zinc-400",
                  children: [
                    s.jsx("span", { children: "平滑光标大小 (Custom Cursor)" }),
                    s.jsx("span", {
                      className: "font-mono text-zinc-300",
                      children:
                        u.cursorScale === 0
                          ? "关闭"
                          : `${u.cursorScale.toFixed(1)}x`,
                    }),
                  ],
                }),
                s.jsx("input", {
                  type: "range",
                  min: 0,
                  max: 2.5,
                  step: 0.1,
                  value: u.cursorScale,
                  onChange: (v) =>
                    d({ cursorScale: parseFloat(v.target.value) }),
                  className: "w-full accent-indigo-500 cursor-pointer",
                }),
              ],
            }),
            s.jsxs("div", {
              className: "grid grid-cols-2 gap-2",
              children: [
                s.jsxs("label", {
                  className:
                    "flex items-center gap-2 text-xs text-zinc-300 bg-[#181b23] px-2.5 py-2 rounded-lg border border-[#242936] cursor-pointer",
                  children: [
                    s.jsx("input", {
                      type: "checkbox",
                      checked: u.showClickRipple,
                      onChange: (v) => d({ showClickRipple: v.target.checked }),
                      className: "accent-indigo-500 rounded",
                    }),
                    s.jsx("span", { children: "点击波纹环" }),
                  ],
                }),
                s.jsxs("label", {
                  className:
                    "flex items-center gap-2 text-xs text-zinc-300 bg-[#181b23] px-2.5 py-2 rounded-lg border border-[#242936] cursor-pointer",
                  children: [
                    s.jsx("input", {
                      type: "checkbox",
                      checked: u.smoothCursorMove,
                      onChange: (v) =>
                        d({ smoothCursorMove: v.target.checked }),
                      className: "accent-indigo-500 rounded",
                    }),
                    s.jsx("span", { children: "轨迹物理平滑" }),
                  ],
                }),
              ],
            }),
          ],
        }),
        s.jsxs("section", {
          className: "space-y-3 pt-2 border-t border-[#1e222d]",
          children: [
            s.jsxs("div", {
              className: "flex items-center justify-between",
              children: [
                s.jsxs("h3", {
                  className:
                    "text-xs font-semibold uppercase tracking-wider text-zinc-400 flex items-center gap-1.5",
                  children: [
                    s.jsx(jc, { className: "w-3.5 h-3.5 text-indigo-400" }),
                    "摄像头画中画 (Webcam PiP)",
                  ],
                }),
                s.jsx("button", {
                  onClick: k,
                  className: `px-2 py-0.5 rounded text-[11px] font-medium transition ${a ? "bg-emerald-500/20 text-emerald-300 border border-emerald-500/40" : "bg-[#1c202a] text-zinc-300 border border-[#2b3140] hover:bg-[#252a37]"}`,
                  children: a ? "已开启摄像头" : "开启摄像头",
                }),
              ],
            }),
            a &&
              s.jsxs("div", {
                className: "space-y-2.5 text-xs",
                children: [
                  s.jsx("div", {
                    className:
                      "grid grid-cols-4 gap-1 bg-[#181b23] p-1 rounded-lg border border-[#242936]",
                    children: [
                      ["bottom-right", "右下"],
                      ["bottom-left", "左下"],
                      ["top-right", "右上"],
                      ["top-left", "左上"],
                    ].map(([v, h]) =>
                      s.jsx(
                        "button",
                        {
                          onClick: () => d({ webcamCorner: v }),
                          className: `py-1 rounded text-[11px] transition ${u.webcamCorner === v ? "bg-indigo-600 text-white" : "text-zinc-400 hover:text-zinc-200"}`,
                          children: h,
                        },
                        v,
                      ),
                    ),
                  }),
                  s.jsx("div", {
                    className:
                      "grid grid-cols-3 gap-1 bg-[#181b23] p-1 rounded-lg border border-[#242936]",
                    children: [
                      ["circle", "圆形"],
                      ["rounded", "横版圆角"],
                      ["square", "方角"],
                    ].map(([v, h]) =>
                      s.jsx(
                        "button",
                        {
                          onClick: () => d({ webcamShape: v }),
                          className: `py-1 rounded text-[11px] transition ${u.webcamShape === v ? "bg-indigo-600 text-white" : "text-zinc-400 hover:text-zinc-200"}`,
                          children: h,
                        },
                        v,
                      ),
                    ),
                  }),
                  s.jsxs("div", {
                    children: [
                      s.jsxs("div", {
                        className: "flex justify-between text-zinc-400 mb-1",
                        children: [
                          s.jsx("span", { children: "画中画尺寸" }),
                          s.jsxs("span", {
                            className: "font-mono text-zinc-300",
                            children: [u.webcamSize, "px"],
                          }),
                        ],
                      }),
                      s.jsx("input", {
                        type: "range",
                        min: 120,
                        max: 340,
                        value: u.webcamSize,
                        onChange: (v) =>
                          d({ webcamSize: Number(v.target.value) }),
                        className: "w-full accent-indigo-500 cursor-pointer",
                      }),
                    ],
                  }),
                  s.jsxs("label", {
                    className:
                      "flex items-center gap-2 text-xs text-zinc-300 bg-[#181b23] px-2.5 py-2 rounded-lg border border-[#242936] cursor-pointer",
                    children: [
                      s.jsx("input", {
                        type: "checkbox",
                        checked: u.webcamShrinkOnZoom,
                        onChange: (v) =>
                          d({ webcamShrinkOnZoom: v.target.checked }),
                        className: "accent-indigo-500 rounded",
                      }),
                      s.jsx("span", { children: "镜头放大时自动缩小避让" }),
                    ],
                  }),
                ],
              }),
          ],
        }),
        s.jsxs("section", {
          className: "space-y-2.5 pt-2 border-t border-[#1e222d]",
          children: [
            s.jsxs("h3", {
              className:
                "text-xs font-semibold uppercase tracking-wider text-zinc-400 flex items-center gap-1.5",
              children: [
                s.jsx(bc, { className: "w-3.5 h-3.5 text-indigo-400" }),
                "全局倍速与音频 (Speed & Audio)",
              ],
            }),
            s.jsx("div", {
              className:
                "grid grid-cols-4 gap-1.5 bg-[#181b23] p-1 rounded-lg border border-[#242936]",
              children: [1, 1.25, 1.5, 2].map((v) =>
                s.jsxs(
                  "button",
                  {
                    onClick: () => d({ playbackSpeed: v }),
                    className: `py-1 rounded text-xs font-mono transition ${u.playbackSpeed === v ? "bg-indigo-600 text-white" : "text-zinc-400 hover:text-zinc-200"}`,
                    children: [v, "x"],
                  },
                  v,
                ),
              ),
            }),
            s.jsxs("div", {
              className: "grid grid-cols-2 gap-2 pt-1",
              children: [
                s.jsxs("label", {
                  className:
                    "flex items-center gap-2 text-xs text-zinc-300 bg-[#181b23] px-2.5 py-2 rounded-lg border border-[#242936] cursor-pointer",
                  children: [
                    s.jsx("input", {
                      type: "checkbox",
                      checked: !(u.audioMuted ?? !1),
                      onChange: (v) => d({ audioMuted: !v.target.checked }),
                      className: "accent-indigo-500 rounded",
                    }),
                    s.jsx("span", { children: "导出包含音轨" }),
                  ],
                }),
                s.jsxs("label", {
                  className:
                    "flex items-center gap-2 text-xs text-zinc-300 bg-[#181b23] px-2.5 py-2 rounded-lg border border-[#242936] cursor-pointer",
                  children: [
                    s.jsx("input", {
                      type: "checkbox",
                      checked: u.preservePitch ?? !0,
                      onChange: (v) => d({ preservePitch: v.target.checked }),
                      className: "accent-indigo-500 rounded",
                    }),
                    s.jsx("span", { children: "变速保持原声调" }),
                  ],
                }),
              ],
            }),
          ],
        }),
      ],
    }),
  Jf = ({
    isOpen: u,
    sources: a,
    loading: d,
    error: k,
    micEnabled: v,
    webcamEnabled: h,
    onRefresh: I,
    onToggleMic: A,
    onToggleWebcam: g,
    onSelectSourceAndRecord: F,
    onBrowserFallbackRecord: b,
    onClose: C,
  }) => {
    const [R, H] = M.useState("screen");
    if (!u) return null;
    const pe = a.filter((O) => (R === "screen" ? O.isScreen : !O.isScreen));
    return s.jsx("div", {
      className:
        "fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-6 select-none",
      children: s.jsxs("div", {
        className:
          "w-full max-w-3xl bg-[#14171f] border border-[#282d3e] rounded-2xl shadow-2xl overflow-hidden flex flex-col max-h-[85vh]",
        children: [
          s.jsxs("div", {
            className:
              "flex items-center justify-between px-6 py-4 border-b border-[#222634]",
            children: [
              s.jsxs("div", {
                children: [
                  s.jsxs("h2", {
                    className:
                      "text-base font-semibold text-zinc-100 flex items-center gap-2",
                    children: [
                      s.jsx(Cf, {
                        className: "w-4 h-4 text-rose-500 animate-pulse",
                      }),
                      "选择录制目标 (自动启用 macOS 原生鼠标点击追踪)",
                    ],
                  }),
                  s.jsx("p", {
                    className: "text-xs text-zinc-400 mt-0.5",
                    children:
                      "录制期间你在屏幕上的每次鼠标点击都会被原生 Swift 追踪器捕获并自动生成丝滑缩放镜头",
                  }),
                ],
              }),
              s.jsx("button", {
                onClick: C,
                className:
                  "p-1.5 rounded-lg text-zinc-400 hover:text-zinc-200 hover:bg-[#1f2430] transition",
                children: s.jsx(Xs, { className: "w-4 h-4" }),
              }),
            ],
          }),
          s.jsxs("div", {
            className:
              "flex items-center justify-between px-6 py-3 bg-[#101219] border-b border-[#1f2330]",
            children: [
              s.jsxs("div", {
                className: "flex items-center gap-2",
                children: [
                  s.jsxs("button", {
                    onClick: () => H("screen"),
                    className: `flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition ${R === "screen" ? "bg-indigo-600 text-white" : "bg-[#1a1e29] text-zinc-400 hover:text-zinc-200"}`,
                    children: [
                      s.jsx(zc, { className: "w-3.5 h-3.5" }),
                      "整个屏幕 (",
                      a.filter((O) => O.isScreen).length,
                      ")",
                    ],
                  }),
                  s.jsxs("button", {
                    onClick: () => H("window"),
                    className: `flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition ${R === "window" ? "bg-indigo-600 text-white" : "bg-[#1a1e29] text-zinc-400 hover:text-zinc-200"}`,
                    children: [
                      s.jsx(Cc, { className: "w-3.5 h-3.5" }),
                      "应用窗口 (",
                      a.filter((O) => !O.isScreen).length,
                      ")",
                    ],
                  }),
                  s.jsx("button", {
                    onClick: I,
                    className:
                      "p-1.5 rounded-lg bg-[#1a1e29] hover:bg-[#232836] text-zinc-300 transition",
                    title: "刷新列表",
                    children: s.jsx(Ff, {
                      className: `w-3.5 h-3.5 ${d ? "animate-spin" : ""}`,
                    }),
                  }),
                ],
              }),
              s.jsxs("div", {
                className: "flex items-center gap-2",
                children: [
                  s.jsxs("button", {
                    onClick: A,
                    className: `flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium border transition ${v ? "bg-emerald-500/20 border-emerald-500/40 text-emerald-300" : "bg-[#181b24] border-[#262b38] text-zinc-400"}`,
                    children: [
                      s.jsx(Pc, { className: "w-3.5 h-3.5" }),
                      v ? "麦克风已开启" : "麦克风关闭",
                    ],
                  }),
                  s.jsxs("button", {
                    onClick: g,
                    className: `flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium border transition ${h ? "bg-indigo-500/20 border-indigo-500/40 text-indigo-300" : "bg-[#181b24] border-[#262b38] text-zinc-400"}`,
                    children: [
                      s.jsx(jc, { className: "w-3.5 h-3.5" }),
                      h ? "摄像头画中画开启" : "摄像头关闭",
                    ],
                  }),
                ],
              }),
            ],
          }),
          s.jsxs("div", {
            className: "p-6 overflow-y-auto flex-1",
            children: [
              k &&
                s.jsxs("div", {
                  className:
                    "mb-4 p-4 rounded-xl bg-amber-500/10 border border-amber-500/30 text-amber-200 text-xs flex items-start justify-between gap-4",
                  children: [
                    s.jsxs("div", {
                      className: "flex items-start gap-2.5",
                      children: [
                        s.jsx(Wf, {
                          className: "w-4 h-4 text-amber-400 shrink-0 mt-0.5",
                        }),
                        s.jsxs("div", {
                          children: [
                            s.jsxs("div", {
                              className: "font-semibold mb-1",
                              children: ["提示：", k],
                            }),
                            s.jsx("div", {
                              className: "text-amber-300/80",
                              children:
                                "若 macOS 尚未向 Electron 授予屏幕录制权限，可前往「系统设置 → 隐私与安全性 → 屏幕与系统音频录制」开启，或者点击右侧按钮使用系统级选择器。",
                            }),
                          ],
                        }),
                      ],
                    }),
                    s.jsx("button", {
                      onClick: b,
                      className:
                        "px-3 py-1.5 rounded-lg bg-amber-500 text-black font-semibold shrink-0 hover:bg-amber-400 transition",
                      children: "调用系统录制选择器",
                    }),
                  ],
                }),
              d
                ? s.jsx("div", {
                    className:
                      "h-52 flex items-center justify-center text-sm text-zinc-400",
                    children: "正在读取 macOS 桌面与窗口画面源...",
                  })
                : pe.length === 0
                  ? s.jsxs("div", {
                      className:
                        "h-52 flex flex-col items-center justify-center gap-3 text-sm text-zinc-400",
                      children: [
                        s.jsxs("span", {
                          children: [
                            "未找到可用的",
                            R === "screen" ? "屏幕" : "窗口",
                            "源",
                          ],
                        }),
                        s.jsx("button", {
                          onClick: b,
                          className:
                            "px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-medium transition",
                          children: "直接调起系统屏幕选择器开始录制",
                        }),
                      ],
                    })
                  : s.jsx("div", {
                      className: "grid grid-cols-3 gap-4",
                      children: pe.map((O) =>
                        s.jsxs(
                          "button",
                          {
                            onClick: () => F(O),
                            className:
                              "group bg-[#1a1e29] hover:bg-[#222736] border border-[#2a3042] hover:border-indigo-500 rounded-xl p-2.5 text-left transition flex flex-col",
                            children: [
                              s.jsxs("div", {
                                className:
                                  "relative aspect-video bg-black rounded-lg overflow-hidden mb-2.5 border border-white/5",
                                children: [
                                  s.jsx("img", {
                                    src: O.thumbnail,
                                    alt: O.name,
                                    className:
                                      "w-full h-full object-cover group-hover:scale-[1.03] transition duration-200",
                                  }),
                                  s.jsx("div", {
                                    className:
                                      "absolute inset-0 bg-indigo-600/0 group-hover:bg-indigo-600/20 transition flex items-center justify-center",
                                    children: s.jsx("span", {
                                      className:
                                        "opacity-0 group-hover:opacity-100 px-3 py-1 rounded-full bg-rose-600 text-white text-xs font-semibold shadow-lg transition",
                                      children: "点击立即开始录制",
                                    }),
                                  }),
                                ],
                              }),
                              s.jsxs("div", {
                                className: "flex items-center gap-2",
                                children: [
                                  O.appIcon &&
                                    s.jsx("img", {
                                      src: O.appIcon,
                                      alt: "",
                                      className: "w-4 h-4 rounded shrink-0",
                                    }),
                                  s.jsx("span", {
                                    className:
                                      "text-xs font-medium text-zinc-200 truncate",
                                    children: O.name,
                                  }),
                                ],
                              }),
                            ],
                          },
                          O.id,
                        ),
                      ),
                    }),
            ],
          }),
        ],
      }),
    });
  },
  ep = () => {
    var L;
    const [u, a] = M.useState("display"),
      [d, k] = M.useState(!1),
      [v, h] = M.useState(!1),
      [I, A] = M.useState(!1),
      [g, F] = M.useState([]),
      [b, C] = M.useState(""),
      [R, H] = M.useState(null),
      [pe, O] = M.useState(!1),
      [B, re] = M.useState(!1),
      [oe, ke] = M.useState(!1),
      [te, ce] = M.useState(!1),
      [Be, Re] = M.useState(0),
      [se, Ae] = M.useState(0);
    M.useEffect(() => {
      ((document.body.style.background = "transparent"),
        (document.documentElement.style.background = "transparent"));
    }, []);
    const me = M.useCallback(async () => {
      var y;
      if (!((y = window.studioAPI) != null && y.getSources)) return;
      const c = await window.studioAPI.getSources();
      if (Array.isArray(c)) {
        F(c);
        const q = c.find((ae) => ae.isScreen);
        q && !b && C(q.id);
      }
    }, [b]);
    (M.useEffect(() => {
      me();
    }, [me]),
      M.useEffect(() => {
        var c;
        if ((c = window.studioAPI) != null && c.onAreaSelected)
          return window.studioAPI.onAreaSelected((y) => {
            y && H(y);
          });
      }, []),
      M.useEffect(() => {
        var c;
        if ((c = window.studioAPI) != null && c.onMouseEvent)
          return window.studioAPI.onMouseEvent((y) => {
            y.type === "down" && Ae((q) => q + 1);
          });
      }, []),
      M.useEffect(() => {
        if (!te) {
          Re(0);
          return;
        }
        const c = window.setInterval(() => Re((y) => y + 1), 1e3);
        return () => clearInterval(c);
      }, [te]),
      M.useEffect(() => {
        var y;
        const c = !te && (pe || B || oe);
        (y = window.studioAPI) == null || y.setHudExpanded(c);
      }, [te, pe, B, oe]));
    const ye = async (c) => {
        var y, q, ae;
        if ((a(c), O(!1), re(!1), ke(!1), c === "display")) {
          (H(null),
            await ((y = window.studioAPI) == null ? void 0 : y.clearMask()));
          const he = g.find((we) => we.isScreen);
          he && C(he.id);
        } else
          c === "window"
            ? (H(null),
              await ((q = window.studioAPI) == null ? void 0 : q.clearMask()),
              await me(),
              O(!0))
            : c === "area"
              ? await ((ae = window.studioAPI) == null
                  ? void 0
                  : ae.openAreaSelector(null))
              : c === "device" && re(!0);
      },
      _e = async () => {
        var ae;
        (O(!1), re(!1), ke(!1), Ae(0), ce(!0));
        const c = g.find((he) => he.isScreen),
          y =
            u === "window" && b
              ? g.find((he) => he.id === b) || c
              : c || g.find((he) => he.id === b),
          q = (y == null ? void 0 : y.id) || b;
        await ((ae = window.studioAPI) == null
          ? void 0
          : ae.hudStartRecord({
              mode: u,
              sourceId: q,
              displayId: y == null ? void 0 : y.displayId,
              windowId: y == null ? void 0 : y.windowId,
              windowName:
                (y != null && y.isScreen) || y == null ? void 0 : y.name,
              bounds:
                y && y.screenWidth > 0 && y.screenHeight > 0
                  ? {
                      x: y.boundsX ?? 0,
                      y: y.boundsY ?? 0,
                      width: y.screenWidth,
                      height: y.screenHeight,
                      scaleFactor: y.scaleFactor ?? 2,
                    }
                  : null,
              areaCrop: u === "area" || u === "device" ? R : null,
              cameraEnabled: d,
              micEnabled: v,
              systemAudioEnabled: I,
            }));
      },
      xe = async () => {
        var c, y;
        (ce(!1),
          await ((c = window.studioAPI) == null ? void 0 : c.clearMask()),
          await ((y = window.studioAPI) == null ? void 0 : y.hudStopRecord()));
      },
      Ue = g.filter((c) => !c.isScreen),
      st =
        ((L = Ue.find((c) => c.id === b)) == null ? void 0 : L.name) ||
        "选择窗口",
      _ = (c) => {
        const y = Math.floor(c / 60)
            .toString()
            .padStart(2, "0"),
          q = (c % 60).toString().padStart(2, "0");
        return `${y}:${q}`;
      },
      ie = M.useRef({ active: !1, moved: !1, lastScreenX: 0, lastScreenY: 0 });
    M.useEffect(() => {
      const c = (q) => {
          var we;
          if (!ie.current.active) return;
          const ae = q.screenX - ie.current.lastScreenX,
            he = q.screenY - ie.current.lastScreenY;
          (Math.abs(ae) > 1 || Math.abs(he) > 1) &&
            ((ie.current.moved = !0),
            (ie.current.lastScreenX = q.screenX),
            (ie.current.lastScreenY = q.screenY),
            (we = window.studioAPI) == null || we.moveHud(ae, he));
        },
        y = () => {
          ie.current.active = !1;
        };
      return (
        window.addEventListener("mousemove", c),
        window.addEventListener("mouseup", y),
        () => {
          (window.removeEventListener("mousemove", c),
            window.removeEventListener("mouseup", y));
        }
      );
    }, []);
    const z = (c) => {
        c.button === 0 &&
          (ie.current = {
            active: !0,
            moved: !1,
            lastScreenX: c.screenX,
            lastScreenY: c.screenY,
          });
      },
      Q = (c) => {
        ie.current.moved &&
          (c.stopPropagation(), c.preventDefault(), (ie.current.moved = !1));
      };
    return te
      ? s.jsx("div", {
          className:
            "w-screen h-screen flex items-end justify-center select-none bg-transparent overflow-hidden",
          children: s.jsxs("div", {
            onMouseDown: z,
            onClickCapture: Q,
            className:
              "h-[68px] w-full px-5 rounded-2xl bg-[#323236]/95 backdrop-blur-2xl border border-rose-500/40 flex items-center justify-between text-zinc-100 cursor-grab active:cursor-grabbing",
            children: [
              s.jsxs("div", {
                className: "flex items-center gap-3",
                children: [
                  s.jsx("span", {
                    className: "w-3 h-3 rounded-full bg-rose-500 animate-ping",
                  }),
                  s.jsxs("span", {
                    className: "text-xs font-semibold text-white",
                    children: [
                      "正在录制 (",
                      u.toUpperCase(),
                      R ? ` · ${R.pxW}×${R.pxH}` : "",
                      ")",
                    ],
                  }),
                  s.jsx("span", {
                    className:
                      "text-xs font-mono bg-black/40 px-2.5 py-1 rounded-lg text-rose-300 border border-white/10",
                    children: _(Be),
                  }),
                  s.jsxs("span", {
                    className:
                      "text-xs text-zinc-300 flex items-center gap-1.5 bg-white/5 px-2.5 py-1 rounded-lg",
                    children: [
                      s.jsx(Pf, { className: "w-3.5 h-3.5 text-amber-400" }),
                      "已捕获 ",
                      se,
                      " 次点击自动缩放",
                    ],
                  }),
                ],
              }),
              s.jsx("div", {
                className: "flex items-center gap-2.5 app-no-drag",
                children: s.jsxs("button", {
                  onClick: xe,
                  className:
                    "h-10 px-5 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-semibold flex items-center gap-2 transition",
                  children: [
                    s.jsx(Rc, { className: "w-3.5 h-3.5 fill-white" }),
                    s.jsx("span", { children: "完成并停止录制 (Stop)" }),
                  ],
                }),
              }),
            ],
          }),
        })
      : s.jsxs("div", {
          className:
            "w-screen h-screen flex flex-col justify-end items-center select-none bg-transparent overflow-hidden",
          children: [
            pe &&
              s.jsx("div", {
                className:
                  "mb-2 w-[520px] max-h-44 overflow-y-auto bg-[#2b2b2e]/95 backdrop-blur-2xl border border-white/15 rounded-2xl p-3 grid grid-cols-3 gap-2.5 app-no-drag",
                children:
                  Ue.length === 0
                    ? s.jsx("div", {
                        className:
                          "col-span-3 text-center py-6 text-xs text-zinc-300",
                        children:
                          "未检测到独立窗口，请先打开目标应用或使用 Display / Area 模式",
                      })
                    : Ue.map((c) =>
                        s.jsxs(
                          "button",
                          {
                            onClick: () => {
                              (C(c.id), O(!1));
                            },
                            className: `p-2 rounded-xl border text-left transition flex flex-col gap-1.5 ${b === c.id ? "bg-white/15 border-white/50" : "bg-black/25 border-white/10 hover:border-white/30"}`,
                            children: [
                              s.jsx("img", {
                                src: c.thumbnail,
                                alt: c.name,
                                className:
                                  "w-full h-16 object-cover rounded-lg bg-black",
                              }),
                              s.jsx("span", {
                                className:
                                  "text-[11px] text-zinc-100 truncate font-medium",
                                children: c.name,
                              }),
                            ],
                          },
                          c.id,
                        ),
                      ),
              }),
            B &&
              s.jsxs("div", {
                className:
                  "mb-2 w-80 bg-[#2b2b2e]/95 backdrop-blur-2xl border border-white/15 rounded-2xl p-2.5 flex flex-col gap-1 app-no-drag",
                children: [
                  s.jsx("div", {
                    className:
                      "text-[11px] text-zinc-400 px-2.5 py-1 font-medium",
                    children: "选择移动设备画幅框选录制 (Device Frame Area)",
                  }),
                  [
                    { label: "iPhone 16 Pro (9:16 竖屏)", w: 430, h: 764 },
                    { label: "iPad Air (4:3 平板)", w: 820, h: 615 },
                    { label: "社交媒体方形 (1:1)", w: 680, h: 680 },
                  ].map((c) =>
                    s.jsxs(
                      "button",
                      {
                        onClick: async () => {
                          var y;
                          (re(!1),
                            await ((y = window.studioAPI) == null
                              ? void 0
                              : y.openAreaSelector({ w: c.w, h: c.h })));
                        },
                        className:
                          "flex items-center justify-between px-3 py-2 rounded-xl hover:bg-white/10 text-xs text-zinc-100 transition",
                        children: [
                          s.jsx("span", { children: c.label }),
                          s.jsxs("span", {
                            className: "text-[11px] font-mono text-zinc-400",
                            children: [c.w, "×", c.h],
                          }),
                        ],
                      },
                      c.label,
                    ),
                  ),
                ],
              }),
            oe &&
              s.jsxs("div", {
                className:
                  "mb-2 w-72 bg-[#2b2b2e]/95 backdrop-blur-2xl border border-white/15 rounded-2xl p-3 text-xs text-zinc-200 space-y-2 app-no-drag",
                children: [
                  s.jsxs("div", {
                    className: "flex items-center justify-between py-1",
                    children: [
                      s.jsx("span", {
                        children: "原生 Swift 鼠标点击自动缩放",
                      }),
                      s.jsxs("span", {
                        className:
                          "text-emerald-400 flex items-center gap-1 font-medium",
                        children: [
                          s.jsx(Ec, { className: "w-3.5 h-3.5" }),
                          " 已启用",
                        ],
                      }),
                    ],
                  }),
                  s.jsxs("div", {
                    className:
                      "flex items-center justify-between py-1 border-t border-white/10",
                    children: [
                      s.jsx("span", { children: "最高帧率目标" }),
                      s.jsx("span", {
                        className: "font-mono text-zinc-300",
                        children: "60 FPS",
                      }),
                    ],
                  }),
                  s.jsx("button", {
                    onClick: () => {
                      var c;
                      return (c = window.studioAPI) == null
                        ? void 0
                        : c.closeHud(!0);
                    },
                    className:
                      "w-full mt-1 py-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-center text-zinc-100 font-medium transition",
                    children: "返回主编辑器窗口",
                  }),
                ],
              }),
            s.jsxs("div", {
              onMouseDown: z,
              onClickCapture: Q,
              className:
                "h-[68px] w-full px-3.5 rounded-2xl bg-[#48484b]/95 backdrop-blur-2xl border border-white/15 flex items-center justify-between text-zinc-100 whitespace-nowrap cursor-grab active:cursor-grabbing",
              children: [
                s.jsx("button", {
                  onClick: () => {
                    var c;
                    return (c = window.studioAPI) == null
                      ? void 0
                      : c.closeHud(!0);
                  },
                  title: "关闭悬浮录制条并返回编辑器",
                  className:
                    "w-7 h-7 rounded-full bg-white hover:bg-zinc-200 text-[#333] flex items-center justify-center transition app-no-drag shrink-0",
                  children: s.jsx(Xs, { className: "w-4 h-4 stroke-[2.8]" }),
                }),
                s.jsx("div", { className: "h-8 w-px bg-white/15 shrink-0" }),
                s.jsxs("div", {
                  className: "flex items-center gap-1 app-no-drag shrink-0",
                  children: [
                    s.jsxs("button", {
                      onClick: () => ye("display"),
                      className: `w-14 h-12 rounded-xl flex flex-col items-center justify-center gap-1 transition ${u === "display" ? "bg-white/18 text-white" : "text-zinc-300 hover:bg-white/10 hover:text-white"}`,
                      children: [
                        s.jsx(zc, { className: "w-4 h-4 stroke-[2]" }),
                        s.jsx("span", {
                          className: "text-[11px] font-medium leading-none",
                          children: "Display",
                        }),
                      ],
                    }),
                    s.jsxs("button", {
                      onClick: () => ye("window"),
                      title: u === "window" ? st : "选择单个应用窗口录制",
                      className: `w-14 h-12 rounded-xl flex flex-col items-center justify-center gap-1 transition ${u === "window" ? "bg-white/18 text-white" : "text-zinc-300 hover:bg-white/10 hover:text-white"}`,
                      children: [
                        s.jsx(Cc, { className: "w-4 h-4 stroke-[2]" }),
                        s.jsx("span", {
                          className: "text-[11px] font-medium leading-none",
                          children: "Window",
                        }),
                      ],
                    }),
                    s.jsxs("button", {
                      onClick: () => ye("area"),
                      title: R
                        ? `已框选区域: ${R.pxW}×${R.pxH}`
                        : "在桌面上拖拽框选自定义区域录制",
                      className: `w-14 h-12 rounded-xl flex flex-col items-center justify-center gap-1 transition ${u === "area" ? "bg-white/18 text-white" : "text-zinc-300 hover:bg-white/10 hover:text-white"}`,
                      children: [
                        s.jsx(Of, { className: "w-4 h-4 stroke-[2]" }),
                        s.jsx("span", {
                          className: "text-[11px] font-medium leading-none",
                          children: "Area",
                        }),
                      ],
                    }),
                    s.jsxs("button", {
                      onClick: () => ye("device"),
                      className: `w-14 h-12 rounded-xl flex flex-col items-center justify-center gap-1 transition ${u === "device" ? "bg-white/18 text-white" : "text-zinc-300 hover:bg-white/10 hover:text-white"}`,
                      children: [
                        s.jsx(Hf, { className: "w-4 h-4 stroke-[2]" }),
                        s.jsx("span", {
                          className: "text-[11px] font-medium leading-none",
                          children: "Device",
                        }),
                      ],
                    }),
                  ],
                }),
                s.jsx("div", { className: "h-8 w-px bg-white/15 shrink-0" }),
                s.jsxs("div", {
                  className: "flex items-center gap-1 app-no-drag shrink-0",
                  children: [
                    s.jsxs("button", {
                      onClick: () => k((c) => !c),
                      className: `px-2.5 py-2 rounded-xl flex items-center gap-1.5 text-xs font-medium transition ${d ? "bg-white/18 text-white" : "text-zinc-300 hover:bg-white/10 hover:text-zinc-100"}`,
                      children: [
                        d
                          ? s.jsx(_c, {
                              className: "w-4 h-4 text-emerald-400 shrink-0",
                            })
                          : s.jsx(Bf, {
                              className: "w-4 h-4 text-zinc-400 shrink-0",
                            }),
                        s.jsx("span", {
                          children: d ? "Camera On" : "No camera",
                        }),
                      ],
                    }),
                    s.jsxs("button", {
                      onClick: () => h((c) => !c),
                      className: `px-2.5 py-2 rounded-xl flex items-center gap-1.5 text-xs font-medium transition ${v ? "bg-white/18 text-white" : "text-zinc-300 hover:bg-white/10 hover:text-zinc-100"}`,
                      children: [
                        v
                          ? s.jsx(Pc, {
                              className: "w-4 h-4 text-emerald-400 shrink-0",
                            })
                          : s.jsx(bf, {
                              className: "w-4 h-4 text-zinc-400 shrink-0",
                            }),
                        s.jsx("span", {
                          children: v ? "Mic On" : "No microphone",
                        }),
                      ],
                    }),
                    s.jsxs("button", {
                      onClick: () => A((c) => !c),
                      className: `px-2.5 py-2 rounded-xl flex items-center gap-1.5 text-xs font-medium transition ${I ? "bg-white/18 text-white" : "text-zinc-300 hover:bg-white/10 hover:text-zinc-100"}`,
                      children: [
                        I
                          ? s.jsx(Xf, {
                              className: "w-4 h-4 text-emerald-400 shrink-0",
                            })
                          : s.jsx(Yf, {
                              className: "w-4 h-4 text-zinc-400 shrink-0",
                            }),
                        s.jsx("span", {
                          children: I ? "Audio On" : "No system audio",
                        }),
                      ],
                    }),
                  ],
                }),
                s.jsx("div", { className: "h-8 w-px bg-white/15 shrink-0" }),
                s.jsxs("div", {
                  className: "flex items-center gap-1.5 app-no-drag shrink-0",
                  children: [
                    s.jsxs("button", {
                      onClick: () => ke((c) => !c),
                      className:
                        "p-2 rounded-xl text-zinc-300 hover:text-white hover:bg-white/10 flex items-center gap-0.5 transition shrink-0",
                      title: "录制设置",
                      children: [
                        s.jsx($f, { className: "w-4 h-4 shrink-0" }),
                        s.jsx(Nf, { className: "w-3 h-3 shrink-0" }),
                      ],
                    }),
                    s.jsxs("button", {
                      onClick: _e,
                      className:
                        "h-9 px-3.5 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-semibold flex items-center justify-center gap-1.5 shrink-0 transition",
                      children: [
                        s.jsx("span", {
                          className:
                            "w-2.5 h-2.5 rounded-full bg-white shrink-0",
                        }),
                        s.jsx("span", { children: "Record" }),
                      ],
                    }),
                  ],
                }),
              ],
            }),
          ],
        });
  },
  tp = () => {
    const u = M.useMemo(() => {
        const g = window.location.hash || "",
          F = g.indexOf("?"),
          b = window.innerWidth || 1470,
          C = window.innerHeight || 956;
        if (F !== -1) {
          const pe = new URLSearchParams(g.slice(F + 1)),
            O = Number(pe.get("w")) || 800,
            B = Number(pe.get("h")) || 600;
          return {
            x: Math.round((b - O) / 2),
            y: Math.round((C - B) / 2),
            w: O,
            h: B,
          };
        }
        const R = Math.round(b * 0.56),
          H = Math.round(C * 0.58);
        return {
          x: Math.round((b - R) / 2),
          y: Math.round((C - H) / 2),
          w: R,
          h: H,
        };
      }, []),
      [a, d] = M.useState(u),
      [k, v] = M.useState(null),
      h = M.useRef({ mouseX: 0, mouseY: 0, x: 0, y: 0, w: 0, h: 0 });
    M.useEffect(() => {
      ((document.body.style.background = "transparent"),
        (document.documentElement.style.background = "transparent"));
      const g = (F) => {
        var b;
        F.key === "Escape"
          ? (b = window.studioAPI) == null || b.confirmArea(null)
          : F.key === "Enter" && I();
      };
      return (
        window.addEventListener("keydown", g),
        () => window.removeEventListener("keydown", g)
      );
    });
    const I = () => {
        var C;
        const g = Math.max(1, window.innerWidth),
          F = Math.max(1, window.innerHeight),
          b = {
            x: Number((a.x / g).toFixed(4)),
            y: Number((a.y / F).toFixed(4)),
            w: Number((a.w / g).toFixed(4)),
            h: Number((a.h / F).toFixed(4)),
            pxW: Math.round(a.w),
            pxH: Math.round(a.h),
          };
        (C = window.studioAPI) == null || C.confirmArea(b);
      },
      A = () => {
        var g;
        (g = window.studioAPI) == null || g.confirmArea(null);
      };
    return (
      M.useEffect(() => {
        if (!k) return;
        const g = (b) => {
            const C = b.clientX - h.current.mouseX,
              R = b.clientY - h.current.mouseY,
              H = window.innerWidth,
              pe = window.innerHeight;
            if (k === "draw") {
              const O = Math.min(h.current.mouseX, b.clientX),
                B = Math.min(h.current.mouseY, b.clientY),
                re = Math.max(120, Math.abs(b.clientX - h.current.mouseX)),
                oe = Math.max(90, Math.abs(b.clientY - h.current.mouseY));
              d({ x: O, y: B, w: re, h: oe });
            } else if (k === "move") {
              const O = Math.max(0, Math.min(H - h.current.w, h.current.x + C)),
                B = Math.max(0, Math.min(pe - h.current.h, h.current.y + R));
              d((re) => ({ ...re, x: O, y: B }));
            } else if (k === "se") {
              const O = Math.max(
                  140,
                  Math.min(H - h.current.x, h.current.w + C),
                ),
                B = Math.max(100, Math.min(pe - h.current.y, h.current.h + R));
              d((re) => ({ ...re, w: O, h: B }));
            } else if (k === "nw") {
              const O = Math.max(
                  0,
                  Math.min(h.current.x + h.current.w - 140, h.current.x + C),
                ),
                B = Math.max(
                  0,
                  Math.min(h.current.y + h.current.h - 100, h.current.y + R),
                ),
                re = h.current.w - (O - h.current.x),
                oe = h.current.h - (B - h.current.y);
              d({ x: O, y: B, w: re, h: oe });
            } else if (k === "ne") {
              const O = Math.max(
                  0,
                  Math.min(h.current.y + h.current.h - 100, h.current.y + R),
                ),
                B = Math.max(140, Math.min(H - h.current.x, h.current.w + C)),
                re = h.current.h - (O - h.current.y);
              d((oe) => ({ ...oe, y: O, w: B, h: re }));
            } else if (k === "sw") {
              const O = Math.max(
                  0,
                  Math.min(h.current.x + h.current.w - 140, h.current.x + C),
                ),
                B = h.current.w - (O - h.current.x),
                re = Math.max(100, Math.min(pe - h.current.y, h.current.h + R));
              d((oe) => ({ ...oe, x: O, w: B, h: re }));
            }
          },
          F = () => v(null);
        return (
          window.addEventListener("mousemove", g),
          window.addEventListener("mouseup", F),
          () => {
            (window.removeEventListener("mousemove", g),
              window.removeEventListener("mouseup", F));
          }
        );
      }, [k]),
      s.jsxs("div", {
        onMouseDown: (g) => {
          g.target.dataset.handle ||
            ((h.current = {
              mouseX: g.clientX,
              mouseY: g.clientY,
              x: g.clientX,
              y: g.clientY,
              w: 0,
              h: 0,
            }),
            v("draw"));
        },
        className: "fixed inset-0 cursor-crosshair select-none overflow-hidden",
        children: [
          s.jsx("div", {
            className:
              "fixed top-6 left-1/2 -translate-x-1/2 z-30 bg-[#1e1e22]/90 backdrop-blur-xl border border-white/20 px-4 py-2 rounded-full text-xs text-zinc-100 shadow-2xl pointer-events-none flex items-center gap-2",
            children: s.jsx("span", {
              children:
                "拖拽画面任意位置重新拉框 · 拖动四角调整大小 · 按 Enter 确认选区",
            }),
          }),
          s.jsxs("div", {
            "data-handle": "move",
            onMouseDown: (g) => {
              (g.stopPropagation(),
                (h.current = { mouseX: g.clientX, mouseY: g.clientY, ...a }),
                v("move"));
            },
            style: {
              left: a.x,
              top: a.y,
              width: a.w,
              height: a.h,
              boxShadow: "0 0 0 9999px rgba(0, 0, 0, 0.56)",
            },
            className:
              "absolute border-2 border-dashed border-white rounded-xl cursor-move flex items-center justify-center",
            children: [
              s.jsxs("div", {
                "data-handle": "true",
                onMouseDown: (g) => g.stopPropagation(),
                className:
                  "bg-[#252529]/95 backdrop-blur-xl border border-white/20 rounded-2xl px-4 py-2.5 shadow-2xl flex items-center gap-3 cursor-default",
                children: [
                  s.jsxs("div", {
                    className:
                      "flex items-center gap-1.5 text-xs font-mono text-white",
                    children: [
                      s.jsx(Rf, { className: "w-3.5 h-3.5 text-indigo-400" }),
                      s.jsxs("span", {
                        children: [
                          Math.round(a.w),
                          " × ",
                          Math.round(a.h),
                          " px",
                        ],
                      }),
                    ],
                  }),
                  s.jsx("div", { className: "h-4 w-px bg-white/15" }),
                  s.jsx("div", {
                    className: "flex items-center gap-1 text-[11px]",
                    children: [
                      { label: "16:9", r: 16 / 9 },
                      { label: "9:16", r: 9 / 16 },
                      { label: "1:1", r: 1 },
                    ].map((g) =>
                      s.jsx(
                        "button",
                        {
                          onClick: () => {
                            const F = Math.round(a.w / g.r);
                            d((b) => ({
                              ...b,
                              h: Math.min(window.innerHeight - 40, F),
                            }));
                          },
                          className:
                            "px-2 py-0.5 rounded bg-white/10 hover:bg-white/20 text-zinc-200 transition",
                          children: g.label,
                        },
                        g.label,
                      ),
                    ),
                  }),
                  s.jsx("div", { className: "h-4 w-px bg-white/15" }),
                  s.jsxs("button", {
                    onClick: I,
                    className:
                      "px-3 py-1 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold flex items-center gap-1 shadow transition",
                    children: [
                      s.jsx(Ec, { className: "w-3.5 h-3.5" }),
                      "确认区域",
                    ],
                  }),
                  s.jsx("button", {
                    onClick: A,
                    className:
                      "p-1 rounded-lg bg-white/10 hover:bg-white/20 text-zinc-300 transition",
                    title: "取消 (Esc)",
                    children: s.jsx(Xs, { className: "w-3.5 h-3.5" }),
                  }),
                ],
              }),
              ["nw", "ne", "sw", "se"].map((g) => {
                const F =
                  g === "nw"
                    ? "-top-2 -left-2 cursor-nwse-resize"
                    : g === "ne"
                      ? "-top-2 -right-2 cursor-nesw-resize"
                      : g === "sw"
                        ? "-bottom-2 -left-2 cursor-nesw-resize"
                        : "-bottom-2 -right-2 cursor-nwse-resize";
                return s.jsx(
                  "div",
                  {
                    "data-handle": g,
                    onMouseDown: (b) => {
                      (b.stopPropagation(),
                        (h.current = {
                          mouseX: b.clientX,
                          mouseY: b.clientY,
                          ...a,
                        }),
                        v(g));
                    },
                    className: `absolute w-4 h-4 rounded-full bg-white border-2 border-indigo-600 shadow ${F}`,
                  },
                  g,
                );
              }),
            ],
          }),
        ],
      })
    );
  },
  np = () => {
    M.useEffect(() => {
      ((document.body.style.background = "transparent"),
        (document.documentElement.style.background = "transparent"));
    }, []);
    const u = M.useMemo(() => {
      const a = window.location.hash || "",
        d = a.indexOf("?"),
        k = d !== -1 ? new URLSearchParams(a.slice(d + 1)) : null,
        v = Number((k == null ? void 0 : k.get("x")) ?? 0.15),
        h = Number((k == null ? void 0 : k.get("y")) ?? 0.15),
        I = Number((k == null ? void 0 : k.get("w")) ?? 0.7),
        A = Number((k == null ? void 0 : k.get("h")) ?? 0.7);
      return {
        left: `${(v * 100).toFixed(2)}%`,
        top: `${(h * 100).toFixed(2)}%`,
        width: `${(I * 100).toFixed(2)}%`,
        height: `${(A * 100).toFixed(2)}%`,
      };
    }, []);
    return s.jsx("div", {
      className:
        "fixed inset-0 pointer-events-none overflow-hidden select-none",
      children: s.jsx("div", {
        style: {
          left: u.left,
          top: u.top,
          width: u.width,
          height: u.height,
          boxShadow: "0 0 0 9999px rgba(0, 0, 0, 0.52)",
        },
        className: "absolute rounded-lg border border-dashed border-white/65",
      }),
    });
  },
  rp = {
    wallpaperId: "sequoia-twilight",
    customColor: "#1e1b4b",
    padding: 68,
    borderRadius: 20,
    shadowIntensity: 78,
    insetBorder: !0,
    macosHeader: !0,
    aspectRatio: "16:9",
    springPreset: "smooth",
    playbackSpeed: 1,
    cursorScale: 1.4,
    showClickRipple: !0,
    smoothCursorMove: !0,
    motionBlur: !0,
    audioMuted: !1,
    preservePitch: !0,
    webcamEnabled: !1,
    webcamCorner: "bottom-right",
    webcamShape: "circle",
    webcamSize: 210,
    webcamShrinkOnZoom: !0,
  };
function lp() {
  var k;
  const u = !!((k = window.studioAPI) != null && k.isDesktopApp),
    [a, d] = M.useState(() => window.location.hash || "#studio");
  if (
    (M.useEffect(() => {
      const v = () => d(window.location.hash || "#studio");
      return (
        window.addEventListener("hashchange", v),
        () => window.removeEventListener("hashchange", v)
      );
    }, []),
    u)
  ) {
    if (a.startsWith("#hud")) return s.jsx(ep, {});
    if (a.startsWith("#area")) return s.jsx(tp, {});
    if (a.startsWith("#mask")) return s.jsx(np, {});
  }
  return s.jsx(op, {});
}
function op() {
  var ml, hl, Kl, Gl, ot, Zl, Hr, gl;
  const u = M.useMemo(() => yc(), []),
    [a, d] = M.useState(rp),
    [k, v] = M.useState(!0),
    [h, I] = M.useState(null),
    [A, g] = M.useState(null),
    F = M.useRef(null);
  F.current = A;
  const [b, C] = M.useState(u.duration),
    [R, H] = M.useState(0),
    [pe, O] = M.useState(0),
    [B, re] = M.useState(u.duration),
    [oe, ke] = M.useState(!0),
    [te, ce] = M.useState(() => [
      { id: "clip-initial", startTime: 0, endTime: u.duration, speed: 1 },
    ]),
    [Be, Re] = M.useState(null),
    [se, Ae] = M.useState(u.mouseEvents),
    [me, ye] = M.useState(u.zoomSegments),
    [_e, xe] = M.useState(
      ((ml = u.zoomSegments[0]) == null ? void 0 : ml.id) || null,
    ),
    [Ue, st] = M.useState(!1),
    [_, ie] = M.useState([]),
    [z, Q] = M.useState(!1),
    [L, c] = M.useState(null),
    [y, q] = M.useState(!1),
    [ae, he] = M.useState(!1),
    [we, Pe] = M.useState(0),
    [Oe, Qe] = M.useState(0),
    [G, at] = M.useState(!1),
    [Je, De] = M.useState(0),
    [Ge, zt] = M.useState({
      hasNativeTracker: !!((hl = window.studioAPI) != null && hl.isDesktopApp),
      desktopAppInstalled: !!(
        (Kl = window.studioAPI) != null && Kl.isDesktopApp
      ),
    }),
    [It, ze] = M.useState(
      "已加载交互演示工程 — 可直接播放体验弹簧缩放，或点击左上角「新录制」捕获真实屏幕与全局鼠标点击",
    ),
    an = M.useRef(null),
    U = M.useRef(null),
    xt = M.useRef(null),
    Lt = M.useRef(null),
    Sn = M.useRef(null),
    zn = M.useRef([]),
    Rn = M.useRef([]),
    _n = M.useRef(0),
    gr = M.useRef(0),
    Zn = M.useRef(void 0),
    un = M.useRef(!1),
    vr = M.useRef(null),
    $n = M.useRef(null),
    Nt = M.useRef(null),
    Mt = M.useRef(null),
    yr = M.useRef(null),
    Nn = M.useRef(null),
    cn = M.useRef(kc()),
    Fr = M.useRef(null),
    Ct = M.useRef(0);
  Ct.current = R;
  const Dt = M.useRef(oe);
  Dt.current = oe;
  const Fe = M.useRef(0),
    X = M.useRef(null),
    Ft = M.useRef(0),
    tn = M.useRef(!1),
    xr = M.useRef(0),
    wr = M.useCallback((N) => {
      d((j) => ({ ...j, ...N }));
    }, []),
    qn = M.useCallback(async () => {
      if (Lt.current) {
        (Lt.current.getTracks().forEach((N) => N.stop()),
          (Lt.current = null),
          xt.current && (xt.current.srcObject = null),
          wr({ webcamEnabled: !1 }));
        return;
      }
      try {
        const N = await navigator.mediaDevices.getUserMedia({
          video: { width: 640, height: 480 },
          audio: !1,
        });
        ((Lt.current = N),
          xt.current && ((xt.current.srcObject = N), await xt.current.play()),
          wr({ webcamEnabled: !0 }));
      } catch (N) {
        ze(
          `摄像头开启失败: ${(N == null ? void 0 : N.message) || "请检查权限"}`,
        );
      }
    }, [wr]);
  (M.useEffect(() => {
    var $, ue;
    (($ = window.studioAPI) != null && $.isDesktopApp) ||
      fetch("../api/info")
        .then((W) => (W.ok ? W.json() : null))
        .then((W) => {
          W &&
            typeof W == "object" &&
            zt({
              hasNativeTracker: !!W.hasNativeTracker,
              desktopAppInstalled: !!W.desktopAppInstalled,
            });
        })
        .catch(() => {});
    const N =
        (ue = window.studioAPI) != null && ue.onMouseEvent
          ? window.studioAPI.onMouseEvent((W) => {
              W.type === "down" && Qe((je) => je + 1);
            })
          : void 0,
      j = () => {
        var W;
        un.current &&
          ((W = window.studioAPI) != null && W.stopMouseTracker
            ? window.studioAPI.stopMouseTracker().catch(() => {})
            : fetch("../api/tracker/stop", {
                method: "POST",
                keepalive: !0,
              }).catch(() => {}));
      };
    return (
      window.addEventListener("beforeunload", j),
      () => {
        var W;
        (N == null || N(),
          window.removeEventListener("beforeunload", j),
          j(),
          (W = $n.current) == null || W.abort());
      }
    );
  }, []),
    M.useEffect(() => {
      if (!ae) {
        Pe(0);
        return;
      }
      const N = window.setInterval(() => {
        Pe((j) => j + 1);
      }, 1e3);
      return () => clearInterval(N);
    }, [ae]));
  const Ar = M.useCallback(() => {
      const N = Number(Ct.current.toFixed(2)),
        j = te.find((W) => N > W.startTime + 0.25 && N < W.endTime - 0.25);
      if (!j) {
        ze(
          "请先将红色播放指针移动到片段中间位置（距离边缘大于 0.25 秒）再执行切分",
        );
        return;
      }
      const $ = { ...j, endTime: N },
        ue = {
          id: `clip-${Date.now()}-${Math.round(N * 100)}`,
          startTime: N,
          endTime: j.endTime,
          speed: j.speed,
          deleted: j.deleted,
        };
      (ce((W) =>
        W.flatMap((je) => (je.id === j.id ? [$, ue] : [je])).sort(
          (je, Se) => je.startTime - Se.startTime,
        ),
      ),
        xe(null),
        Re(ue.id),
        ze(
          `已在 ${N.toFixed(2)}s 处切分视频！现在可在下方工具栏为切出的片段单独设置 0.5x~4x 倍速或跳过该段`,
        ));
    }, [te]),
    Bl = M.useCallback((N, j) => {
      ce(($) => $.map((ue) => (ue.id === N ? { ...ue, ...j } : ue)));
    }, []),
    fl = M.useCallback((N) => {
      ce((j) => j.map(($) => ($.id === N ? { ...$, deleted: !$.deleted } : $)));
    }, []),
    Xl = M.useCallback(() => {
      (ce([
        { id: `clip-reset-${Date.now()}`, startTime: 0, endTime: b, speed: 1 },
      ]),
        Re(null),
        ze("已合并还原所有切分片段"));
    }, [b]);
  (M.useEffect(() => {
    const N = (j) => {
      var $;
      ["INPUT", "TEXTAREA"].includes(
        ($ = j.target) == null ? void 0 : $.tagName,
      ) ||
        (j.code === "Space"
          ? (j.preventDefault(),
            ke((ue) => {
              const W = !ue;
              return (
                (Dt.current = W),
                !k &&
                  U.current &&
                  (W ? U.current.play().catch(() => {}) : U.current.pause()),
                W
              );
            }))
          : j.code === "KeyS" && !j.metaKey && !j.ctrlKey
            ? (j.preventDefault(), Ar())
            : (j.code === "Backspace" || j.code === "Delete") &&
              _e &&
              (ye((ue) => ue.filter((W) => W.id !== _e)), xe(null)));
    };
    return (
      window.addEventListener("keydown", N),
      () => window.removeEventListener("keydown", N)
    );
  }, [_e, Ar, k]),
    M.useEffect(() => {
      let N = 0,
        j = 0,
        $ = !1,
        ue = performance.now(),
        W = ue,
        je = typeof Ft < "u" && Ft ? Ft.current : 0,
        Se = !1,
        ge = null,
        ht = 0,
        Me = !1,
        $e = null;
      const pt = (le) => {
          ((je = Math.max(0, le)), typeof Ft < "u" && Ft && (Ft.current = je));
        },
        Y = (le) => {
          typeof tn < "u" && tn && (tn.current = le);
        },
        Ee = () => {
          if (!G) return;
          const le = typeof Nt < "u" && Nt ? Nt.current : null;
          if (le && le.state === "recording" && typeof le.pause == "function")
            try {
              le.pause();
            } catch {}
          const J = typeof Mt < "u" && Mt ? Mt.current : null;
          if (J && J.gain)
            try {
              J.gain.value = 0;
            } catch {}
        },
        dn = () => {
          if (!G) return;
          const le = typeof Nt < "u" && Nt ? Nt.current : null;
          if (le && le.state === "paused" && typeof le.resume == "function")
            try {
              le.resume();
            } catch {}
          const J = typeof Mt < "u" && Mt ? Mt.current : null;
          if (J && J.gain)
            try {
              J.gain.value = 1;
            } catch {}
        },
        Ie = xr ? ++xr.current : 1,
        Te = () => $ || (xr ? xr.current !== Ie : !1),
        et = Os(te, pe, B, a.playbackSpeed),
        Ze = (le, J, tt, Xe) => {
          $e && ($e(), ($e = null));
          try {
            le.paused || le.pause();
          } catch {}
          (G &&
            ((Se = !0),
            Ee(),
            (X == null ? void 0 : X.current) !== null &&
              (X == null ? void 0 : X.current) !== void 0 &&
              pt(Xe - X.current - (Fe ? Fe.current : 0) * 1e3)),
            (ge = J),
            (ht = Xe),
            (Me = !1),
            Y(!0));
          let Xt = 0;
          const We = () => {
              if (Te() || ge !== J) return;
              const Le = le.requestVideoFrameCallback;
              if (typeof Le == "function")
                try {
                  ((Xt = Le.call(le, () => {
                    ge === J && (Me = !0);
                  })),
                    window.setTimeout(() => {
                      ge === J &&
                        !le.seeking &&
                        le.readyState >= 2 &&
                        (Me = !0);
                    }, 28));
                  return;
                } catch {}
              Me = !0;
            },
            ut = () => {
              ge === J && !G && (Me = !0);
            };
          (le.addEventListener("seeked", We, { once: !0 }),
            le.addEventListener("error", ut, { once: !0 }),
            ($e = () => {
              (le.removeEventListener("seeked", We),
                le.removeEventListener("error", ut));
              const Le = le.cancelVideoFrameCallback;
              if (Xt && typeof Le == "function")
                try {
                  Le.call(le, Xt);
                } catch {}
            }));
          try {
            (Math.abs(le.playbackRate - tt) > 0.01 && (le.playbackRate = tt),
              (le.currentTime = J));
          } catch {
            G || (Me = !0);
          }
        },
        Ke = (le) => {
          if (Te()) return;
          const J = (le - ue) / 1e3,
            tt = Math.min(0.05, Math.max(0.004, J > 0 ? J : 0.016));
          ue = le;
          let Xe = Ct.current;
          if (((typeof Dt < "u" ? Dt.current : oe) || G) && !ae) {
            if (
              G &&
              !k &&
              ((X == null ? void 0 : X.current) === null ||
                (X == null ? void 0 : X.current) === void 0)
            )
              return;
            const Ne = !k && U.current ? U.current : null;
            if (Ne && ge !== null) {
              const Qt = le - ht,
                ct =
                  Me &&
                  !Ne.seeking &&
                  Ne.readyState >= 2 &&
                  Math.abs(Ne.currentTime - ge) < 0.25;
              if (!(G ? ct : ct || Qt >= 800)) {
                G &&
                  ((Se = !0),
                  Ee(),
                  (X == null ? void 0 : X.current) !== null &&
                    (X == null ? void 0 : X.current) !== void 0 &&
                    pt(le - X.current - (Fe ? Fe.current : 0) * 1e3));
                return;
              }
              ($e && ($e(), ($e = null)),
                G &&
                  (X == null ? void 0 : X.current) !== null &&
                  (X == null ? void 0 : X.current) !== void 0 &&
                  pt(le - X.current - (Fe ? Fe.current : 0) * 1e3),
                (ge = null),
                (Me = !1),
                Y(!1),
                Ne.paused && Ne.play().catch(() => {}));
            }
            if (G && Ne && (Ne.seeking || Ne.readyState < 2)) {
              ((Se = !0),
                Ee(),
                (X == null ? void 0 : X.current) !== null &&
                  (X == null ? void 0 : X.current) !== void 0 &&
                  pt(le - X.current - (Fe ? Fe.current : 0) * 1e3));
              return;
            }
            Se &&
              ((Se = !1),
              G &&
                (X == null ? void 0 : X.current) !== null &&
                (X == null ? void 0 : X.current) !== void 0 &&
                pt(le - X.current - (Fe ? Fe.current : 0) * 1e3));
            const Ht = ei(et, Fe ? Fe.current : 0);
            if (
              Ne &&
              Ht.slice &&
              Ne.currentTime >= Ht.slice.sourceEnd - 0.005
            ) {
              const Qt = Ht.sliceIndex + 1;
              if (Qt < et.slices.length) {
                const ct = et.slices[Qt];
                if (
                  (Fe && (Fe.current = ct.outputStart),
                  G &&
                    (X == null ? void 0 : X.current) !== null &&
                    (X == null ? void 0 : X.current) !== void 0 &&
                    pt(le - X.current - ct.outputStart * 1e3),
                  (Xe = ct.sourceStart),
                  (Ct.current = Xe),
                  H(Xe),
                  Math.abs(ct.sourceStart - Ht.slice.sourceEnd) > 0.04)
                ) {
                  Ze(Ne, ct.sourceStart, ct.effectiveSpeed, le);
                  return;
                } else
                  Math.abs(Ne.playbackRate - ct.effectiveSpeed) > 0.01 &&
                    (Ne.playbackRate = ct.effectiveSpeed);
              }
            }
            let Ut,
              Hn = !1,
              mn = !1;
            if (
              G &&
              (X == null ? void 0 : X.current) !== null &&
              (X == null ? void 0 : X.current) !== void 0
            ) {
              const Qt = Fe ? Fe.current : 0;
              ((Ut = Math.max(Qt, (le - X.current - je) / 1e3)),
                Ut >= et.totalOutputDuration &&
                  ((Ut = et.totalOutputDuration), (mn = !0)));
            } else {
              const Qt =
                  Ne && Number.isFinite(Ne.currentTime) && te.length <= 1
                    ? Ne.currentTime
                    : Xe,
                ct = Kf(et, Qt, tt, !G);
              ((Ut = ct.outputTime), (Hn = ct.discontinuity), (mn = ct.ended));
            }
            const Ln = ei(et, Fe ? Fe.current : 0),
              Et = ei(et, Ut),
              ii = Hn || Ln.sliceIndex !== Et.sliceIndex,
              eo =
                Hn ||
                (ii &&
                  Ln.slice &&
                  Et.slice &&
                  Math.abs(Et.slice.sourceStart - Ln.slice.sourceEnd) > 0.04);
            if (
              (eo && Et.slice
                ? ((Ut = Et.slice.outputStart),
                  (Xe = Et.slice.sourceStart),
                  G &&
                    (X == null ? void 0 : X.current) !== null &&
                    (X == null ? void 0 : X.current) !== void 0 &&
                    pt(le - X.current - Ut * 1e3))
                : (Xe = Et.sourceTime),
              Fe && (Fe.current = Ut),
              Ne && !Te())
            ) {
              const Qt = a.preservePitch ?? !0;
              ("preservesPitch" in Ne && (Ne.preservesPitch = Qt),
                Math.abs(Ne.playbackRate - Et.effectiveSpeed) > 0.01 &&
                  (Ne.playbackRate = Et.effectiveSpeed));
              const ct =
                  !!Et.slice &&
                  (Ne.currentTime >= Et.slice.sourceEnd - 0.08 ||
                    Xe >= Et.slice.sourceEnd - 0.08),
                Mr = G ? 0.45 : 0.15;
              if (
                !(G && mn) &&
                (eo ||
                  (!Ne.seeking &&
                    !Ne.ended &&
                    !ct &&
                    Math.abs(Ne.currentTime - Xe) > Mr))
              ) {
                ((Ct.current = Xe), H(Xe), Ze(Ne, Xe, Et.effectiveSpeed, le));
                return;
              } else
                G && mn
                  ? Ne.paused || Ne.pause()
                  : Ne.paused &&
                    !mn &&
                    !Ne.ended &&
                    !ct &&
                    !Ne.seeking &&
                    Ne.play().catch(() => {});
            }
            (G && !mn && dn(), (Ct.current = Xe), H(Xe));
          }
          const We =
              me.find((Ne) => Xe >= Ne.startTime && Xe <= Ne.endTime) || null,
            ut = Us(se, Xe),
            Le = We ? We.scale : 1,
            nt = We ? (We.mode === "follow-cursor" ? ut.x : We.targetX) : 0.5,
            fn = We ? (We.mode === "follow-cursor" ? ut.y : We.targetY) : 0.5,
            { stiffness: gt, damping: wt } = Hs[a.springPreset],
            Ye = cn.current,
            pn = cl(Ye.scale, Ye.scaleVel, Le, gt, wt, tt),
            In = cl(Ye.focusX, Ye.focusXVel, nt, gt, wt, tt),
            Yt = cl(Ye.focusY, Ye.focusYVel, fn, gt, wt, tt),
            ql = cl(Ye.cursorX, Ye.cursorXVel, ut.x, 380, 34, tt),
            vl = cl(Ye.cursorY, Ye.cursorYVel, ut.y, 380, 34, tt),
            Nr = We && a.webcamShrinkOnZoom ? 0.76 : 1,
            Jl = cl(Ye.webcamScale, Ye.webcamScaleVel, Nr, gt, wt, tt);
          cn.current = {
            scale: pn.value,
            scaleVel: pn.velocity,
            focusX: In.value,
            focusXVel: In.velocity,
            focusY: Yt.value,
            focusYVel: Yt.velocity,
            cursorX: ql.value,
            cursorXVel: ql.velocity,
            cursorY: vl.value,
            cursorYVel: vl.velocity,
            webcamScale: Jl.value,
            webcamScaleVel: Jl.velocity,
          };
          const Mn = an.current;
          if (Mn && !Te()) {
            const Ne = Mn.getContext("2d");
            if (Ne) {
              const Ht = U.current,
                Ut = Sc(
                  a.aspectRatio,
                  (Ht == null ? void 0 : Ht.videoWidth) || 1920,
                  (Ht == null ? void 0 : Ht.videoHeight) || 1080,
                );
              ((Mn.width !== Ut.width || Mn.height !== Ut.height) &&
                ((Mn.width = Ut.width), (Mn.height = Ut.height)),
                (Fr.current = $s({
                  ctx: Ne,
                  canvasW: Mn.width,
                  canvasH: Mn.height,
                  videoEl: Ht,
                  webcamEl: xt.current,
                  isDemoMode: k,
                  timeSec: Xe,
                  config: a,
                  springState: cn.current,
                  mouseEvents: se,
                  areaCrop: A,
                })));
            }
          }
        },
        jt = (le) => {
          if (((N = 0), Te())) return;
          const J = Math.max(le, performance.now());
          ((W = J), Ke(J), Te() || (N = requestAnimationFrame(jt)));
        };
      return (
        (N = requestAnimationFrame(jt)),
        (j = window.setInterval(() => {
          if (Te()) return;
          const le = performance.now();
          ((typeof document < "u" && document.hidden) ||
            le - W >= (G ? 18 : 48)) &&
            ((W = le), Ke(le));
        }, 20)),
        () => {
          (($ = !0),
            Y(!1),
            $e && ($e(), ($e = null)),
            N && (cancelAnimationFrame(N), (N = 0)),
            j && (clearInterval(j), (j = 0)));
        }
      );
    }, [oe, ae, G, k, pe, B, a, te, me, se, A]));
  const Jn = M.useCallback(
      (N) => {
        const j = Number(Math.max(0, Math.min(b, N)).toFixed(2));
        G || ((Dt.current = !1), ke(!1), U.current && U.current.pause());
        const $ = Os(te, pe, B, a.playbackSpeed),
          ue = Ic($, j);
        ((Fe.current = ue.outputTime),
          (Ct.current = j),
          H(j),
          !k && U.current && (U.current.currentTime = j));
      },
      [te, a.playbackSpeed, b, k, G, B, pe],
    ),
    pl = M.useCallback(() => {
      ke((N) => {
        const j = !N;
        return (
          (Dt.current = j),
          !k &&
            U.current &&
            (j ? U.current.play().catch(() => {}) : U.current.pause()),
          j
        );
      });
    }, [k]),
    er = M.useCallback(async () => {
      var N, j;
      if ((N = window.studioAPI) != null && N.openHud) {
        await window.studioAPI.openHud(!0);
        return;
      }
      if (
        (st(!0), Q(!0), c(null), (j = window.studioAPI) != null && j.getSources)
      ) {
        const $ = await window.studioAPI.getSources();
        (Q(!1), Array.isArray($) ? ie($) : (ie([]), c($.error)));
      } else (Q(!1), ie([]));
    }, []),
    ti = M.useCallback(async () => {
      try {
        const N = await fetch("../api/launch-desktop", { method: "POST" }),
          j = await N.json().catch(() => ({}));
        N.ok && j.ok
          ? ze("已在 macOS 桌面唤起独立版 Screen Studio 应用与悬浮录制条！")
          : ze(
              j.error ||
                "当前环境未安装独立桌面版，请直接使用左侧「在工作台内直接录制」按钮",
            );
      } catch {
        ze("无法连接工作台后端，请直接使用工作台内建录屏功能");
      }
    }, []),
    nn = M.useCallback(
      async (N, j, $) => {
        var $e, pt;
        (st(!1),
          ke(!1),
          Qe(0),
          g(j || null),
          (F.current = j || null),
          (zn.current = []),
          (Rn.current = []));
        let ue = !1,
          W = "";
        ((Zn.current = void 0),
          (vr.current =
            $ != null && $.bounds
              ? {
                  mode: $.mode || "display",
                  x: $.bounds.x,
                  y: $.bounds.y,
                  width: $.bounds.width,
                  height: $.bounds.height,
                  scaleFactor: $.bounds.scaleFactor,
                }
              : null));
        try {
          if (($e = window.studioAPI) != null && $e.startMouseTracker) {
            const Y = await window.studioAPI.startMouseTracker($);
            Y && Y.ok
              ? ((ue = !0),
                (Zn.current = Y.trackerStartEpochMs),
                Y.target &&
                  Y.target.width > 10 &&
                  Y.target.height > 10 &&
                  (vr.current = {
                    mode:
                      Y.target.mode ||
                      ($ == null ? void 0 : $.mode) ||
                      "display",
                    x: Y.target.x,
                    y: Y.target.y,
                    width: Y.target.width,
                    height: Y.target.height,
                    scaleFactor: Y.target.scaleFactor,
                  }))
              : (W =
                  (Y == null ? void 0 : Y.error) || "原生鼠标追踪器未能启动");
          } else {
            const Y = await fetch("../api/tracker/start", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify($ || {}),
              }),
              Ee = await Y.json().catch(() => ({}));
            Y.ok && Ee.ok
              ? ((ue = !0),
                (Zn.current = Ee.trackerStartEpochMs),
                Ee.target &&
                  Ee.target.width > 10 &&
                  Ee.target.height > 10 &&
                  (vr.current = {
                    mode:
                      Ee.target.mode ||
                      ($ == null ? void 0 : $.mode) ||
                      "display",
                    x: Ee.target.x,
                    y: Ee.target.y,
                    width: Ee.target.width,
                    height: Ee.target.height,
                    scaleFactor: Ee.target.scaleFactor,
                  }))
              : (W = (Ee == null ? void 0 : Ee.error) || `HTTP ${Y.status}`);
          }
        } catch (Y) {
          W = (Y == null ? void 0 : Y.message) || "追踪器请求异常";
        }
        un.current = ue;
        const je = (Y) => {
          const Ee = Date.now();
          Rn.current.push({
            t: Math.max(0, performance.now() - _n.current),
            epochMs: Ee,
            x: Math.max(
              0,
              Math.min(1, Y.clientX / Math.max(1, window.innerWidth)),
            ),
            y: Math.max(
              0,
              Math.min(1, Y.clientY / Math.max(1, window.innerHeight)),
            ),
            inBounds: !0,
            type:
              Y.type === "mousedown"
                ? "down"
                : Y.type === "mouseup"
                  ? "up"
                  : "move",
            button: Y.button,
          });
        };
        (window.addEventListener("mousemove", je),
          window.addEventListener("mousedown", je));
        const Se = MediaRecorder.isTypeSupported("video/webm;codecs=vp9,opus")
          ? "video/webm;codecs=vp9,opus"
          : MediaRecorder.isTypeSupported("video/webm;codecs=vp9")
            ? "video/webm;codecs=vp9"
            : "video/webm";
        let ge;
        try {
          ge = new MediaRecorder(N, { mimeType: Se, videoBitsPerSecond: 12e6 });
        } catch (Y) {
          (window.removeEventListener("mousemove", je),
            window.removeEventListener("mousedown", je),
            N.getTracks().forEach((Ee) => Ee.stop()),
            ue &&
              ((un.current = !1),
              (pt = window.studioAPI) != null && pt.stopMouseTracker
                ? await window.studioAPI.stopMouseTracker().catch(() => {})
                : await fetch("../api/tracker/stop", { method: "POST" }).catch(
                    () => {},
                  )),
            ze(
              `启动录制器失败: ${(Y == null ? void 0 : Y.message) || "不支持的媒体流格式"}`,
            ));
          return;
        }
        const ht = N.getVideoTracks()[0],
          Me = () => {
            if (ge.state !== "inactive")
              try {
                ge.stop();
              } catch {}
          };
        (ht == null || ht.addEventListener("ended", Me),
          (ge.ondataavailable = (Y) => {
            Y.data && Y.data.size > 0 && zn.current.push(Y.data);
          }),
          (ge.onstop = async () => {
            var tt, Xe, Xt;
            (ht == null || ht.removeEventListener("ended", Me),
              window.removeEventListener("mousemove", je),
              window.removeEventListener("mousedown", je),
              N.getTracks().forEach((We) => We.stop()),
              (tt = window.studioAPI) != null &&
                tt.clearMask &&
                (await window.studioAPI.clearMask()));
            const Y = Math.max(1, (performance.now() - _n.current) / 1e3);
            let Ee = [],
              dn = Zn.current;
            if (un.current)
              if (
                ((un.current = !1),
                (Xe = window.studioAPI) != null && Xe.stopMouseTracker)
              ) {
                const We = await window.studioAPI
                  .stopMouseTracker()
                  .catch(() => null);
                We != null &&
                  We.ok &&
                  Array.isArray(We.events) &&
                  ((Ee = We.events),
                  We.trackerStartEpochMs && (dn = We.trackerStartEpochMs));
              } else
                try {
                  const We = await fetch("../api/tracker/stop", {
                    method: "POST",
                  });
                  if (We.ok) {
                    const ut = await We.json();
                    ut != null &&
                      ut.ok &&
                      Array.isArray(ut.events) &&
                      ((Ee = ut.events),
                      ut.trackerStartEpochMs && (dn = ut.trackerStartEpochMs));
                  }
                } catch {}
            const Ie = ue && Ee.length > 0,
              Te = wc(
                Ie
                  ? {
                      events: Ee,
                      recordStartEpochMs: gr.current,
                      trackerStartEpochMs: dn,
                      captureBounds: vr.current,
                      areaCrop: F.current,
                    }
                  : {
                      events: Rn.current,
                      recordStartEpochMs: gr.current,
                      trackerStartEpochMs: gr.current,
                      captureBounds: null,
                      areaCrop: F.current,
                    },
              ),
              et = new Blob(zn.current, { type: Se }),
              Ze = URL.createObjectURL(et);
            (h && URL.revokeObjectURL(h), I(Ze), v(!1), he(!1));
            const Ke = Number(Y.toFixed(2));
            (C(Ke),
              O(0),
              re(Ke),
              H(0),
              ce([
                {
                  id: `clip-${Date.now()}`,
                  startTime: 0,
                  endTime: Ke,
                  speed: 1,
                },
              ]),
              Re(null),
              Ae(Te));
            const jt = xc(Te, Y);
            (ye(jt), xe(((Xt = jt[0]) == null ? void 0 : Xt.id) || null));
            const le = Te.filter((We) => We.type === "down").length,
              J = F.current
                ? ` · 区域裁剪 ${F.current.pxW}×${F.current.pxH}`
                : "";
            (ze(
              Ie
                ? `录制完成 (${Y.toFixed(1)}s${J}) — 原生追踪到录区内 ${le} 次鼠标点击，已生成 ${jt.length} 个自动缩放镜头`
                : ue
                  ? `录制完成 (${Y.toFixed(1)}s${J}) — 录制期间录区内无点击事件，可点击预览画面手动添加缩放焦点`
                  : `录制完成 (${Y.toFixed(1)}s${J}) — 原生全局追踪未启用 (${W || "已降级为窗口内事件"})，可点击画面手动对焦`,
            ),
              U.current &&
                ((U.current.onloadedmetadata = null),
                (U.current.src = Ze),
                (U.current.currentTime = 0),
                U.current.play().catch(() => {}),
                (Dt.current = !0),
                ke(!0)));
          }),
          (Sn.current = ge),
          (_n.current = performance.now()),
          (gr.current = Date.now()),
          ge.start(200),
          he(!0),
          ze(
            ue
              ? "正在录制屏幕与原生全局鼠标轨迹... 在目标录区点击鼠标将自动生成缩放关键帧"
              : `正在录制屏幕 (原生追踪未就绪: ${W || "已降级为窗口内光标跟踪"})`,
          ));
      },
      [h],
    ),
    Or = M.useCallback(
      async (N) => {
        try {
          const j = await navigator.mediaDevices.getUserMedia({
            audio: !1,
            video: {
              mandatory: {
                chromeMediaSource: "desktop",
                chromeMediaSourceId: N.id,
                maxWidth: 3840,
                maxHeight: 2160,
                maxFrameRate: 60,
              },
            },
          });
          if (y)
            try {
              (
                await navigator.mediaDevices.getUserMedia({
                  audio: !0,
                  video: !1,
                })
              )
                .getAudioTracks()
                .forEach((W) => j.addTrack(W));
            } catch {}
          const $ = {
            mode: N.isScreen ? "display" : "window",
            displayId: N.displayId,
            windowId: N.windowId,
            windowName: N.isScreen ? void 0 : N.name,
            bounds:
              N.screenWidth > 0 && N.screenHeight > 0
                ? {
                    x: N.boundsX ?? 0,
                    y: N.boundsY ?? 0,
                    width: N.screenWidth,
                    height: N.screenHeight,
                    scaleFactor: N.scaleFactor ?? 2,
                  }
                : null,
          };
          await nn(j, null, $);
        } catch (j) {
          c(
            (j == null ? void 0 : j.message) ||
              "无法启动指定源录制，请尝试调用系统屏幕选择器",
          );
        }
      },
      [y, nn],
    ),
    kr = M.useCallback(async () => {
      try {
        const N = await navigator.mediaDevices.getDisplayMedia({
          video: { frameRate: 60 },
          audio: y,
        });
        await nn(N, null, { mode: "display" });
      } catch (N) {
        c((N == null ? void 0 : N.message) || "已取消屏幕录制选择");
      }
    }, [y, nn]),
    Sr = M.useCallback(() => {
      var N, j, $;
      ((j = (N = window.studioAPI) == null ? void 0 : N.clearMask) == null ||
        j.call(N),
        Sn.current && Sn.current.state !== "inactive"
          ? Sn.current.stop()
          : un.current &&
            ((un.current = !1),
            ($ = window.studioAPI) != null && $.stopMouseTracker
              ? window.studioAPI.stopMouseTracker().catch(() => {})
              : fetch("../api/tracker/stop", { method: "POST" }).catch(
                  () => {},
                )));
    }, []);
  M.useEffect(() => {
    var $, ue;
    if (!(($ = window.studioAPI) != null && $.onCommandStartRecord)) return;
    const N = window.studioAPI.onCommandStartRecord(async (W) => {
        var je;
        try {
          (q(W.micEnabled),
            W.cameraEnabled && !Lt.current
              ? await qn()
              : !W.cameraEnabled && Lt.current && (await qn()));
          let Se = W.sourceId,
            ge;
          if ((je = window.studioAPI) != null && je.getSources) {
            const Me = await window.studioAPI.getSources();
            Array.isArray(Me) &&
              Me.length > 0 &&
              ((ge =
                Me.find(($e) => $e.id === Se) ||
                Me.find(($e) => $e.isScreen) ||
                Me[0]),
              !Se && ge && (Se = ge.id));
          }
          const ht = {
            mode: W.mode,
            displayId: W.displayId ?? (ge == null ? void 0 : ge.displayId),
            windowId: W.windowId ?? (ge == null ? void 0 : ge.windowId),
            windowName: W.windowName ?? (ge && !ge.isScreen ? ge.name : void 0),
            bounds:
              W.bounds ||
              (ge && ge.screenWidth > 0 && ge.screenHeight > 0
                ? {
                    x: ge.boundsX ?? 0,
                    y: ge.boundsY ?? 0,
                    width: ge.screenWidth,
                    height: ge.screenHeight,
                    scaleFactor: ge.scaleFactor ?? 2,
                  }
                : null),
          };
          if (Se) {
            const Me = await navigator.mediaDevices.getUserMedia({
              audio: !1,
              video: {
                mandatory: {
                  chromeMediaSource: "desktop",
                  chromeMediaSourceId: Se,
                  maxWidth: 3840,
                  maxHeight: 2160,
                  maxFrameRate: 60,
                },
              },
            });
            if (W.micEnabled)
              try {
                (
                  await navigator.mediaDevices.getUserMedia({
                    audio: !0,
                    video: !1,
                  })
                )
                  .getAudioTracks()
                  .forEach((pt) => Me.addTrack(pt));
              } catch {}
            await nn(Me, W.areaCrop || null, ht);
          } else {
            const Me = await navigator.mediaDevices.getDisplayMedia({
              video: { frameRate: 60 },
              audio: W.micEnabled,
            });
            await nn(Me, W.areaCrop || null, ht);
          }
        } catch (Se) {
          ze(
            `从悬浮工具栏启动录制失败: ${(Se == null ? void 0 : Se.message) || "请检查录制权限"}`,
          );
        }
      }),
      j =
        (ue = window.studioAPI) != null && ue.onCommandStopRecord
          ? window.studioAPI.onCommandStopRecord(() => {
              Sr();
            })
          : () => {};
    return () => {
      (N(), j());
    };
  }, [Sr, qn, nn]);
  const ni = M.useCallback(
      (N) => {
        var ue;
        const j = (ue = N.target.files) == null ? void 0 : ue[0];
        if (!j) return;
        const $ = URL.createObjectURL(j);
        (h && URL.revokeObjectURL(h),
          (Dt.current = !1),
          ke(!1),
          I($),
          v(!1),
          Ae([]),
          ye([]),
          xe(null),
          (Ct.current = 0),
          (Fe.current = 0),
          H(0),
          U.current &&
            (U.current.pause(),
            (U.current.onloadedmetadata = null),
            (U.current.src = $),
            (U.current.onloadedmetadata = () => {
              var Se;
              U.current &&
                ((U.current.onloadedmetadata = null),
                U.current.pause(),
                (U.current.currentTime = 0));
              const W = Number(
                Math.max(
                  1,
                  ((Se = U.current) == null ? void 0 : Se.duration) || 10,
                ).toFixed(2),
              );
              (C(W),
                O(0),
                re(W),
                (Ct.current = 0),
                (Fe.current = 0),
                H(0),
                ce([
                  {
                    id: `clip-${Date.now()}`,
                    startTime: 0,
                    endTime: W,
                    speed: 1,
                  },
                ]),
                Re(null));
              const je = {
                id: `zoom-${Date.now()}`,
                startTime: Number((W * 0.2).toFixed(2)),
                endTime: Number(Math.min(W, W * 0.55).toFixed(2)),
                scale: 1.9,
                targetX: 0.5,
                targetY: 0.5,
                mode: "manual",
              };
              (ye([je]),
                xe(je.id),
                (Dt.current = !1),
                ke(!1),
                ze(
                  `已导入视频「${j.name}」— 点击画面任意位置可设置缩放焦点，或在下方时间轴添加缩放块`,
                ));
            })));
      },
      [h],
    ),
    ri = M.useCallback(
      (N) => {
        const j = an.current,
          $ = Fr.current;
        if (!j || !$) return;
        const ue = j.getBoundingClientRect(),
          W = ((N.clientX - ue.left) / Math.max(1, ue.width)) * j.width,
          je = ((N.clientY - ue.top) / Math.max(1, ue.height)) * j.height,
          Se = Math.max(
            0.05,
            Math.min(0.95, (W - $.frameX) / Math.max(1, $.frameW)),
          ),
          ge = Math.max(
            0.05,
            Math.min(0.95, (je - $.frameY) / Math.max(1, $.frameH)),
          ),
          ht =
            me.find((Me) => R >= Me.startTime && R <= Me.endTime) ||
            me.find((Me) => Me.id === _e);
        if (ht)
          (ye((Me) =>
            Me.map(($e) =>
              $e.id === ht.id
                ? {
                    ...$e,
                    mode: "manual",
                    targetX: Number(Se.toFixed(3)),
                    targetY: Number(ge.toFixed(3)),
                  }
                : $e,
            ),
          ),
            xe(ht.id),
            ze(
              `已将缩放焦点更新至 (${Math.round(Se * 100)}%, ${Math.round(ge * 100)}%)`,
            ));
        else {
          const Me = Math.max(0, Number((R - 0.2).toFixed(2))),
            $e = Math.min(b, Number((Me + 2.2).toFixed(2))),
            pt = {
              id: `zoom-${Date.now()}`,
              startTime: Me,
              endTime: Math.max(Me + 0.6, $e),
              scale: 2,
              targetX: Number(Se.toFixed(3)),
              targetY: Number(ge.toFixed(3)),
              mode: "manual",
            };
          (ye((Y) => [...Y, pt].sort((Ee, dn) => Ee.startTime - dn.startTime)),
            xe(pt.id),
            ze(
              `已在 ${Me.toFixed(1)}s 处新建缩放块，焦点位于 (${Math.round(Se * 100)}%, ${Math.round(ge * 100)}%)`,
            ));
        }
      },
      [R, b, _e, me],
    ),
    li = M.useCallback(() => {
      const N = Math.max(0, Number(R.toFixed(2))),
        j = Math.min(b, Number((N + 2).toFixed(2))),
        $ = Us(se, R),
        ue = {
          id: `zoom-${Date.now()}`,
          startTime: N,
          endTime: Math.max(N + 0.6, j),
          scale: 2,
          targetX: Number($.x.toFixed(3)),
          targetY: Number($.y.toFixed(3)),
          mode: se.length > 0 ? "follow-cursor" : "manual",
        };
      (ye((W) => [...W, ue].sort((je, Se) => je.startTime - Se.startTime)),
        xe(ue.id));
    }, [R, b, se]),
    Wn = M.useCallback((N, j) => {
      ye(($) => $.map((ue) => (ue.id === N ? { ...ue, ...j } : ue)));
    }, []),
    Yl = M.useCallback(
      (N) => {
        (ye((j) => j.filter(($) => $.id !== N)), _e === N && xe(null));
      },
      [_e],
    ),
    Ql = M.useCallback(() => {
      var j;
      if (se.length === 0) {
        ze("当前视频无系统鼠标轨迹数据，可点击预览画面直接手动添加缩放焦点");
        return;
      }
      const N = xc(se, b);
      (ye(N),
        xe(((j = N[0]) == null ? void 0 : j.id) || null),
        ze(`已根据鼠标点击事件重新生成 ${N.length} 个自动缩放区间`));
    }, [se, b]),
    oi = M.useCallback(() => {
      var j;
      const N = yc();
      (U.current && ((U.current.onloadedmetadata = null), U.current.pause()),
        v(!0),
        C(N.duration),
        O(0),
        re(N.duration),
        (Ct.current = 0),
        (Fe.current = 0),
        H(0),
        ce([{ id: "clip-demo", startTime: 0, endTime: N.duration, speed: 1 }]),
        Re(null),
        Ae(N.mouseEvents),
        ye(N.zoomSegments),
        xe(((j = N.zoomSegments[0]) == null ? void 0 : j.id) || null),
        (Dt.current = !0),
        ke(!0),
        ze("已恢复内置交互演示工程"));
    }, []),
    $r = M.useCallback(() => {
      var N;
      (N = $n.current) == null || N.abort();
    }, []),
    Wr = M.useCallback(async () => {
      var dn;
      const N = an.current;
      if (!N || G) return;
      const j = Os(te, pe, B, a.playbackSpeed);
      if (j.slices.length === 0 || j.totalOutputDuration <= 0.05) {
        ze(
          "导出失败：所有片段均已被标记跳过或有效时长为 0，请至少保留一段有效画面",
        );
        return;
      }
      const $ = new AbortController();
      (($n.current = $), at(!0), De(0), ke(!1));
      const ue = N.captureStream(60),
        W = [...ue.getVideoTracks()];
      let je = null;
      if (!a.audioMuted)
        try {
          const Ie = window.AudioContext || window.webkitAudioContext;
          if (Ie) {
            (!yr.current || yr.current.state === "closed") &&
              (yr.current = new Ie());
            const Te = yr.current;
            (Te.state === "suspended" && (await Te.resume().catch(() => {})),
              (je = Te.createMediaStreamDestination()));
            const et = Te.createGain();
            if (
              ((et.gain.value = 1),
              et.connect(je),
              typeof Mt < "u" && Mt && (Mt.current = et),
              !k && U.current)
            )
              (Nn.current ||
                ((Nn.current = Te.createMediaElementSource(U.current)),
                Nn.current.connect(Te.destination)),
                Nn.current.connect(et));
            else if (k) {
              const Ke = Te.createOscillator(),
                jt = Te.createGain();
              ((Ke.type = "sine"),
                (Ke.frequency.value = 440),
                (jt.gain.value = 1e-4),
                Ke.connect(jt),
                jt.connect(et),
                Ke.start(),
                $.signal.addEventListener("abort", () => {
                  try {
                    (Ke.stop(), Ke.disconnect());
                  } catch {}
                }));
            }
            const Ze = je.stream.getAudioTracks()[0];
            Ze && W.push(Ze);
          }
        } catch {
          if (!k && U.current && U.current.captureStream)
            try {
              U.current
                .captureStream()
                .getAudioTracks()
                .forEach((Te) => W.push(Te));
            } catch {}
        }
      const Se = new MediaStream(W),
        ge =
          MediaRecorder.isTypeSupported("video/mp4;codecs=avc1,mp4a.40.2") ||
          MediaRecorder.isTypeSupported("video/mp4;codecs=avc1"),
        ht = ge
          ? MediaRecorder.isTypeSupported("video/mp4;codecs=avc1,mp4a.40.2")
            ? "video/mp4;codecs=avc1,mp4a.40.2"
            : "video/mp4;codecs=avc1"
          : MediaRecorder.isTypeSupported("video/webm;codecs=vp9,opus")
            ? "video/webm;codecs=vp9,opus"
            : MediaRecorder.isTypeSupported("video/webm;codecs=vp9")
              ? "video/webm;codecs=vp9"
              : "video/webm",
        Me = ge ? "mp4" : "webm",
        $e =
          typeof window.__screenStudioExportStallTimeoutMs == "number" &&
          window.__screenStudioExportStallTimeoutMs > 0
            ? window.__screenStudioExportStallTimeoutMs
            : 1500,
        pt = async (Ie, Te) => {
          (Math.abs(Ie.currentTime - Te) < 0.015 && Ie.readyState >= 2) ||
            (await new Promise((et, Ze) => {
              let Ke = !1;
              const jt = window.setTimeout(() => {
                  Ke ||
                    ((Ke = !0),
                    tt(),
                    Ie.seeking || Ie.readyState < 2
                      ? Ze(
                          new Error(
                            "导出超时失败：视频帧跳转或编码响应超时，未保存残缺文件",
                          ),
                        )
                      : et());
                }, $e),
                le = () => {
                  Ke || ((Ke = !0), tt(), et());
                },
                J = () => {
                  Ke || ((Ke = !0), tt(), Ze(new Error("视频解码或定位失败")));
                },
                tt = () => {
                  (clearTimeout(jt),
                    Ie.removeEventListener("seeked", le),
                    Ie.removeEventListener("error", J));
                };
              (Ie.addEventListener("seeked", le, { once: !0 }),
                Ie.addEventListener("error", J, { once: !0 }));
              try {
                Ie.currentTime = Te;
              } catch (Xe) {
                (tt(), Ze(Xe));
              }
            }));
        };
      let Y = null;
      const Ee = () => {
        if (
          ((X.current = null),
          (Ft.current = 0),
          (tn.current = !1),
          typeof Nt < "u" && Nt && (Nt.current = null),
          Y !== null && (clearInterval(Y), (Y = null)),
          typeof Mt < "u" && Mt != null && Mt.current)
        ) {
          try {
            (Nn.current && Nn.current.disconnect(Mt.current),
              Mt.current.disconnect());
          } catch {}
          Mt.current = null;
        } else if (je && Nn.current)
          try {
            Nn.current.disconnect(je);
          } catch {}
        (ue.getTracks().forEach((Ie) => Ie.stop()),
          je == null || je.stream.getTracks().forEach((Ie) => Ie.stop()),
          !k && U.current && U.current.pause(),
          ke(!1),
          at(!1));
      };
      try {
        const Ie = j.slices[0];
        if (
          ((Fe.current = 0),
          (Ft.current = 0),
          (tn.current = !1),
          (Ct.current = Ie.sourceStart),
          H(Ie.sourceStart),
          (cn.current = kc()),
          !k && U.current)
        ) {
          U.current.pause();
          const Le = a.preservePitch ?? !0;
          ("preservesPitch" in U.current && (U.current.preservesPitch = Le),
            (U.current.playbackRate = Ie.effectiveSpeed),
            await pt(U.current, Ie.sourceStart));
        }
        const Te = N.getContext("2d");
        if (Te) {
          const Le = U.current,
            nt = Sc(
              a.aspectRatio,
              (Le == null ? void 0 : Le.videoWidth) || 1920,
              (Le == null ? void 0 : Le.videoHeight) || 1080,
            );
          (N.width !== nt.width || N.height !== nt.height) &&
            ((N.width = nt.width), (N.height = nt.height));
          const fn =
            me.find(
              (gt) =>
                Ie.sourceStart >= gt.startTime && Ie.sourceStart <= gt.endTime,
            ) || null;
          $s({
            ctx: Te,
            canvasW: N.width,
            canvasH: N.height,
            videoEl: Le,
            webcamEl: xt.current,
            isDemoMode: k,
            timeSec: Ie.sourceStart,
            config: a,
            springState: cn.current,
            mouseEvents: se,
            activeSegment: fn,
            areaCrop: A,
          });
        }
        if ($.signal.aborted) {
          (Ee(), De(0), ze("已取消视频导出"));
          return;
        }
        const et = [],
          Ze = new MediaRecorder(Se, {
            mimeType: ht,
            videoBitsPerSecond: 16e6,
            audioBitsPerSecond: 192e3,
          });
        Ze.ondataavailable = (Le) => {
          Le.data && Le.data.size > 0 && et.push(Le.data);
        };
        let Ke = !1,
          jt = !1;
        const le = new Promise((Le, nt) => {
          ((Ze.onerror = () => nt(new Error("MediaRecorder 编码导出异常"))),
            (Ze.onstop = () => {
              $.signal.aborted || jt
                ? Le(null)
                : Le(new Blob(et, { type: ht }));
            }));
        });
        ($.signal.addEventListener("abort", () => {
          if (Ze.state !== "inactive")
            try {
              Ze.stop();
            } catch {}
        }),
          !k && U.current && (await U.current.play().catch(() => {})));
        const J = performance.now();
        ((X.current = J),
          (Ft.current = 0),
          (Fe.current = 0),
          typeof Nt < "u" && Nt && (Nt.current = Ze),
          Ze.start(100),
          ke(!0));
        const tt = j.totalOutputDuration * 1e3,
          Xe = tt + Math.max(3e3, j.slices.length * $e + 1500);
        let Xt = Fe.current * 1e3,
          We = J;
        Y = window.setInterval(() => {
          if ($.signal.aborted) {
            Y !== null && clearInterval(Y);
            return;
          }
          const Le = performance.now(),
            nt = Fe.current * 1e3,
            fn = Le - J;
          nt > Xt + 0.5 && ((Xt = nt), (We = Le));
          const gt = Math.min(99, Math.round((nt / Math.max(100, tt)) * 100));
          if ((De(gt), nt >= tt - 15 && !tn.current)) {
            if (((Ke = !0), Y !== null && (clearInterval(Y), (Y = null)), Te)) {
              const Ye = j.slices[j.slices.length - 1],
                pn = Ye ? Ye.sourceEnd : Ct.current,
                In =
                  me.find((Yt) => pn >= Yt.startTime && pn <= Yt.endTime) ||
                  null;
              $s({
                ctx: Te,
                canvasW: N.width,
                canvasH: N.height,
                videoEl: U.current,
                webcamEl: xt.current,
                isDemoMode: k,
                timeSec: pn,
                config: a,
                springState: cn.current,
                mouseEvents: se,
                activeSegment: In,
                areaCrop: A,
              });
            }
            if (!k && U.current && !U.current.paused)
              try {
                U.current.pause();
              } catch {}
            Ze.state !== "inactive" && Ze.stop();
            return;
          }
          (Le - We >= $e || fn >= Xe) &&
            ((jt = !0),
            Y !== null && (clearInterval(Y), (Y = null)),
            Ze.state !== "inactive" && Ze.stop());
        }, 40);
        const ut = await le;
        if ((Ee(), $.signal.aborted)) {
          (De(0), ze("已取消视频导出"));
          return;
        }
        if (jt || !Ke || !ut) {
          (De(0), ze("导出超时失败：视频帧跳转或编码响应超时，未保存残缺文件"));
          return;
        }
        if ((De(100), (dn = window.studioAPI) != null && dn.saveVideo)) {
          const Le = await ut.arrayBuffer(),
            nt = await window.studioAPI.saveVideo(Le, Me);
          !nt.canceled && nt.filePath
            ? ze(
                `视频已成功导出 (${j.totalOutputDuration.toFixed(1)}s) 至: ${nt.filePath}`,
              )
            : ze("已取消导出保存");
        } else {
          try {
            const fn = await ut.arrayBuffer(),
              gt = await fetch(`../api/export?ext=${Me}`, {
                method: "POST",
                headers: { "Content-Type": "application/octet-stream" },
                body: fn,
              });
            if (gt.ok) {
              const wt = await gt.json();
              if (wt.downloadUrl) {
                const Ye = document.createElement("a");
                ((Ye.href = wt.downloadUrl),
                  (Ye.download = wt.fileName || `ScreenStudio-Export.${Me}`),
                  document.body.appendChild(Ye),
                  Ye.click(),
                  Ye.remove(),
                  ze(
                    `视频已导出保存 (${wt.fileName} · 时长 ${j.totalOutputDuration.toFixed(1)}s)`,
                  ));
                return;
              }
            }
          } catch {}
          const Le = URL.createObjectURL(ut),
            nt = document.createElement("a");
          ((nt.href = Le),
            (nt.download = `ScreenStudio-Export.${Me}`),
            nt.click(),
            setTimeout(() => URL.revokeObjectURL(Le), 1e4),
            ze(
              `视频已合成并开始下载 (时长 ${j.totalOutputDuration.toFixed(1)}s)`,
            ));
        }
      } catch (Ie) {
        (Ee(), De(0));
        const Te = (Ie == null ? void 0 : Ie.message) || "发生未知错误";
        ze(Te.startsWith("导出超时失败") ? Te : `导出中断: ${Te}`);
      }
    }, [A, te, a, k, G, se, B, pe, me]);
  return (
    M.useEffect(() => {
      window.__screenStudioTest = {
        loadSyntheticProject: async (N) => {
          ((Dt.current = !1),
            ke(!1),
            N.config && d((j) => ({ ...j, ...N.config })),
            C(N.duration),
            O(0),
            re(N.duration),
            H(0),
            (Ct.current = 0),
            (Fe.current = 0),
            ce(N.clipSegments),
            ye(N.zoomSegments),
            Ae(N.mouseEvents),
            N.videoUrl && U.current
              ? ((U.current.onloadedmetadata = null),
                U.current.pause(),
                I(N.videoUrl),
                v(!1),
                (U.current.src = N.videoUrl),
                await new Promise((j, $) => {
                  if (!U.current) return j();
                  ((U.current.onloadeddata = () => {
                    (U.current &&
                      ((U.current.onloadeddata = null),
                      (U.current.onerror = null)),
                      j());
                  }),
                    (U.current.onerror = () => {
                      (U.current &&
                        ((U.current.onloadeddata = null),
                        (U.current.onerror = null)),
                        $(new Error("Failed to load synthetic video")));
                    }));
                }))
              : v(!!(N.isDemoMode ?? !0)));
        },
        triggerExport: () => Wr(),
        cancelExport: () => $r(),
        getState: () => ({
          isExporting: G,
          exportProgress: Je,
          isPlaying: Dt.current,
          currentTime: Ct.current,
          outputTime: Fe.current,
          clipSegments: te,
          scale: cn.current.scale,
          focusX: cn.current.focusX,
          focusY: cn.current.focusY,
          statusBanner: It,
        }),
      };
    }, [te, Je, $r, Wr, G, oe, It]),
    s.jsxs("div", {
      className:
        "h-screen w-screen flex flex-col bg-[#0c0d10] text-zinc-100 overflow-hidden select-none",
      children: [
        s.jsx("video", {
          ref: U,
          className: "hidden",
          playsInline: !0,
          muted: !1,
        }),
        s.jsx("video", {
          ref: xt,
          className: "hidden",
          playsInline: !0,
          muted: !0,
        }),
        s.jsxs("header", {
          className: `h-13 bg-[#12141a] border-b border-[#222632] flex items-center justify-between ${(Gl = window.studioAPI) != null && Gl.isDesktopApp ? "pl-20" : "pl-4"} pr-4 py-2.5 app-drag-region shrink-0`,
          children: [
            s.jsxs("div", {
              className: "flex items-center gap-3 app-no-drag",
              children: [
                s.jsxs("div", {
                  className: "flex items-center gap-2",
                  children: [
                    s.jsx("div", {
                      className:
                        "w-7 h-7 rounded-lg bg-gradient-to-br from-indigo-500 to-purple-600 flex items-center justify-center shadow",
                      children: s.jsx(Bs, { className: "w-4 h-4 text-white" }),
                    }),
                    s.jsx("div", {
                      children: s.jsxs("div", {
                        className:
                          "text-xs font-bold tracking-tight text-white flex items-center gap-1.5",
                        children: [
                          "Screen Studio",
                          s.jsx("span", {
                            className:
                              "text-[10px] px-1.5 py-0.5 rounded bg-indigo-500/20 text-indigo-300 border border-indigo-500/30 font-medium",
                            children:
                              (ot = window.studioAPI) != null && ot.isDesktopApp
                                ? "macOS Desktop + Floating HUD"
                                : Ge.hasNativeTracker
                                  ? "Workbench + Native Tracker"
                                  : "Web Workbench Mode",
                          }),
                        ],
                      }),
                    }),
                  ],
                }),
                s.jsx("div", { className: "h-4 w-px bg-[#262b38] mx-1" }),
                ae
                  ? s.jsxs("button", {
                      onClick: Sr,
                      className:
                        "flex items-center gap-2 px-3.5 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-500 text-white text-xs font-semibold animate-pulse shadow-lg transition",
                      children: [
                        s.jsx(Rc, { className: "w-3.5 h-3.5 fill-white" }),
                        "停止录制 (",
                        we,
                        "s · 已捕获 ",
                        Oe,
                        " 次点击)",
                      ],
                    })
                  : s.jsxs("div", {
                      className: "flex items-center gap-2",
                      children: [
                        s.jsxs("button", {
                          onClick:
                            (Zl = window.studioAPI) != null && Zl.isDesktopApp
                              ? er
                              : kr,
                          className:
                            "flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-500 text-white text-xs font-semibold shadow-sm transition",
                          children: [
                            s.jsx(_c, { className: "w-3.5 h-3.5" }),
                            (Hr = window.studioAPI) != null && Hr.isDesktopApp
                              ? "桌面悬浮录制条 (Display / Window / Area / Device)"
                              : Ge.hasNativeTracker
                                ? "在工作台内直接录制 (连动 macOS 原生鼠标追踪)"
                                : "在工作台内录制屏幕 (浏览器标准录制)",
                          ],
                        }),
                        !((gl = window.studioAPI) != null && gl.isDesktopApp) &&
                          Ge.desktopAppInstalled &&
                          s.jsx("button", {
                            onClick: ti,
                            className:
                              "flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-[#1d2230] hover:bg-[#262d3f] border border-indigo-500/40 text-indigo-300 text-xs font-medium transition",
                            title:
                              "唤起本机已安装的独立桌面版 Screen Studio 应用（支持桌面悬浮录制条与区域框选）",
                            children: "打开独立桌面版 (含悬浮条)",
                          }),
                      ],
                    }),
                s.jsxs("label", {
                  className:
                    "flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#1b1f2a] hover:bg-[#242937] border border-[#2c3242] text-xs font-medium text-zinc-200 cursor-pointer transition",
                  children: [
                    s.jsx(Vf, { className: "w-3.5 h-3.5 text-indigo-400" }),
                    "导入视频",
                    s.jsx("input", {
                      type: "file",
                      accept: "video/*",
                      onChange: ni,
                      className: "hidden",
                    }),
                  ],
                }),
                !k &&
                  s.jsx("button", {
                    onClick: oi,
                    className:
                      "px-2.5 py-1.5 rounded-lg bg-[#181b24] hover:bg-[#212632] text-xs text-zinc-400 hover:text-zinc-200 transition",
                    children: "切回演示工程",
                  }),
              ],
            }),
            It &&
              s.jsxs("div", {
                className:
                  "hidden xl:flex items-center gap-1.5 bg-[#171a22] border border-[#252a37] px-3 py-1 rounded-full text-[11px] text-zinc-300 max-w-md truncate",
                children: [
                  s.jsx(Mf, {
                    className: "w-3.5 h-3.5 text-emerald-400 shrink-0",
                  }),
                  s.jsx("span", { className: "truncate", children: It }),
                ],
              }),
            s.jsx("div", {
              className: "flex items-center gap-2.5 app-no-drag",
              children: G
                ? s.jsxs("div", {
                    className: "flex items-center gap-2",
                    children: [
                      s.jsxs("button", {
                        disabled: !0,
                        className:
                          "flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-indigo-600/70 text-white text-xs font-semibold shadow",
                        children: [
                          s.jsx(Ef, { className: "w-3.5 h-3.5 animate-spin" }),
                          "正在渲染导出 (",
                          Je,
                          "%)",
                        ],
                      }),
                      s.jsx("button", {
                        onClick: $r,
                        className:
                          "px-2.5 py-1.5 rounded-lg bg-rose-600/25 hover:bg-rose-600/40 border border-rose-500/40 text-rose-200 text-xs font-medium transition",
                        children: "取消导出",
                      }),
                    ],
                  })
                : s.jsxs("button", {
                    onClick: Wr,
                    disabled: ae,
                    className:
                      "flex items-center gap-1.5 px-4 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 text-white text-xs font-semibold shadow transition",
                    children: [
                      s.jsx(jf, { className: "w-3.5 h-3.5" }),
                      "导出高清视频",
                    ],
                  }),
            }),
          ],
        }),
        s.jsxs("div", {
          className: "flex-1 flex min-h-0 overflow-hidden",
          children: [
            s.jsxs("main", {
              className:
                "flex-1 flex flex-col items-center justify-center p-6 bg-[#0b0d12] relative overflow-hidden",
              children: [
                s.jsx("div", {
                  className:
                    "relative w-full h-full flex items-center justify-center",
                  children: s.jsx("canvas", {
                    ref: an,
                    onClick: ri,
                    title: "点击画面任意位置可直接设置或新建固定缩放焦点",
                    className:
                      "max-w-full max-h-full object-contain rounded-xl shadow-[0_25px_70px_rgba(0,0,0,0.75)] border border-white/10 cursor-crosshair",
                  }),
                }),
                s.jsxs("div", {
                  className:
                    "absolute bottom-3 left-4 flex items-center gap-3 bg-[#14171f]/90 backdrop-blur border border-[#262b3a] px-3 py-1.5 rounded-lg text-[11px] text-zinc-400 pointer-events-none",
                  children: [
                    s.jsxs("span", {
                      className:
                        "flex items-center gap-1 text-indigo-300 font-medium",
                      children: [
                        s.jsx(Tc, { className: "w-3.5 h-3.5" }),
                        "画布点选对焦：点击预览画面任意位置即可将镜头聚焦到该处",
                      ],
                    }),
                    s.jsx("span", { children: "·" }),
                    s.jsxs("span", {
                      className: "flex items-center gap-1",
                      children: [
                        s.jsx(Sf, {
                          className: "w-3.5 h-3.5 text-emerald-400",
                        }),
                        "弹簧状态：",
                        Math.abs(cn.current.scale - 1) > 0.05
                          ? "特写推镜中"
                          : "全局画面",
                      ],
                    }),
                  ],
                }),
              ],
            }),
            s.jsx(qf, {
              config: a,
              hasWebcamStream: a.webcamEnabled,
              onChange: wr,
              onToggleWebcamDevice: qn,
            }),
          ],
        }),
        s.jsx(Zf, {
          duration: b,
          currentTime: R,
          trimStart: pe,
          trimEnd: B,
          isPlaying: oe,
          clipSegments: te,
          selectedClipId: Be,
          zoomSegments: me,
          selectedSegmentId: _e,
          mouseEvents: se,
          onSeek: Jn,
          onTogglePlay: pl,
          onTrimChange: (N, j) => {
            (O(N), re(j), (R < N || R > j) && Jn(N));
          },
          onSelectClip: Re,
          onSplitClipAtPlayhead: Ar,
          onUpdateClip: Bl,
          onDeleteOrRestoreClip: fl,
          onResetClips: Xl,
          onSelectSegment: xe,
          onAddSegment: li,
          onUpdateSegment: Wn,
          onDeleteSegment: Yl,
          onRegenerateAutoZoom: Ql,
        }),
        s.jsx(Jf, {
          isOpen: Ue,
          sources: _,
          loading: z,
          error: L,
          micEnabled: y,
          webcamEnabled: a.webcamEnabled,
          onRefresh: er,
          onToggleMic: () => q((N) => !N),
          onToggleWebcam: qn,
          onSelectSourceAndRecord: Or,
          onBrowserFallbackRecord: kr,
          onClose: () => st(!1),
        }),
      ],
    })
  );
}
yf.createRoot(document.getElementById("root")).render(
  s.jsx(M.StrictMode, { children: s.jsx(lp, {}) }),
);
