// Supabase Edge Function: payment-gateway-status
// Admin-only endpoint reporting whether EasyPaisa server secrets are configured.
// Never returns secret values.

import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.49.1';
import {
  buildCorsHeaders,
  getEasyPaisaConfigStatus,
  jsonResponse,
} from '../_shared/paymentSecurity.ts';

Deno.serve(async (req) => {
  const cors = buildCorsHeaders(req);
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  if (req.method !== 'GET' && req.method !== 'POST') {
    return jsonResponse({ error: 'Method not allowed' }, 405, cors);
  }

  const supabaseUrl = Deno.env.get('SUPABASE_URL') || '';
  const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') || '';
  if (!supabaseUrl || !serviceRoleKey) {
    return jsonResponse({ error: 'Server environment is missing Supabase credentials.' }, 500, cors);
  }

  const authHeader = req.headers.get('authorization') || '';
  if (!authHeader.startsWith('Bearer ')) {
    return jsonResponse({ error: 'Authentication required.' }, 401, cors);
  }

  const token = authHeader.slice(7).trim();
  const adminClient = createClient(supabaseUrl, serviceRoleKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  const { data: userData, error: userError } = await adminClient.auth.getUser(token);
  if (userError || !userData.user) {
    return jsonResponse({ error: 'Invalid or expired session.' }, 401, cors);
  }

  const { data: profile, error: profileError } = await adminClient
    .from('profiles')
    .select('role')
    .eq('id', userData.user.id)
    .maybeSingle();

  if (profileError || profile?.role !== 'admin') {
    return jsonResponse({ error: 'Administrator privileges required.' }, 403, cors);
  }

  const easypaisaConfigured = getEasyPaisaConfigStatus();
  const sandboxMode = (Deno.env.get('PAYMENT_GATEWAY_MODE') || 'sandbox').toLowerCase() !== 'live';
  const integrationType = (Deno.env.get('EASYPAISA_INTEGRATION_TYPE') || 'hosted_checkout').trim();

  return jsonResponse(
    {
      edgeFunctionReady: true,
      mode: sandboxMode ? 'sandbox' : 'live',
      providers: {
        easypaisa: {
          configured: easypaisaConfigured,
          mode: sandboxMode ? 'sandbox' : 'live',
          integrationType,
          requiredSecrets: ['EASYPAISA_STORE_ID', 'EASYPAISA_HASH_KEY'],
        },
        bankTransfer: {
          configured: true,
          mode: 'manual_reference',
          label: 'Bank Transfer (Admin Reference Verification)',
        },
        cod: {
          configured: true,
          mode: 'offline_separate',
          label: 'Cash on Delivery (Separate from Online Payments)',
        },
      },
      checkedAt: new Date().toISOString(),
    },
    200,
    cors
  );
});
