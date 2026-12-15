import handler from '../_lib/ai-match.mjs';
export const onRequest = async ({request, env}) => { globalThis.process = {env}; return handler(request); };
