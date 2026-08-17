// Node half of the dual-face plugin. Host-side: registers a small JSON route
// `/dsh-offpeak/balance` that resolves the deepseek-official API key through
// the credentials seam (ref `DEEPSEEK_API_KEY` — never a browser-visible
// secret) and calls DeepSeek's official balance endpoint
// (`GET https://api.deepseek.com/user/balance`). The browser half fetches this
// route; the key stays on the host.
//
// Route contract (JSON, always 200):
//   ok: true  -> { isAvailable, currency, total, granted, toppedUp, baseUrl }
//   ok: false -> { error, message, configured? }
export function apply(ctx) {
	ctx.inject(["webServer", "credentials"], (host) => {
		host.effect(() => {
			const route = {
				kind: "exact",
				path: "/dsh-offpeak/balance",
				handler: async (req, res) => {
					const send = (status, body) => {
						const payload = JSON.stringify(body);
						res.writeHead(status, {
							"content-type": "application/json; charset=utf-8",
							"cache-control": "no-store"
						});
						res.end(payload);
					};
					try {
						const env = host.get("launchEnvironment");
						const baseUrl = env?.get?.("DEEPSEEK_BASE_URL")?.value ?? "https://api.deepseek.com";
						const hit = await host.credentials.resolve("DEEPSEEK_API_KEY");
						if (hit === void 0 || hit.value.length === 0) {
							send(200, {
								ok: false,
								error: "unconfigured",
								message: "DEEPSEEK_API_KEY 未配置",
								configured: false
							});
							return;
						}
						const response = await fetch(`${baseUrl.replace(/\/+$/, "")}/user/balance`, {
							headers: {
								"accept": "application/json",
								"authorization": `Bearer ${hit.value}`
							},
							signal: AbortSignal.timeout(15000)
						});
						if (!response.ok) {
							let detail = "";
							try {
								detail = await response.text();
							} catch {}
							send(200, {
								ok: false,
								error: "http",
								status: response.status,
								message: `余额接口返回 ${response.status}`,
								detail: detail.slice(0, 300)
							});
							return;
						}
						const data = await response.json();
						const infos = Array.isArray(data?.balance_infos) ? data.balance_infos : [];
						const entry = infos[0];
						send(200, {
							ok: true,
							isAvailable: data?.is_available === true,
							currency: entry?.currency ?? null,
							total: entry?.total_balance ?? null,
							granted: entry?.granted_balance ?? null,
							toppedUp: entry?.topped_up_balance ?? null,
							baseUrl
						});
					} catch (error) {
						send(200, {
							ok: false,
							error: "exception",
							message: error instanceof Error ? error.message : String(error)
						});
					}
				}
			};
			return host.webServer.register(route);
		}, "dsh-offpeak-indicator: balance route");
	});
}
