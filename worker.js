
export default {
  async fetch(request, env) {
    const url = new URL(request.url);

    const json = (data, status = 200) =>
      new Response(JSON.stringify(data), {
        status,
        headers: { "Content-Type": "application/json" }
      });

    // Status aplikasi
    if (url.pathname === "/api/status") {
      return json({
        app: "WonderFrame Studio",
        status: "online",
        storage: env.SUPABASE_URL && env.SUPABASE_SECRET_KEY
          ? "configured"
          : "not_configured"
      });
    }

    // Upload gambar dan storyboard PDF
    if (url.pathname === "/api/upload" && request.method === "POST") {
      try {
        if (!env.SUPABASE_URL || !env.SUPABASE_SECRET_KEY) {
          return json({ error: "Supabase belum dikonfigurasi." }, 500);
        }

        if (!env.UPLOAD_PASSWORD) {
          return json({ error: "Upload password belum dikonfigurasi." }, 500);
        }

        const password = request.headers.get("x-upload-password");

        if (password !== env.UPLOAD_PASSWORD) {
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
          return json({ error: "Ukuran file maksimal 50 MB." }, 400);
        }

        const originalName = file.name
          .replace(/[^a-zA-Z0-9._-]/g, "_")
          .slice(-100);

        const objectPath =
          "uploads/" + crypto.randomUUID() + "-" + originalName;

        const uploadUrl =
          env.SUPABASE_URL +
          "/storage/v1/object/wonderframe-assets/" +
          objectPath.split("/").map(encodeURIComponent).join("/");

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

        const responseText = await result.text();

        if (!result.ok) {
          return json({
            error: "Upload ke Supabase gagal.",
            details: responseText.slice(0, 500)
          }, 502);
        }

        return json({
          success: true,
          message: "File berhasil disimpan.",
          fileName: file.name,
          path: objectPath,
          bucket: "wonderframe-assets"
        });

      } catch (error) {
        return json({
          error: "Terjadi kesalahan saat upload.",
          details: error.message
        }, 500);
      }
    }

    // Halaman website
    return env.ASSETS.fetch(request);
  }
};
