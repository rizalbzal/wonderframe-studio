
const BUCKET = "wonderframe-assets";
const PREFIX = "uploads/";
const MAX_FILE_SIZE = 50 * 1024 * 1024;

function corsHeaders() {
  return {
    "Access-Control-Allow-Origin": "*",
    "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type, x-upload-password",
  };
}

function json(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      ...corsHeaders(),
      "Content-Type": "application/json",
    },
  });
}

function checkPassword(request, env) {
  return request.headers.get("x-upload-password") === env.UPLOAD_PASSWORD;
}

function supabaseHeaders(env) {
  return {
    apikey: env.SUPABASE_SECRET_KEY,
    Authorization: `Bearer ${env.SUPABASE_SECRET_KEY}`,
  };
}

async function getAssets(env) {
  const response = await fetch(
    `${env.SUPABASE_URL}/storage/v1/object/list/${BUCKET}`,
    {
      method: "POST",
      headers: {
        ...supabaseHeaders(env),
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        prefix: PREFIX,
        limit: 100,
        offset: 0,
        sortBy: { column: "name", order: "asc" },
      }),
    }
  );

  if (!response.ok) {
    throw new Error(`Gagal membaca daftar aset: ${await response.text()}`);
  }

  const files = await response.json();

  const results = [];

  for (const file of files) {
    if (!file.id || !file.name) continue;

    const path = PREFIX + file.name;

    const signedResponse = await fetch(
      `${env.SUPABASE_URL}/storage/v1/object/sign/${BUCKET}/${path
        .split("/")
        .map(encodeURIComponent)
        .join("/")}`,
      {
        method: "POST",
        headers: {
          ...supabaseHeaders(env),
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ expiresIn: 3600 }),
      }
    );

    if (!signedResponse.ok) continue;

    const signedData = await signedResponse.json();

    results.push({
      name: file.name,
      size: file.metadata?.size || 0,
      type: file.metadata?.mimetype || "",
      url: signedData.signedURL?.startsWith("http")
        ? signedData.signedURL
        : `${env.SUPABASE_URL}/storage/v1${signedData.signedURL}`,
    });
  }

  return results;
}

async function uploadFile(request, env) {
  if (!checkPassword(request, env)) {
    return json({ error: "Password salah atau tidak tersedia." }, 401);
  }

  const form = await request.formData();
  const file = form.get("file");

  if (!file || typeof file === "string") {
    return json({ error: "File tidak ditemukan." }, 400);
  }

  if (file.size > MAX_FILE_SIZE) {
    return json({ error: "Ukuran file maksimal 50 MB." }, 413);
  }

  const allowed = [
    "image/jpeg",
    "image/png",
    "image/webp",
    "application/pdf",
  ];

  if (!allowed.includes(file.type)) {
    return json({ error: "Format file tidak didukung." }, 400);
  }

  const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, "_");
  const path = PREFIX + Date.now() + "_" + safeName;

  const response = await fetch(
    `${env.SUPABASE_URL}/storage/v1/object/${BUCKET}/${path
      .split("/")
      .map(encodeURIComponent)
      .join("/")}`,
    {
      method: "POST",
      headers: {
        ...supabaseHeaders(env),
        "Content-Type": file.type,
        "x-upsert": "false",
      },
      body: file.stream(),
    }
  );

  if (!response.ok) {
    return json(
      { error: "Upload Supabase gagal: " + await response.text() },
      500
    );
  }

  return json({
    success: true,
    message: "File berhasil diunggah.",
    name: safeName,
  });
}

export default {
  async fetch(request, env) {
    if (request.method === "OPTIONS") {
      return new Response(null, { headers: corsHeaders() });
    }

    const url = new URL(request.url);

    try {
      if (url.pathname === "/api/status") {
        return json({
          app: "WonderFrame Studio",
          status: "online",
          checks: {
            supabaseUrl: !!env.SUPABASE_URL,
            supabaseSecret: !!env.SUPABASE_SECRET_KEY,
            uploadPassword: !!env.UPLOAD_PASSWORD,
            publishableKey: !!env.SUPABASE_PUBLISHABLE_KEY,
            assets: !!env.ASSETS,
          },
        });
      }

      if (url.pathname === "/api/files" && request.method === "GET") {
        if (!checkPassword(request, env)) {
          return json({ error: "Password salah atau tidak tersedia." }, 401);
        }

        const files = await getAssets(env);
        return json({ success: true, files, count: files.length });
      }

      if (url.pathname === "/api/upload" && request.method === "POST") {
        return await uploadFile(request, env);
      }

      if (env.ASSETS) {
        return await env.ASSETS.fetch(request);
      }

      return json({ error: "Halaman tidak ditemukan." }, 404);
    } catch (error) {
      return json({ error: error.message || "Terjadi kesalahan server." }, 500);
    }
  },
};
