
export default {
  async fetch(request, env) {
    const url = new URL(request.url);

    const json = (data, status = 200) =>
      new Response(JSON.stringify(data), {
        status,
        headers: {
          "Content-Type": "application/json",
          "Cache-Control": "no-store"
        }
      });

    const base = (env.SUPABASE_URL || "").replace(/\/$/, "");

    const headers = {
      "apikey": env.SUPABASE_SECRET_KEY,
      "Authorization": "Bearer " + env.SUPABASE_SECRET_KEY,
      "Content-Type": "application/json"
    };

    // STATUS SERVER
    if (url.pathname === "/api/status") {
      return json({
        app: "WonderFrame Studio",
        status: "online",
        checks: {
          supabaseUrl: Boolean(env.SUPABASE_URL),
          supabaseSecret: Boolean(env.SUPABASE_SECRET_KEY),
          uploadPassword: Boolean(env.UPLOAD_PASSWORD),
          publishableKey: Boolean(env.SUPABASE_PUBLISHABLE_KEY),
          assets: Boolean(env.ASSETS)
        }
      });
    }

    // DAFTAR ASET + TAUTAN SEMENTARA
    if (url.pathname === "/api/files" && request.method === "GET") {
      try {
        if (!env.SUPABASE_URL || !env.SUPABASE_SECRET_KEY) {
          return json({ error: "Supabase belum dikonfigurasi." }, 500);
        }

        if (
          !env.UPLOAD_PASSWORD ||
          request.headers.get("x-upload-password") !== env.UPLOAD_PASSWORD
        ) {
          return json({ error: "Password upload salah." }, 401);
        }

        const listResponse = await fetch(
          base + "/storage/v1/object/list/wonderframe-assets",
          {
            method: "POST",
            headers,
            body: JSON.stringify({
              prefix: "uploads",
              limit: 100,
              offset: 0,
              sortBy: {
                column: "created_at",
                order: "desc"
              }
            })
          }
        );

        if (!listResponse.ok) {
          return json({
            error: "Gagal membaca daftar aset Supabase.",
            details: (await listResponse.text()).slice(0, 500)
          }, 502);
        }

        const objects = await listResponse.json();

        const files = await Promise.all(
          objects
            .filter(item => item.name && item.id)
            .map(async item => {
              const path = "uploads/" + item.name;

              const signResponse = await fetch(
                base + "/storage/v1/object/sign/wonderframe-assets/" +
                path.split("/").map(encodeURIComponent).join("/"),
                {
                  method: "POST",
                  headers,
                  body: JSON.stringify({ expiresIn: 3600 })
                }
              );

              if (!signResponse.ok) {
                return {
                  name: item.name,
                  path,
                  type: item.metadata?.mimetype || "unknown",
                  size: item.metadata?.size || 0,
                  signedUrl: null
                };
              }

              const signed = await signResponse.json();
              const signedUrl = signed.signedURL || null;

              return {
                name: item.name,
                path,
                type: item.metadata?.mimetype || "unknown",
                size: item.metadata?.size || 0,
                signedUrl: signedUrl
                  ? (signedUrl.startsWith("http")
                      ? signedUrl
                      : base + "/storage/v1" + signedUrl)
                  : null
              };
            })
        );

        return json({
          success: true,
          count: files.length,
          files
        });

      } catch (error) {
        return json({
          error: "Gagal membaca aset.",
          details: error.message
        }, 500);
      }
    }

    // UPLOAD ASET
    if (url.pathname === "/api/upload" && request.method === "POST") {
      try {
        if (!env.SUPABASE_URL || !env.SUPABASE_SECRET_KEY) {
          return json({ error: "Supabase belum dikonfigurasi." }, 500);
        }

        if (!env.UPLOAD_PASSWORD) {
          return json({ error: "Upload password belum dikonfigurasi." }, 500);
        }

        if (
          request.headers.get("x-upload-password") !== env.UPLOAD_PASSWORD
        ) {
          return json({ error: "Password upload salah." }, 401);
        }

        const form = await request.formData();
        const file = form.get("file");

        if (!file || typeof file === "string") {
          return json({ error: "File tidak ditemukan." }, 400);
        }

        const allowedTypes = [
          "image/jpeg",
          "image/png",
          "image/webp",
          "application/pdf"
        ];

        if (!allowedTypes.includes(file.type)) {
          return json({ error: "Format file tidak didukung." }, 400);
        }

        if (file.size > 50 * 1024 * 1024) {
          return json({ error: "Ukuran maksimal 50 MB." }, 400);
        }

        const safeName = file.name
          .replace(/[^a-zA-Z0-9._-]/g, "_")
          .slice(-100);

        const path = "uploads/" + crypto.randomUUID() + "-" + safeName;

        const uploadUrl =
          base +
          "/storage/v1/object/wonderframe-assets/" +
          path.split("/").map(encodeURIComponent).join("/");

        const result = await fetch(uploadUrl, {
          method: "POST",
          headers: {
            "apikey": env.SUPABASE_SECRET_KEY,
            "Authorization": "Bearer " + env.SUPABASE_SECRET_KEY,
            "Content-Type": file.type,
            "x-upsert": "false"
          },
          body: file.stream()
        });

        if (!result.ok) {
          return json({
            error: "Upload Supabase gagal.",
            details: (await result.text()).slice(0, 500)
          }, 502);
        }

        return json({
          success: true,
          fileName: file.name,
          path,
          bucket: "wonderframe-assets"
        });

      } catch (error) {
        return json({
          error: "Upload gagal.",
          details: error.message
        }, 500);
      }
    }

    return env.ASSETS.fetch(request);
  }
};
