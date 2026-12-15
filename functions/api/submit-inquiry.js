import handler from '../_lib/submit-inquiry.mjs';
export const onRequest = async ({request, env}) => { globalThis.process = {env}; return handler(request); };
