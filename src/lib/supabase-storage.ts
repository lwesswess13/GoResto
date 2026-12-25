import { createClient, type SupabaseClient } from "@supabase/supabase-js";

export const SUPABASE_PUBLIC_UPLOADS_BUCKET = "uploads";
export const SUPABASE_PRIVATE_KYB_BUCKET = "kyb";

let cachedAdminClient: SupabaseClient | null = null;

/**
 * Retourne un client Supabase serveur (Service Role) pour les opérations Storage.
 * Ne jamais importer ce module dans un Client Component.
 */
export function getSupabaseAdminClient(): SupabaseClient {
  if (typeof window !== "undefined") {
    throw new Error("getSupabaseAdminClient ne doit jamais être appelé côté client.");
  }

  if (cachedAdminClient) {
    return cachedAdminClient;
  }

  const supabaseUrl = process.env.SUPABASE_URL?.trim();
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim();

  if (!supabaseUrl || !serviceRoleKey) {
    throw new Error(
      "Configuration Supabase Storage manquante : SUPABASE_URL et SUPABASE_SERVICE_ROLE_KEY sont requis."
    );
  }

  cachedAdminClient = createClient(supabaseUrl, serviceRoleKey, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
    },
  });

  return cachedAdminClient;
}

export async function uploadPublicImage(params: {
  objectPath: string;
  buffer: Buffer;
  contentType: string;
}): Promise<string> {
  const supabase = getSupabaseAdminClient();
  const { error } = await supabase.storage
    .from(SUPABASE_PUBLIC_UPLOADS_BUCKET)
    .upload(params.objectPath, params.buffer, {
      contentType: params.contentType,
      upsert: false,
    });

  if (error) {
    throw new Error(`Échec upload Supabase Storage (uploads): ${error.message}`);
  }

  const { data } = supabase.storage
    .from(SUPABASE_PUBLIC_UPLOADS_BUCKET)
    .getPublicUrl(params.objectPath);

  return data.publicUrl;
}

export async function uploadPrivateKybDocument(params: {
  filename: string;
  buffer: Buffer;
  contentType: string;
}): Promise<string> {
  const supabase = getSupabaseAdminClient();
  const { error } = await supabase.storage
    .from(SUPABASE_PRIVATE_KYB_BUCKET)
    .upload(params.filename, params.buffer, {
      contentType: params.contentType,
      upsert: false,
    });

  if (error) {
    throw new Error(`Échec upload Supabase Storage (kyb): ${error.message}`);
  }

  return `/api/admin/kyb/${params.filename}`;
}

export async function downloadPrivateKybDocument(
  filename: string
): Promise<Buffer> {
  const supabase = getSupabaseAdminClient();
  const { data, error } = await supabase.storage
    .from(SUPABASE_PRIVATE_KYB_BUCKET)
    .download(filename);

  if (error || !data) {
    throw new Error(
      `Document KYB introuvable sur Supabase Storage: ${error?.message ?? "not found"}`
    );
  }

  const arrayBuffer = await data.arrayBuffer();
  return Buffer.from(arrayBuffer);
}
