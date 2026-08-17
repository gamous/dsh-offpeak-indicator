window.__ModuleLoader__.load({
	id: "dsh-offpeak-indicator",
	factory: (require) => {
		var module = { exports: {} };
		var exports = module.exports;
		Object.defineProperty(exports, Symbol.toStringTag, { value: "Module" });
		let react = require("react");
		let react_jsx_runtime = require("react/jsx-runtime");
		//#region lib/client/index.js
		/**
		* Composer peak/off-peak (峰/谷) indicator, shown immediately BEFORE the
		* model-selection bar and ONLY when the session's current provider is
		* a DeepSeek source (default: the official `deepseek-official` route).
		*
		* Placement: registers into `conversation.input.right`, the trailing list
		* slot that ui-conversation renders before the `conversation.input.model`
		* seat, so the badge sits just left of the model picker.
		*
		* Provider gate: reads the shared per-session ModelDirectory (the same
		* store the /model popup and the composer model seat use) through the
		* `modelDirectories` service; while the directory is loading (`current` is
		* null) or the provider is not a configured DeepSeek route, nothing
		* renders. The balance pill applies the same gate.
		*
		* Peak/off-peak rule (Beijing time, i.e. UTC+8): peak hours are
		* 09:00–12:00 and 14:00–18:00 Beijing time; every other minute is off-peak
		* (谷时). The rule is evaluated by converting the current instant to
		* Beijing minute-of-day, never the browser's local zone, so the badge
		* stays correct across travel.
		*/
		/** Peak windows in Beijing minute-of-day (UTC+8). Everything else is off-peak. */
		const DEEPSEEK_PEAK_WINDOWS = [
			{ startMinutes: 9 * 60, endMinutes: 12 * 60 },
			{ startMinutes: 14 * 60, endMinutes: 18 * 60 }
		];
		/**
		* Provider gate: indicators show ONLY on the official API route
		* `deepseek-official` (registered by dsh-llm-deepseek). Other routes —
		* including the web-session provider `deepseek-web` — hide both the
		* peak/off-peak badge and the balance pill (the web client has no
		* paid balance and peak/off-peak pricing does not apply).
		* NOTE: the Loader row's `config` does NOT reach the browser half (client
		* entries are created with `loader.create({ name })` only), so the gate is
		* code-internal rather than patch-configurable.
		*/
		const OFFICIAL_PROVIDER = "deepseek-official";
		/** True when `provider` is the official DeepSeek API route. */
		function isDeepseekProvider(provider) {
			return typeof provider === "string" && provider.toLowerCase() === OFFICIAL_PROVIDER;
		}
		/** Beijing minute-of-day (UTC+8) for a Date instant. */
		function beijingMinutes(date) {
			return (date.getUTCHours() * 60 + date.getUTCMinutes() + 8 * 60) % (24 * 60);
		}
		/** True when `beijingMinutes` falls inside any peak window. */
		function inPeak(minutes, windows) {
			return windows.some((w) => minutes >= w.startMinutes && minutes < w.endMinutes);
		}
		/** Render a time as HH:MM in the given zone. */
		function hhmm(date) {
			const pad = (n) => String(n).padStart(2, "0");
			return `${pad(date.getHours())}:${pad(date.getMinutes())}`;
		}
		/** Render a Date instant as HH:MM at a fixed UTC offset (minutes east of UTC). */
		function hhmmAt(date, offsetMinutes) {
			const pad = (n) => String(n).padStart(2, "0");
			const shifted = new Date(date.getTime() + offsetMinutes * 6e4);
			return `${pad(shifted.getUTCHours())}:${pad(shifted.getUTCMinutes())}`;
		}
		/**
		* The badge rendered ahead of the model seat. Renders nothing until the
		* session's model directory reports a current provider, and nothing unless
		* that provider is a DeepSeek source. Re-evaluates once a minute; a
		* tooltip shows the provider, Beijing time, and the peak rule.
		* @param props - injected face (the per-session directory store).
		*/
		function OffPeakIndicator({ directory }) {
			const state = react.useSyncExternalStore((fn) => directory.subscribe(fn), () => directory.getSnapshot());
			const provider = state?.current?.provider;
			const [now, setNow] = react.useState(() => new Date());
			react.useEffect(() => {
				const timer = setInterval(() => setNow(new Date()), 60 * 1e3);
				return () => clearInterval(timer);
			}, []);
			if (provider === void 0 || !isDeepseekProvider(provider)) return null;
			const peak = inPeak(beijingMinutes(now), DEEPSEEK_PEAK_WINDOWS);
			const offPeak = !peak;
			const dot = offPeak ? "#22c55e" : "#f59e0b";
			const ariaLabel = offPeak ? "梁文谷" : "梁文峰";
			const title = [
				`${offPeak ? "DeepSeek 谷时（空闲时段）" : "DeepSeek 峰时（高峰时段）"}`,
				`${provider} · 北京时间 ${hhmmAt(now, 8 * 60)} · 本地 ${hhmm(now)}`,
				`高峰：09:00–12:00 / 14:00–18:00（北京时间）`
			].join("\n");
			return react_jsx_runtime.jsx("span", {
				"data-offpeak-indicator": true,
				"data-provider": provider,
				title,
				"aria-label": ariaLabel,
				style: {
					display: "inline-flex",
					alignItems: "center",
					gap: 5,
					height: 24,
					padding: "0 8px",
					borderRadius: 999,
					fontSize: 12,
					lineHeight: "24px",
					color: "var(--dsw-alias-label-secondary, #9ca3af)",
					background: "var(--dsw-alias-fill-l2, rgba(255,255,255,.06))",
					border: "1px solid var(--dsw-alias-border-l1, rgba(255,255,255,.1))",
					whiteSpace: "nowrap"
				},
				children: [
					react_jsx_runtime.jsx("span", {
						"aria-hidden": true,
						style: {
							width: 6,
							height: 6,
							borderRadius: "50%",
							background: dot,
							flex: "none"
						}
					}),
					react_jsx_runtime.jsx("span", {
						children: [
							"梁文",
							react_jsx_runtime.jsx("span", {
								style: { fontWeight: 700 },
								children: offPeak ? "谷" : "峰"
							})
						]
					})
				]
			});
		}
		/**
		* Balance pill: shows the deepseek-official account's remaining API
		* balance, fetched from the host route `/dsh-offpeak/balance` (the key
		* never leaves the host). Polls every 60s; renders nothing until the first
		* successful read, and a compact "余额 --" while a read fails so the
		* model bar never grows a broken control. Same provider gate as the
		* peak/valley badge: shows only while the session's current provider is
		* the official DeepSeek route.
		* @param props - injected face (the per-session directory store).
		*/
		function BalanceIndicator({ directory }) {
			const directoryState = react.useSyncExternalStore((fn) => directory.subscribe(fn), () => directory.getSnapshot());
			const provider = directoryState?.current?.provider;
			const [state, setState] = react.useState(null);
			react.useEffect(() => {
				let alive = true;
				let timer = null;
				const load = async () => {
					try {
						const response = await fetch("/dsh-offpeak/balance", {
							headers: { "accept": "application/json" },
							cache: "no-store"
						});
						const text = await response.text();
						let data;
						try {
							data = JSON.parse(text);
						} catch {
							data = {
								ok: false,
								error: "bad-response",
								message: `余额接口返回了非 JSON 内容（HTTP ${response.status}）`
							};
						}
						if (alive) setState({ data, at: Date.now() });
					} catch (error) {
						if (alive) setState({
							data: {
								ok: false,
								error: "network",
								message: error instanceof Error ? error.message : String(error)
							},
							at: Date.now()
						});
					}
				};
				load();
				timer = setInterval(load, 60 * 1e3);
				return () => {
					alive = false;
					if (timer !== null) clearInterval(timer);
				};
			}, []);
			if (provider === void 0 || !isDeepseekProvider(provider)) return null;
			if (state === null) return null;
			const { data } = state;
			if (!data?.ok) {
				const configured = data?.configured === false ? "未配置 Key" : "余额 --";
				const detail = data?.message ?? "";
				return react_jsx_runtime.jsx("span", {
					"data-offpeak-balance": true,
					"data-provider": provider,
					title: detail === "" ? "余额暂不可用" : `余额暂不可用\n${detail}`,
					style: {
						display: "inline-flex",
						alignItems: "center",
						gap: 5,
						height: 24,
						padding: "0 8px",
						borderRadius: 999,
						fontSize: 12,
						lineHeight: "24px",
						color: "var(--dsw-alias-label-tertiary, #6b7280)",
						background: "var(--dsw-alias-fill-l2, rgba(255,255,255,.06))",
						border: "1px solid var(--dsw-alias-border-l1, rgba(255,255,255,.1))",
						whiteSpace: "nowrap"
					},
					children: configured
				});
			}
			const currency = data.currency ?? "";
			const num = (v) => typeof v === "number" ? v : typeof v === "string" && v.trim() !== "" && !Number.isNaN(Number(v)) ? Number(v) : null;
			const total = num(data.total);
			const granted = num(data.granted);
			const toppedUp = num(data.toppedUp);
			const label = total === null ? "余额 --" : `余额 ${total.toFixed(2)}${currency}`;
			const title = [
				`DeepSeek API 余额`,
				`总额 ${total === null ? "-" : total.toFixed(2)} ${currency}`,
				`赠送 ${granted === null ? "-" : granted.toFixed(2)} · 充值 ${toppedUp === null ? "-" : toppedUp.toFixed(2)}`,
				`可用：${data.isAvailable ? "是" : "否"}`,
				`更新于 ${new Date(state.at).toLocaleTimeString()}`
			].join("\n");
			return react_jsx_runtime.jsx("span", {
				"data-offpeak-balance": true,
				"data-provider": provider,
				title,
				"aria-label": label,
				style: {
					display: "inline-flex",
					alignItems: "center",
					gap: 5,
					height: 24,
					padding: "0 8px",
					borderRadius: 999,
					fontSize: 12,
					lineHeight: "24px",
					color: "var(--dsw-alias-label-secondary, #9ca3af)",
					background: "var(--dsw-alias-fill-l2, rgba(255,255,255,.06))",
					border: "1px solid var(--dsw-alias-border-l1, rgba(255,255,255,.1))",
					whiteSpace: "nowrap"
				},
				children: label
			});
		}
		/** Client-side service names this entry's apply reads (the slot registry). */
		const inject = ["slots"];
		/**
		* Client plugin body: register the peak/valley badge and the balance pill
		* into `conversation.input.right` (rendered before the model seat) once the
		* conversation input bar and the model-directory service both exist.
		* `ctx.inject` waits for the `modelDirectories` service provided by
		* ui-model-selection; if that plugin is absent both contributions stay
		* inert (both read the provider from the shared directory).
		* @param ctx - client root context.
		* @param _config - unused: Loader row config does not reach the browser
		* half (client entries are created with `loader.create({ name })` only).
		*/
		function apply(ctx, _config) {
			ctx.inject(["slots", "modelDirectories"], (scope) => {
				const models = scope.modelDirectories;
				const withDirectory = (sessionId) => ({
					directory: models.directoryFor(sessionId).store
				});
				scope.slots.inject("conversation.input.right", () => scope.slots.register({
					name: "conversation.input.right",
					id: "offpeak-indicator",
					order: 10,
					inject: withDirectory
				}, OffPeakIndicator));
				scope.slots.inject("conversation.input.right", () => scope.slots.register({
					name: "conversation.input.right",
					id: "offpeak-balance",
					order: 20,
					inject: withDirectory
				}, BalanceIndicator));
			});
		}
		//#endregion
		exports.apply = apply;
		exports.inject = inject;
		return module.exports;
	}
});
