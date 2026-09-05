/**
 * Script injected into every preview document, as the first thing inside <head>.
 *
 * It (1) overrides console.log/info/warn/error/debug and forwards each call to
 * the parent window via postMessage, (2) reports uncaught errors through
 * window.onerror and unhandledrejection, and (3) sends a single `ready` ping
 * that the parent's watchdog uses to detect a hung preview.
 *
 * The parent's exact origin is baked in at build time — messages are never
 * posted to `*`, so other windows cannot impersonate the parent and the
 * browser enforces the destination.
 *
 * `__PARENT_ORIGIN__` is replaced by buildPreviewDoc() before injection.
 */
export const BRIDGE_SOURCE = `
(function () {
	var PARENT_ORIGIN = "__PARENT_ORIGIN__";
	var MAX_ARG = 2000;

	function post(msg) {
		try {
			msg.source = "manualcode-preview";
			parent.postMessage(msg, PARENT_ORIGIN);
		} catch (e) {}
	}

	function cap(s) {
		if (typeof s !== "string") s = String(s);
		return s.length > MAX_ARG ? s.slice(0, MAX_ARG) + "…[truncated]" : s;
	}

	function serialize(value, seen) {
		try {
			if (value === null) return "null";
			if (value === undefined) return "undefined";
			var t = typeof value;
			if (t === "string") return value;
			if (t === "number" || t === "boolean" || t === "bigint") return String(value);
			if (t === "function") return "ƒ " + (value.name || "anonymous") + "()";
			if (t === "symbol") return value.toString();
			if (value instanceof Error) {
				var stack = value.stack || "";
				return cap(value.name + ": " + value.message + (stack ? "\\n" + stack.split("\\n").slice(1, 4).join("\\n") : ""));
			}
			if (!seen) seen = new Set();
			if (seen.has(value)) return "[Circular]";
			seen.add(value);
			var out = JSON.stringify(value, function (k, v) {
				if (typeof v === "function") return "ƒ " + (v.name || "anonymous") + "()";
				if (typeof v === "bigint") return String(v);
				if (typeof v === "object" && v !== null && seen.has(v)) return "[Circular]";
				return v;
			});
			seen.delete(value);
			return cap(out === undefined ? String(value) : out);
		} catch (e) {
			return cap(String(value));
		}
	}

	var levels = ["log", "info", "warn", "error", "debug"];
	for (var i = 0; i < levels.length; i++) {
		(function (level) {
			var original = console[level] ? console[level].bind(console) : function () {};
			console[level] = function () {
				var parts = [];
				for (var j = 0; j < arguments.length; j++) parts.push(serialize(arguments[j]));
				post({ type: "console", level: level, parts: parts });
				original.apply(null, arguments);
			};
		})(levels[i]);
	}

	window.onerror = function (message, source, lineno, colno, error) {
		var where = lineno ? " (line " + lineno + (colno ? ":" + colno : "") + ")" : "";
		post({
			type: "console",
			level: "error",
			parts: [cap("Uncaught " + (error ? serialize(error) : String(message)) + where)]
		});
	};

	window.addEventListener("unhandledrejection", function (event) {
		post({
			type: "console",
			level: "error",
			parts: [cap("Unhandled promise rejection: " + serialize(event.reason))]
		});
	});

	post({ type: "ready" });
})();
`;
