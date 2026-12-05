// Initial provisioning is complete. Future account changes use authenticated admin actions.
Deno.serve(() => new Response('Setup completed', {status:410}));
