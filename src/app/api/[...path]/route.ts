import { errorResponse, json } from '@/lib/http';
import { adminApi } from '@/server/admin';
import { publicApi } from '@/server/public';

export const dynamic = 'force-dynamic';

async function handle(req: Request, ctx: { params: Promise<{ path: string[] }> }) {
  try {
    const { path } = await ctx.params;
    const res = path[0] === 'admin' ? await adminApi(req.method, path.slice(1), req) : await publicApi(req.method, path, req);
    return res ?? json({ error: 'Not found.' }, 404);
  } catch (e) {
    return errorResponse(e);
  }
}
export { handle as GET, handle as POST, handle as PUT, handle as DELETE };
