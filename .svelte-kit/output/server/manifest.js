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
		client: {start:"_app/immutable/entry/start.B8MkP-7K.js",app:"_app/immutable/entry/app.B7gEY8_S.js",imports:["_app/immutable/entry/start.B8MkP-7K.js","_app/immutable/chunks/D7Y3lky4.js","_app/immutable/chunks/BVWBgugt.js","_app/immutable/chunks/DtXFnq4O.js","_app/immutable/entry/app.B7gEY8_S.js","_app/immutable/chunks/BVWBgugt.js","_app/immutable/chunks/kNaey6uv.js","_app/immutable/chunks/xihTtKlq.js"],stylesheets:[],fonts:[],uses_env_dynamic_public:false},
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
