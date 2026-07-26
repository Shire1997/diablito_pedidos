export const manifest = (() => {
function __memo(fn) {
	let value;
	return () => value ??= (value = fn());
}

return {
	appDir: "_app",
	appPath: "_app",
	assets: new Set(["robots.txt"]),
	mimeTypes: {".txt":"text/plain"},
	_: {
		client: {start:"_app/immutable/entry/start.Dp7gpqUn.js",app:"_app/immutable/entry/app.CTrwWJo0.js",imports:["_app/immutable/entry/start.Dp7gpqUn.js","_app/immutable/chunks/B-ReWvW_.js","_app/immutable/chunks/BvFKbrYC.js","_app/immutable/chunks/DQ_N0Bbs.js","_app/immutable/entry/app.CTrwWJo0.js","_app/immutable/chunks/BvFKbrYC.js","_app/immutable/chunks/kNaey6uv.js","_app/immutable/chunks/xihTtKlq.js"],stylesheets:[],fonts:[],uses_env_dynamic_public:false},
		nodes: [
			__memo(() => import('./nodes/0.js')),
			__memo(() => import('./nodes/1.js'))
		],
		remotes: {
			
		},
		routes: [
			
		],
		prerendered_routes: new Set(["/","/calendario","/productos"]),
		matchers: async () => {
			
			return {  };
		},
		server_assets: {}
	}
}
})();
