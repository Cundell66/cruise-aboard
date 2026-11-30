type PreviewOptions = {
  environment?: string;
  validate: (input: unknown) => boolean;
};

function reply(status: number, body: Record<string, unknown>) {
  return Response.json(body, {status, headers: {'Cache-Control': 'no-store'}});
}

/** Dev validation only: deliberately has no email, Excel or storage dependency. */
export async function handleQuotePreview(request: Request, options: PreviewOptions) {
  if (options.environment === 'production') return reply(404, {error: 'Not found'});
  const expected = new URL(request.url);
  // Next may construct its URL with localhost even when the browser uses the
  // loopback IP. Compare the browser origin with the actual HTTP Host, not a
  // client-controlled forwarded-host header; retain the transport scheme.
  const host = request.headers.get('host');
  if (host) {
    if (!/^(?:[a-z0-9._-]+|\[[a-f0-9:]+\])(?::\d{1,5})?$/i.test(host)) {
      return reply(403, {error: 'Please submit from the quote page.'});
    }
    expected.host = host;
    if (expected.host !== host.toLowerCase()) return reply(403, {error: 'Please submit from the quote page.'});
  }
  if (request.headers.get('origin') !== expected.origin) {
    return reply(403, {error: 'Please submit from the quote page.'});
  }
  if (!/^application\/json(?:\s*;.*)?$/i.test(request.headers.get('content-type') || '')) {
    return reply(415, {error: 'A JSON request is required.'});
  }
  if (!request.body) return reply(400, {error: 'The request is empty.'});
  const reader = request.body.getReader();
  const chunks: Uint8Array[] = [];
  let size = 0;
  try {
    while (true) {
      const next = await reader.read();
      if (next.done) break;
      size += next.value.byteLength;
      if (size > 65536) {
        await reader.cancel();
        return reply(413, {error: 'The request is too large.'});
      }
      chunks.push(next.value);
    }
    const bytes = new Uint8Array(size);
    let position = 0;
    for (const chunk of chunks) { bytes.set(chunk, position); position += chunk.length; }
    const value: unknown = JSON.parse(new TextDecoder().decode(bytes));
    if (!options.validate(value)) return reply(422, {error: 'Please check the required quote details.'});
    return reply(200, {
      preview: true,
      reference: crypto.randomUUID(),
      message: 'Preview checked. Nothing was sent or stored.',
    });
  } catch {
    return reply(400, {error: 'The request could not be read. Please try again.'});
  } finally {
    reader.releaseLock();
  }
}
